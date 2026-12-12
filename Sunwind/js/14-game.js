// Main game: cameras, keyboard/mouse/touch controls, menus and the game loop.
Sunwind.part('__game',()=>{
'use strict';
const {T,V,world,camera,clock,focus,sceneryLoads,wrap,PI,TAU,min,max,abs,sat,clamp,damping,cos,sin,elevation,path,uniforms}=__core;
const {land,sun}=__land;
const {valley,repel}=__valley;
const {citadel}=__citadel;
const {flora,lush}=__flora;
const {bike,animateRider}=__rider;
const {rider:r,drive,snapshot,sample,restart,keys,returnToPath,cruise}=__ride;
const {resetCharms,wind,audio,bell,isMuted,sound,score}=__wind;
const {$,hud,map,notify,showHints}=__hud;
const {pipeline}=__cinema;
const lakes=__lakes,bestiary=__animals;
const screen=$('scene'),style=document.body.classList;
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas:screen,antialias:true,powerPreference:'high-performance',alpha:false});
}catch(e){$('loading').textContent='Sunwind needs WebGL 2. Enable graphics acceleration in your browser and reload.';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.setClearColor(0x78bcdc);
// Graphics: 0 = Auto (adapts to the computer), 1 = Ultra, 2 = Light. Press Q to switch.
let preset=0,density=1,quality=1,frame=0,elapsed=0,previous=0,accumulator=0,paused=false,mode=0,drag=null,orbit=0,pitch=0,zoom=1,camYaw=r.yaw,grade=0,height=0,lastDrag=-100,pose=0,exposure=0,tab='menu',finished=false;
const film=pipeline(renderer);if(preset===0)film.sampleMode(0);let focusRange=5,cinematic=false,take=0;
let width=0,heightPx=0;
function resize(){
 width=innerWidth;heightPx=innerHeight;
 camera.aspect=width/heightPx;
 density=min(window.devicePixelRatio||1,2,Math.sqrt([3720000,8420000,1460000][preset]/(width*heightPx)));
 renderer.setPixelRatio(density*quality);renderer.setSize(width,heightPx,false);film.size();
 camera.updateProjectionMatrix()
}
$('setting').textContent=['Auto','Ultra','Light'][preset];
resize();addEventListener('resize',()=>{resize();if(paused)film.develop(focusRange,0)});
function fidelity(){
 preset=(preset+1)%3;
 $('setting').textContent=['Auto','Ultra','Light'][preset];
 film.sampleMode(preset);lush(preset!==2);quality=1;resize();
 if(paused)film.develop(focusRange,cinematic?1:mode===3?1.38:0);
 else notify(['Adaptive resolution','Ultra resolution','Light rendering'][preset])
}
$('fidelity').onclick=fidelity;
function clean(value=true){
 style.toggle('clean',value);
 if(value)style.remove('show-touch');
 $('hudBtn').textContent=value?'Show display':'Hide display'
}
let oldHUD=false,hadCruise=false;
function director(next=!cinematic){
 if(next===cinematic)return;
 cinematic=next;
 if(cinematic){
  take=clock.value;oldHUD=style.contains('clean');hadCruise=r.cruise;
  if(!r.cruise)cruise();keys.clear();clean(true);
 }else{
  if(!hadCruise&&r.cruise)cruise();clean(oldHUD);camYaw=r.yaw
 }
 $('directBtn').textContent=next?'End cinema':'Cinema ride';
 style.toggle('directing',cinematic);lastDrag=clock.value;
}
$('directBtn').onclick=()=>{director();togglePause(false)};
function togglePause(next=!paused,pane='menu'){
 paused=next;tab=pane;keys.clear();drag=null;
 $('overlay').hidden=!paused;style.toggle('waiting',paused);
 $('overlay').classList.toggle('map-view',pane==='map');
 $('atlas').hidden=pane!=='map';$('dialogTitle').textContent=pane==='map'?'Trail map':'Ride paused';
 $('summary').textContent=(r.meters/1000).toFixed(2)+' km ridden  ·  '+r.chimes+' sunflower'+(r.chimes===1?'':'s')+' collected';
 if(paused){if(pane==='map')map(true);$('resume').focus({preventScroll:true})}
 else{screen.focus({preventScroll:true});previous=performance.now()}
 sound(paused);score(cinematic&&!paused)
}
// Exact critically damped spring for pointer packets arriving between frames.
const simulation=r;
function axis(value=0){
 let x=value,v=0;
 return {
  reset(n=0){x=n;v=0},
  follow(target,dt,w,angle=false){
   const d=angle?wrap(x-target):x-target,k=v+w*d,e=Math.exp(-w*dt);
   v=(v-w*k*dt)*e;x=target+(d+k*dt)*e;return x
  }
 }
}
const az=axis(),el=axis(),lens=axis(1),lift=axis();
function settle(){az.reset();el.reset();lens.reset(1);lift.reset()}
function resetView(){
 settle();accumulator=0;drive(.0001);snapshot();
 orbit=pitch=pose=mode=0;zoom=1;camYaw=r.yaw;grade=0;lastDrag=-100;height=elevation(r.x,r.s)
}
function restorePath(){director(false);returnToPath();resetView();togglePause(false);notify('Back on the trail')}
$('pauseBtn').onclick=()=>togglePause(true);$('resume').onclick=()=>togglePause(false);
$('mapBtn').onclick=()=>togglePause(true,'map');
$('backBtn').onclick=restorePath;
$('startBtn').onclick=()=>{director(false);restart();showHints();resetView();resetCharms();clean(false);togglePause(false)};
$('hudBtn').onclick=()=>{director(false);clean(!style.contains('clean'));togglePause(false)};
$('restore').onclick=()=>{director(false);clean(false)};
$('fullBtn').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();togglePause(false)}
 catch{$('fullBtn').textContent='Unavailable'}
};
document.addEventListener('fullscreenchange',()=>$('fullBtn').textContent=document.fullscreenElement?'Windowed':'Fullscreen');
function cameraMode(){director(false);settle();mode=(mode+1)%4;orbit=pitch=0;zoom=1;notify(['Chase camera','Wide camera','Side camera','Mira · portrait'][mode])}
$('cameraBtn').onclick=cameraMode;
function toggleAudio(){
 let on=audio();$('soundBtn').querySelector('use').setAttribute('href',on?'#sound':'#mute');$('soundBtn').setAttribute('aria-label',on?'Mute sound':'Enable sound');if(on)bell()
}
$('soundBtn').onclick=toggleAudio;
$('auto').onclick=$('touchCruise').onclick=()=>{cruise();hud(clock.value+.11)};

