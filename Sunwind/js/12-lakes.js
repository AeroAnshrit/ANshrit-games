// Lakes: water surface, reflections and reeds.
Sunwind.part('__lakes',()=>{
'use strict';
const {T,world,camera,clock,V,waterline,shore,channel,basins,rand,mesh,Batch,sin,cos,floor,min,max,smooth,PI,TAU,noise,elevation,atmosphere}=__core;
const {clouds}=__land;
const rt=new T.WebGLRenderTarget(544,306,{depthBuffer:true}),mirror=camera.clone(),projector=new T.Matrix4(),plane=new T.Plane();
mirror.layers.set(1);
const reflected={value:-999},intensity={value:0};
const ripples=Array.from({length:5},()=>new T.Vector2(-10000,-10000));
const data=new Uint8Array(256*256*4);
const octave=(a,b,n)=>{
 const u=(a+256)%256/256,v=(b+256)%256/256,x=u*n,y=v*n;
 return (noise(x,y)*(1-u)+noise(x-n,y)*u)*(1-v)+(noise(x,y-n)*(1-u)+noise(x-n,y-n)*u)*v
};
for(let y=0;y<256;y++)for(let x=0;x<256;x++){
 const k=(y*256+x)*4;
 data[k]=255*octave(x,y,17);data[k+1]=255*octave(x+33,y+147,23);
 data[k+2]=255*octave(x+78,y,45);data[k+3]=255*octave(x,y+35,8)
}
const swell=new T.DataTexture(data,256,256);swell.wrapS=swell.wrapT=T.RepeatWrapping;
swell.generateMipmaps=true;swell.magFilter=T.LinearFilter;swell.minFilter=T.LinearMipmapLinearFilter;swell.needsUpdate=true;
const glaze=new T.ShaderMaterial({
 uniforms:{surface:{value:rt.texture},billows:{value:clouds},swell:{value:swell},projector:{value:projector},t:clock,reflected,intensity,swans:{value:ripples}},
 side:T.DoubleSide,
 vertexShader:`
 attribute float depthBank;
 uniform mat4 projector;uniform float t;
 varying float bank;varying vec3 wp;varying vec4 scout;
 void main(){
  bank=depthBank;
  wp=(modelMatrix*vec4(position,1.)).xyz;
  scout=projector*vec4(wp,1.);
  vec3 v=wp;
  v.y+=smoothstep(.05,1.6,bank)*(.013*sin(wp.z*2.+t*1.9+wp.x)+.021*sin(wp.x*1.8+wp.z*.44-t*1.13));
  gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 }`,
 fragmentShader:atmosphere+`
 uniform float t,reflected,intensity;uniform sampler2D surface,billows,swell;
 uniform vec2 swans[5];varying float bank;varying vec3 wp;varying vec4 scout;
 void main(){
  vec2 p=wp.xz;vec3 v=cameraPosition-wp;
  float range=length(v); v=normalize(v);
  vec2 q=mat2(.958,-.287,.287,.958)*p;
  vec4 a=texture2D(swell,q*vec2(.029,.116)+vec2(.004,-.012)*t);
  vec4 b=texture2D(swell,p*vec2(.051,.16)+vec2(-.008,.024)*t);
  vec4 c=texture2D(swell,p*.013+vec2(.003,.001)*t);
  float edge=bank+(b.b-.5)*.146+(a.r-.5)*.13;
  if(edge<-.017)discard;
  vec2 n=((a.rg+b.gr-1.)*vec2(.079,.137)+.022*(b.ba-.5))*(1.-.68*smoothstep(18.,106.,range));
  float wake=0.;
  if(range<80.)for(int i=0;i<5;i++){
    vec2 d=p-swans[i];float k=length(d);
    float r=(1.-smoothstep(.23,1.68,k))*smoothstep(.06,.36,k);
    float phase=k*21.-t*6.8+a.r;
    wake+=pow(max(sin(phase),0.),6.)*r;
    n+=.07*cos(phase)*r*d/max(k,.02);
  }
  vec3 N=normalize(vec3(n.x,1.,n.y)),R=reflect(-v,N);
  float fresnel=pow(1.-max(0.,dot(v,N)),4.);
  float angle=atan(R.x,-R.z);
  vec4 clouds=texture2D(billows,vec2(.5+(angle-t*.00097)/6.283185,.107+asin(clamp(R.y,-.1,.78))*1.09135));
  vec3 sky=mix(vec3(.77,.916,.954),vec3(.173,.571,.831),smoothstep(.0,.54,R.y));
  sky=mix(sky,clouds.rgb*.91+.12,clouds.a*(1.-smoothstep(.67,.81,R.y)));
  vec2 uv=scout.xy/max(scout.w,.0001)*.5+.5;
  float mask=smoothstep(.0,.08,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  float blend=mask*intensity*(1.-step(.01,abs(wp.y-reflected)));
  vec3 mirror=texture2D(surface,clamp(uv+vec2(n.x,-n.y)*vec2(.122,.206),.003,.997)).rgb;
  sky=mix(sky,mirror,blend*.94);
  vec3 deep=mix(vec3(.028,.374,.489),vec3(.029,.706,.739),c.a*.83+.17*a.r);
  float clear=1.-smoothstep(.12,4.9,edge*(.76+.38*c.g));
  vec2 cell=(texture2D(swell,p*.093+n*.125).ga-.5);
  float caustic=pow(max(0.,1.-abs(cell.x+cell.y)*6.),3.);
  vec3 bottom=mix(vec3(.089,.79,.789),vec3(.786,.819,.59),exp(-max(0.,edge)*2.2));
  bottom+=.115*caustic+.073*(a.a-.5);
  vec3 water=mix(deep,bottom,clear);
  vec3 color=mix(water,sky,clamp(.18+.56*fresnel+.19*(1.-v.y)-clear*.145,.08,.81));
  vec3 key=normalize(vec3(-.807,.627,-1.));
  float sun=max(0.,dot(key,R));
  float glint=pow(sun,154.)*.72+pow(sun,975.)*2.9;
  float scatter=pow(max(0.,dot(normalize(vec3(n.x*2.6,1.,n.y*3.1)),normalize(v+key))),132.);
  float spark=smoothstep(.692,.877,.63*a.b+.37*b.g)*smoothstep(.35,.83,c.r)*.67;
  color+=vec3(1.,.95,.704)*(glint+scatter*.44+spark);
  float foam=(1.-smoothstep(.008,.13,abs(edge-.085-.042*sin(t*1.9+p.x))))*(.18+.59*a.g);
  color=mix(color,vec3(.936,1.,.96),clamp(foam+wake*.54,0.,.9));
  gl_FragColor=vec4(haze(color,range),1.);
 }`
});
const pools=new Map(),reedsMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
reedsMat.onBeforeCompile=s=>{
 s.uniforms.clockLake=clock;s.vertexShader='uniform float clockLake;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 float h=smoothstep(.08,.85,position.y);
 transformed.x+=h*.095*sin(2.65*clockLake-position.x*.55+position.z*.83);
 transformed.z+=h*.05*sin(clockLake*2.1+position.x*1.39);
 `)
};
function* build(id){
 const i=(id%5+5)%5,[cx,s0,rx,rz]=basins[i],cs=s0+508*floor(id/5),y=waterline(cs);
 const R=rand((id+125)*35253),p=[],idx=[],dep=[];
 const step=.59,nx=Math.ceil((rx+7)*2/step),nz=Math.ceil((rz+3)*2/step);
 const shores=[];
 for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
  if(!k&&j%5===4)yield;
  const x=cx+(k-.5*nx)*step,s=cs+(j-.5*nz)*step,d=shore(x,s);
  p.push(x,0,-s);dep.push(d);
  if(k&&j){
   let a=dep.length-1,b=a-nx-1;
   if(max(d,dep[a-1],dep[b],dep[b-1])>-.21)idx.push(b-1,b,a-1,b,a,a-1)
  }
  if(d>-.27&&d<.57&&R()<.28)shores.push([x,-s,d])
 }
 let g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('depthBank',new T.Float32BufferAttribute(dep,1));g.setIndex(idx);
 const o=new T.Mesh(g,glaze);o.position.y=y;o.name='Tarn '+id;g.computeBoundingSphere();
 const pack=new Batch();
 let cursor=0;
 for(const [x,z,d] of shores){
  if((++cursor%7)===0)yield;
  if(R()<.53){
   let sz=.095+.43*R()**3;
   pack.ball(R()<.3?0x607359:0x80817a,x,-.13*d,z,sz*1.3,sz*.69,sz,6,[R()*.36,R()*6,R()*.41]);
   continue
  }
  if(d>.31&&R()>.48){
   for(let j=0;j<6;j++){
    const u=x+R()*.84-.42,w=z+R()*.84-.42;
    if(shore(u,-w)<.13)continue;
    const r=.09+R()*.12;
    pack.ball(j%2?0x548c44:0x728f33,u,.021,w,r,.012,r*.89,7);
    if(j===2){
     for(let k=0;k<9;k++){const a=k*TAU/9;pack.ball(0xffcee0,u+.046*sin(a),.056,w+.046*cos(a),.026,.018,.052,6,[-.5,a,0])}
     pack.ball(0xffbb46,u,.074,w,.034,.024,.034,6)
    }
   }
  }else{
   const h=.27+R()*.83;
   for(let k=0;k<13;k++){
    const a=R()*TAU,f=.08+R()*.27,r=.15*R(),u=x+r*sin(a),w=z+r*cos(a);
    const H=h*(.46+.53*R());
    pack.rod(k%2?0x718e38:0x99ac43,[u,-.25,w],[u+f*sin(a),H,w+f*cos(a)],.026,.003,3);
    if(k%7===0){
     const tip=[u+.036,H+.14,w];
     pack.rod(0x778633,[u,-.18,w],tip,.011,.006,4);
     pack.rod(0x844624,tip,[u+.042,H+.285,w],.02,.017,6)
    }
   }
  }
 }
 let clumps=pack.done(world,false,reedsMat);
 if(clumps){clumps.position.y=y;clumps.layers.enable(1);clumps.name='Reed beds'}
 world.add(o);return {o,clumps,cx,cs,rx,rz,y}
}
let queueIndex=-999;const pending=new Map();
const frustum=new T.Frustum(),tmp=new T.Matrix4(),normal=V(),aim=V(),vector=new T.Vector4(),q=new T.Vector4();
function render(renderer,x,s,quality){
 const key=floor((s+17)/508)*5+channel(s);
 if(key!==queueIndex){
  for(let [id,w] of pools)if(Math.abs(id-key)>7){
   for(let obj of [w.o,w.clumps])if(obj){world.remove(obj);obj.geometry.dispose()}
   pools.delete(id)
  }
  for(const id of pending.keys())if(Math.abs(id-key)>7)pending.delete(id);
  for(let n=key-7;n<=key+7;n++)if(!pools.has(n)&&!pending.has(n))pending.set(n,build(n));
  queueIndex=key
 }
 if(pending.size){
  const deadline=performance.now()+.68;
  for(let [id,gen] of pending){
   const i=(id%5+5)%5,p=basins[i],far=Math.abs(s-508*floor(id/5)-p[1])>560+p[3];
   let step;
   do{step=gen.next()}while(!step.done&&(!far||performance.now()<deadline));
   if(step.done){pending.delete(id);pools.set(id,step.value)}
  }
 }
 camera.updateMatrixWorld();frustum.setFromProjectionMatrix(tmp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 let nearest=null,best=90;
 for(const w of pools.values()){
  const d=Math.hypot(max(0,Math.abs(x-w.cx)-w.rx),max(0,Math.abs(s-w.cs)-w.rz));
  w.o.visible=d<518;
  if(w.clumps)w.clumps.visible=d<138;
  if(d<best&&camera.position.y>w.y+.1&&frustum.intersectsObject(w.o)){nearest=w;best=d}
 }
 intensity.value=0;
 if(!nearest||quality===2)return;
 const y=reflected.value=nearest.y;
 intensity.value=1-smooth(40,90,best);
 mirror.position.copy(camera.position);mirror.position.y=2*y-mirror.position.y;
 camera.getWorldDirection(aim);aim.y*=-1;
 mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
 mirror.lookAt(aim.add(mirror.position));mirror.updateMatrixWorld();
 const proj=mirror.projectionMatrix.copy(camera.projectionMatrix),e=proj.elements;
 projector.multiplyMatrices(proj,mirror.matrixWorldInverse);
 plane.set(normal.set(0,1,0),-y+.03).applyMatrix4(mirror.matrixWorldInverse);
 vector.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
 q.set((Math.sign(vector.x)+e[8])/e[0],(Math.sign(vector.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
 const den=vector.dot(q);
 if(den<=.01){intensity.value=0;return}
 vector.multiplyScalar(2/den);e[2]=vector.x;e[6]=vector.y;e[10]=vector.z+1;e[14]=vector.w;
 mirror.projectionMatrixInverse.copy(proj).invert();
 const target=renderer.getRenderTarget(),active=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;
 try{renderer.setRenderTarget(rt);renderer.render(world,mirror)}
 finally{renderer.setRenderTarget(target);renderer.shadowMap.enabled=active}
}
return {render,ripples}
});
