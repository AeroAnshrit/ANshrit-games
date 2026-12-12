// The bicycle and rider, and how they animate.
Sunwind.part('__rider',()=>{
'use strict';
const {T,V,group,mesh,canvas,PI,TAU,cos,sin,abs,max,sqrt,sat,rand}=__core;
const {prop,geometry,atelier,thrift}=__assets;
const {rigdata,catalog}=__vault;
const bike=group();
const frame=prop(bike,'Tourer'),fork=group(bike,0,0,-.562),steering=prop(fork,'Steering');
const rear=prop(bike,'Wheel',0,.355,.548),front=prop(fork,'Wheel',0,.355,0),turn=prop(bike,'Crank',0,.351,.066);
// Same joint origins, parent order, weight indices and lengths as the Blender rig.
const bones={},bind={},parents={},targets={},rotations={},down=V(0,-1,0),vertical=V(0,1,0),forward=V(0,0,1),lateral=V(1,0,0);
const Q=()=>new T.Quaternion(),axis=(ax,a)=>Q().setFromAxisAngle(ax,a);
for(const [n,parent,loc] of rigdata){
 const bone=bones[n]=new T.Bone();bone.name=n;parents[n]=parent;
 bind[n]=V(...loc);bone.position.copy(bind[n]);
 if(parent)bone.position.sub(bind[parent]);
 (parent?bones[parent]:bike).add(bone)
}
bike.updateMatrixWorld(true);
const skeleton=new T.Skeleton(Object.values(bones)),fabric=atelier('garment');
let face;
for(const name of Object.keys(catalog)){
 if(!catalog[name][5])continue;
 const skin=new T.SkinnedMesh(geometry(name),fabric);
 skin.name=name;skin.frustumCulled=false;skin.castShadow=skin.receiveShadow=true;
 bike.add(skin);skin.bind(skeleton,new T.Matrix4());if(name==='Portrait'){face=skin;thrift(skin,name)}
}
function point(n){
 const p=parents[n];
 return bind[n].clone().sub(bind[p]).applyQuaternion(rotations[p]).add(targets[p]);
}
function pose(n,p,q){
 const parent=parents[n],bone=bones[n];targets[n]=p;rotations[n]=q;
 bone.position.copy(p);bone.quaternion.copy(q);
 if(parent){
  let inv=rotations[parent].clone().invert();
  bone.position.sub(targets[parent]).applyQuaternion(inv);bone.quaternion.premultiply(inv)
 }
}
function bend(p,r,h,l1,l2){
 const z=r.clone().sub(p),l=z.length(),d=z.normalize(),a=(l1*l1-l2*l2+l*l)/(2*l);
 h.addScaledVector(d,-h.dot(d)).normalize();
 return p.clone().addScaledVector(d,a).addScaledVector(h,sqrt(max(0,l1*l1-a*a)))
}
function aim(a,b){return Q().setFromUnitVectors(down,b.clone().sub(a).normalize())}
function ride(a,t,steer,bob,roll,look){
 pose('Pelvis',bind.Pelvis.clone().add(V(0,bob,0)),axis(forward,.24*roll));
 pose('Spine',point('Spine'),axis(forward,roll*.65));
 pose('Chest',point('Chest'),axis(forward,roll));
 pose('Neck',point('Neck'),axis(vertical,look*.51));
 pose('Head',point('Head'),axis(vertical,look).multiply(axis(lateral,-.031+.016*sin(2*a)+.019*sin(t*1.4))).multiply(axis(forward,-.07*steer)));
 if(face.morphTargetInfluences){
  let c=t%8.76,blink=Math.min(abs(c-1.92),abs(c-5.48),abs(c-5.79));
  face.morphTargetInfluences[0]=.5+.5*cos(PI*sat(blink/.104))
 }
 for(const j of [-1,1]){
  const d=j===1?'.R':'.L',H=point('Thigh'+d),q=axis(lateral,.033+.101*j*sin(a));
  const F=V(j*.156,.351+j*.167*cos(a),.066+j*.167*sin(a)).add(V(0,.114,.054).applyQuaternion(q));
  const K=bend(H,F,V(j*.047,0,-1),.417,.416),thigh=aim(H,K),shin=aim(K,F);
  pose('Thigh'+d,H,thigh);pose('Knee'+d,K,thigh.clone().slerp(shin,.5));pose('Shin'+d,K,shin);pose('Foot'+d,F,q);
  const A=point('Upper'+d),G=V(j*.312,1.092,.116).applyQuaternion(fork.quaternion).add(fork.position);
  const E=bend(A,G,V(j*.24,-1,.85),.306,.283);
  pose('Upper'+d,A,aim(A,E));pose('Fore'+d,E,aim(E,G));pose('Hand'+d,G,fork.quaternion.clone())
 }
}
const pattern=canvas(1024,1200,(c,w,h)=>{
 let R=rand(543);
 let dye=c.createLinearGradient(0,0,0,h);dye.addColorStop(0,'#770f20');dye.addColorStop(.52,'#ba1323');dye.addColorStop(1,'#8e0c1e');c.fillStyle=dye;c.fillRect(0,0,w,h);
 for(let i=0;i<w;i+=2){c.fillStyle=R()>.5?'#ff966115':'#1a000020';c.fillRect(i,0,1,h)}
 for(let i=0;i<h;i+=2){c.fillStyle=R()>.5?'#ffab6e12':'#1c000016';c.fillRect(0,i,w,1)}
 c.strokeStyle='#f8bc4b';c.lineWidth=8;c.strokeRect(19,-18,w-38,h-1);c.lineWidth=3;c.strokeRect(33,-19,w-66,h-15);
 c.setLineDash([4,4]);c.lineWidth=2;c.strokeRect(10,-18,w-20,h+8);c.setLineDash([]);
 c.translate(w/2,h*.58);c.fillStyle='#ffdb79';c.strokeStyle='#ffbd51';c.lineWidth=4;
 for(let r of [52,63,113]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
 c.beginPath();c.arc(0,0,28,0,TAU);c.fill();
 for(let j=0;j<16;j++){
 c.rotate(PI/8);c.beginPath();c.moveTo(0,-65);c.quadraticCurveTo(16,-76,0,j%4?-103:-151);c.quadraticCurveTo(-14,-76,0,-65);c.fill();
 c.beginPath();c.arc(0,-123,3,0,TAU);c.fill()
 }
});
pattern.colorSpace=T.SRGBColorSpace;
const cloth=geometry('Mantle').clone(),uv=cloth.attributes.uv;
cloth.deleteAttribute('normal');cloth.computeVertexNormals();
const clothMat=new T.MeshPhysicalMaterial({map:pattern,roughness:.74,side:T.DoubleSide,sheen:.42,sheenColor:0xfa8e78,sheenRoughness:.59,emissive:0x280105});
const mantle=mesh(bike,cloth,clothMat);mantle.frustumCulled=false;
const rest=cloth.attributes.position.clone();
function tailor(time,sp,bend,bob,roll){
 const p=cloth.attributes.position;
 for(let i=0;i<p.count;i++){
  let u=uv.getX(i)*2-1,t=1-uv.getY(i);
  let wave=(4.8+sp)*t-time*4.4+sin(time*1.17)*.43+u*.77;
  let noise=sin(wave)*.067+cos(wave*1.84-u)*.04+sin(wave*2.4+.49)*.01;
  let x=rest.getX(i)+.061*sin(wave)*t+.313*bend*t*t-.054*sp*t-.39*roll;
  let y=rest.getY(i)+t*(.276*sp-.054)+bob+noise*t**1.6+.031*t*sin(6*u+wave)+.013*sin(11*u+wave*2.2)*t+.025*t**5*sin(6*u+2*time);
  let z=rest.getZ(i)+.094*sp*t+.027*sin(wave*1.36)*t-.016*sin(2*wave)*u*t+.023*(1-u*u)*t;
  p.setXYZ(i,x,y,z)
 }
 p.needsUpdate=true;cloth.computeVertexNormals()
}
function animateRider(t,v,dist,phase,steer,lean){
 let sp=sat(abs(v)/9),dy=.009*sin(phase*2)*sp+.004*sin(t*2.52);
 rear.rotation.x=front.rotation.x=-dist/.355;turn.rotation.x=phase;fork.rotation.y=-steer*.29;
 let roll=.031*sin(phase)*sp+lean*.093;
 ride(phase,t,steer,dy,roll,-steer*.39+.082*sin(t*.717)+.03*sin(phase)*sp);
 tailor(t,sp,lean,dy,roll)
}

 return {bike,animateRider}
});
