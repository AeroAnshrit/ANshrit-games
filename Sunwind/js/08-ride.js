// Riding physics: speed, steering, braking and cruise control.
Sunwind.part('__ride',()=>{
'use strict';
const {V,clamp,sat,sin,cos,abs,wrap,damping,road,elevation,path,branch,tangent,smooth,PI}=__core;
const keys=new Set(), rider={};
function restart(){
 Object.assign(rider,{x:0,s:0,y:0,yaw:Math.atan(tangent(0)),speed:0,v:0,steer:0,lean:0,grade:-.14,meters:0,odo:0,phase:2.19,cruise:false,reverse:0,trail:0,manual:0,boost:0,chimes:0,off:0});
 keys.clear()
}
restart();
// Interpolate at the display timestamp, keeping fixed updates authoritative.
const channels=['x','s','y','grade','steer','lean','phase','v','odo'];
const last={},pose={};
function snapshot(){
 for(const key of channels)last[key]=rider[key];
 last.yaw=rider.yaw
}
function sample(alpha){
 for(const key of channels)pose[key]=last[key]+(rider[key]-last[key])*alpha;
 pose.yaw=last.yaw+wrap(rider.yaw-last.yaw)*alpha;
 return pose
}
function nearest(){
 const a=Math.round(rider.s/6)*6;
 let nearest=Infinity,result;
 for(let p of [path,branch]){
 for(let s=a-54;s<=a+54;s+=1){
 let x=p(s),d=(x-rider.x)**2+(s-rider.s)**2;
 if(d<nearest){nearest=d;result={p,x,s}}
 }}
 return result
}
function returnToPath(){
 const {p,x,s}=nearest();
 Object.assign(rider,{x,s,y:elevation(x,s),grade:0,yaw:Math.atan((p(s+1)-p(s-1))/2),steer:0,lean:0,manual:0,cruise:false,v:0,boost:0,reverse:0});
}
function cruise(){
 rider.cruise=!rider.cruise;
 if(rider.cruise){
 const {p}=nearest();rider.trail=p===path?0:1;rider.manual=0;
 let theta=Math.atan((p(rider.s+1)-p(rider.s-1))/2);
 rider.sign=cos(rider.yaw-theta)>0?1:-1
 }
}
function drive(dt,repel){
 let r=rider,x=r.x,s=r.s;
 const manual=+keys.has('right')-keys.has('left'),braking=keys.has('back'),go=keys.has('go');
 if(manual||braking)r.cruise=false;
 r.manual=manual?1.05:Math.max(0,r.manual-dt);
 let off=r.off=smooth(1.77,2.8,road(x,s));
 let v=r.v,sp=abs(v),gear=sat(sp/11),pace=r.cruise?8.4:11.8;
 let dv=-(.186+.0141*sp*sp+off*(.48+.032*sp*sp))*Math.sign(v)-sin(r.grade)*4.19;
 r.boost=Math.max(0,r.boost-dt);
 if(r.cruise||go)dv+=r.cruise?clamp((pace-sp)*1.45,-3.6,4.7)+1.16:4.28-gear*2.04;
 if(r.boost&&!braking)dv+=2.31;
 if(!go&&!r.cruise&&sp<.093)dv=-v/dt;
 if(braking){
 r.reverse+=dt;dv=v>.05?-Math.min(8.4,v/dt):r.reverse>.63?(-1.86-v)*3:-v/dt
 }else r.reverse=0;
 v=r.v=clamp(v+dv*dt,-2,14.2);
 let radius=1.47+sp*.45+sp*sp*.036;
 let turn=manual;
 if(r.cruise||(!r.manual&&off<.01&&go&&sp>1.3)){
 let p=r.cruise?(r.trail===0?path:branch):abs(x-path(s))<abs(x-branch(s))?path:branch;
 let sign=r.cruise?r.sign:cos(r.yaw)>0?1:-1;
 let ahead=(3.14+sp*.258),target=s+sign*ahead;
 let dx=p(target)-x,ds=target-s;
 let err=wrap(Math.atan2(dx,ds)-r.yaw);
 if(r.cruise||abs(err)<1.18)turn=clamp(2*radius*sin(err)/Math.hypot(dx,ds),-1,1);
 if(r.cruise&&abs(err)>1.48)turn=Math.sign(err)
 }
 r.steer=damping(r.steer,turn,6.33,dt);
 const curvature=r.steer/radius,omega=curvature*v;
 r.yaw=wrap(r.yaw+omega*dt);
 r.lean=damping(r.lean,clamp(-Math.atan(omega*v/10)*.63,-.49,.49),6.44,dt);
 let vx=sin(r.yaw),vs=cos(r.yaw);
 r.x+=vx*v*dt*cos(r.grade);r.s+=vs*v*dt*cos(r.grade);
 if(repel)repel(r);
 let front=elevation(r.x+.548*vx,r.s+.548*vs),rear=elevation(r.x-.548*vx,r.s-.548*vs);
 r.grade=Math.atan2(front-rear,1.096);
 r.y=(front+rear)*.5+.001;
 r.odo+=v*dt;r.meters+=abs(v)*dt;
 r.phase-=(r.cruise||go||v<0)?v*dt*1.119:0;
}


 return {rider,drive,snapshot,sample,restart,keys,returnToPath,cruise}
});
