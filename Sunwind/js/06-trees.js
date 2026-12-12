// Trees: oak, ash, birch and pine. Full 3D models nearby, lit pictures of the same trees far away.
Sunwind.part('__woods',async()=>{
'use strict';
const {T,world,uniforms,sceneryTexture,atmosphere,gust,shade,sunlit,sunGLSL}=__core;
const {unzip}=__assets;
const {dir,pictures,data}=__trees;
const species=['oak','ash','aspen','pine'];
// How bright and how green each species is (red, green, blue).
const tones={oak:[1.02,1,.9],ash:[1,1.02,.95],aspen:[.74,1,1],pine:[.66,.90,1.02]};

const kindTone=k=>`vec3(${tones[species[k]].map(v=>v.toFixed(3)).join(',')})`;

const light=`
// Light on leaves: soft around the crown, darker inside, glowing when the sun is behind.
vec3 leafLight(vec3 colour,vec3 N,float inner,float lit,vec3 toEye){
 vec3 L=${sunGLSL},c=pow(colour,vec3(2.2));
 float d=dot(N,L),front=clamp((d+.35)/1.35,0.,1.);
 float through=.85*pow(clamp(dot(-toEye,L),0.,1.),4.)+.22*clamp(-d,0.,1.);
 vec3 sun=vec3(1.12,1.,.82)*2.15*lit;
 vec3 sky=mix(vec3(.30,.31,.17),vec3(.60,.74,.92),N.y*.5+.5)*inner;
 vec3 sum=c*(sun*front*(.22+.78*inner)+sky)+c*vec3(1.3,1.15,.3)*sun*through*(.15+.85*inner);
 return pow(sum/(1.+.16*sum),vec3(.4545));
}
`;
const cover=`
float sampleCover(){return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));}
float treeDetail(float d){return 1.-smoothstep(32.,46.,d);}
// Keep thin leaves from vanishing as the picture gets smaller on screen.
float leafAlpha(float a,vec2 texel,float keep){
 vec2 x=dFdx(texel),y=dFdy(texel);
 return a*(1.+keep*max(0.,.5*log2(max(dot(x,x),dot(y,y)))));
}
`;
// Branches bend with the wind and leaves flutter. Shared by the picture and its shadow.
const sway=`
attribute float inner;
vec3 bend(vec3 p,vec3 foot,float leaf){
 float high=smoothstep(1.2,9.5,position.y),w=gust(foot.xz);
 p.x+=high*(.14*w+.10);
 p.z+=high*.05*sin(uTime*1.3+foot.x);
 p+=leaf*.028*vec3(sin(uTime*4.1+position.x*5.+position.y*3.),sin(uTime*3.3+position.z*6.),cos(uTime*3.7+position.y*4.));
 return p;
}
`;
function material(name,leaf){
 const own={...uniforms,picture:{value:sceneryTexture(pictures[(leaf?'leaf_':'bark_')+name])},tone:{value:new T.Vector3(...tones[name])}};
 for(const k of leaf?['picture']:['picture','relief']){
  if(k==='relief')own.relief={value:sceneryTexture(pictures['barkn_'+name])};
  const t=own[k].value;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=leaf?2:4
 }
 const look=new T.ShaderMaterial({uniforms:own,side:T.DoubleSide,
  vertexShader:`
  ${gust}${shade}${sunlit}${sway}
  varying vec2 spot;varying vec3 N,at,tint;varying float deep,sunny,away;
  void main(){
   vec3 foot=instanceMatrix[3].xyz;
   vec3 P=bend((instanceMatrix*vec4(position,1.)).xyz,foot,${leaf?'1.':'0.'});
   spot=uv;at=P;deep=inner;away=distance(foot.xz,uFocus.xz);
   N=normalize(mat3(instanceMatrix)*normal);
   tint=instanceColor;
   ${leaf?'sunny=(.35+.65*sunlit(P+.35*N,distance(P.xz,uFocus.xz)))*(1.-.28*cloudShade(P.xz,uTime));':'sunny=1.-.28*cloudShade(P.xz,uTime);'}
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
  fragmentShader:`
  ${atmosphere}${light}${cover}${leaf?'':sunlit+'uniform sampler2D relief;'}
  uniform sampler2D picture;uniform vec3 tone,uFocus;
  varying vec2 spot;varying vec3 N,at,tint;varying float deep,sunny,away;
  void main(){
   if(sampleCover()>=treeDetail(away))discard;
   vec4 c=texture2D(picture,spot);
   vec3 eye=cameraPosition-at;float range=length(eye);eye/=range;
   ${leaf?`
   if(leafAlpha(c.a,spot*512.,.25)<.42)discard;
   vec3 col=leafLight(c.rgb*tone*tint,normalize(N),deep,sunny,eye);
   `:`
   // Bark: photographed relief, lit by sun and sky.
   vec3 n=normalize(N);if(dot(n,eye)<0.)n=-n;
   vec3 r=texture2D(relief,spot).xyz*2.-1.;
   vec3 dx=dFdx(at),dy=dFdy(at);vec2 ux=dFdx(spot),uy=dFdy(spot);
   vec3 a=cross(dy,n),b=cross(n,dx),tx=a*ux.x+b*uy.x,ty=a*ux.y+b*uy.y;
   float s=inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1e-12));
   n=normalize(mat3(tx*s,ty*s,n)*vec3(r.xy*1.3,r.z));
   float lit=sunlit(at+.05*n,distance(at.xz,uFocus.xz))*sunny;
   vec3 sum=pow(c.rgb*mix(vec3(1.),tint,.4),vec3(2.2))*(vec3(1.12,1.,.82)*2.1*max(0.,dot(n,${sunGLSL}))*lit*(.2+.8*deep)+mix(vec3(.30,.27,.19),vec3(.52,.64,.8),n.y*.5+.5)*(.3+.7*deep));
   vec3 col=pow(sum,vec3(.4545));
   `}
   gl_FragColor=vec4(haze(col,range),1.);
  }`});
 const shadow=new T.ShaderMaterial({uniforms:own,side:T.DoubleSide,
  vertexShader:`${gust}${sway}varying vec2 spot;
  void main(){spot=uv;gl_Position=projectionMatrix*viewMatrix*vec4(bend((instanceMatrix*vec4(position,1.)).xyz,instanceMatrix[3].xyz,${leaf?'1.':'0.'}),1.);}`,
  fragmentShader:`#include <packing>
  uniform sampler2D picture;varying vec2 spot;
  void main(){${leaf?'if(texture2D(picture,spot).a<.35)discard;':''}gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`});
 return {look,shadow}
}

const pack=await unzip(data),room=160;
const kinds=species.map(name=>['bark','leaf'].map(part=>{
 const [nv,ni,size,p,n,u,i]=dir[name][part];
 const P=new Uint16Array(pack,p,nv*4),N=new Int8Array(pack,n,nv*4),pos=new Float32Array(nv*3),nor=new Int8Array(nv*3),ao=new Float32Array(nv);
 for(let k=0;k<nv;k++){
  pos[k*3]=P[k*4]/65535*14-7;pos[k*3+1]=P[k*4+1]/65535*14-1;pos[k*3+2]=P[k*4+2]/65535*14-7;ao[k]=P[k*4+3]/65535;
  for(let a=0;a<3;a++)nor[k*3+a]=N[k*4+a]
 }
 const g=new T.BufferGeometry();g.name=name+' '+part;
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3,true));
 g.setAttribute('uv',new T.BufferAttribute(new Float32Array(pack,u,nv*2),2));g.setAttribute('inner',new T.BufferAttribute(ao,1));
 g.setIndex(new T.BufferAttribute(new (size===2?Uint16Array:Uint32Array)(pack,i,ni),1));
 const {look,shadow}=material(name,part==='leaf'),m=new T.InstancedMesh(g,look,room);
 m.customDepthMaterial=shadow;m.name='Tree '+g.name;m.castShadow=true;m.frustumCulled=false;m.count=0;m.visible=false;
 m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.setColorAt(0,new T.Color(1,1,1));m.instanceColor.setUsage(T.DynamicDrawUsage);
 world.add(m);return m
}));
const tint=new T.Color();
// Nearby trees are listed again every frame: begin(), add() for each tree, then finish().
function begin(){for(const parts of kinds)for(const m of parts)m.count=0}
function add(kind,matrix,a,b){
 const k=kinds[kind][0].count;if(k>=room)return;
 tint.setRGB(a,b,b*.96);
 for(const m of kinds[kind]){m.setMatrixAt(k,matrix);m.setColorAt(k,tint);m.count=k+1}
}
function finish(){
 for(const parts of kinds)for(const m of parts){
  m.visible=m.count>0;if(!m.visible)continue;
  for(const [a,n] of [[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,n*m.count);a.needsUpdate=true}
 }
}

// Far trees: one flat picture each, with stored surface directions so the sun still shapes them.
const card=sceneryTexture(pictures.card),cardNormal=sceneryTexture(pictures.cardNormal);
const cardMat=new T.ShaderMaterial({uniforms:{...uniforms,card:{value:card},cardNormal:{value:cardNormal}},side:T.DoubleSide,
 vertexShader:`
 ${gust}${shade}
 attribute vec4 cluster;attribute vec3 tone;
 varying vec2 coord;varying vec3 tint,side,eye;varying float range,proximity,sunny;
 void main(){
  vec3 p=cluster.xyz;proximity=length(p.xz-uFocus.xz);
  if(proximity<31.||proximity>520.){gl_Position=vec4(0.,-10.,0.,1.);return;}
  range=length(cameraPosition-p);
  float flip=fract(p.x*7.31)>.5&&proximity>60.?-1.:1.;
  coord=vec2(((flip>0.?uv.x:1.-uv.x)*.996+.002+tone.x)/4.,uv.y);
  side=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
  eye=normalize(vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z));
  p+=cluster.w*(side*position.x*11.78+vec3(0.,position.y*11.78+5.12,0.));
  side*=flip;
  p.x+=.2*gust(p.xz)*uv.y*uv.y;
  tint=vec3(tone.y,tone.z,tone.z*.96)*(tone.x<.5?${kindTone(0)}:tone.x<1.5?${kindTone(1)}:tone.x<2.5?${kindTone(2)}:${kindTone(3)});sunny=.62-.17*cloudShade(p.xz,uTime);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 ${atmosphere}${light}${cover}
 uniform sampler2D card,cardNormal;
 varying vec2 coord;varying vec3 tint,side,eye;varying float range,proximity,sunny;
 void main(){
  vec4 c=texture2D(card,coord);float g=sampleCover();
  if(leafAlpha(c.a,coord*vec2(4096.,1024.),.07)<.42||g<treeDetail(proximity)||g>=1.-smoothstep(450.,520.,proximity))discard;
  vec3 m=texture2D(cardNormal,coord).rgb;vec2 n=m.xy*2.-1.;
  vec3 N=normalize(side*n.x+vec3(0.,n.y,0.)+eye*sqrt(max(.02,1.-dot(n,n))));
  gl_FragColor=vec4(haze(leafLight(c.rgb*tint,N,m.b*m.b*1.1,sunny*(.45+.75*m.b),eye),range),1.);
 }`});

 return {begin,add,finish,cardMat}
});
