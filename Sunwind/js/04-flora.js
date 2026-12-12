// Grass, sunflowers and other ground plants.
Sunwind.part('__flora',()=>{
'use strict';
const {T,world,mesh,rand,max,min,floor,smooth,abs,hash,shore,glade,elevation,road,yard,meadow,uniforms,shade,sceneryTexture,air,gust,noise,sunlit,sunGLSL,camera}=__core;
const {geometry,lod}=__assets;
const {cover,helio}=__plates;
const gLoader=src=>sceneryTexture(src,true);
const planes=[new T.PlaneGeometry(1,1,1,2),geometry('Sunflower'),new T.PlaneGeometry(1,1,1,3),geometry('Tuft')];
function shader(type){return new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{...uniforms,tex:{value:type==1||type===3?null:gLoader(type===0?cover:helio)}},
 vertexShader:`
 #define TYPE ${type}
 ${gust}
 ${shade}
 ${sunlit}
 attribute vec4 place;
 attribute vec2 info;
 uniform sampler2D occlusion;
 uniform vec2 mapOrigin;
 varying float range;varying vec2 coverage;
 #if TYPE == 2
 varying vec2 nextView;
 #endif
 varying vec2 coord;
 varying vec3 tint;
 #if TYPE == 1 || TYPE == 3
 attribute vec3 color;
 #endif
 void main(){
 vec3 P=place.xyz;
 float seed=info.x,h=place.w;
 float wind=gust(P.xz);
 vec3 dir=cameraPosition-P;
 range=length(dir);
 vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
 float away=distance(P.xz,uFocus.xz);
 vec2 axis=cameraPosition.xz-uFocus.xz;
 float ratio=clamp(dot(P.xz-uFocus.xz,axis)/max(.01,dot(axis,axis)),0.,1.);
 float gap=distance(P.xz,uFocus.xz+axis*ratio);
 float ceiling=mix(uFocus.y+1.,cameraPosition.y,ratio)-P.y;
 float screenClear=mix(smoothstep(.45,1.46,gap),1.,smoothstep(.92,1.57,ceiling/h));
 float fold=smoothstep(.15,1.12,away)*screenClear;
 fold*=mix(smoothstep(.62,1.58,length(dir.xz)),1.,smoothstep(1.33,2.47,dir.y));
 // The local contact mask ends before the horizon. Ease into open daylight.
 vec2 offset=P.xz-mapOrigin;
 float ao=mix(texture2D(occlusion,offset/440.+.5).r,1.,smoothstep(157.,217.,max(abs(offset.x),abs(offset.y))));
 float shadow=(1.-.23*cloudShade(P.xz,uTime))*(.49+.51*ao);
 coverage=vec2(1.);
 float shift=fract(seed*63.7);
 #if TYPE == 0
 float limit=45.+47.*smoothstep(.61,.99,shift);
 coverage.y=1.-smoothstep(.64*limit,limit,away);
 if(seed<.49&&info.y<.5)coverage.x=smoothstep(10.+shift*3.,14.+shift*3.,away);
 #elif TYPE == 3
 coverage.x=1.-smoothstep(10.+shift*3.,14.+shift*3.,away);
 #else
 coverage.x=1.-smoothstep(9.7+shift*1.6,13.8+shift*1.6,away);
 #if TYPE == 2
 coverage.x=1.-coverage.x;
 float limit=info.y;
 coverage.y=1.-smoothstep(limit*(.67+.12*shift),limit,away);
 #endif
 #endif
 if(min(coverage.x,coverage.y)<=.0){gl_Position=vec4(0.,0.,2.,1.);return;}
 tint=vec3(shadow*(.91+.18*fract(seed*73.32)));
 #if TYPE == 0
 coord=vec2((uv.x*.988+.006+info.y)*.25,uv.y);
 float f=1.-.21*smoothstep(22.,82.,away);
 float lift=(uv.y*1.056-.048)*h*f;
 P+=right*(position.x*h*1.34);
 P.y+=lift-.061-.045*fract(seed*37.);
 P.y-=abs(position.x)*h*.139;
 P.x+=lift*(wind*.38+.12);
 tint*=1.03+sin(P.z*1.35+P.x*.38)*.067+wind*.074;
 #elif TYPE == 3
 float a=seed*6.2832;
 vec3 q=position;
 q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;
 q.x+=q.y*q.y*(wind*.56+.14);
 P+=q*h;
 tint*=pow(color,vec3(.46))*vec3(1.13,1.08,.91)*(.54+.88*smoothstep(.0,.57,q.y));
 #else
 float a=seed*2.26-.919+.13*wind;
 float lean=.084*wind+.031*sin(seed*34.)+.034;
 vec2 sway=vec2(lean,.064*cos(seed*86.)+.023*wind);
 h*=mix(.27,1.,fold);
 mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));
 tint.g*=.908+.154*fract(seed*761.41);
 #if TYPE == 1
 float u=position.y;
 vec3 q=position;
 vec3 N=normal;
 N.xz=rot*N.xz;
 q.xz=rot*q.xz;
 q.xz+=sway*u*u;
 vec3 L=normalize(vec3(-.76,.73,-.46));
 float diffuse=.621+.345*abs(dot(N,L))+.081*N.y;
 float petal=smoothstep(.31,.68,color.r)*smoothstep(.024,.071,color.g);
 tint*=pow(color,vec3(.461))*(.54+.69*smoothstep(.21,1.12,u))*diffuse;
 tint*=mix(vec3(1.04,1.05,1.04),vec3(1.063,.997,.953),petal);
 tint+=vec3(.16,.103,.009)*petal*pow(clamp(1.-abs(dot(N,normalize(dir))),0.,1.),3.);
 P+=q*h;
 #else
 vec2 eye=normalize(dir.xz);
 float turn=dot(eye,vec2(sin(a),cos(a)));
 float az=acos(clamp(turn,-1.,1.))*1.9098593;
 float slot=min(5.,floor(az));
 float flip=dot(eye,vec2(cos(a),-sin(a)))>0.?uv.x:1.-uv.x;
 coord=vec2((flip*.988+.006+slot)/7.,uv.y);
 nextView=vec2(coord.x+1./7.,smoothstep(.22,.78,az-slot));
 float u=uv.y*1.288-.034;
 float width=1.+.34*smoothstep(72.,153.,away)+.42*smoothstep(170.,303.,away);
 P+=right*position.x*h*.69*width+vec3(sway.x*u*u,u,sway.y*u*u)*h;
 #endif
 #endif
 // Real sun shadows, and sunlight glowing through thin leaves and petals.
 float lit=sunlit(P,away);
 float back=pow(max(0.,dot(normalize(P-cameraPosition),${sunGLSL})),2.5);
 float tip=clamp((P.y-place.y)/h,0.,1.);
 tint*=mix(vec3(.50,.575,.70),vec3(1.04,1.01,.95),lit);
 #if TYPE == 2
 tint*=vec3(.97,.885,.80)*(1.+.16*back);
 #else
 tint*=1.+vec3(.95,.80,.18)*back*lit*tip;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
 fragmentShader:`
 #define TYPE ${type}
 uniform sampler2D tex;
 varying vec2 coord;varying vec3 tint;
 ${air}
 varying vec2 coverage;
 #if TYPE == 2
 varying vec2 nextView;
 #endif
 void main(){
 // Complementary per-pixel masks cover both representations in the transition.
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 #if TYPE == 1 || TYPE == 3
 if(grain>=coverage.x)discard;
 #else
 if(grain<1.-coverage.x||fract(grain*19.1)>=coverage.y)discard;
 #endif
 vec3 c=tint;
 #if TYPE != 1 && TYPE != 3
 vec4 p=texture2D(tex,coord);
 #if TYPE == 2
 vec4 adj=texture2D(tex,vec2(nextView.x,coord.y));
 float alpha=mix(p.a,adj.a,nextView.y);
 if(alpha<.37-.205*smoothstep(54.,220.,range))discard;
 p.rgb=mix(p.rgb,adj.rgb,nextView.y)/alpha;
 #else
 if(p.a<.37)discard;
 p.rgb/=p.a;
 #endif
 c*=p.rgb;
 #if TYPE == 0
 c*=mix(vec3(.56,.62,.60),vec3(1.20,1.14,.88),smoothstep(.0,.54,coord.y));
 #else
 c*=vec3(1.22,1.116,.829)*(.496+.55*smoothstep(.16,.735,coord.y));
 #endif
 #endif
 gl_FragColor=vec4(haze(c,range),1.);
 }`
})}
const mats=planes.map((_,i)=>shader(i));
// Match the wind deformation during the directional-light depth pass.
const depth=new T.ShaderMaterial({
 uniforms:uniforms,side:T.DoubleSide,
 vertexShader:`
 ${gust}
 attribute vec4 place;
 attribute vec2 info;
 varying float visibility;
 void main(){
 vec3 P=place.xyz;
 float seed=info.x,wind=gust(P.xz);
 float away=distance(P.xz,uFocus.xz);
 float fold=smoothstep(.15,1.12,away);
 float shift=fract(seed*63.7);
 visibility=1.-smoothstep(9.7+shift*1.6,13.8+shift*1.6,away);
 if(visibility<=.0){gl_Position=vec4(0.,0.,2.,1.);return;}
 float a=seed*2.26-.919+.13*wind;
 vec2 sway=vec2(.084*wind+.031*sin(seed*34.)+.034,.064*cos(seed*86.)+.023*wind);
 vec3 q=position;
 q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz+sway*q.y*q.y;
 P+=q*place.w*mix(.27,1.,fold);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
 fragmentShader:`
 #include <packing>
 varying float visibility;
 void main(){
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(grain>=visibility)discard;
 gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
 }
 `
});
// Immutable world cells are revisited with the same seed and placement. Each
// patch owns a small, recycled instance buffer and precise culling bounds.
const step=.735;
class Patch{
 constructor(band){
  const {type,capacity}=band,g=new T.InstancedBufferGeometry(),template=planes[type];
  g.index=template.index;
  for(let [k,a] of Object.entries(template.attributes))g.setAttribute(k,a);
  this.place=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  this.info=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('place',this.place);g.setAttribute('info',this.info);g.instanceCount=0;
  g.boundingSphere=new T.Sphere();
  const m=this.object=mesh(world,g,mats[type],0,0,0,false);
  m.name=band.label;m.visible=false;m.matrixAutoUpdate=false;
  if(type===1){
   // Full flowers up close, lighter ones a few metres out, simple ones for shadows.
   m.customDepthMaterial=depth;m.castShadow=true;
   this.shapes=[template.index,lod('Sunflower','mid')];const low=lod('Sunflower');let kept;
   m.onBeforeShadow=()=>{kept=g.index;g.index=low};m.onAfterShadow=()=>{g.index=kept}
  }
  m.renderOrder=type===2?3:type===0?2:1
 }
 add(x,y,s,height,seed,kind){
  const k=this.count++;
  this.place.setXYZW(k,x,y,-s,height);this.info.setXY(k,seed,kind);
  this.lo=min(this.lo,y);this.hi=max(this.hi,y+height*1.36)
 }
 fill(band,i,j){
  this.count=0;this.lo=Infinity;this.hi=-Infinity;
  const {cells,width,level,type,limit}=band;
  const x=i*cells,z=j*cells;
  if(type===3||type===0)coverPatch(this,x,z,cells,type===3);
  else sunflowerPatch(this,x,z,cells,level,limit);
  let m=this.object,g=m.geometry;
  g.instanceCount=this.count;
  m.visible=this.count>0;
  if(!m.visible)return;
  g.boundingSphere.center.set((i+.5)*width,(this.lo+this.hi)*.5,-(j+.5)*width);
  g.boundingSphere.radius=Math.hypot(width*.707107+1.94,(this.hi-this.lo)*.5)+.12;
  this.place.needsUpdate=true;this.info.needsUpdate=true
 }
}
function coverPatch(tile,x0,z0,n,solid){
 for(let i=x0;i<x0+n;i++)for(let j=z0;j<z0+n;j++){
  let r=rand((hash(i,j)*2147483647)|0);
  for(let k=0;k<7;k++){
   let x=i+r(),s=j+r(),h=.3+r()*.59,a=r(),b=r();
   if(solid&&a>=.79)continue;
   let d=road(x,s);
   if(d<1.63+.49*a||d>5&&a<.31||yard(x,s)||shore(x,s)>-.21)continue;
   h*=(.32+.68*smooth(1.7,2.47,d))*(glade(x,s)?.47:1);
   tile.add(x,elevation(x,s)-.011,s,h*(solid?1.06:1.),a,b<.55?0:b<.74?1:b<.907?2:3)
  }
 }
}
function sunflowerPatch(tile,x0,z0,n,level,limit){
 function flower(i,j){
  let seed=hash(i+317,j-19),x=(i+hash(i,j)*.89)*step,s=(j+hash(j,i*7)*.89)*step;
  let dist=road(x,s);
  if(dist<2.29+seed*.54||yard(x,s)||shore(x,s)>-1.44||meadow(x,s)<.205+seed*.38)return;
  let size=(.79+hash(i+2,j*3)*.778+.42*noise(x*.38,s*.38))*(.75+.25*smooth(2,4.2,dist));
  tile.add(x,elevation(x,s)-.025,s,size,hash(j-193,i+731),limit)
 }
 if(level<0){
  for(let i=x0;i<x0+n;i++)for(let j=z0;j<z0+n;j++)flower(i,j);
  return
 }
 // One randomly selected seed out of each 2x2 group persists to the middle
 // distance, and one of those out of each 4x4 group persists to the skyline.
 // The strata never overlap, avoiding both doubled flowers and changing rows.
 for(let i=x0;i<x0+n;i+=4)for(let j=z0;j<z0+n;j+=4){
  const keep=floor(hash(i+451,j-1547)*4);
  for(let u=0;u<4;u++){
   if(level>0&&(u===keep)!==(level===2))continue;
   const x=i+(u&1)*2,z=j+(u>>1)*2;
   const anchor=floor(hash(x-207,z+297)*4);
   if(level>0)flower(x+(anchor&1),z+(anchor>>1));
   else for(let v=0;v<4;v++)if(v!==anchor)flower(x+(v&1),z+(v>>1))
  }
 }
}
class Band{
 constructor(label,type,level,cells,limit){
  this.label=label;this.type=type;this.level=level;this.cells=cells;this.limit=limit;
  this.width=(type===0||type===3?1:step)*cells;
  this.capacity=cells*cells*(type===0||type===3?7:level<0?1:[.75,.1875,.0625][level]);
  this.active=new Map();this.pool=[];this.todo=[];this.x=Infinity;this.s=Infinity;
 }
 update(x,s){
  const d=(x-this.x)**2+(s-this.s)**2;
  const close=this.level<0,slack=close?2.4:16;
  if(d>(slack*.48)**2){
   const r=this.limit+slack,w=this.width;
   const shift=this.width*.5;
   const pending=this.todo=[];
   for(let [key,tile] of this.active){
    const xDist=max(0,abs(tile.x-x)-shift),sDist=max(0,abs(tile.s-s)-shift);
    if(xDist*xDist+sDist*sDist>(r+slack*.6)**2){
     this.active.delete(key);tile.object.visible=false;this.pool.push(tile)
    }
   }
   for(let i=floor((x-r)/w);i<=floor((x+r)/w);i++)for(let j=floor((s-r)/w);j<=floor((s+r)/w);j++){
    let X=(i+.5)*w,S=(j+.5)*w;
    const dx=max(0,abs(X-x)-shift),ds=max(0,abs(S-s)-shift);
    const nearest=dx*dx+ds*ds;
    if(nearest>r*r)continue;
    const key=i+','+j;
    if(!this.active.has(key))pending.push({i,j,key,X,S,nearest})
   }
   pending.sort((a,b)=>b.nearest-a.nearest);
   this.x=x;this.s=s
  }
  if(!this.todo.length)return;
  const budget=performance.now()+.31;
  do{
   const job=this.todo.at(-1);
   // Preload an outer strip out of sight. On first load and after a teleport
   // every patch within view is complete before the frame is presented.
   if(!close&&job.nearest>(this.limit+slack*.5)**2&&performance.now()>budget)break;
   this.todo.pop();
   const tile=this.pool.pop()||new Patch(this);
   tile.x=job.X;tile.s=job.S;tile.fill(this,job.i,job.j);
   this.active.set(job.key,tile)
  }while(this.todo.length)
 }
 cull(x,s){
  // Keep the guard band resident without submitting it to the shadow pass.
  let half=this.width*.5;
  for(const tile of this.active.values()){
   let dx=max(0,abs(tile.x-x)-half),ds=max(0,abs(tile.s-s)-half);
   tile.object.visible=tile.count>0&&dx*dx+ds*ds<=this.reach*this.reach;
   if(tile.shapes){
    const cx=max(0,abs(tile.x-camera.position.x)-half),cs=max(0,abs(tile.s+camera.position.z)-half);
    tile.object.geometry.index=tile.shapes[cx*cx+cs*cs<3.2*3.2?0:1]
   }
  }
 }
}
const fields=[
 new Band('Sunflower | mesh',1,-1,5,15.4),
 new Band('Wild grasses | mesh',3,-1,4,17),
 new Band('Sunflower | inner',2,0,40,132),
 new Band('Sunflower | meadows',2,1,72,271),
 new Band('Sunflower | horizon',2,2,112,520),
 new Band('Wildflowers and grasses',0,0,18,92)
];
// Light graphics: plants are drawn over a shorter distance.
const fullReach=fields.map(f=>f.limit);
function lush(full){fields.forEach((f,i)=>f.reach=full?fullReach[i]:fullReach[i]*[1,.6,1,.75,.6,.6][i])}
lush(true);
function flora(x,s){
 for(const field of fields){field.update(x,s);field.cull(x,s)}
}


 return {flora,lush}
});
