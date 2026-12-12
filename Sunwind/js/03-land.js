// Sun, sky, clouds, mountains, ground and road surface.
Sunwind.part('__land',()=>{
'use strict';
const {T,V,world,clock,camera,uniforms,mesh,rand,hash,noise,TAU,PI,cos,sin,abs,max,min,sat,smooth,floor,road,path,tangent,elevation,meadow,air,sceneryTexture,shade}=__core;
const sun=new T.DirectionalLight(0xffe2bf,3.31);
const fill=new T.HemisphereLight(0xe2eeff,0xc9af9c,1.67);
world.add(sun,sun.target,fill);sun.layers.enable(1);fill.layers.enable(1);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:1,far:132});
sun.shadow.camera.updateProjectionMatrix();
const shadowSize=typeof matchMedia==='undefined'||matchMedia('(pointer: fine)').matches?3072:1536;
sun.shadow.mapSize.set(shadowSize,shadowSize);
sun.shadow.bias=-.000102;sun.shadow.normalBias=.006;sun.shadow.radius=2;
world.fog=new T.FogExp2(0xabc9da,.0033);
const clouds=sceneryTexture(__plates.sky);
clouds.wrapS=T.RepeatWrapping;clouds.anisotropy=4;
const sky=new T.Mesh(new T.SphereGeometry(650,52,32),new T.ShaderMaterial({
 uniforms:{...uniforms,clouds:{value:clouds}},side:T.BackSide,depthWrite:false,
 vertexShader:`
 varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec3 ray;uniform float uTime;uniform sampler2D clouds;
 void main(){
 vec3 d=normalize(ray);
 float y=asin(d.y), a=atan(d.x,-d.z);
 float light=clamp(dot(d,normalize(vec3(-.807,.627,-1.))),0.,1.);
 vec3 c=mix(vec3(.989,.895,.744),vec3(.235,.698,.973),smoothstep(-.106,.343,y));
 c=mix(c,vec3(.096,.463,.831),smoothstep(.197,.88,y));
 c+=vec3(.241,.156,.086)*pow(light,5.)+.187*pow(light,33.);
 vec2 st=vec2(.5+(a-uTime*.00097)/6.2831853,.107+y*1.09135);
 st.x+=sin(8.*y+uTime*.022)*.0026;
 vec4 cl=texture2D(clouds,st);
 float w=smoothstep(-.08,.07,y)*(1.-smoothstep(.73,.811,y));
 vec4 mist=texture2D(clouds,vec2(st.x*2.+.38+uTime*.002,.12+y*3.7));
 c=mix(c,vec3(.94,.958,.976),mist.a*(1.-smoothstep(.16,.27,y))*.48);
 c=mix(c,cl.rgb*vec3(.944,.919,.873)+vec3(.096,.134,.17)+vec3(.125,.075,.015)*pow(light,9.),cl.a*w);
 c+=vec3(.9,.74,.35)*(.34*pow(light,53.)+.72*pow(light,523.))+vec3(1.,.977,.901)*smoothstep(.99968,.99991,light);
 vec2 high=vec2(st.x*3.8+uTime*.0011,fract(.3+y*.64+.095*sin(a*3.)));
 vec4 cirrus=texture2D(clouds,high);
 c=mix(c,vec3(.959,.991,1.),.16*cirrus.a*smoothstep(.22,.56,y)*(1.-smoothstep(.96,1.4,y)));
 float edge=cl.a*(1.-cl.a)*w;
 c+=vec3(1.,.906,.74)*edge*(.17+.41*pow(light,3.));
 gl_FragColor=vec4(c,1.);
 }`
}));
sky.layers.enable(1);sky.renderOrder=-30;sky.frustumCulled=false;world.add(sky);
// One seamless source of scalar detail. Each octave wraps, including its derivatives.
function tile(data,n,anisotropy){
 const m=new T.DataTexture(data,n,n,T.RGBAFormat);
 m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=anisotropy;
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true;
 return m
}
function strata(){
 const n=512,pixels=new Uint8Array(n*n*4),rng=rand(81185);
 const layers=[8,16,32,64,128,256].map(g=>{
  const values=Float32Array.from({length:g*g},rng),mask=g-1;
  return (x,y)=>{
   let a=x*g/n,b=y*g/n,i=floor(a),j=floor(b),s=(i+1)&mask,t=((j+1)&mask)*g;
   let u=a-i,v=b-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
   return ((1-u)*values[j*g+i]+u*values[j*g+s])*(1-v)+((1-u)*values[t+i]+u*values[t+s])*v
  }
 });
 for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
  let a=layers[0](x,y),b=layers[1](x,y),c=layers[2](x,y),d=layers[3](x,y),e=layers[4](x,y),f=layers[5](x,y);
  pixels[k]=rng()*255;
  pixels[k+1]=255*(a*.42+b*.26+c*.18+d*.08+e*.06);
  pixels[k+2]=255*(c*.32+d*.31+e*.21+f*.16);
  pixels[k+3]=255*(d*.18+e*.32+f*.29+rng()*.21)
 }
 return tile(pixels,n,2)
}
const grain=strata();
// Three nested watershed belts. Their folded spurs share a summit line with the cirques beneath them.
function ridge(radius,relief,seed,layer){
 const g=new T.BufferGeometry(),p=[],c=[],snow=[],ix=[],N=1536,L=14;
 const cold=[0x638299,0x466a80,0x304d53][layer],lit=[0xb3b4aa,0x99a494,0x859157][layer],base=[0xb8d6e5,0x99b9cc,0x86aead][layer];
 const coldTone=new T.Color(cold),hotTone=new T.Color(lit),low=new T.Color(base),snowTone=new T.Color(0xf4efe0),blueIce=new T.Color(0x8eaec7);
 const rows=[];
 for(let i=0;i<=N;i++){
  let a=i*TAU/N,x=cos(a),s=sin(a);
  const octave=(scale,offset=0)=>noise(x*scale+seed+offset,s*scale+seed*.7+offset*.17);
  const ridgeNoise=(k,t)=>1-abs(octave(k,t)*2-1);
  const spur=.54*octave(3.97)+.28*ridgeNoise(10.4,1.17)+.15*ridgeNoise(18.3,4.7)+.09*octave(52.9)+.046*octave(118.2);
  const teeth=.05*ridgeNoise(78,5.2)+.017*ridgeNoise(226,4.18)+.011*ridgeNoise(340,19.13);
  const crest=.013+.819*spur+.158*ridgeNoise(6.1,3.3)+teeth+.067*octave(1.83,3);
  const drift=.158*(octave(3.7,2.7)-.51)+.025*(octave(17.1,6.7)-.5);
  let row=[];
  for(let j=0;j<=L;j++){
   const t=j/L,q=1-t;
   let gullies=.54*ridgeNoise(16.1,q*1.95)+.34*ridgeNoise(45.3,q*4.71)+.12*ridgeNoise(90.1,q*13.74);
   const shoulder=.117*ridgeNoise(36.1,3.77*q)+.071*ridgeNoise(68.1,6.81*q)+.037*ridgeNoise(147.1,9.5*q);
   // Keep the foot of each ridge independent from the skyline, avoiding vertical streaks.
   let erosion=(.365+.26*octave(6.83,1.7*q)+.27*gullies+.109*ridgeNoise(31,6.3*q));
   let divide=erosion+(crest-erosion)*t*t*t;
   let h=relief*(divide*(.11+.89*t)+sin(PI*t)*(shoulder-.064)) - q*q*.117;
   let r=radius*(.989+.042*(octave(4.73)-.5)-q*(.224+.089*gullies)-.069*gullies*(1.-q*.31));
   let turn=a+drift*q;
   row.push({point:V(r*cos(turn),radius*h,-r*sin(turn)),h:h/relief,flute:gullies})
  }
  rows.push(row)
 }
 const key=V(-.83,.634,-1).normalize();
 for(let i=0;i<=N;i++)for(let j=0;j<=L;j++){
  let {point:v,h,flute}=rows[i][j];
  p.push(v.x,v.y,v.z);
  const across=rows[(i+1)%N][j].point.clone().sub(rows[(i+N-1)%N][j].point);
  const rise=rows[i][min(L,j+1)].point.clone().sub(rows[i][max(j-1,0)].point);
  const n=rise.cross(across).normalize();
  const sun=sat(.23+n.dot(key)*1.12+flute*.178);
  const color=coldTone.clone().lerp(hotTone,sun).multiplyScalar(.577+flute*.51);
  let frost=layer===0?h+.024*(flute-.5)+.21*(n.y-.53):0;
  const ice=blueIce.clone().lerp(snowTone,sun);
  snow.push(ice.r,ice.g,ice.b,frost);
  color.lerp(low,1-smooth(.061,.687,h)*.823);
  c.push(color.r,color.g,color.b);
  if(j&&i){let k=i*(L+1)+j;ix.push(k-1,k-L-2,k,k,k-L-2,k-L-1)}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);
 g.setAttribute('ice',new T.Float32BufferAttribute(snow,4));
 const m=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide});
 m.onBeforeCompile=s=>{
  s.uniforms.stone={value:grain};
  s.vertexShader='attribute vec4 ice;varying vec4 rime;varying vec3 ridgeP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ridgeP=position;rime=ice;');
  s.fragmentShader='uniform sampler2D stone;varying vec4 rime;varying vec3 ridgeP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 coord=vec2(atan(ridgeP.z,ridgeP.x)*2.54648,ridgeP.y*.0057);
    float splinter=texture2D(stone,coord).b-.5;
    vec3 stoneNoise=texture2D(stone,coord*vec2(.375,.75)+splinter*.042).gba-.5;
    float cracks=texture2D(stone,vec2(coord.x-.18*coord.y,coord.y*.35)+stoneNoise.xy*.021).g-.5;
    float contrast=splinter*.38+stoneNoise.z*.18+stoneNoise.x*.32+cracks*.503;
    float frost=smoothstep(.695,.777,rime.a+splinter*.29+stoneNoise.y*.184+cracks*.44);
    diffuseColor.rgb=mix(diffuseColor.rgb,rime.rgb,frost);
    diffuseColor.rgb*=1.+contrast*smoothstep(-.7,41.,ridgeP.y)*(1.-.59*frost);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.552,.627),.32-.146*smoothstep(19.,105.,ridgeP.y));
  `)
 };
 let obj=mesh(world,g,m,0,0,0,false);obj.layers.enable(1);obj.renderOrder=-25;return obj
}
const ranges=[ridge(818,.204,93,0),ridge(752,.151,32,1),ridge(674,.107,48,2)];
// Tileable relief for a 4 m patch of gravel. RG encodes gradients, B and A carry albedo and soil type.
function talus(){
 const n=1024,r=rand(139741);
 const level=new Float32Array(n*n),albedo=new Float32Array(n*n),wear=new Float32Array(n*n);
 const data=new Uint8ClampedArray(n*n*4);
 for(let i=0;i<level.length;i++)level[i]=(r()-.5)*.187;
 function piece(x,y,a,b,phi,z,crust,pigment,wood=0){
  let extent=Math.ceil(a*1.46+1),sn=sin(phi),cs=cos(phi),irregular=(r()-.5)*.395;
  const dx=wood ? .2 : 1;
  const qx=floor(x)-extent,qy=floor(y)-extent;
  for(let j=qy;j<=qy+2*extent;j++)for(let i=qx;i<=qx+2*extent;i++){
   const u=((i-x)*cs+(j-y)*sn)/a;
   if(abs(u)>1.42)continue;
   let v=((j-y)*cs-(i-x)*sn)/b+irregular*u*u;
   const l=(u*u+v*v)*dx+(1-dx)*max(u*u,v*v);
   if(l>1.93)continue;
   const id=(i&1023)+((j&1023)<<10);
   let h=z*(1-l);
   if(h>0&&h>level[id]){
    level[id]=z*Math.sqrt(1.-l)+r()*.079;
    albedo[id]=pigment+.097*(r()-.5)-.069*l;
    wear[id]=crust;
   }else if(l>1.&&level[id]<.11){
    albedo[id]-=.13*(1.93-l)*min(1,z*.73)
   }
  }
 }
 for(let i=0;i<63200;i++){
  const size=.51+1.92*r()**3.1+4.46*r()**24;
  const chroma=r();
  piece(r()*n,r()*n,size,size*(.42+r()*.57),r()*TAU,size*(.35+.51*r()),.16+r()*.46,(chroma-.423)*.52)
 }
 for(let i=0;i<249;i++){
  const x=r()*n,y=r()*n,angle=r()*TAU;
  const a=3.75+r()**2*13.8,b=.47+r()*.78;
  const dry=r();
  piece(x,y,a,b,angle,b*1.2,.74+dry*.26,dry*.43-.27,1)
  if(r()<.18){
   piece(x+cos(angle)*a*1.21,y+sin(angle)*a*1.21,a*.49,b*.67,angle-.4,b*.7,.82,dry*.4-.24,1)
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=(y<<10)+x,a=k*4;
  const dx=level[(y<<10)+((x-1)&1023)]-level[(y<<10)+((x+1)&1023)];
  const dy=level[((y-1)&1023)*n+x]-level[((y+1)&1023)*n+x];
  data[a]=128+dx*52;data[a+1]=128+dy*52;
  data[a+2]=128+albedo[k]*307;data[a+3]=wear[k]*255
 }
 return tile(new Uint8Array(data.buffer),n,4)
}
const chips=talus();
const groundMat=new T.MeshLambertMaterial();
groundMat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,uniforms,{paper:{value:grain},pebbles:{value:chips},heading:{value:bearing}});
 s.vertexShader=`attribute vec2 strip;
 attribute vec4 parentSurface;
 varying float coverage;
 varying vec3 field;
 uniform vec3 uFocus;
 `+s.vertexShader.replace('#include <beginnormal_vertex>',`
 #include <beginnormal_vertex>
 vec2 reach=abs(position.xz-uFocus.xz);
 float blendLOD=smoothstep(.71,.93,max(reach.x,reach.y)*strip.y);
 objectNormal=normalize(mix(normal,vec3(parentSurface.z,1.,parentSurface.w),blendLOD));
 `).replace('#include <begin_vertex>',`
 #include <begin_vertex>
 transformed.y=mix(position.y,parentSurface.x,blendLOD);
 field=transformed;coverage=mix(strip.x,parentSurface.y,blendLOD);
 `);
 s.fragmentShader=`
 uniform sampler2D paper,occlusion,pebbles;
 uniform vec2 mapOrigin,heading;
 uniform vec3 uFocus;
 varying float coverage;
 varying vec3 field;
 uniform float uTime;
 `+shade+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
 vec2 uv=field.xz;
 float dist=length(vViewPosition);
 vec4 wide=texture2D(paper,uv*.0041);
 vec4 loam=texture2D(paper,uv*.0167);
 vec4 sand=texture2D(paper,uv*.1633);
 vec4 grit=texture2D(paper,uv*.465);
 float shade=cloudShade(uv,uTime);
 // Evaluate both road splines analytically to keep the tire tracks aligned across terrain tiles.
 float s0=-field.z;
 float origin=6.1*(1.-cos(s0*.094))+10.5*(cos(s0*.032)-1.)+8.*sin(.018*s0);
 float rise=.5734*sin(s0*.094)-.336*sin(s0*.032)+.144*cos(.018*s0);
 float fork=origin+34.+42.*sin(s0*.018+.03);
 float routeA=(field.x-origin)*inversesqrt(1.+rise*rise);
 float routeB=(field.x-fork)*.91;

 float pathDist=min(abs(routeA),abs(routeB)+.54);
 float curveNoise=.369*(loam.b-.49)+.238*(sand.g-.52)+.208*(grit.a-.5)+.21*(wide.a-.5);
 float lateralDist=pathDist+curveNoise;
 float edge=1.-smoothstep(1.635,2.192,lateralDist);
 float ridges=sin(field.x*1.637+field.z*.181+wide.g*2.7+loam.b*.071)*.5+.5;
 // Sun-bleached meadows, cool dry streambeds and narrow agricultural striations.
 float marks=dot(vec4(wide.g,wide.b,loam.g,loam.b),vec4(.285,.252,.282,.181));
 float greenness=smoothstep(.31,.697,marks);
 vec3 grass=mix(vec3(.179,.349,.193),vec3(.695,.757,.346),greenness);
 grass=mix(grass,vec3(.714,.682,.33),smoothstep(.558,.755,wide.g*.46+wide.a*.3+loam.b*.24)*.84);
 grass=mix(grass,vec3(.123,.322,.253),.381*shade);
 grass*=1.+(sand.b-.5)*.211+(grit.r-.5)*.151+(loam.r-.5)*.112;
 grass*=.986+.078*(ridges-.5)*smoothstep(13.,62.,dist);
 float grainy=loam.r*.39+loam.a*.32+wide.r*.29-.5;
 grass*=1.+.456*grainy+.216*(sand.g-.5);
 float heads=smoothstep(.279,.561,coverage+wide.a*.147-.074)*smoothstep(23.,65.,dist);
 float flower=smoothstep(.38,.74,loam.b*.65+loam.r*.35);
 grass=mix(grass,vec3(.94,.681,.135),heads*(flower*.78+.08));
 grass*=1.-.193*smoothstep(.34,.87,coverage);
 grass*=1.-.206*smoothstep(1.71,2.53,pathDist)*(1.-smoothstep(6.,33.,dist));
 grass*=1.-.172*smoothstep(.63,.79,sand.g);
 grass+=vec3(.143,.123,.09)*(wide.a-.46);
 // Double carriage ruts, worn parallel seams and intermittent herringbone tread.
 float axisB=abs(routeB)*1.363;
 float axis=min(abs(routeA),axisB)+.176*(loam.g-.483)+.073*(loam.b-.52)+.067*sin(s0*.17+loam.g);
 float nearestRut=abs(axis-.926);
 float polished=1.-smoothstep(.098,.44,nearestRut+(sand.g-.5)*.141);
 float rain=smoothstep(.367,.615,wide.b*.47+loam.g*.32+sand.g*.21);
 float grassSeam=(1.-smoothstep(.019,.473,axis+.24*(sand.b-.5)))*rain;
 float wear=dot(vec4(wide.a,loam.g,sand.g,sand.a),vec4(.19,.29,.298,.222));
 vec3 clay=mix(vec3(.556,.378,.239),vec3(.954,.814,.599),smoothstep(.207,.812,wear));
 clay+=vec3(.091,.092,.093)*polished;
 clay-=.091*(1.-smoothstep(.06,.162,nearestRut))*(.4+.68*rain);
 clay-=.17*smoothstep(1.295,2.186,lateralDist);
 clay=mix(clay,grass,grassSeam*.43);
 clay+=.114*(sand.b-.5)+.093*(grit.a-.5)+.126*(grit.r-.5);
 float rutA=abs(axis-.78+(sand.a-.53)*.035);
 float rutB=abs(axis-1.064+(sand.a-.49)*.043);
 float ruts=(1.-smoothstep(.003,.043,rutA))+.86*(1.-smoothstep(.005,.048,rutB));
 float tread=abs(fract(s0*8.7+.7*loam.b+abs(axis-.925)*4.07)-.5);
 float atten=1.-smoothstep(.023,.076,fwidth(pathDist));
 clay-=(ruts*.148+.129*(1.-smoothstep(.066,.19,tread))*(1.-smoothstep(.063,.121,nearestRut)))*(.38+.62*rain)*atten*smoothstep(.15,.591,sand.g*.26+loam.b*.37+wide.a*.37);
 clay*=1.-.151*shade;
 vec4 flint=texture2D(pebbles,uv*.248+loam.gb*.026);
 vec4 scree=texture2D(pebbles,mat2(.655,.756,-.756,.655)*uv*.1295+wide.ga*.1);
 float blend=smoothstep(.359,.68,sand.g*.411+loam.a*.3+loam.b*.289);
 float gritAmount=(1.-smoothstep(18.,59.,dist))*(1.-.42*polished);
 vec4 aggregate=mix(flint,scree,blend*.78);
 float sticks=smoothstep(.57,.765,aggregate.a);
 float stone=smoothstep(.09,.357,aggregate.a);
 clay=mix(clay,vec3(.666,.574,.46),stone*gritAmount*.67);
 clay=mix(clay,vec3(.628,.418,.198),sticks*gritAmount*.771);
 clay+=gritAmount*(aggregate.b-.505)*1.11;
 float verge=1.-smoothstep(.06,.43,abs(lateralDist-1.867));
 float duff=smoothstep(.38,.521,grit.g*.51+grit.a*.31+sand.r*.18);
 vec3 col=mix(grass,clay,clamp(edge+(duff-.51)*verge*.82,0.,1.));
 vec2 delta=abs(uv-mapOrigin);
 float ao=mix(texture2D(occlusion,(uv-mapOrigin)/440.+.5).r,1.,smoothstep(205.,220.,max(delta.x,delta.y)));
 col*=mix(vec3(.51,.61,.81),vec3(1.),ao);
 // Soft undercarriage and separate tight contact shadows below the tire patches.
 vec2 dp=field.xz-uFocus.xz;
 float longitudinal=dot(dp,heading);
 float transverse=dot(dp,vec2(-heading.y,heading.x));
 float foot=length(vec2((abs(longitudinal)-.55)*4.6,transverse*12.45));
 float under=length(vec2(longitudinal*1.19,transverse*2.2));
 col*=1.-.322*exp(-under*under*1.3)-.542*exp(-foot*foot*1.43);
 col*=1.-.097*exp(-17.*transverse*transverse-3.*longitudinal*longitudinal);
 diffuseColor.rgb=pow(max(col,vec3(.014)),vec3(2.2));
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 vec2 stony=(flint.rg-.50196)*(1.-blend*.78)+(mat2(.655,-.756,.756,.655)*(scree.rg-.50196))*blend*.78;
 vec2 ripples=(sand.ba-.5)*.127+(grit.gb-.5)*.196;
 vec2 micro=gritAmount*(stony*1.39+ripples)*(.18+.82*edge);
 normal=normalize(normal+mat3(viewMatrix)*vec3(micro.x,0.,micro.y));
 `).replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowIntensity,','directionalLightShadow.shadowIntensity*(1.-smoothstep(22.,29.,length(dp))),')).replace('#include <fog_fragment>',`
 float fd=length(vViewPosition);
 vec3 hm=mix(vec3(.426,.637,.716),vec3(.639,.76,.813),smoothstep(153.,488.,fd));
 float mist=1.-exp(-pow(max(0.,fd-5.)*.00321,1.66));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,hm,mix(mist,1.,smoothstep(454.,540.,fd)));
 `)
};
// Embedded fragments large enough to break the silhouette from wheel height.
// Seed whole ground cells, so nearby stones keep their exact poses across rebuilds.
const gravel=new T.MeshLambertMaterial({flatShading:true});
function stoneFade(s){
 s.uniforms.uFocus=uniforms.uFocus;
 s.vertexShader='uniform vec3 uFocus;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 transformed*=1.-smoothstep(29.,50.,distance(instanceMatrix[3].xz,uFocus.xz));
 `)
}
gravel.onBeforeCompile=stoneFade;
const shingle=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),gravel,6500);
shingle.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
shingle.customDepthMaterial.onBeforeCompile=stoneFade;
shingle.count=0;shingle.castShadow=shingle.receiveShadow=true;shingle.frustumCulled=false;
shingle.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(shingle);
const stonePose=new T.Object3D(),rockTone=new T.Color();
function roadSurface(x,s,d){
 return elevation(x,s)-.007-.012*(1.-smooth(.102,.363,abs(d-.917)))+.008*smooth(1.23,2.12,d)*(1.-smooth(2.16,2.86,d))
}
function scatter(x0,s0){
 let k=0;
 for(let i=x0-57;i<=x0+57;i++)for(let j=s0-57;j<=s0+57;j++){
  if((i-x0)**2+(j-s0)**2>57*57||road(i+.5,j+.5)>3.7)continue;
  const r=rand(floor(hash(i+63,j-74)*2147483647)),n=2+floor(5*r());
  for(let t=0;t<n;t++){
   const x=i+r(),s=j+r(),d=road(x,s),verge=smooth(1.14,1.92,d);
   if(d>2.48||r()<.486*(1.-verge))continue;
   if(k>=shingle.instanceMatrix.count)break;
   const size=(.011+.024*r()**2.3)*(1.+verge*.81);
   const h=size*(.25+.32*r());
   const pose=stonePose;
   pose.position.set(x,roadSurface(x,s,d)-.001,-s);
   pose.rotation.set((r()-.5)*.43,r()*TAU,(r()-.5)*.51);
   pose.scale.set(size,h,size*(.417+.494*r()));pose.updateMatrix();
   shingle.setMatrixAt(k,pose.matrix);
   rockTone.setHex(r()<.6?0xab8b6b:0x947761).multiplyScalar(.54+r()*.87);
   shingle.setColorAt(k++,rockTone)
  }
 }
 shingle.count=k;shingle.instanceMatrix.needsUpdate=true;
 if(k)shingle.instanceColor.needsUpdate=true
}
// Six nested terrain clipmaps. Each level retains height samples in a toroidal
// cache. When moving, only the newly exposed rows and columns need to be sampled.
// Every inner boundary aligns with the enclosing grid. The shader continuously
// merges heights, normals and flower coverage into the exact parent triangles.
const half=80, side=half*2+1, stride=12;
const grids=new Map();
function topology(x,z){
 const key=z*side+x;
 if(grids.has(key))return grids.get(key);
 const index=[];
 for(let i=0;i<side-1;i++)for(let j=0;j<side-1;j++){
  if(j>=x&&j<x+half&&i>=z&&i<z+half)continue;
  const a=i*side+j,b=a+side;
  index.push(a,a+1,b,b,a+1,b+1)
 }
 const buffer=new T.BufferAttribute(new Uint16Array(index),1);
 grids.set(key,buffer);return buffer
}
for(let i=39;i<=41;i++)for(let j=39;j<=41;j++)topology(i,j);
const solid=topology(-half,-half);
class GroundRing{
 constructor(step,parent){
  this.step=step;this.parent=parent;
  this.x=this.s=Infinity;
  this.heights=new Float32Array(256*256);this.flowers=new Float32Array(256*256);
  this.geom=new T.BufferGeometry();
  this.buffer=new T.InterleavedBuffer(new Float32Array(side*side*stride),stride).setUsage(T.DynamicDrawUsage);
  for(const [name,n,offset] of [['position',3,0],['normal',3,3],['strip',2,6],['parentSurface',4,8]])
   this.geom.setAttribute(name,new T.InterleavedBufferAttribute(this.buffer,n,offset));
  this.geom.setIndex(solid);
  const ground=mesh(world,this.geom,groundMat,0,0,0,false);
  ground.layers.enable(1);ground.name='Valley '+step+'m';ground.frustumCulled=false;ground.receiveShadow=true
 }
 center(x,s){
  const step=this.step,ox=Math.round(x/(2*step))*2-half,os=Math.round(s/(2*step))*2-half;
  if(this.parent)this.parent.geom.setIndex(topology(ox*.5-this.parent.x,os*.5-this.parent.s));
  if(ox===this.x&&os===this.s)return;
  const H=this.heights,F=this.flowers;
  // An extra sample around all edges supplies centered differences for normals.
  for(let z=os-1;z<=os+side;z++){
   const row=(z&255)<<8,keep=z>=this.s-1&&z<=this.s+side;
   for(let a=ox-1;a<=ox+side;a++){
    if(keep&&a>=this.x-1&&a<=this.x+side){a=this.x+side;continue}
    const k=row+(a&255),X=a*step,S=z*step;
    H[k]=roadSurface(X,S,road(X,S));F[k]=meadow(X,S)
   }
  }
  this.x=ox;this.s=os;
  const data=this.buffer.array,parent=this.parent;
  const coarse=parent?.buffer.array,dx=parent?ox*.5-parent.x:0,dz=parent?os*.5-parent.s:0;
  const inv=parent?1/(half*step):0,fac=.5/step;
  let v=0;
  for(let i=0;i<side;i++){
   const z=os+i,row=(z&255)<<8,above=((z-1)&255)<<8,below=((z+1)&255)<<8;
   const src=(dz+(i>>1))*side+dx;
   for(let j=0;j<side;j++,v+=stride){
    const X=ox+j,u=X&255,k=row+u;
    data[v]=X*step;data[v+1]=H[k];data[v+2]=-z*step;
    data[v+3]=(H[row+((X-1)&255)]-H[row+((X+1)&255)])*fac;
    data[v+4]=1;data[v+5]=(H[below+u]-H[above+u])*fac;
    data[v+6]=F[k];data[v+7]=inv;
    if(coarse){
     // Across the diagonal, interpolate between top right and bottom left.
     const r=src+(j>>1),a=(r+(j&1))*stride,b=(r+(i&1)*side)*stride;
     data[v+8]=(coarse[a+1]+coarse[b+1])*.5;data[v+9]=(coarse[a+6]+coarse[b+6])*.5;
     data[v+10]=(coarse[a+3]+coarse[b+3])*.5;data[v+11]=(coarse[a+5]+coarse[b+5])*.5
    }
   }
  }
  this.buffer.needsUpdate=true;
 }
}
const levels=[];
for(let spacing=8;spacing>=.25;spacing*=.5)levels.push(new GroundRing(spacing,levels.at(-1)));
// Lock the shadow projection to texel centers in light space.
const lightOffset=new T.Vector3(-32.28,25.08,-40),lightZ=lightOffset.clone().normalize();
const lightU=new T.Vector3(0,1,0).cross(lightZ).normalize(),lightV=lightZ.clone().cross(lightU);
const bearing=new T.Vector2(0,-1);
let chipsX=Infinity,chipsS=Infinity;
function land(x,y,s,yaw){
 bearing.set(sin(yaw),-cos(yaw));
 for(const layer of levels)layer.center(x,s);
 if((x-chipsX)**2+(s-chipsS)**2>5**2){
  chipsX=Math.round(x);chipsS=Math.round(s);scatter(chipsX,chipsS)
 }
 sky.position.copy(camera.position);for(let m of ranges)m.position.set(x-12*sin(x*.0045),y*.6,-s+12*sin(s*.0045));
 const center=sun.target.position.set(x,y,-s),texel=58/shadowSize;
 for(const axis of [lightU,lightV]){
  const f=center.dot(axis);center.addScaledVector(axis,Math.round(f/texel)*texel-f)
 }
 sun.position.copy(center).add(lightOffset)
}

 return {land,sun,clouds}
});
