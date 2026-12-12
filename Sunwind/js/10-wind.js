// Petals, dust, collectable charms, sounds and music.
Sunwind.part('__wind',()=>{
'use strict';
const {T,V,world,group,mesh,hoop,ball,box,canvas,rand,pick,PI,TAU,sin,cos,max,min,floor,abs,clamp,path,branch,elevation,clock,shore}=__core;
const {rider:r}=__ride;
const {prop,geometry,enamel}=__assets;
const R=rand(8782),N=242,petals=new T.InstancedMesh(geometry("Ray"),new T.MeshBasicMaterial({side:T.DoubleSide}),N);
petals.frustumCulled=false;world.add(petals);
const o=new T.Object3D(),motion=[];
for(let i=0;i<N;i++){
 let col=pick(R,[0xffe043,0xffbc2e,0xffee7c,0xfff8c9,0xfffcd9]);
 petals.setColorAt(i,new T.Color(col));motion.push([R()*40,R()*9,R()*40,R()*TAU,R()*.031+.008])
}
const powder=canvas(128,128,c=>{
 const dustRand=rand(3329);
 for(let j=0;j<49;j++){
  let t=dustRand()*TAU,r=dustRand()*39,d=10+dustRand()*21;
  let x=64+cos(t)*r,y=64+sin(t)*r;
  let g=c.createRadialGradient(x,y,0,x,y,d);g.addColorStop(0,'#ffe2a87a');g.addColorStop(1,'#fdd9a100');
  c.fillStyle=g;c.fillRect(0,0,128,128)
 }
});
let dust=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:powder,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.32}),28);
world.add(dust);dust.frustumCulled=false;
let puffs=Array.from({length:28},()=>[0,0,0,0]);
// Gravel catches small highlights along the worn shoulders.
const gravel=new T.InstancedMesh(geometry("Flint"),new T.MeshLambertMaterial(),4096);
gravel.frustumCulled=false;gravel.receiveShadow=true;world.add(gravel);
gravel.material.onBeforeCompile=s=>{
 s.uniforms.uFocus={value:stoneCenter};
 s.vertexShader='uniform vec3 uFocus;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  transformed*=1.-smoothstep(57.,86.,length(instanceMatrix[3].xz-uFocus.xz));
 `)
};
const stoneCenter=V();
let gravelRow=NaN;
function scatter(){
 stoneCenter.set(r.x,r.y,-r.s);
 let center=floor(r.s/10)*10;
 if(gravelRow===center)return;gravelRow=center;
 let n=0,colors=[0xc79a67,0x987248,0xf1cf95,0xe3b37d,0x99683c,0xf3d39d];
 for(let j=center-88;j<center+98;j++){
 let rnd=rand((j*761173)^83121);
 for(let p of [path,branch])for(let i=0;i<9;i++){
 let s=j+rnd(),off=(rnd()<.5?-1:1)*(.22+1.96*Math.sqrt(rnd()));
 if(i<2)off*=.21;
 let x=p(s)+off,z=-s,w=(.009+.046*rnd()**2)*(.75+Math.abs(off)*.28);
 o.position.set(x,elevation(x,s)-.006,z);o.rotation.set(rnd()*.29,rnd()*PI,rnd()*.2);o.scale.set(w*1.43,w*.48,w*.96);
 o.updateMatrix();gravel.setMatrixAt(n,o.matrix);gravel.setColorAt(n,new T.Color(pick(rnd,colors)));n++
 }}
 gravel.count=n;gravel.instanceMatrix.needsUpdate=true;gravel.instanceColor.needsUpdate=true
}
const charms=[],collected=new Set();
function charm(){
 let root=group();
 prop(root,'Token',0,0,0,enamel,false);
 charms.push(root)
}
const charmRadius=8;
for(let i=0;i<2*(2*charmRadius+1);i++)charm();
const wrap=(a,k)=>a-k*floor(a/k);
function resetCharms(){collected.clear()}
const physics=r;
function wind(t,collect,r=physics){
 scatter();
 for(let i=0;i<N;i++){
 let [x,y,s,f,w]=motion[i];
 let dx=wrap(x+t*(.78+.16*f)+sin(2*t+f)-r.x,40)-20,ds=wrap(s+sin(t*.65+f)*1.37-r.s,40)-20;
 let h=wrap(y-t*.26+.33*sin(t*2+f),9);
 o.position.set(r.x+dx,r.y+h,-r.s-ds);
 o.rotation.set(f+t*1.93,f*2+t*1.35,sin(t*2.3+f));
 let k=clamp((Math.hypot(dx,ds)-1.46)*.66,0,1);
 o.scale.set(w*k,w*.39*k,w*.1*k);
 o.updateMatrix();petals.setMatrixAt(i,o.matrix)
 }
 petals.instanceMatrix.needsUpdate=true;
 let p=floor(t*21)%puffs.length;
 if(abs(r.v)>1.9)puffs[p]=[r.x-sin(r.yaw)*.59+(R()-.5)*.11,r.y+.043,-r.s+cos(r.yaw)*.59,t];
 for(let i=0;i<puffs.length;i++){
 let [x,y,z,b]=puffs[i],d=t-b,k=b>0&&d<.74?.014+.07*sin(d*4.23):0;
 o.position.set(x+sin(i)*d*.27,y+.2*d,z+.05*d);o.rotation.set(.01,-r.yaw,i+t*.37);o.scale.set(k*2.62,k*1.98,k);o.updateMatrix();dust.setMatrixAt(i,o.matrix)
 }
 dust.instanceMatrix.needsUpdate=true;
 // Keep the same 63 m cadence on both routes, including behind the rider.
 const first=floor((r.s-31)/63+.5)-charmRadius;
 for(let i=0;i<charms.length;i++){
 let trail=i%2,route=trail?branch:path,s=(first+floor(i/2))*63+31,key=s+':'+trail,x=route(s);
 let a=charms[i],d=Math.hypot(x-r.x,s-r.s);
 if(d<1.31&&!collected.has(key)){
 collected.add(key);physics.chimes++;physics.boost=1.63;collect()
 }
 a.visible=!collected.has(key)&&d<513;
 if(a.visible){
 a.position.set(x,elevation(x,s)+1.26+.085*sin(t*2.89),-s);
 a.rotation.y=t*1.41+.74;a.rotation.z=sin(t*1.98)*.16;
 a.scale.setScalar(clamp((513-d)/96.,.0,1))
 }
 }
}
let brook,ctx,master,windLevel,ground,muted=true,nextBird=0;
const isMuted=()=>muted;
function note(f,time,length,volume=1,type='sine',end=f){
 if(!ctx||muted)return;
 let osc=ctx.createOscillator(),amp=ctx.createGain();
 osc.type=type;osc.frequency.setValueAtTime(f,time);osc.frequency.exponentialRampToValueAtTime(end,time+length);
 amp.gain.setValueAtTime(.00001,time);amp.gain.exponentialRampToValueAtTime(volume*.135,time+.011);
 amp.gain.exponentialRampToValueAtTime(.00001,time+length);
 osc.connect(amp).connect(master);osc.start(time);osc.stop(time+length+.033)
}
function bell(win=false){
 if(!ctx||muted)return;
 let t=ctx.currentTime;
 for(let [i,f] of (win?[784,988,1175,1568]:[1588,1661]).entries()){
 let b=t+i*(win?.115:.09);note(f,b,1.7,.66);note(f*2.107,b,.65,.21);note(f*3.06,b,.39,.083)
 }
}
function audio(){
 muted=!muted;
 if(!ctx){
 ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);master.gain.value=.89;
 let buf=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),arr=buf.getChannelData(0);
 for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
 function rush(freq,q){
 let n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),amp=ctx.createGain();
 n.buffer=buf;n.loop=true;n.start();f.type='lowpass';f.frequency.value=freq;f.Q.value=q;
 amp.gain.value=0;n.connect(f).connect(amp).connect(master);return amp.gain
 }
 windLevel=rush(716,.94);ground=rush(189,1.35);brook=rush(1850,1.17)
 }
 if(!muted)ctx.resume();master.gain.setTargetAtTime(muted?0:.82,ctx.currentTime,.045);return !muted
}
function sound(paused){
 if(!ctx||muted)return;
 let t=ctx.currentTime;let v=abs(r.v);
 windLevel.setTargetAtTime(paused?0:.038+.011*sin(.6*t)+v*.0057,t,.17);
 ground.setTargetAtTime(paused?0:(.012+r.off*.011)*v*(1+.19*sin(r.odo*17.23)),t,.041);
 brook.setTargetAtTime(paused?0:clamp(1+shore(r.x,r.s)/13,0,1)*(.044+.008*sin(t*2.3)),t,.33);
 if(t>nextBird&&!paused){
 let f=1740+R()*900;
 for(let i=0;i<3;i++){note(f,t+i*.18,.17,.14,'sine',f*(1.34-i*.08));note(f*1.3,t+i*.18+.084,.113,.057,'sine',f*.91)}
 nextBird=t+3+R()*7
 }
}
// A sparse music-box motif for the automatic camera. The regular ride keeps the ambient soundscape.
let scoreNext=0,bar=0,inScene=false,scoreBus;
function score(enabled){
 if(!ctx)return;
 if(!scoreBus){scoreBus=ctx.createGain();scoreBus.gain.value=0;scoreBus.connect(master)}
 let t=ctx.currentTime;
 enabled=enabled&&!muted;
 if(enabled!==inScene){
  inScene=enabled;scoreBus.gain.setTargetAtTime(enabled?.56:0,t,.21);
  if(enabled){scoreNext=t+.035;bar=0}
 }
 if(!enabled||scoreNext>t+.16)return;
 let b=max(scoreNext,t+.013);
 let chords=[[45,52,59,61,64],[40,47,54,56,59],[42,49,56,57,61],[38,45,52,54,57],[40,47,50,56,59],[45,52,56,59,64],[38,45,52,57,61],[40,47,54,57,59]];
 let tunes=[[76,78,81],[83,76,73],[71,73,76],[69,71,73],[76,78,80],[81],[76,73,71],[68,71,73]];
 function pluck(n,when,g,d){
  for(let [h,a] of [[1,1],[2.003,.224],[3.006,.096]]){
   let osc=ctx.createOscillator(),e=ctx.createGain();
   osc.frequency.value=h*440*Math.pow(2,(n-69)/12);
   e.gain.setValueAtTime(.00001,when);e.gain.exponentialRampToValueAtTime(g*a,when+.018);e.gain.exponentialRampToValueAtTime(.00001,when+d/h);
   osc.connect(e).connect(scoreBus);osc.start(when);osc.stop(when+d/h+.033)
  }
 }
 const j=bar%8;
 for(let [i,n] of chords[j].entries())pluck(n,b+i*.16,i?.063:.101,4.05);
 if(bar%16<14)for(let [i,n] of tunes[j].entries())pluck(n+(bar%16>7?-12:0),b+i*.487,.089,3.4);
 bar++;scoreNext=b+1.531
}

 return {resetCharms,wind,audio,bell,isMuted,sound,score}
});
