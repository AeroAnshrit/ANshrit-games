// Three adult travelers with distinct trail outfits, poses and greetings.
Sunwind.part('__trailNPCs',()=>{
'use strict';
const {group,Batch,elevation,path,wrap,damping,sin,cos}=__core;
const bronze=0xd89a54, leather=0x49312b;
const travelers=[
 {name:'Sera',s:7,offset:2.55,height:1.04,skin:0xa86749,hair:0x261c22,coat:0x9c293d,trim:0xf1ad65,bottom:0x49273d,style:'braid'},
 {name:'Inez',s:16,offset:-2.58,height:1,skin:0xe0a17d,hair:0x70351e,coat:0x236b68,trim:0xe9c27f,bottom:0x30374a,style:'bob'},
 {name:'Amara',s:30,offset:2.8,height:1.07,skin:0x784936,hair:0x211821,coat:0x554990,trim:0xe4a0a8,bottom:0x342643,style:'bun'}
];

function createTraveler({name,s,offset,height,skin,hair,coat,trim,bottom,style}){
 const x=path(s)+offset, side=Math.sign(offset);
 const actor=group(undefined,x,elevation(x,s),-s);
 actor.name=name;
 actor.scale.setScalar(height);
 const restingYaw=Math.atan2(-offset,2);
 actor.rotation.y=restingYaw;

 const outfit=new Batch();
 outfit.ball(coat,0,1.26,0,.197,.235,.112,14);
 outfit.ball(coat,0,1.09,0,.148,.156,.098,14);
 outfit.ball(bottom,0,.97,0,.189,.124,.113,14);
 outfit.rod(skin,[0,1.38,0],[0,1.55,0],.054,.046,10);
 outfit.rod(leather,[0,1.026,0],[0,1.063,0],.158,.154,14);
 outfit.box(bronze,0,1.045,.156,.058,.036,.024);
 for(const j of [-1,1]){
  outfit.rod(trim,[j*.084,1.424,.044],[j*.013,1.242,.106],.025,.012,7);
  outfit.rod(bottom,[j*.103,.96,0],[j*.125,.47,.016],.079,.047,10);
  outfit.rod(leather,[j*.125,.53,.016],[j*.14,.10,.033],.056,.041,10);
  outfit.ball(leather,j*.14,.063,.085,.066,.063,.133,12);
  outfit.rod(trim,[j*.126,.52,.016],[j*.126,.54,.015],.057,.057,10);
 }
 if(style==='braid'){
  outfit.rod(bottom,[0,1.018,0],[0,.565,0],.153,.269,16);
  outfit.rod(trim,[0,.567,0],[0,.584,0],.27,.264,16);
 }else{
  outfit.rod(leather,[-.15,1.401,.048],[.166,1.015,.126],.016,.016,7);
  outfit.box(leather,.183,.973,.067,.121,.153,.098,[0,0,.14]);
  outfit.box(bronze,.198,.982,.118,.039,.033,.012);
 }
 outfit.done(actor,true);

 const head=group(actor,0,1.5,0), portrait=new Batch();
 portrait.ball(skin,0,.119,.008,.104,.139,.099,18);
 portrait.ball(skin,0,.092,.101,.019,.023,.023,10);
 portrait.ball(0x813f42,0,.053,.098,.031,.009,.009,10);
 portrait.ball(hair,0,.184,-.023,.115,.095,.103,16);
 portrait.ball(hair,-.053,.19,.037,.059,.051,.071,12,[0,0,-.35]);
 for(const j of [-1,1]){
  portrait.ball(skin,j*.101,.102,.004,.018,.035,.022,10);
  portrait.ball(bronze,j*.109,.072,.015,.012,.017,.011,10);
  portrait.ball(0xf5dfce,j*.043,.123,.098,.026,.012,.011,10);
  portrait.ball(0x352528,j*.042,.123,.108,.011,.011,.006,10);
  portrait.rod(hair,[j*.023,.15,.103],[j*.066,.151,.087],.005,.004,6);
 }
 if(style==='braid'){
  for(let i=0;i<8;i++)portrait.ball(hair,-.077+.013*sin(i*2),.122-i*.054,-.068-i*.012,.047-i*.002,.046,.05-i*.002,10);
  portrait.ball(trim,-.082,-.248,-.158,.031,.016,.031,10);
 }else if(style==='bob'){
  for(const j of [-1,1])portrait.ball(hair,j*.093,.108,-.019,.039,.112,.086,14,[0,0,j*.12]);
  portrait.ball(hair,0,.094,-.068,.105,.098,.052,14);
 }else{
  portrait.ball(hair,0,.222,-.106,.075,.073,.069,14);
  portrait.ball(trim,.055,.227,-.132,.032,.023,.032,10);
 }
 portrait.done(head,true);

 const arms=[-1,1].map(j=>{
  const shoulder=group(actor,j*.174,1.375,0), elbow=group(shoulder,0,-.247,0);
  const sleeve=new Batch(), cuff=new Batch();
  sleeve.ball(coat,0,-.033,0,.069,.084,.065,12);
  sleeve.rod(coat,[0,-.025,0],[0,-.252,0],.064,.043,10);
  sleeve.done(shoulder,true);
  cuff.rod(coat,[0,.02,0],[0,-.154,0],.043,.032,10);
  cuff.rod(trim,[0,-.154,0],[0,-.177,0],.034,.034,10);
  cuff.ball(skin,0,-.209,.004,.034,.046,.024,12);
  cuff.ball(skin,-j*.026,-.195,.014,.015,.025,.014,10);
  cuff.done(elbow,true);
  return {j,shoulder,elbow};
 });
 const waveSide=-side;
 let greeting=0;
 return (riderX,riderS,time,dt)=>{
  const dx=riderX-x, ds=riderS-s;
  actor.visible=Math.abs(ds)<75&&Math.abs(dx)<48;
  if(!actor.visible)return;
  const distance=Math.hypot(dx,ds);
  greeting=damping(greeting,distance<8?1:0,5,dt);
  const turn=wrap(Math.atan2(dx,-ds)-restingYaw);
  head.rotation.y=greeting*Math.max(-.93,Math.min(.93,turn))+.07*sin(time*1.25+s);
  head.rotation.z=.035*cos(time*1.1+s);
  for(const {j,shoulder,elbow} of arms){
   const wave=j===waveSide?greeting:0;
   shoulder.rotation.z=j*(.13+wave*1.16);
   shoulder.rotation.x=.045*sin(time*1.4+s+j)-wave*.25;
   elbow.rotation.z=j*(.11+wave*(1.31+.25*sin(time*8)));
   elbow.rotation.x=-.14;
  }
 };
}

const update=travelers.map(createTraveler);
return (x,s,time,dt)=>{for(const traveler of update)traveler(x,s,time,dt)};
});
