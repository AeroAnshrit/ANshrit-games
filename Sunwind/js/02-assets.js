// Unpacks the 3D models and builds the materials they use.
Sunwind.part('__assets',async()=>{
'use strict';
const {T,mesh,world,clock,uniforms,shade,canvas,rand,photoSky,sunGLSL}=__core;
const {catalog,package64}=__vault;
// Decompress evaluated Blender meshes locally; nothing is fetched from a server.
const compressed=atob(package64);
const bytes=new Uint8Array(compressed.length);
for(let i=0;i<bytes.length;i++)bytes[i]=compressed.charCodeAt(i);
const pack=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
// Low-detail triangle lists that share the vertices of the full models.
const unzip=async text=>new Response(new Blob([Uint8Array.from(atob(text),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const lodPack=await unzip(__lods.data),lodCache={};
function lod(name,label='low'){
 const key=name+label,entry=__lods.dir[name]?.[label];if(!entry)return null;
 const [bytes,count,offset]=entry;
 return lodCache[key]??=new T.BufferAttribute(new (bytes===2?Uint16Array:Uint32Array)(lodPack,offset,count),1)
}
// Draw the shadow of an object from its low-detail model. When far(camera) is
// true, the object itself uses the low-detail model as well.
function thrift(o,name,far){
 const g=o.geometry,full=g.index,low=lod(name);
 o.onBeforeShadow=()=>{o.userData.kept=g.index;g.index=low};o.onAfterShadow=()=>{g.index=o.userData.kept};
 if(far){o.onBeforeRender=(r,s,view)=>{g.index=far(view)?low:full};o.onAfterRender=()=>{g.index=full}}
 return o
}
const cache={};
const srgb=Array.from({length:256},(_,x)=>x>10?((x/255+.055)/1.055)**2.4:x/3294.6);
function geometry(name){
 if(cache[name])return cache[name];
 const [[low,range],nv,ni,offset,ids,skin,blink]=catalog[name],g=new T.BufferGeometry();
 const b=new DataView(pack,offset);
 let P=new Float32Array(nv*3),N=new Int8Array(nv*3),C=new Float32Array(nv*3),S=new Uint8Array(nv*3),tex=new Float32Array(nv*2);
 for(let i=0;i<nv;i++){
  let k=i*16;
  for(let j=0;j<3;j++){
   P[i*3+j]=low[j]+range[j]*b.getUint16(k+j*2,true)/65535;
   N[i*3+j]=b.getInt8(k+6+j);
   C[i*3+j]=srgb[b.getUint8(k+9+j)]*(b.getUint8(k+15)/255)**1.65;
   S[i*3+j]=b.getUint8(k+12+j);
  }
  if(ids){tex[i*2]=ids[i]%37/36;tex[i*2+1]=1-Math.floor(ids[i]/37)/42}
 }
 const index=nv<65535?new Uint16Array(ni):new Uint32Array(ni);
 for(let j=0;j<ni;j++)index[j]=nv<65535?b.getUint16(nv*16+j*2,true):b.getUint32(nv*16+j*4,true);
 g.setIndex(new T.BufferAttribute(index,1));
 g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3,true));
 g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('finish',new T.BufferAttribute(S,3,true));
 if(ids)g.setAttribute('uv',new T.BufferAttribute(tex,2));
 if(skin){
  let off=nv*16+ni*(nv<65535?2:4),joints=new Uint8Array(nv*4),weights=new Float32Array(nv*4);
  for(let j=0;j<nv;j++,off+=8)for(let i=0;i<4;i++){
   joints[4*j+i]=b.getUint8(off+i);weights[4*j+i]=b.getUint8(off+4+i)/255
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  if(blink){
   const curve=new Float32Array(nv*3);
   for(let i=0;i<curve.length;i++)curve[i]=b.getInt16(off+i*2,true)*1e-6;
   g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(curve,3)];
   g.morphAttributes.position[0].name='Blink'
  }
 }
 g.computeBoundingSphere();g.name=name;
 return cache[name]=g
}
const patina=canvas(512,512,(c,w,h)=>{
 const R=rand(9055),data=c.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 let k=(j*w+i)*4;data.data[k]=R()*255;data.data[k+1]=91+R()*65+30*Math.sin(i*1.571)+27*Math.cos(j*1.571);
 data.data[k+2]=127+52*Math.cos((i+.9*Math.sin(.24544*j))*1.5708)+R()*59;data.data[k+3]=255
 }c.putImageData(data,0,0)
});
patina.wrapS=patina.wrapT=T.RepeatWrapping;
function atelier(kind='normal'){
 const distant=kind==='island', nature=kind==='living';
 let m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1,metalness:1});
 m.customProgramCacheKey=()=>kind;
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms,{uPatina:{value:patina}});
  s.vertexShader=`attribute vec3 finish;varying vec3 vFinish,vSpace,vWorld;uniform float uTime; ${distant?'uniform vec3 uFocus;varying float anchorDistance;':''}\n`+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vFinish=finish;vSpace=position;
   ${distant?'anchorDistance=length(modelMatrix[3].xz-uFocus.xz);':''}
   ${kind==='trees'?`
   vec3 foot=instanceMatrix[3].xyz;
   float flex=smoothstep(1.48,9.5,position.y);
   transformed.x+=flex*(.19*sin(foot.x*.53+foot.z*.32-uTime*1.62)+.039*sin(position.z*4.7+position.x*5.-uTime*3.8));
   transformed.y+=flex*.028*sin(position.x*3.3+position.z*1.66-uTime*3.);
   `:''}
   ${nature?`
   vec3 origin=instanceMatrix[3].xyz;
   float phase=origin.x*.74+origin.z*.36+position.y*.26;
   float push=.052*sin(phase-uTime*2.35)+.032*sin(origin.z*1.57+origin.x*1.59-uTime*3.21);
   transformed.x+=push*position.y*position.y;
   transformed.z+=.024*sin(phase*2.+uTime*2.1)*position.y;
   `:''}
   vec4 placed=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    placed=instanceMatrix*placed;
   #endif
   vWorld=(modelMatrix*placed).xyz;
  `).replace('#include <skinning_vertex>',`
   #include <skinning_vertex>
   #ifdef USE_SKINNING
    vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
   #endif
  `);
  s.fragmentShader=`uniform sampler2D uPatina;varying vec3 vFinish,vSpace,vWorld; uniform float uTime; ${distant?'varying float anchorDistance;':''} ${shade} uniform sampler2D skyTex;${photoSky}\n`+s.fragmentShader
  .replace('#include <roughnessmap_fragment>',`
   vec2 q=vec2(vSpace.x+vSpace.z*.69,vSpace.y-vSpace.z*.716);
   vec3 grit=texture2D(uPatina,q*(.06+vFinish.z*1.55)).rgb-.5;
   float grain=(grit.x*.31+grit.y*.36+grit.z*.14)*smoothstep(.001,.31,vFinish.z);
   float roughnessFactor=clamp(vFinish.x+.44*grain,.1,1.);
   diffuseColor.rgb*=1.+grain;
   ${kind==='garment'?`
    float skin=smoothstep(.018,.14,diffuseColor.r-diffuseColor.b)*(1.-smoothstep(.001,.025,vFinish.z))*(1.-vFinish.y);
    float neck=1.-smoothstep(.31,.46,abs(vSpace.z));
    vec2 threadDir=vec2(q.x+.35*q.y,q.y-.35*q.x)*1.73;
    vec2 threads=texture2D(uPatina,threadDir).gb-.5;
    diffuseColor.rgb*=1.+(.37*threads.x+.126*threads.y)*vFinish.z;
    diffuseColor.rgb*=1.-.098*neck*(1.-smoothstep(1.482,1.589,vSpace.y))*skin;
   `:''}
  `).replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.y;')
  .replace('#include <opaque_fragment>',`
   vec3 wc=normalize(inverseTransformDirection(normal,viewMatrix));
   vec3 view=normalize(cameraPosition-vWorld);
   vec3 R=reflect(-view,wc);
   float rim=pow(clamp(1.-abs(dot(wc,view)),0.,1.),3.);
   float edge=clamp(dot(wc,normalize(vec3(-.78,.47,-.61)))*.75+.31,0.,1.);
   vec3 env=vec3(0.);
   if(metalnessFactor>.05){
    // Metal parts mirror the real sky photo above and the dirt road below.
    vec3 above=pow(skyPhoto(skyTex,R,1.+roughnessFactor*6.),vec3(2.2))*1.35;
    env=mix(vec3(.155,.112,.063),above,smoothstep(-.09,.07,R.y));
    env+=vec3(1.,.86,.66)*5.*pow(max(0.,dot(R,${sunGLSL})),mix(190.,14.,roughnessFactor));
   }
   outgoingLight+=env*(.49*diffuseColor.rgb+.036)*metalnessFactor;
   outgoingLight+=rim*edge*vec3(.225,.132,.065)*(.36+.59*roughnessFactor);
   ${kind==='garment'?`
    float wrapSkin=.58+.42*max(0.,dot(wc,normalize(vec3(.2,.07,-1.))));
    outgoingLight+=skin*wrapSkin*(.215*diffuseColor.rgb+vec3(.011,.002,.001));
    outgoingLight+=vec3(.059,.024,.01)*skin*rim;
   `:''}
   outgoingLight*=.88+.21*smoothstep(-.6,.74,wc.y);
   ${kind==='trees'?`
    outgoingLight*=vec3(1.04,1.12,.78)*(.74+.54*smoothstep(2.,10.,vSpace.y));
    outgoingLight+=vec3(.067,.065,.004)*smoothstep(4.,11.,vSpace.y);
   `:''}
   ${distant?`
    float k=1.+.055*sin(vSpace.y*6.+vSpace.x*.51+vSpace.z*1.11)*sin(vSpace.x*5.-vSpace.z*1.66);
    outgoingLight*=k*mix(.79,1.26,smoothstep(-14.,6.,vSpace.y));`:''}
   ${nature?`
    float c=smoothstep(.1,.88,vSpace.y);outgoingLight*=.45+.6*c;
    outgoingLight+=diffuseColor.rgb*(.17*edge+.39*max(0.,-dot(wc,normalize(vec3(-.65,.65,-.63)))));
    outgoingLight*=1.-.272*cloudShade(vWorld.xz,uTime);
   `:''}
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',distant?`
   float dist=length(vViewPosition);
   float fade=smoothstep(394.,519.,anchorDistance);
   if(fade>0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<fade)discard;
   float amt=.043+.23*smoothstep(28.,245.,dist)+.63*smoothstep(231.,507.,dist);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.735,.795,.835),amt);
  `:'#include <fog_fragment>')
 };
 return m
}
const enamel=atelier();
function prop(parent,name,x=0,y=0,z=0,m=enamel,shadows=true){
 const o=mesh(parent,geometry(name),m,x,y,z,shadows);o.name=name;return o
}

 return {geometry,prop,atelier,enamel,lod,thrift,unzip}
});