function ring(){if(isMuted())toggleAudio();else bell()}
const buttons={KeyW:'go',ArrowUp:'go',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)togglePause();return}
 if(e.code==='Tab'&&(!paused||tab==='map')){e.preventDefault();if(!e.repeat)togglePause(!paused,'map');return}
 if(paused)return;
 if(buttons[e.code]){director(false);e.preventDefault();keys.add(buttons[e.code]);return}
 if(e.repeat)return;
 switch(e.code){
 case 'Space':e.preventDefault();if(cinematic){director(false);if(r.cruise)cruise()}else cruise();break;
 case 'KeyV':director();break;
 case 'KeyQ':fidelity();break;
 case 'KeyC':cameraMode();break;
 case 'KeyH':if(cinematic){director(false);clean(false);break}clean(!style.contains('clean'));break;
 case 'KeyB':ring();break;
 case 'KeyR':restorePath();break;
 case 'KeyM':toggleAudio();break;
 case 'KeyF':$('fullBtn').click();break;
 }
});
window.addEventListener('keyup',e=>keys.delete(buttons[e.code]));
window.addEventListener('blur',()=>{keys.clear();drag=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&finished&&!paused&&r.v>.2)togglePause(true)});
for(let b of document.querySelectorAll('[data-drive]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.drive);b.classList.add('down')};
 b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{keys.delete(b.dataset.drive);b.classList.remove('down')}
}
// Mouse drag is independent on each axis. Preserve the touch gesture and scroll wheel.
const reversed={};
for(const axis of ['X','Y']){
 const button=$('mouse'+axis),storageKey=axis==='X'?'sunwind.horizon.mouseX':'sunwind.horizon.mouseY.v2';
 reversed[axis]=axis==='X';
 try{
  const saved=localStorage.getItem(storageKey);
  if(saved!==null)reversed[axis]=saved==='1'
 }catch{}
 const reflect=()=>button.setAttribute('aria-pressed',String(reversed[axis]));
 button.onclick=()=>{
  reversed[axis]=!reversed[axis];reflect();
  try{localStorage.setItem(storageKey,reversed[axis]?'1':'0')}catch{}
 };
 reflect()
}
screen.oncontextmenu=e=>e.preventDefault();
screen.onpointerdown=e=>{
 if(paused||drag)return;if(cinematic){director(false);clean(false);return}screen.setPointerCapture(e.pointerId);
 const mouse=e.pointerType==='mouse';
 drag={x:e.clientX,y:e.clientY,a:orbit,b:pitch,id:e.pointerId,dx:mouse&&reversed.X?1:-1,dy:mouse&&reversed.Y?-1:1};lastDrag=clock.value;
 if(e.pointerType==='touch'&&style.contains('clean'))style.toggle('show-touch')
};
screen.onpointermove=e=>{
 if(drag&&drag.id===e.pointerId){
 orbit=wrap(drag.a+drag.dx*(e.clientX-drag.x)*.007);pitch=clamp(drag.b+drag.dy*(e.clientY-drag.y)*.006,-.22,.91);lastDrag=clock.value
 }};
screen.onpointerup=screen.onpointercancel=screen.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;lastDrag=clock.value}};
screen.ondblclick=()=>{orbit=pitch=0;zoom=1};
screen.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.00081),.67,1.88)};

