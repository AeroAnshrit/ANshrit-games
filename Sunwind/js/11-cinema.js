// Final picture effects.
Sunwind.part('__cinema',()=>{
'use strict';
const {T,world,camera,V,clock,min,max}=__core;
// Display-referred intermediate buffers. The sky and leaf shaders already output sRGB.
// Standard materials need this transfer function even when rendering to RGBA8.
function pipeline(renderer){
 T.ShaderChunk.colorspace_fragment='gl_FragColor = sRGBTransferOETF( gl_FragColor );';
 const orth=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const screen=new T.Scene();
 const surface=new T.Mesh(new T.PlaneGeometry(2,2));
 surface.frustumCulled=false;screen.add(surface);
 const film=new T.WebGLRenderTarget(1,1,{samples:max(0,min(4,renderer.capabilities.maxSamples)),depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
 const low=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const gate=low(),glow=low(),veil=low(),contact=low();
 const enabled={value:1},spread={value:1};
 const source={value:film.texture},depth={value:film.depthTexture},pixel={value:new T.Vector2()},sun={value:new T.Vector3()},focus={value:4},boost={value:0};
 const shader=(more,frag)=>new T.ShaderMaterial({
  uniforms:{source,depth,sun,pixel,focus,boost,uTime:clock,...more},depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 p;uniform vec2 pixel;uniform vec3 sun;
  uniform sampler2D source,depth;uniform float focus,boost,uTime;
  float luma(vec3 c){return dot(c,vec3(.26,.64,.1));}
  float zAt(vec2 uv){return .05/max(.00005,1.-texture2D(depth,uv).r*.99994444444);}
  `+frag
 });
 // Separate the highlights and the sun visibility buffer for screen-space scattering.
 const extract=shader({},`
 void main(){
  vec2 t=pixel*1.31;
  vec3 c=.25*(texture2D(source,p-t).rgb+texture2D(source,p+t).rgb+texture2D(source,p+vec2(-t.x,t.y)).rgb+texture2D(source,p+vec2(t.x,-t.y)).rgb);
  vec3 bright=c*c*smoothstep(.656,.963,luma(c));
  float sky=smoothstep(115.,404.,zAt(p))*smoothstep(.49,.92,luma(c));
  gl_FragColor=vec4(bright,sky);
 }`);
 const blur=shader({gate:{value:gate.texture}},`
 uniform sampler2D gate;
 void main(){
  vec2 stepUV=pixel*4.1;
  vec3 c=vec3(0.);
  for(int i=-2;i<=2;i++){
   float k=float(i);
   vec2 r=p+vec2(k*stepUV.x*1.66,0.);
   c+=(texture2D(gate,r).rgb*.31+(texture2D(gate,r+vec2(0.,1.53)*stepUV).rgb+texture2D(gate,r-vec2(0.,1.53)*stepUV).rgb)*.24+(texture2D(gate,r+vec2(0.,3.45)*stepUV).rgb+texture2D(gate,r-vec2(0.,3.45)*stepUV).rgb)*.105)*(.274-.037*k*k);
  }
  vec2 d=sun.xy-p;
  float occ=0.;
  if(sun.z>0.06){
   float r=fract(sin(dot(gl_FragCoord.xy,vec2(74.51,11.34)))*3193.77);
   for(int j=0;j<24;j++){
    float z=(float(j)+r)/24.;
    vec2 s=p+d*z*.84;
    occ+=texture2D(gate,s).a*(1.-z*.76);
   }
  }
  gl_FragColor=vec4(c,occ/15.);
 }`);
 const diffusion=shader({glow:{value:glow.texture}},`
 uniform sampler2D glow;
 void main(){
  vec4 v=vec4(0.);
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
   vec2 q=vec2(float(i),float(j));
   float weight=(1.-.132*dot(q,q));
   v+=texture2D(glow,p+pixel*q*13.4)*max(.01,weight);
  }
  gl_FragColor=v/11.95;
 }`);
 // Reconstruct nearby surfaces in view space from depth. Pairs of opposing
 // samples reject the slope of a flat surface without a separate normal buffer.
 const concavity=shader({spread},`
 uniform float spread;
 void main(){
  float z=zAt(p);
  if(z>91.){gl_FragColor=vec4(1.);return;}
  float radius=clamp(.065+.027*z,.081,1.13);
  float span=min(.05,radius/(z*spread));
  float phi=3.14159*fract(dot(mod(gl_FragCoord.xy,4.),vec2(.41,.133)));
  vec2 dir=vec2(cos(phi),sin(phi));float sum=0.;
  for(int i=0;i<7;i++){
   float u=(float(i)+.78)/7.;
   vec2 offset=dir*span*(.092+.912*u*u)*vec2(pixel.x/pixel.y,1.);
   vec2 delta=vec2(z-zAt(p+offset),z-zAt(p-offset));
   vec2 w=1.-smoothstep(vec2(radius*.54),vec2(radius*1.77),abs(delta));
   float r=max(.003,z*length(offset*vec2(pixel.y/pixel.x,1.))*spread);
   vec2 turns=delta*inversesqrt(vec2(r*r)+delta*delta);
   sum+=max(0.,dot(w,turns)-.10)*(.94-.34*u);
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  float ao=1.-min(.43,.088*sum)*(1.-smoothstep(32.,92.,z));
  gl_FragColor=vec4(vec3(ao),clamp(log2(1.+z)/7.,0.,1.));
 }`);
 const grade=shader({glow:{value:glow.texture},veil:{value:veil.texture},contact:{value:contact.texture},enabled},`
 uniform sampler2D glow,veil,contact;uniform float enabled;
 // FXAA: smooths leaf, petal and wire edges that multisampling cannot reach.
 vec3 smoothEdges(vec3 m){
  float nw=luma(texture2D(source,p+pixel*vec2(-1.,-1.)).rgb),ne=luma(texture2D(source,p+pixel*vec2(1.,-1.)).rgb);
  float sw=luma(texture2D(source,p+pixel*vec2(-1.,1.)).rgb),se=luma(texture2D(source,p+pixel*vec2(1.,1.)).rgb),c=luma(m);
  float lo=min(c,min(min(nw,ne),min(sw,se))),hi=max(c,max(max(nw,ne),max(sw,se)));
  if(hi-lo<max(.045,hi*.11))return m;
  vec2 dir=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max((nw+ne+sw+se)*.03125,.0078)),-6.,6.)*pixel;
  vec3 A=.5*(texture2D(source,p-dir*.16667).rgb+texture2D(source,p+dir*.16667).rgb);
  vec3 B=A*.5+.25*(texture2D(source,p-dir*.5).rgb+texture2D(source,p+dir*.5).rgb);
  float b=luma(B);return b<lo||b>hi?A:B;
 }
 void main(){
  vec2 s=p-.5;
  float dist=zAt(p);
  vec3 C=smoothEdges(texture2D(source,p).rgb);
  if(enabled>.5&&dist<84.){
   float z=log2(1.+dist)/7.;float ao=.12,weight=.12;
   for(int i=0;i<5;i++){
    vec2 ofs=i==0?vec2(0.):vec2(i>2?1.46:-1.46,(i==1||i==3)?1.46:-1.46);
    vec4 tap=texture2D(contact,p+pixel*ofs);
    float w=(1.-smoothstep(.002,.014,abs(tap.a-z)))*(i==0?1.36:1.);
    ao+=tap.r*w;weight+=w;
   }
   C*=mix(vec3(1.),vec3(ao/weight),vec3(1.,.968,.89));
  }
  float range=abs(1.-focus/dist);
  float lens=min(7.6,(.806+4.12*boost)*max(range-.31,0.)*min(1.61,.00124/pixel.y));
  if(lens>.32){
   vec3 b=C;
   vec2 r=vec2(.965,.261);
   for(int i=0;i<12;i++){
    r=mat2(-.73737,.67549,-.67549,-.73737)*r;
    b+=texture2D(source,p+pixel*(lens*r)*sqrt((float(i)+.45)/12.)).rgb;
   }
   C=mix(C,b/13.,smoothstep(.32,1.46,lens)*.95);
  }
  vec4 g=texture2D(glow,p),v=texture2D(veil,p);
  vec2 rel=(sun.xy-p)*vec2(pixel.y/pixel.x,1.);
  float d=length(rel);
  float ray=mix(g.a,v.a,.29)*sun.z*max(0.,1.05-.84*d);
  vec3 flare=vec3(1.,.71,.296)*sun.z*(.147*exp(-3.29*d)+.046*exp(-1.2*d));
  C+=vec3(1.,.754,.397)*ray*.137+flare*.83;
  C+=(g.rgb*.131+v.rgb*.11)*vec3(1.03,.931,.734)*(1.06-C*.69);
  // Natural photographic finish: gentle contrast, neutral shadows, warm highlights.
  float y=luma(C);
  C=mix(C,C*C*(3.-2.*C),.20*step(y,1.));
  C+=vec3(-.002,.003,.010)*(1.-smoothstep(.04,.40,y));
  C=max(mix(vec3(luma(C)),C,.965),0.);
  C+=vec3(.018,.008,-.010)*smoothstep(.52,1.,y);
  C=C-max(C-.865,0.)+max(C-.865,0.)/(1.+3.91*max(C-.865,0.));
  C*=1.-.126*pow(max(0.,2.13*dot(s,s)),1.74);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(uTime*23.)*.76,vec2(.06711,.005837))));
  C+=(grain-.5)*(.008+.007*boost);
  gl_FragColor=vec4(C,1.);
 }`);
 const proj=V(),direction=V(-.807,.9,-1.).normalize(),axis=V();
 function pass(material,target){
  surface.material=material;renderer.setRenderTarget(target);renderer.render(screen,orth)
 }
 function size(){
  let w=renderer.domElement.width,h=renderer.domElement.height;
  contact.setSize(max(1,w>>1),max(1,h>>1));film.setSize(w,h);gate.setSize(max(1,w>>2),max(1,h>>2));
  glow.setSize(max(1,w>>2),max(1,h>>2));veil.setSize(max(1,w>>3),max(1,h>>3));pixel.value.set(1/w,1/h)
 }
 function develop(distance=5,intensity=0){
  focus.value=distance;boost.value=intensity;
  renderer.setRenderTarget(film);renderer.render(world,camera);
  camera.getWorldDirection(axis);
  let k=max(0,min(1,axis.dot(direction)*3.4-1.5));
  if(k>.0){
   proj.copy(camera.position).addScaledVector(direction,150).project(camera);
   sun.value.set(.5+.5*proj.x,.5+.5*proj.y,k)
  }else sun.value.set(.5,.5,0);
  spread.value=2*Math.tan(camera.fov*Math.PI/360);if(enabled.value>.5)pass(concavity,contact);
  pass(extract,gate);pass(blur,glow);pass(diffusion,veil);pass(grade,null)
 }
 function sampleMode(preset){
 enabled.value=preset===2?0:1;
 let count=preset===2?0:min(preset===0?2:4,renderer.capabilities.maxSamples);
 if(film.samples!==count){film.samples=count;film.dispose()}
}
return {size,develop,sampleMode}
}


 return {pipeline}
});
