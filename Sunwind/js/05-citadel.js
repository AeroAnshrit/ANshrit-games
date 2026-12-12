// Floating islands, their waterfalls, flags and birds.
Sunwind.part('__citadel',()=>{
'use strict';
const flags=[[0, 32.08044, -5.27, 1.84], [-5.51, 42.25708, 3.92, 3.67], [5.36, 35.48984, -5.7, 2.51], [-10.18, 27.704220000000003, -5.31, 1.67], [10.06, 22.191100000000002, 1.51, 1.35], [17.5, 25.650119999999998, -6.6, 1.82], [3.749, 20.86112, 9.227, 1.82]];
const {camera,T,V,world,group,mesh,Batch,rand,pick,tint,TAU,PI,sin,cos,floor,max,abs,clock,focus,smooth}=__core;
const {prop,geometry,atelier,thrift}=__assets;
const town=group(),falls=[],R=rand(314159),rnd=(a,b)=>a+R()*(b-a);
const azure=atelier('island');
azure.fog=false;
prop(town,'Highland',0,0,0,azure,false);
prop(town,'Citadel',0,0,0,azure,false);
for(let [x,y,z,r] of flags){
 let g=new T.PlaneGeometry(r,r*.377,5,2);g.translate(r*.5,-r*.26,0);
 let m=mesh(town,g,new T.MeshBasicMaterial({color:0xd83826,side:T.DoubleSide,fog:true}),x,y,z,false);m.userData.r=r;
}
for(let [x,y,z,w,h] of [[-16,.5,18,2.07,29],[-18.1,.19,17,.56,26],[14,.48,20,1.49,24],[15.58,.56,19,.44,20],[-7.27,.18,22,.57,17],[32,-2.5,5,.49,13]]){
 h*=1.24;let g=new T.PlaneGeometry(w*1.19,h,5,18);g.translate(0,-h*.5,0);
 let mat=new T.ShaderMaterial({uniforms:{uTime:clock,uFocus:focus,id:{value:10*R()},h:{value:h}},transparent:true,side:T.DoubleSide,depthWrite:false,
 vertexShader:`uniform float uTime,h,id; uniform vec3 uFocus; varying float mist; varying vec2 p;void main(){
 mist=1.-smoothstep(198.,454.,length(modelMatrix[3].xz-uFocus.xz));
 p=uv;float a=1.-uv.y;vec3 v=position;
 v.x=v.x*(1.+a*a*1.2)+a*a*(sin(uTime*.7+a*5.+id)*.47+1.84);v.z+=1.7*sqrt(a);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,
 fragmentShader:`uniform float uTime,id;varying float mist;varying vec2 p;void main(){
 float k=sin(p.x*28.+sin(p.y*9.+uTime*3.)+id)*.5+.5;
 float f=sin(p.y*39.+uTime*11.+k)*.5+.5;
 float spray=sin(p.x*93.+p.y*7.+sin(p.y*61.+uTime*14.)+id)*.5+.5;
 float edge=smoothstep(.0,.19,min(p.x,1.-p.x)+.062*f);
 float depth=smoothstep(.02,.76,p.y);
 vec3 c=mix(vec3(.267,.682,.839),vec3(1.),.33*k+.14*f+.23+.29*spray);
 gl_FragColor=vec4(c,mist*depth*edge*(.41+.51*k+.32*f));}`});
 falls.push(mesh(town,g,mat,x,y,z,false))
}
const flock=group(town), gulls=[];
const swallow=geometry('Swallow'),bird=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
for(let i=0;i<18;i++){
 let o=mesh(flock,swallow.clone(),bird,0,0,0,false);
 o.userData.size=rnd(.335,.824);o.scale.setScalar(o.userData.size);
 gulls.push(o)
}
const fabric=town.children.filter(o=>o.userData.r);town.scale.y=.915;
// Keep adjacent anchors live at the same time. Objects share geometry, materials,
// rippling pennants and wing deformation across the entire horizon.
const islands=Array.from({length:9},(_,i)=>{
 const island=i?town.clone(true):town;
 if(i)world.add(island);
 const heart=new T.Vector3(),far=view=>view!==camera||island.getWorldPosition(heart).distanceTo(view.position)>190;
 island.traverse(o=>{o.layers.enable(1);if(o.name==='Highland'||o.name==='Citadel')thrift(o,o.name,far)});
 const banners=island.children.filter(o=>o.userData.r),birds=island.children.at(-1);
 return {island,banners,birds}
});
function citadel(x,s,t){
 const ix=floor((x-14)/508+.5),iz=floor((s-184)/508+.5);
 let k=0;
 for(let a=ix-1;a<=ix+1;a++)for(let b=iz-1;b<=iz+1;b++){
  const {island}=islands[k++];
  const cx=14+a*508,cs=184+b*508;
  island.position.set(cx+sin(t*.043)*2,41+sin(t*.29)*.42,-cs);
  island.rotation.y=sin(t*.027)*.09+.13;
  island.visible=Math.hypot(x-island.position.x,s-cs)<520
 }
 for(let o of fabric){
 let a=o.geometry.attributes.position;
 for(let j=0;j<a.count;j++){
 let u=(j%6)/5;a.setZ(j,sin(u*6-t*4.2+o.position.x)*.22*u);
 a.setY(j,(-.13-floor(j/6)*.17+(.08*sin(u*6-t*3)+.04)*u)*o.userData.r)
 }a.needsUpdate=true
 }
 for(let [i,o] of gulls.entries()){
 let a=t*.084+i*.023+(i%5)*.04,z=i<10?76:111;
 o.position.set(-40+sin(a)*22-i*.89,-13+i*.39+sin(i*5.86+t*.47)*1.84,z*.72+i+cos(a)*13);
 let p=o.geometry.attributes.position,rest=swallow.attributes.position;
 let beat=sin(t*5.3+i)*(.24+.28*sin(t*.94+i));
 for(let k=0;k<p.count;k++){
  const x=rest.getX(k),reach=max(0.,abs(x)-.109);
  p.setY(k,rest.getY(k)+beat*reach+.115*sin(t*5.3+i-reach)*reach);
  p.setX(k,x*(1.-.22*beat*beat*reach))
 }
 p.needsUpdate=true;
 o.rotation.y=-1.34+.68*sin(a);o.rotation.z=.24*sin(a*6+i)
 }

 for(const {island,banners,birds} of islands){
  if(!island.visible)continue;
  const d=Math.hypot(x-island.position.x,s+island.position.z);
  const shrink=1-smooth(350,479,d);
  for(let o of banners){o.visible=shrink>0;o.scale.setScalar(shrink)}
  birds.visible=shrink>0;
  if(birds.visible)for(let i=0;i<gulls.length;i++){
   let copy=birds.children[i],original=gulls[i];
   copy.position.copy(original.position);copy.rotation.copy(original.rotation);
   copy.scale.setScalar(original.userData.size*shrink)
  }
 }
}

 return {citadel}
});