// Six moving shots. The camera is independent from the path follower.
function track(t,portrait,r){
 let u=(t-take)%43,angle,d,y,aim,fov,side=0,bank=0;
 if(u<9){
  let q=u/9;
  angle=-.228+.45*q;d=5.38-1.01*q;y=2.07-.64*q;aim=2.112-.55*q;fov=58-6.7*q;
 }else if(u<16){
  let q=(u-9)/7;
  angle=1.088+.93*q;d=2.846+.062*cos(q*PI);y=1.15+.43*q;aim=.971+.081*q;fov=50.1;side=.037;
 }else if(u<25){
  let q=(u-16)/9;
  angle=.73-.98*q;d=8.15+2.64*q;y=4.26+4.57*q;aim=1.83+1.46*q;fov=48.2;bank=-.025;
 }else if(u<32){
  let q=(u-25)/7;
  angle=PI+.483-.72*q;d=4.05-.617*q;y=1.197+.354*q;aim=1.017;fov=43.8;
 }else{
  let q=(u-32)/11;
  angle=-.49+.622*q;d=3.94+3.17*q;y=1.27+1.73*q;aim=1.42+.784*q;fov=49.1+4.84*q;
 }
 if(u>=29&&u<32){
  let q=(u-29)/3;
  angle=PI+.32+.61*q;d=1.37+.64*q;y=1.558+.059*sin(PI*q);aim=1.52-.169*q;fov=32.+6.5*q;side=.094;
 }
 if(portrait){fov+=14;side=0;}
 let theta=(u>=29&&u<32?r.yaw:camYaw)+angle;
 let x=r.x-d*sin(theta),z=-r.s+d*cos(theta);
 const rail=height+y-d*cos(angle)*grade*(u>=29&&u<32?.24:.72);
 camera.position.set(x,max(elevation(x,-z)+.68,rail),z);
 camera.lookAt(r.x+sin(r.yaw)*side,height+aim,-r.s-cos(r.yaw)*side);
 camera.rotateZ(.024*r.lean+bank);camera.fov=fov;camera.updateProjectionMatrix();
 focusRange=camera.position.distanceTo(V(r.x,height+(u>=29&&u<32?1.53:1.1),-r.s))
}
function view(dt,t,r=simulation){
 const sp=sat(abs(r.v)/10);
 let portrait=camera.aspect<.9;
 camYaw=wrap(camYaw+wrap(r.yaw-camYaw)*(1-Math.exp(-4.95*dt)));
 grade=damping(grade,r.grade,3.15,dt);
 height=r.y;
 if(cinematic){track(t,portrait,r);return}
 if(mode!==3&&!drag&&t-lastDrag>1.67&&abs(r.v)>.15){
  const gain=clamp((t-lastDrag-1.67)*2.4,0,1);
  orbit=damping(orbit,0,3.2*gain,dt);pitch=damping(pitch,0,3.5*gain,dt)
 }
 const turn=az.follow(orbit,dt,59,true),tilt=el.follow(pitch,dt,59),magnification=lens.follow(zoom,dt,34);
 if(mode===3){
  const theta=r.yaw+PI+.554+turn;
  const length=(portrait?1.59:1.33)*magnification,eye=1.495+.057*sin(t*.62);
  let cx=r.x+.065*sin(r.yaw),cz=-r.s-.065*cos(r.yaw);
  const y=height+eye+length*(tilt+.031+.6*grade);
  camera.position.set(cx-length*sin(theta),y,cz+length*cos(theta));
  camera.lookAt(cx,height+1.49+.012*sin(t*.57),cz);camera.rotateZ(.06*r.lean);
  camera.fov=portrait?42:33.5;camera.updateProjectionMatrix();
  focusRange=length-.021;return
 }
 pose=damping(pose,[0,1,2][mode],5.5,dt);

 let wide=max(0,1-abs(1-pose)),side=max(0,pose-1);
 let bias=(portrait?.145:.26)-.144*sp-.042*wide;
 let theta=camYaw-bias+turn-side*1.512;
 let dist=(4.65+2.27*wide-1.19*side+.25*sp)*magnification;
 let uphill=grade*.36;
 let alt=.214+tilt-uphill+.091*wide;
 let d=dist*cos(alt);
 let x=r.x-d*sin(theta),z=-r.s+d*cos(theta);
 const base=height+1.06+dist*sin(alt),floorY=elevation(x,-z);
 const offset=lift.follow(max(0,floorY+.49-base),dt,20);
 const y=max(floorY+.17,base+offset);
 camera.position.set(x,y,z);focusRange=dist;
 let aim=(portrait?1.85:1.886)+.29*wide-.635*side-.08*sp;
 camera.lookAt(r.x,height+aim,-r.s);camera.rotateZ(.013*r.lean);
 camera.fov=58.6+sp*3.2+(portrait?8:0)+wide*2-side*11;camera.updateProjectionMatrix();
}
let shadowTick=0;
function draw(dt,r=simulation){
 const t=clock.value;
 focus.value.set(r.x,r.y,-r.s);
 // Light graphics refresh the shadows every second frame.
 renderer.shadowMap.autoUpdate=preset!==2||++shadowTick%2===0;
 view(dt,t,r);land(r.x,r.y,r.s,r.yaw);valley(r.x,r.s,t);citadel(r.x,r.s,t);flora(r.x,r.s);
 bike.position.set(r.x,r.y,-r.s);bike.rotation.set(r.grade,-r.yaw,r.lean,'YXZ');
 animateRider(t,r.v,r.odo,r.phase,r.steer,r.lean);
 wind(t,()=>{bell(true);notify('Sunflower '+simulation.chimes+'  ·  Tailwind!')},r);sound(false);score(cinematic);
 bestiary(r.x,r.s,t);__trailNPCs(r.x,r.s,t,dt);lakes.render(renderer,r.x,r.s,preset);
 hud(t);
 film.develop(focusRange,cinematic?(focusRange<2.24?1.57:focusRange<4.1?.75:.24):mode===3?1.62:0)
}
function loop(now){
 requestAnimationFrame(loop);if(paused)return;
 let real=(now-previous)*.001;previous=now;
 let dt=clamp(real,0,.12);
 clock.value+=dt;
 accumulator+=dt;
 while(accumulator>=.01){snapshot();drive(.01,repel);accumulator-=.01}
 draw(dt,sample(accumulator*100));
 if(sun.shadow.map&&!uniforms.sunReady.value){uniforms.sunMap.value=sun.shadow.map.texture;uniforms.sunReady.value=1}
 if(!finished){
 finished=true;style.add('active');
 setTimeout(()=>$('intro').hidden=true,650);
 }
 frame++;elapsed+=real;
 if(elapsed>3){
 let fps=frame/elapsed,change=fps<30?-.125:fps>56?.0625:0;
 if(!preset&&now>5000&&change&&frame>6){
 let q=clamp(quality+change,.5625,1);
 if(q!==quality){quality=q;resize()}
 }
 frame=elapsed=0
 }
}
drive(0.0001);snapshot();grade=0;
Promise.all(sceneryLoads).then(()=>{
 previous=performance.now();requestAnimationFrame(loop)
}).catch(e=>{
 console.error(e);$('loading').textContent='The landscape could not load. Reload the file in Chrome or Edge.'
})

 return {renderer,film}
});
