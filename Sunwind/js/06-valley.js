// Trees, houses, wind turbines, fences and power lines.
Sunwind.part('__valley',()=>{
'use strict';
const {T,cos,sin,floor,sat,max,abs,sqrt,world,camera,mesh,canvas,rand,hash,Batch,shore,pylonX,elevation,path,yard,road,uniforms,air,atmosphere,sceneryTexture,gust,shade}=__core;
const {geometry,atelier,lod,thrift}=__assets;
const {forest}=__plates;

// The entire 1.04 km view diameter is resident before the first draw. Incoming
// rings are assembled behind it. No old props are removed during construction.
const horizon=520,buffer=80,extent=horizon+buffer;
const front=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere();
const dummy=new T.Object3D(),draws=new Map(),shadowRadius=31;
const fadeGLSL=`
 uniform vec3 uFocus;
 float sampleCover(){
  return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 }
 float horizonCover(float d){return 1.-smoothstep(450.,520.,d);}
 float treeDetail(float d){return 1.-smoothstep(32.,46.,d);}
`;
// The two representations use complementary samples rather than a hard switch.
function coverage(material,tree=false){
 const patch=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'-long-range';
 material.onBeforeCompile=s=>{
  patch.call(material,s);
  s.uniforms.uFocus=uniforms.uFocus;
  s.vertexShader='varying vec3 plot;\n'+s.vertexShader.replace('#include <project_vertex>',`
    plot=${tree?'instanceMatrix[3].xyz':'(instanceMatrix*vec4(transformed,1.)).xyz'};
    #include <project_vertex>
  `);
  s.fragmentShader=atmosphere+fadeGLSL+'varying vec3 plot;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
   gl_FragColor.rgb=haze(gl_FragColor.rgb,length(plot-cameraPosition));
  `).replace('void main() {',`
   void main() {
    float dPlot=length(plot.xz-uFocus.xz);
    if(sampleCover()>=${tree?'treeDetail':'horizonCover'}(dPlot))discard;
  `)
 };
 return material
}
const buildings=coverage(atelier()),treeMat=coverage(atelier('trees'),true);
// One canonical set of wires. Each span is sheared to the two actual pylons.
function catenary(){
 const batch=new Batch();
 for(const [height,w] of [[11.18,4.7],[15.18,5.48],[18.68,4.06],[21.86,0]]){
  for(const side of w?[-1,1]:[0]){
   let last=[w*side,height,0];
   for(let j=1;j<=17;j++){
    const t=j/17,p=[w*side,height-(w?13.2:9.6)*t*(1-t),-68*t];
    batch.rod(0x283440,last,p,.029,.029,4);last=p
   }
  }
 }
 return batch.done(new T.Group())
}
const spans=catenary(),cables=coverage(spans.material.clone());
function batchFor(key,size,remote=false){
 const id=remote?key+(remote==='low'?' low':' far'):key;
 let b=draws.get(id);
 if(!b||b.instanceMatrix.count<size){
  if(b){world.remove(b);b.dispose()}
  const tree=key==='Oak'||key==='Poplar';
  let shape=key==='Wires'?spans.geometry:geometry(key);
  if(remote==='low'||remote&&tree){
   const slim=new T.BufferGeometry();slim.attributes=shape.attributes;slim.index=lod(key);slim.boundingSphere=shape.boundingSphere;slim.name=shape.name;shape=slim
  }
  b=new T.InstancedMesh(shape,tree?treeMat:key==='Wires'?cables:buildings,Math.max(8,2**Math.ceil(Math.log2(size))));
  if(!tree&&(!remote||key==="Pylon"||key==="Wires"))b.layers.enable(1);b.name=id;b.instanceMatrix.setUsage(T.DynamicDrawUsage);b.count=0;
  b.castShadow=!remote;b.receiveShadow=!remote;b.frustumCulled=false;if(!remote&&lod(key))thrift(b,key);world.add(b);
  draws.set(id,b)
 }
 return b
}
let stage,live;
function place(key,x,y,z,k=1,angle=0,sz=k,rx=0,rz=0){
 dummy.position.set(x,y,z);dummy.rotation.set(rx,angle,rz,'YXZ');
 dummy.scale.set(k,k,sz);dummy.updateMatrix();
 const g=key==='Wires'?spans.geometry:geometry(key);
 const ball=g.boundingSphere.clone().applyMatrix4(dummy.matrix);
 const object={transform:dummy.matrix.clone(),ball};
 (stage.batches[key]??=[]).push(object);
 return object
}
function display(x,s,t){
 camera.updateMatrixWorld();
 front.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const m of draws.values())m.count=0;
 for(const [key,items] of Object.entries(live.batches)){
  // Distant objects are drawn only once. No submissions to the local shadow map.
  const local=batchFor(key,items.length),far=batchFor(key,items.length,true),low=lod(key)?batchFor(key,items.length,'low'):far;
  for(const item of items){
   const b=item.ball,d=(x-b.center.x)**2+(s+b.center.z)**2;
   const near=d<=(shadowRadius+b.radius)**2;
   if(d>(horizon+b.radius)**2||!near&&!front.intersectsSphere(b))continue;
   const m=near?local:d>((key==='House'||key==='Barn'?190:80)+b.radius)**2?low:far;
   if(key==='Sails'){
    dummy.position.copy(b.center);dummy.rotation.set(0,0,t*.41+item.phase);
    dummy.scale.setScalar(item.scale);dummy.updateMatrix();
    m.setMatrixAt(m.count++,dummy.matrix)
   }else m.setMatrixAt(m.count++,item.transform)
  }
 }
 for(const tile of live.groves){
  if((tile.x-x)**2+(tile.s-s)**2>154**2)continue;
  for(const data of tile.trees){
   const [X,Y,Z,k,slot]=data,d=(x-X)**2+(s+Z)**2;
   if(d>46**2)continue;
   sphere.center.set(X,Y+4.9*k,Z);sphere.radius=k*7.8;
   const near=d<=(shadowRadius+sphere.radius)**2;
   if(!near&&!front.intersectsSphere(sphere))continue;
   const m=draws.get((slot>1?'Poplar':'Oak')+(near?'':' far'));
   dummy.position.set(X,Y,Z);dummy.rotation.set(0,-1.18*(slot%2)+sin(X)*.34,0);
   dummy.scale.setScalar(k);dummy.updateMatrix();m.setMatrixAt(m.count++,dummy.matrix)
  }
 }
 for(const m of draws.values()){
  m.visible=m.count>0;
  if(m.visible){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,16*m.count);m.instanceMatrix.needsUpdate=true}
 }
}
let ao;
const shadowMap=canvas(1024,1024,c=>{ao=c});shadowMap.flipY=false;uniforms.occlusion.value=shadowMap;
// Keep the existing 440 m ground-contact texture at its native texel density.
// Fade to white before the clamped border so it cannot streak onto distant land.
function stain(x,s,w,d,alpha){
 let a=x-stage.x,b=stage.s-s;
 const outer=max(abs(a),abs(b));
 if(outer>=205)return;
 alpha*=sat((205-outer)/68);
 ao.save();ao.translate(a*1024/440+512,b*1024/440+512);ao.scale(w*1024/440,d*1024/440);
 let g=ao.createRadialGradient(0,0,.06,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+alpha+')');g.addColorStop(.55,'rgba(0,0,0,'+alpha*.68+')');g.addColorStop(1,'#0000');
 ao.fillStyle=g;ao.fillRect(-1,-1,2,2);ao.restore()
}
const leaves=sceneryTexture(forest,true);
const leafMat=new T.ShaderMaterial({
 uniforms:{...uniforms,tex:{value:leaves}},side:T.DoubleSide,
 vertexShader:`
 ${gust}
 ${shade}
 attribute vec4 cluster;attribute vec3 tone;
 varying vec3 pigment;varying vec2 coord;varying float range,proximity;
 void main(){
 vec3 p=cluster.xyz;
 proximity=length(p.xz-uFocus.xz);
 if(proximity<35.||proximity>520.){gl_Position=vec4(0.,-10.,0.,1.);return;}
 range=length(cameraPosition-p);
 coord=vec2((uv.x*.998+.001+tone.x)/4.,uv.y);
 vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
 float light=1.02-.19*cloudShade(p.xz,uTime);
 p+=cluster.w*(right*position.x*11.78+vec3(0.,position.y*11.78+5.12,0.));
 p.x+=.232*gust(p.xz)*uv.y*uv.y;
 pigment=vec3(1.04*tone.y,1.02*tone.z,.72*tone.z)*light;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 ${air}
 ${fadeGLSL}
 uniform sampler2D tex;varying vec2 coord;varying vec3 pigment;varying float proximity;
 void main(){
 vec4 t=texture2D(tex,coord);
 float cover=sampleCover();
 if(t.a<.41||cover<treeDetail(proximity)||cover>=horizonCover(proximity))discard;
 vec3 c=(t.rgb/t.a)*pigment*(.81+.43*coord.y);
 c+=vec3(.213,.161,.047)*pow(coord.y,3.);
 gl_FragColor=vec4(haze(c,range)*(1.-.082*smoothstep(217.,407.,range)),1.);
 }`
});
const leafPlane=new T.PlaneGeometry(1,1,3,4);
function canopy(tile){
 const trees=tile.trees,g=new T.InstancedBufferGeometry(),data=new Float32Array(trees.length*4),tone=new Float32Array(trees.length*3);
 g.index=leafPlane.index;g.attributes={...leafPlane.attributes};
 const bounds=new T.Box3(),pt=new T.Vector3();
 for(let i=0;i<trees.length;i++){
  const tree=trees[i];pt.fromArray(tree);bounds.expandByPoint(pt);
  for(let j=0;j<4;j++)data[i*4+j]=tree[j];
  for(let j=0;j<3;j++)tone[i*3+j]=tree[4+j]
 }
 g.setAttribute('cluster',new T.InstancedBufferAttribute(data,4));
 g.setAttribute('tone',new T.InstancedBufferAttribute(tone,3));
 g.instanceCount=trees.length;g.boundingSphere=bounds.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=15;
 tile.mesh=mesh(stage.layer,g,leafMat,0,0,0,false);tile.mesh.name='Canopy';tile.mesh.layers.enable(1);
}
function obstacle(x,s,r){
 if((stage.x-x)**2+(stage.s-s)**2<125**2)stage.obstacles.push([x,s,r])
}
function oak(x,s,h,seed,slim=false){
 if(road(x,s)<3.17||yard(x,s)||shore(x,s)>-1.2)return;
 const parcels=stage.lots.get(floor(x/20)+','+floor(s/20));
 if(parcels&&parcels.some(([X,S])=>(x-X)**2+(s-S)**2<42))return;
 const y=elevation(x,s)-.31,R=rand(seed),k=h/9.5;
 obstacle(x,s,h*.038+.17);stain(x,s,h*.21,h*.2,.82);stain(x+.44*h,s-.31*h,h*.58,h*.46,.76);
 const i=floor(x/144),j=floor(s/144),key=i+','+j;
 let tile=stage.tiles.get(key);
 if(!tile){tile={x:i*144+72,s:j*144+72,trees:[]};stage.tiles.set(key,tile);stage.groves.push(tile)}
 tile.trees.push([x,y,-s,k,(slim?2:0)+floor(R()*2),.83+R()*.37,.87+R()*.27])
}
function turbine(x,s,r,seed){
 if(road(x,s)<4.1*r||shore(x,s)>-3)return;
 stain(x+1.2,s,5.2*r,3.17*r,.86);const y=elevation(x,s)-.31;obstacle(x,s,2.45*r);
 place('Mill',x,y,-s,r);
 const blades=place('Sails',x,y+6.4*r,-s+2.8*r,r);
 blades.ball.center.set(x,y+6.4*r,-s+2.8*r);blades.ball.radius+=.2*r;
 blades.phase=seed;blades.scale=r
}
function cottage(x,s,r,barn=false){
 if(road(x,s)<4.85*r||shore(x,s)>-3)return;
 stain(x+1.2,s,5.2*r,3.17*r,.86);let y=elevation(x,s)-.51;
 for(let i=-1;i<=1;i++)obstacle(x+i*1.5*r,s,2.56*r);
 place(barn?'Barn':'House',x,y,-s,r,(barn?-.64:.32)*sin(s+x));
 for(let i=floor(x/20)-1;i<=floor(x/20)+1;i++)for(let j=floor(s/20)-1;j<=floor(s/20)+1;j++){
  const key=i+','+j;if(!stage.lots.has(key))stage.lots.set(key,[]);
  stage.lots.get(key).push([x,s])
 }
}
function poleX(k,i){
 return k*191+pylonX(i)
}
function power(k,i){
 const x=poleX(k,i),s=33+i*68,X=poleX(k,i+1);
 const y=elevation(x,s),Y=elevation(X,s+68);
 for(const dx of [-3.06,3.06])for(const ds of [-3.06,3.06]){
  obstacle(x+dx,s+ds,.72);stain(x+dx,s+ds,1.55,1.55,.8)
 }
 place('Pylon',x,y,-s);
 const line=place('Wires',x,y,-s);
 line.transform.elements[8]=(x-X)/68;line.transform.elements[9]=(y-Y)/68;
 line.ball.center.set((x+X)/2,(y+Y)/2+15,-s-34);
 line.ball.radius=41+abs(y-Y)*.5
}
function fence(s0,n,j,off=2.68){
 let last=null;
 for(let i=0;i<=n;i++){
 let s=s0+i*2.46,x=path(s)+j*off*sqrt(1+(.57*sin(s*.094)-.32*sin(s*.032))**2);
 if(road(x,s)<1.99||shore(x,s)>-1.2){last=null;continue}
 let y=elevation(x,s),z=-s;
 obstacle(x,s,.43);place('Stake',x,y,z,1,.044*sin(x),1,.016,.051*sin(s));stain(x,s,.36,.44,.84);
 if(last)for(let k=1;k<=4;k++)obstacle(x+(last[0]-x)*k/5,s+(-last[2]-s)*k/5,.41);
 if(last)for(let h of [.48,.891]){
 let [X,Y,Z]=last;let length=Math.hypot(x-X,z-Z,y-Y)+.07;
 place('Plank',(X+x)/2,h+(Y+y)/2,(Z+z)/2,1,Math.atan2(X-x,Z-z),length,Math.asin((y-Y)/length))
 }
 last=[x,y,z]
 }
}
function retire(parcel){
 if(!parcel)return;
 world.remove(parcel.layer);
 for(const grove of parcel.groves)if(grove.mesh)grove.mesh.geometry.dispose()
}
function* buildValley(x,s){
 if(stage!==live)retire(stage);
 stage={x,s,batches:{},obstacles:[],layer:new T.Group(),groves:[],lots:new Map(),tiles:new Map()};
 ao.fillStyle='#fff';ao.fillRect(0,0,1024,1024);
 for(let k=floor((x-extent-50)/191);k<=floor((x+extent+50)/191);k++){
  for(let j=floor((s-extent-33)/68)-1;j<=floor((s+extent-33)/68)+1;j++){
   if(abs(poleX(k,j)-x)<=extent+16)power(k,j)
  }
  yield
 }
 if(abs(x)<extent+64){
  for(let i=floor((s-extent)/163);i<=floor((s+extent)/163);i++){
   yield;let a=i*163;
   fence(a+5,8,1,2.83);fence(a+38,8,-1);fence(a+106,9,1);
   oak(path(a+14)+9.37,a+14,10.4,313+i);
   oak(path(a+21)+10.47,a+21,6.76,1827+i);
   oak(path(a+42)-7.44,a+42,6.56,248+i);
   oak(path(a+63)+7,a+63,6.65,555+i);
   oak(path(a+74)+6,a+74,8.23,197+i,true);
   turbine(29,a+75,1.53,4+i);cottage(21,a+66,1.02);cottage(43,a+71,.91);
   cottage(39,a+86,1.1,true);cottage(-30,a+111,1.01,true);cottage(-49,a+129,.94);
   turbine(-42,a+117,1.44,14+i)
  }
 }
 const sites=[],plots=new Map();
 for(let a=floor((x-extent)/20);a<=floor((x+extent)/20);a++){
  yield;
  for(let b=floor((s-extent)/20);b<=floor((s+extent)/20);b++){
   const seed=(hash(a,b)*23984212)|0,R=rand(seed),X=(a+R())*20,S=(b+R())*20;
   if((X-x)**2+(S-s)**2>extent**2||abs(S)<50&&abs(X)<36||road(X,S)<10)continue;
   if(R()>.76){
    if(R()>=.37||abs(X)<=62||road(X,S)<=25)continue;
    const line=Math.round((S-33)/68),col=Math.round((X+43)/191);
    if(abs(X-poleX(col,line))<10&&abs(S-33-line*68)<10)continue;
    plots.set(a+','+b,{a,b,X,S,seed,r:.79+R()*.38});continue
   }
   sites.push([X,S,seed,R])
  }
 }
 // Resolve conflicting lots using a stable priority before laying out trees.
 candidates: for(const site of plots.values()){
  const {a,b,X,S,seed,r}=site;
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const other=plots.get(i+','+j);
   if(other&&other.seed<seed&&(other.X-X)**2+(other.S-S)**2<121)continue candidates
  }
  cottage(X,S,r,seed%3===0)
 }
 let index=0;
 for(const [X,S,seed,R] of sites){
  if(++index%38===0)yield;
  const n=1+floor(R()**2*5),slim=R()>.71;
  for(let j=0;j<n;j++){
   const xx=X+R()*8,ss=S+R()*8;
   if(road(xx,ss)>7)oak(xx,ss,3.3+R()*6.15,seed+j,slim)
  }
 }
 index=0;
 for(const grove of stage.groves){
  canopy(grove);if(++index%20===0)yield
 }
 // Bound upload sizes for the two close tree meshes; the actual count is
 // selected from visible or shadow-casting trees before every camera draw.
 for(const species of ['Oak','Poplar']){
  batchFor(species,256);batchFor(species,256,true)
 }
 stage.tiles.clear();stage.lots.clear();
 retire(live);live=stage;world.add(live.layer);
 uniforms.mapOrigin.value.set(x,-s);shadowMap.needsUpdate=true
}
let updating=null;
function valley(x,s,time){
 const dist=live?(x-live.x)**2+(s-live.s)**2:Infinity;
 const jump=!stage||(x-stage.x)**2+(s-stage.s)**2>65**2;
 if(jump||(!updating&&dist>43**2))updating=buildValley(Math.round(x),Math.round(s));
 if(updating){
  const begin=performance.now();
  do{if(updating.next().done){updating=null;break}}while(dist>61**2||performance.now()-begin<1.28)
 }
 display(x,s,time)
}
function repel(user){
 const d=shore(user.x,user.s);
 if(d>.15){
  const a=shore(user.x+.06,user.s)-shore(user.x-.06,user.s);
  const b=shore(user.x,user.s+.06)-shore(user.x,user.s-.06);
  const q=(d-.15)*.12/max(a*a+b*b,.0001);
  user.x-=a*q;user.s-=b*q;user.v*=.82
 }
 if(!live)return;
 for(const [x,s,r] of live.obstacles){
  const dx=user.x-x,ds=user.s-s;
  if(abs(dx)>r||abs(ds)>r)continue;
  const d=Math.hypot(dx,ds);
  if(d<r&&d>.0001){user.x=x+dx*r/d;user.s=s+ds*r/d;user.v*=.74}
 }
}

 return {valley,repel}
});
