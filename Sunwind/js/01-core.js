// Shared basics: maths, scene, camera, the trail shape, hills and lake positions.
Sunwind.part('__core',()=>{
'use strict';
const T=__three;

const PI=Math.PI, TAU=2*PI, {sin,cos,sqrt,abs,min,max,floor,pow,atan2,exp}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sat=x=>max(0,min(1,x)), clamp=(x,a,b)=>max(a,min(b,x));
const smooth=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)};
const rand=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const pick=(r,a)=>a[floor(r()*a.length)];
const damping=(a,b,s,dt)=>a+(b-a)*(1-exp(-s*dt));
const wrap=t=>Math.atan2(sin(t),cos(t));
const tint=(c,k)=>new T.Color(c).multiplyScalar(k);
const world=new T.Scene(),camera=new T.PerspectiveCamera(59,1,.05,900);
const clock={value:0},eye={value:V()},focus={value:V()},sunlight={value:1};
const uniforms={uTime:clock,uFocus:focus,uLight:sunlight,occlusion:{value:null},mapOrigin:{value:new T.Vector2()},
 // Live sun shadow map, shared with the grass and flowers.
 sunMap:{value:null},sunMatrix:{value:new T.Matrix4()},sunReady:{value:0}};
function group(parent=world,x=0,y=0,z=0){let o=new T.Group();parent.add(o);o.position.set(x,y,z);return o}
// Decode every sky and foliage atlas before revealing the first frame.
const sceneryLoads=[];
function sceneryTexture(src,alpha=false){
 let loaded,failed;
 sceneryLoads.push(new Promise((resolve,reject)=>{loaded=resolve;failed=reject}));
 const tex=new T.TextureLoader().load(src,loaded,undefined,failed);
 tex.premultiplyAlpha=alpha;
 return tex
}
const mats=new Map();
function paint(c){
 if(c?.isMaterial)return c;
 if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));return mats.get(c)
}
function mesh(parent,geo,c,x=0,y=0,z=0,shadow=true){
 const o=new T.Mesh(geo,paint(c));o.position.set(x,y,z);parent.add(o);o.castShadow=o.receiveShadow=shadow;return o
}
const geometries=new Map();
function res(id,f){if(!geometries.has(id))geometries.set(id,f());return geometries.get(id)}
const ballGeo=(n=12)=>res('b'+n,()=>new T.SphereGeometry(1,n,max(4,floor(n*.68))));
const tubeGeo=(n=10,k=1)=>res('t'+n+'_'+k,()=>new T.CylinderGeometry(k,1,1,n));
const boxGeo=new T.BoxGeometry();
function ball(parent,c,x,y,z,w,h=w,d=w,n=14){let o=mesh(parent,ballGeo(n),c,x,y,z);o.scale.set(w,h,d);return o}
function box(parent,c,x,y,z,w,h,d){let o=mesh(parent,boxGeo,c,x,y,z);o.scale.set(w,h,d);return o}
function tube(parent,c,a,b,r,t=r,n=10){
 let p=V(...a),q=V(...b),v=q.clone().sub(p),l=v.length();p.lerp(q,.5);
 let o=mesh(parent,tubeGeo(n,t/r),c,p.x,p.y,p.z);o.scale.set(r,l,r);o.quaternion.setFromUnitVectors(V(0,1),v.normalize());return o
}
function hoop(parent,c,x,y,z,r,k,rx=0,ry=0,n=48){
 let o=mesh(parent,res('h'+[r,k,n],()=>new T.TorusGeometry(r,k,8,n)),c,x,y,z);o.rotation.set(rx,ry,0);return o
}
function cord(parent,c,points,r,n=16){
 return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),n,r,7),c)
}
// Compact static geometry into a single draw. RGB remains linear for Three's lighting.
const staticMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const up=V(0,1),v=V(),normal=V(),m4=new T.Matrix4(),m3=new T.Matrix3(),quat=new T.Quaternion(),rgb=new T.Color();
class Batch{
 constructor(){this.pos=[];this.col=[];this.norm=[];this.idx=[]}
 add(geo,c,m){
  let k=this.pos.length/3,p=geo.attributes.position,n=geo.attributes.normal,i=geo.index;
  m3.getNormalMatrix(m);rgb.set(c);
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(m);this.pos.push(v.x,v.y,v.z);
   normal.fromBufferAttribute(n,j).applyNormalMatrix(m3);this.norm.push(normal.x,normal.y,normal.z);
   this.col.push(rgb.r,rgb.g,rgb.b)
  }
  if(i)for(let j=0;j<i.count;j++)this.idx.push(k+i.array[j]);else for(let j=0;j<p.count;j++)this.idx.push(k+j)
 }
 shape(geo,c,x,y,z,w,h,d,rot){
  if(rot?.isQuaternion)quat.copy(rot);else if(rot)quat.setFromEuler(new T.Euler(...rot));else quat.identity();
  this.add(geo,c,m4.compose(v.set(x,y,z),quat,normal.set(w,h,d)))
 }
 box(c,x,y,z,w,h,d,rot){this.shape(boxGeo,c,x,y,z,w,h,d,rot)}
 ball(c,x,y,z,w,h=w,d=w,n=7,rot){this.shape(ballGeo(n),c,x,y,z,w,h,d,rot)}
 rod(c,a,b,r,t=r,n=6){
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);
  if(l<1e-5)return;
  quat.setFromUnitVectors(up,v.set(dx,dy,dz).divideScalar(l));
  this.shape(tubeGeo(n,t/r),c,a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,r,l,r,quat)
 }
 cyl(c,x,y,z,rb,rt,h,n=10){this.shape(tubeGeo(n,rt/rb),c,x,y+h*.5,z,rb,h,rb)}
 done(parent,shadows=false,mat=staticMat){
  if(!this.idx.length)return null;let g=new T.BufferGeometry();
  for(let [name,d] of [['position',this.pos],['normal',this.norm],['color',this.col]])g.setAttribute(name,new T.Float32BufferAttribute(d,3));
  g.setIndex(this.idx);g.computeBoundingSphere();let m=mesh(parent,g,mat,0,0,0,shadows);m.userData.pooled=false;return m
 }
}
function canvas(w,h,f){
 let el=document.createElement('canvas');el.width=w;el.height=h;let ctx=el.getContext('2d');f(ctx,w,h);
 let t=new T.CanvasTexture(el);t.anisotropy=4;return t
}
function hash(a,b){let h=Math.imul(a,374761393)+Math.imul(b,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
function noise(x,y){
 let i=floor(x),j=floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
 return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v
}
const path=s=>6.1*(1-cos(s*.094))+10.5*(cos(s*.032)-1)+8*sin(.018*s);
const tangent=s=>.5734*sin(s*.094)-.336*sin(s*.032)+.144*cos(.018*s);
const branch=s=>path(s)+34+42*sin(s*.018+.03);
function road(x,s){return min(abs(x-path(s))/sqrt(1+tangent(s)**2),abs(x-branch(s))*.91+.54)}
// Building pads follow the terrain continuously as the streamed valley recycles.
const farms=[[29,75,4.23],[21,66,4.41],[43,71,4.19],[39,86,5.68],[-42,117,4.1],[-30,111,5.08],[-49,129,4.17]];
function natural(x,s){
 let base=2.8*(cos(s*.046)-1)-1.26*sin(.084*s)+4.6*sin(.017*s)+2.7*sin(.059*x+.018*s)-.14*x*exp(-x*x*.002);
 let d=road(x,s),amp=smooth(3,58,d);
 let folds=(noise(x*.02+5.1,s*.020+17.4)-.42)*13.4+(noise(x*.039+37.62,s*.031+3.72)-.48)*4.7;
 return base-2.48*sin(.047*s)*exp(-s*s*.00028)+(folds+4.4)*amp+sin(.15*x+.21*s)*.24*smooth(3,20,d)+smooth(20,55,d)*3.1
}
function yard(x,s){
 if(abs(x)>57)return false;
 const z=s-163*floor(s/163);
 for(let parcel of farms)if((x-parcel[0])**2+(z-parcel[1])**2<(parcel[2]+.61)**2)return true;
 return false
}
// Signed distance in metres shared by the lakes, wildlife, vegetation and tires.
// [east, north, east radius, north radius, surface height].
const basins=[
 [-7.8,26.4,19.7,23.7,-2.04],[24,94,23.4,29,.99],
 [27,179,32,29.5,-7.08],[-53,278,30,35,-5.95],[17,393,41,45,-2.8]
];
function channel(s){
 const q=s-508*floor((s+17)/508);
 return q<57?0:q<136?1:q<228?2:q<335?3:4
}
// A basin is level in world space. Its surface is recalculated for each
// repeat from the low point of both adjacent paths and cached per tile.
const heights=new Map();
function waterline(s){
 const tile=floor((s+17)/508),i=channel(s),id=tile*5+i;
 if(heights.has(id))return heights.get(id);
 const [cx,z,w,h,reference]=basins[i],S=tile*508+z;
 let low=Infinity;
 for(let a=S-h;a<=S+h;a+=1.75){
  const radius=w*sqrt(max(0,1-((a-S)/h)**2))+3.5;
  for(const X of [path(a),branch(a)])if(abs(X-cx)<radius)low=min(low,natural(X,a)-.44)
 }
 let y=!tile&&i<2?reference:min(low,natural(cx,S)-.73);
 if(!tile&&i===2)y=min(y,reference);
 if(heights.size>96)heights.delete(heights.keys().next().value);
 heights.set(id,y);return y
}
const pylonX=i=>-20+2.9*i*exp(-.21*i*i)-23*sat((abs(i)-1.15)*.36)-14*exp(-i*i*3.4);
function shore(x,s){
 if(x<-95||x>74)return -100;
 const q=s-508*floor((s+17)/508),i=q<57?0:q<136?1:q<228?2:q<335?3:4;
 const b=basins[i],z=q-b[1];
 if(abs(z)>b[3]+9||abs(x-b[0])>b[2]+13)return -100;
 const u=(x-b[0]+2.7*sin(z*.192)+1.13*sin(z*.347+i))/b[2],v=z/b[3];
 let d=(1-sqrt(u*u+v*v))*min(b[2],b[3])+.73*sin(x*.54+s*.24)+.33*sin(x*.71-s*.69);
 if(d<-7)return d;
 const clearance=road(x,s);
 if(clearance<23){
  const h=waterline(s),X=path(s),B=branch(s);
  const crest=natural(abs(x-X)<abs(x-B)?X:B,s);
  d=min(d,clearance-3.58-.29*sin(s*.63+x*.14)-max(0,crest-h-1.25)*1.19)
 }
 if(i===0&&abs(s)<56)d=min(d,path(s)-x-3.46);
 const p=s-163*floor(s/163);
 if(p>54&&p<142)for(const f of farms)
  if(abs(p-f[1])<f[2]+10&&abs(x-f[0])<f[2]+10)d=min(d,Math.hypot(x-f[0],p-f[1])-f[2]-3.5);
 const j=Math.round((s-33)/68),ds=s-33-j*68;
 if(abs(ds)<13)d=min(d,Math.hypot(x-pylonX(j),ds)-6.6);
 return d
}
function elevation(x,s){
 const y=groundHeight(x,s),d=shore(x,s);
 if(d<=-5.4)return y;
 const level=waterline(s);
 if(d>=0)return level-.92*(1-exp(-d*.47))-.13*d;
 const weight=(1-smooth(.2,5.4,-d))*smooth(2.28,3.27,road(x,s));
 return y+(level-.32*d-y)*weight
}
function groundHeight(x,s){
 const y=natural(x,s);
 if(abs(x)>61)return y;
 let a=163*floor(s/163),z=s-a;
 if(z<55||z>142)return y;
 for(const pad of farms){
  let dx=x-pad[0],dz=z-pad[1],r=pad[2];
  if(abs(dx)>r+3.55||abs(dz)>r+3.55)continue;
  let d=sqrt(dx*dx+dz*dz);
  if(d<r+3.55)return y+(natural(pad[0],a+pad[1])-y)*(1-smooth(r-.39,r+3.55,d))*smooth(2.4,6.1,road(x,s))
 }
 return y
}
function glade(x,s){
 if(x<-84||x>70)return false;
 const q=s-508*floor((s+17)/508);
 if(q>=2.65&&q<39&&shore(x,s)>-3.3&&x<path(s))return true;
 const j=s-127*floor((s+3)/127);
 if(j<2||j>28)return false;
 const dx=x-path(s);
 return dx>.7&&dx<8.2+.64*sin(s)&&j<=17.5+sin(x*1.7)
}
function meadow(x,s){
 if(glade(x,s))return -.55;
 let d=road(x,s);if(shore(x,s)>-1.76)return -.7;return (1-smooth(12,26,d))*.82+.82*noise(x*.045+2.31,s*.048+9.42)+.55*noise(x*.02+11.21,s*.013+4.3)-.66
}
const atmosphere=`
vec3 haze(vec3 col,float d){
 float farHaze=1.-exp(-pow(max(d-5.,0.)*.00321,1.66));
 farHaze=mix(farHaze,.974,smoothstep(407.,519.,d));
 vec3 mist=mix(vec3(.545,.655,.725),vec3(.735,.795,.835),smoothstep(153.,488.,d));
 return mix(col,mist,farHaze);
}
`;
const air='varying float range;\n'+atmosphere;
const gust=`
uniform float uTime;
uniform vec3 uFocus;
float gust(vec2 p){
 return sin(p.x*.74+p.y*.36-uTime*2.35)*.46+sin(p.y*1.57+p.x*1.59-uTime*3.21)*.25+.25*sin(p.x*3.1-p.y*.82-uTime*4.84);
}
`;
const shade=`float cloudShade(vec2 p,float t){return smoothstep(-.35,1.22,sin(p.x*.115+p.y*.043-t*.095)+sin(p.y*.19-p.x*.036+t*.17)*.6+sin(p.x*.21-p.y*.15)*.35);}`;

// Direction of the sun in the sky. Keep in step with the sky photo.
const sunGLSL='normalize(vec3(-.807,.9,-1.))';
// Look up the sky photograph in a direction. lod 0 = sharp, higher = blurrier.
const photoSky=`
vec3 skyPhoto(sampler2D photo,vec3 d,float lod){
 float e=asin(clamp(d.y,-1.,1.))*57.29578;
 return textureLod(photo,vec2(.5+atan(d.x,-d.z)/6.2831853,pow(clamp((e+4.)/94.,.052,.999),.8)),lod).rgb;
}
`;
// 1 = in sunlight, 0 = in shadow. Uses the same shadow map as the ground.
const sunlit=`
#include <packing>
uniform sampler2D sunMap;uniform mat4 sunMatrix;uniform float sunReady;
float sunlit(vec3 w,float away){
 if(sunReady<.5||away>29.)return 1.;
 vec3 q=(sunMatrix*vec4(w,1.)).xyz;
 float lit=.5*(step(q.z-.0011,unpackRGBAToDepth(texture2D(sunMap,q.xy)))+step(q.z-.0011,unpackRGBAToDepth(texture2D(sunMap,q.xy+vec2(.0011,.0007)))));
 return mix(lit,1.,smoothstep(22.,29.,away));
}
`;
const photo=(name,repeat=true)=>{
 const t=sceneryTexture(__photos[name]);
 if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
 return t
};
const skyTexture=photo('sky');skyTexture.wrapT=T.ClampToEdgeWrapping;skyTexture.anisotropy=1;
uniforms.skyTex={value:skyTexture};

 return {sunGLSL,photoSky,sunlit,photo,skyTexture,T,mesh,world,clock,uniforms,shade,canvas,rand,V,camera,hash,noise,TAU,PI,cos,sin,abs,max,min,sat,smooth,floor,road,path,tangent,elevation,meadow,air,sceneryTexture,yard,gust,group,Batch,pick,tint,focus,sqrt,atmosphere,clamp,wrap,damping,branch,hoop,ball,box,sceneryLoads,shore,pylonX,basins,channel,glade,waterline}
});
