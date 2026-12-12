// On-screen display: speedometer, distance, map and messages.
Sunwind.part('__hud',()=>{
'use strict';
const {clamp,smooth,abs,floor,sin,cos,PI,TAU,min,max,path,branch,noise,hash,shore,elevation,meadow}=__core;
const {rider:r}=__ride;
const $=id=>document.getElementById(id);
let gauge=$('scale'),len=gauge.getTotalLength(),tick='',lastMap=-1,hintAt=0,timeout;
for(let j=0;j<=40;j++){
 let k=j%5?j%2?.89:.859:.806,{x,y}=gauge.getPointAtLength(len*j/40);
 tick+='<line x1="'+(84+(x-84)*.929)+'" y1="'+(84+(y-84)*.929)+'" x2="'+(84+(x-84)*k)+'" y2="'+(84+(y-84)*k)+'" stroke="#fffdf0" stroke-opacity="'+(j%5?.68:1)+'" stroke-width="'+(j%5?1.35:2.5)+'" stroke-linecap="round"/>'
}
$('ticks').innerHTML=tick;
function notify(text){clearTimeout(timeout);$('notice').textContent=text;$('notice').classList.add('show');timeout=setTimeout(()=>$('notice').classList.remove('show'),1700)}
function map(large=false){
 let canvas=large?$('atlas'):$('mini'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=large?2.24:3.92;
 let a=large?0:r.yaw,ex=large?215:76;
 let x=r.x,s=r.s;
 c.save();c.fillStyle='#9db551';c.fillRect(0,0,w,h);
 c.translate(w/2,h/2);c.rotate(-a);c.scale(k,k);c.translate(-x,s);
 function disc(x,y,r,col){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()}
 let size=large?16:11;
 for(let i=floor((x-ex)/size);i<=(x+ex)/size;i++)for(let j=floor((s-ex)/size);j<=(s+ex)/size;j++){
 let X=i*size,Y=j*size,z=noise(i*.31,j*.31);
 disc(X,-Y,size*(1.12+.35*hash(i,j)),z<.38?'#7d9d47':z<.52?'#94ad4d':z<.67?'#afbf58':'#c3c95a')
 }
 for(let i=floor((x-ex)/7);i<=(x+ex)/7;i++)for(let j=floor((s-ex)/7);j<=(s+ex)/7;j++){
 let X=i*7+hash(i,j)*5,Y=j*7+hash(j,i)*5,z=hash(i,j+1234);
 if(meadow(X,Y)>.48){
 disc(X,-Y,4+z*3,'#d8bd43bb');
 for(let j=0;j<5;j++)disc(X+sin(j*7+z)*4,-Y+cos(j*7+z)*4,.63,'#ffe277')
 }else if(z<.36){
 disc(X,-Y,2.53,'#597c40');disc(X-.46,-Y-.56,2.08,'#72984e');disc(X-.9,-Y-.77,1,'#93b75b')
 }}
 const step=large?1.8:1.25;
 for(let j=s-ex;j<s+ex;j+=step){
  let line=null;
  for(let i=max(-96,x-ex);i<=min(76,x+ex)+step;i+=step){
   const wet=i<=min(76,x+ex)&&shore(i,j)>0;
   if(wet&&line===null)line=i;
   if(!wet&&line!==null){c.fillStyle='#5dbcc3';c.fillRect(line,-j,i-line,step+.15);line=null}
  }
 }
 for(let p of [path,branch]){
 c.beginPath();
 for(let j=floor(s-ex);j<=s+ex;j+=1)c.lineTo(p(j),-j);
 c.lineJoin='round';c.lineWidth=large?6:5.7;c.strokeStyle='#9f803e';c.stroke();c.lineWidth=large?4.6:4.3;c.strokeStyle='#fff1bf';c.stroke();
 }
 for(let i=floor(s/163)-1;i<=floor(s/163)+1;i++)for(let [u,v] of [[24,68],[41,72],[-42,117]]){
 c.fillStyle='#875330';c.fillRect(u-2,-v-i*163-2,5.5,5);c.fillStyle='#d36932';c.fillRect(u-2,-v-i*163-3,5,4)
 }
 c.restore();
 if(!large){
 let gr=c.createRadialGradient(w/2,h/2,w*.25,w/2,h/2,w*.5);gr.addColorStop(0,'#23381900');gr.addColorStop(.83,'#18381c30');gr.addColorStop(1,'#16341caa');c.fillStyle=gr;c.fillRect(0,0,w,h);
 }
 c.save();c.translate(w/2,h/2);c.rotate(large?r.yaw:0);
 c.shadowColor='#17291d9c';c.shadowBlur=7;c.shadowOffsetY=4;
 c.beginPath();c.moveTo(0,-33);c.lineTo(23,25);c.lineTo(0,16);c.lineTo(-23,25);c.closePath();c.lineJoin='round';c.lineWidth=7;c.strokeStyle='white';c.stroke();c.fillStyle='#e83e27';c.fill();c.restore();
 c.save();c.translate(w*.5,h*.5);c.rotate(-a);c.translate(0,-h*.411);c.rotate(a);
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff8d8';c.font='bold 32px Georgia';c.shadowColor='#1e2811';c.shadowBlur=7;c.fillText('N',0,0);c.restore()
}
function showHints(){hintAt=r.meters}
function hud(t){
 if(document.body.classList.contains('clean'))return;
 if(t-lastMap>.089||lastMap<0){
 lastMap=t;map();
 let speed=abs(r.v*3.6),k=clamp(speed/50,0,1),{x,y}=gauge.getPointAtLength(k*len);
 $('meter').style.strokeDasharray=k*len+' '+(len+1);$('needle').setAttribute('cx',x);$('needle').setAttribute('cy',y);
 $('number').textContent=Math.round(speed);$('distance').textContent=(r.meters/1000).toFixed(2)+' km';
 document.body.classList.toggle('riding',r.meters-hintAt>12);
 document.body.classList.toggle('cruising',r.cruise);
 $('touchCruise').classList.toggle('on',r.cruise);
 let region=abs(r.x)>76?'Wildflower Hills':['Aurelia Valley','Windmill Rise','Saffron Downs','Cloudfall Meadow'][((floor((r.s+50)/190)%4)+4)%4];
 $('region').textContent=region
 }
}


 return {$,hud,map,notify,showHints}
});
