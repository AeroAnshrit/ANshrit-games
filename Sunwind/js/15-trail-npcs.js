// Sera, Inez and Amara: three adult travelers who blink, smile, look at you and wave as you ride past.
Sunwind.part('__trailNPCs',async()=>{
'use strict';
const {T,group,uniforms,elevation,path,wrap,damping,sin,cos,smooth,atmosphere,sunlit,sunGLSL}=__core;
const {unzip}=__assets;
// s = position along the trail, offset = metres right (+) or left (-) of its centre.
const travelers=[
 {name:'Sera', s:7, offset:2.55, height:1.03,hair:['#1d1420','#5a3c50']},
 {name:'Inez', s:16,offset:-2.58,height:1,   hair:['#7d2c14','#ee8a48']},
 {name:'Amara',s:30,offset:2.8,  height:1.05,hair:['#141018','#46345a']}
];
const HEAD=.93; // head size compared with the body
const {dir,img,data}=__travelers,pack=await unzip(data);
const picture=url=>new Promise((yes,no)=>{const i=new Image();i.onload=()=>{const t=new T.Texture(i);t.flipY=false;t.colorSpace=T.NoColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;yes(t)};i.onerror=no;i.src=url});
const hairPicture=await picture(img.hair);

// ---- Anime shading: two soft tones, a warm rim of sunlight, a shine band on hair ----
const ink={value:.0013};
function look(kind,{map,outline,mood,hair}={}){
 const face=kind==='face',strands=kind==='hair';
 return new T.ShaderMaterial({side:outline?T.BackSide:strands?T.DoubleSide:T.FrontSide,
  uniforms:{...uniforms,ink,map:{value:map||null},mood:mood||{value:new T.Vector3()},low:{value:new T.Color().setStyle(hair?.[0]||'#000',T.LinearSRGBColorSpace)},high:{value:new T.Color().setStyle(hair?.[1]||'#fff',T.LinearSRGBColorSpace)}},
  vertexShader:`
  #include <common>
  #include <skinning_pars_vertex>
  uniform float uTime,ink;uniform vec3 mood;
  ${face?'attribute vec3 m0,m1,m2,m3;':''}
  varying vec3 N,at,local;varying vec2 st;
  void main(){
   vec3 transformed=position,objectNormal=normal;st=uv;local=position;
   ${face?`transformed+=(m0*mood.x+m1*mood.y+m2*mood.z+m3*.75*(1.-mood.z))*.05;
   // Rounder normals keep painted faces clean of odd shadows.
   objectNormal=normalize(mix(normal,normalize(position-vec3(0.,.07,-.03)),.75*smoothstep(-.03,.01,position.y)));`:''}
   ${strands?`float loose=smoothstep(.0,-.4,position.y);
   transformed.x+=loose*.030*sin(uTime*1.7+position.y*6.);transformed.z+=loose*.018*sin(uTime*2.3+position.y*5.);`:''}
   #include <skinbase_vertex>
   #include <skinnormal_vertex>
   #include <skinning_vertex>
   vec4 w=modelMatrix*vec4(transformed,1.);N=normalize(mat3(modelMatrix)*objectNormal);
   ${outline?'w.xyz+=N*ink*clamp(distance(cameraPosition,w.xyz)*.45,.6,3.);':''}
   at=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
  }`,
  fragmentShader:`
  ${atmosphere}${outline?'':sunlit}
  uniform vec3 uFocus,low,high;uniform sampler2D map;
  varying vec3 N,at,local;varying vec2 st;
  void main(){
   vec4 paint=texture2D(map,st);vec3 c=paint.rgb;
   ${strands?'float shade0=c.r;c=mix(low,high,smoothstep(.05,1.,shade0)*.75);':''}
   ${outline?`gl_FragColor=vec4(haze(c*c*.30+vec3(.03,.012,.025),distance(cameraPosition,at)),1.);`:`
   ${face?'if(paint.a<.02)discard;':''}
   vec3 eye=cameraPosition-at;float range=length(eye);eye/=range;
   vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
   vec3 sun=${sunGLSL};
   // The key light leans toward the viewer, so faces stay clear even against the sun.
   vec3 key=normalize(sun*.55+normalize(vec3(eye.x,.0,eye.z))*.75+vec3(.28,.55,.0));
   float d=dot(n,key);
   ${face?'d+=.16-.9*smoothstep(-.012,-.030,local.y);':''}
   float tone=smoothstep(${face?'.02,.14':'.14,.36'},d);
   vec3 dim=c*${face?'vec3(.84,.70,.71)':'vec3(.60,.54,.68)'};
   vec3 col=mix(dim,c*vec3(1.08,1.05,1.),tone);
   ${strands?`float up=dot(n,normalize(vec3(0.,1.,0.)+eye*.55));
   float band=smoothstep(.13,.02,abs(up-.80+(shade0-.5)*.14));
   col+=band*(high*.75+vec3(.12,.10,.11))*(.35+.65*shade0)*step(.0,local.y);`:''}
   float rim=pow(1.-max(0.,dot(n,eye)),3.)*smoothstep(-.15,.5,dot(n,sun));
   float lit=sunlit(at+n*.06,distance(at.xz,uFocus.xz));
   col+=vec3(1.,.82,.55)*rim*(.12+.45*lit)*(.35+c)${face?'*.5':''};
   col*=mix(vec3(.84,.87,.94),vec3(1.),.45+.55*lit);
   gl_FragColor=vec4(haze(col,range),${face?'paint.a':'1.'});`}
  }`})
}

function shape(who,part){
 const e=dir[who][part],n=e.n,P=new Uint16Array(pack,e.p,n*4),pos=new Float32Array(n*3);
 for(let k=0;k<n;k++)for(let a=0;a<3;a++)pos[k*3+a]=e.lo[a]+P[k*4+a]/65535*e.s[a];
 const g=new T.BufferGeometry();g.name=who+' '+part;
 const put=(name,array,size,unit)=>g.setAttribute(name,new T.BufferAttribute(array,size,unit));
 put('position',pos,3);
 const N=new Int8Array(pack,e.nr,n*4),nor=new Float32Array(n*3);for(let k=0;k<n;k++)for(let a=0;a<3;a++)nor[k*3+a]=N[k*4+a]/127;
 put('normal',nor,3);put('uv',new Uint16Array(pack,e.uv,n*2),2,true);
 if(e.j!==undefined){put('skinIndex',new Uint8Array(pack,e.j,n*4),4);put('skinWeight',new Uint8Array(pack,e.w,n*4),4,true)}
 e.m?.forEach((o,k)=>put('m'+k,new Int16Array(pack,o,n*4),4,true));
 g.setIndex(new T.BufferAttribute(new Uint16Array(pack,e.ix,e.i),1));
 if(part==='face'){g.addGroup(0,e.split,0);g.addGroup(e.split,e.i-e.split,1)} // skin first, then painted eyes and brows
 g.computeBoundingSphere();return g
}

const PARENT=[-1,0,1,2,1,4,5,1,7,8]; // body, chest, neck, head, left arm (3), right arm (3)
const Z=new T.Vector3(0,0,1),X=new T.Vector3(1,0,0),pose=new T.Euler(),turnTo=new T.Quaternion(),twist=new T.Quaternion();

async function createTraveler(person){
 const {name,s,offset,height,hair}=person,x=path(s)+offset,side=Math.sign(offset),J=dir[name].joints;
 const [cloth,skin]=await Promise.all([picture(img[name]),picture(img[name+'Face'])]);
 const actor=group(undefined,x,elevation(x,s)+.012,-s);actor.name=name;actor.scale.setScalar(height);
 const restingYaw=Math.atan2(-offset,2);actor.rotation.y=restingYaw;
 const bones=J.map(()=>new T.Bone());
 J.forEach((p,i)=>{const q=PARENT[i]<0?[0,0,0]:J[PARENT[i]];bones[i].position.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]);if(i)bones[PARENT[i]].add(bones[i])});
 const skeleton=new T.Skeleton(bones,J.map(p=>new T.Matrix4().makeTranslation(-p[0],-p[1],-p[2])));
 const lines=[],mood={value:new T.Vector3()};
 const body=shape(name,'body'),reach=new T.Sphere(new T.Vector3(0,.95,0),1.25);
 actor.add(bones[0]);
 for(const m of [look('cloth',{map:cloth}),look('cloth',{map:cloth,outline:true})]){
  const o=new T.SkinnedMesh(body,m);o.bind(skeleton,new T.Matrix4());o.boundingSphere=reach;o.name=name;
  if(m.side===T.BackSide)lines.push(o);else o.castShadow=true;actor.add(o)}
 const head=bones[3],crown=group(head);crown.scale.setScalar(HEAD);
 const paint=look('face',{map:skin,mood}),eyes=look('face',{map:skin,mood});eyes.transparent=true;eyes.depthWrite=false;eyes.polygonOffset=true;eyes.polygonOffsetFactor=-1;
 crown.add(new T.Mesh(shape(name,'face'),[paint,eyes]));
 const locks=shape(name,'hair'),top=new T.Mesh(locks,look('hair',{map:hairPicture,hair})),edge=new T.Mesh(locks,look('hair',{map:hairPicture,hair,outline:true}));
 top.castShadow=true;lines.push(edge);crown.add(top,edge);
 const waveSide=-side,phase=s*1.7;let greeting=0;
 return (riderX,riderS,time,dt)=>{
  const dx=riderX-x,ds=riderS-s;
  actor.visible=Math.abs(ds)<75&&Math.abs(dx)<48;if(!actor.visible)return;
  const distance=Math.hypot(dx,ds);
  for(const o of lines)o.visible=distance<18;
  greeting=damping(greeting,distance<8?1:0,5,dt);
  // Breathing and a slow look around; the head follows the rider when close.
  const chest=bones[1],neck=bones[2],breath=sin(time*1.5+s);
  chest.rotation.set(.012*breath,.03*sin(time*.5+s),.012*sin(time*.45+s));chest.scale.setScalar(1+.004*breath);
  const turn=Math.max(-1,Math.min(1,wrap(Math.atan2(dx,-ds)-restingYaw)))*greeting+.10*sin(time*.6+s)*(1-greeting);
  neck.rotation.y=turn*.35;head.rotation.set(.03*sin(time*1.1+s)+.02,turn*.6,.03*cos(time*.8+s)+greeting*.07*side);
  // Blink every few seconds; smile with the eyes now and then while greeting.
  const beat=(time+phase)%4.3,blink=beat<.18?sin(beat/.18*Math.PI):0,joy=greeting*smooth(1.1,1.35,beat)*(1-smooth(2.7,2.95,beat));
  mood.value.set(blink*(1-joy),joy,joy*.62);
  for(const j of [1,-1]){
   const k=j>0?4:7,wave=j===waveSide?smooth(0,1,greeting):0,beatWave=sin(time*6.5)*wave;
   // Bones rest in a T-pose, so first hang the arm down and then pose it.
   pose.set(.03*sin(time*1.4+s+j)-wave*.30+.04,0,j*(.17+wave*.62));
   bones[k].quaternion.setFromEuler(pose).multiply(turnTo.setFromAxisAngle(Z,-j*Math.PI/2));
   pose.set(-.22*(1-wave),0,j*(.02+wave*2.05)+beatWave*.20);
   bones[k+1].quaternion.setFromAxisAngle(Z,j*Math.PI/2).multiply(twist.setFromEuler(pose)).multiply(turnTo.setFromAxisAngle(Z,-j*Math.PI/2)).multiply(twist.setFromAxisAngle(X,-wave*.75));
   bones[k+2].quaternion.setFromAxisAngle(X,-wave*.75).multiply(twist.setFromAxisAngle(Z,beatWave*.18))
  }
 }
}

const update=await Promise.all(travelers.map(createTraveler));
return (x,s,time,dt)=>{for(const traveler of update)traveler(x,s,time,dt)};
});
