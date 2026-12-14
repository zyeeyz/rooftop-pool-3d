
'use strict';
if(typeof THREE==='undefined'){showLoadError();throw new Error('Three.js failed to load')}
const $=s=>document.querySelector(s), T=THREE, V=T.Vector3, PI=Math.PI, TAU=2*PI;
const {sin,cos,min,max,abs,sqrt}=Math, clamp=T.MathUtils.clamp;
const start=$('#start');
const compact=matchMedia('(pointer:coarse)').matches||innerWidth<700;
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
async function stage(text,value){$('#load-status').textContent=text;$('#load-progress').value=value;await nextPaint()}
function loadError(text){showLoadError();$('#load-status').textContent=text}
window.addEventListener('error',()=>loadError('Не удалось открыть сцену. Попробуйте обновить страницу.'));
let R;
try {R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false})}
catch(e){loadError('Для этой сцены нужен WebGL. Откройте страницу в браузере с аппаратным ускорением.')}
if(R) main().catch(e=>{console.error(e);loadError('Не удалось подготовить сцену. Попробуйте обновить страницу.')});
async function main(){
const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.045,180),canvas=R.domElement;
document.body.prepend(canvas);
R.outputEncoding=T.sRGBEncoding;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
let seed=6821;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
function group(p,x=0,y=0,z=0){let m=new T.Group();p.add(m);m.position.set(x,y,z);return m}
const mat=(color,roughness=.38,metalness=0,more={})=>new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.30,...more});
const plain=(color,params={})=>new T.MeshBasicMaterial({color,...params});
const vinyl=(color,gloss=.23)=>new T.MeshPhysicalMaterial({color,roughness:gloss,clearcoat:.52,clearcoatRoughness:.16,envMapIntensity:.41});
const cache=new Map();
function make(p,geo,c,x,y,z,shadow=true){
 if(!c?.isMaterial){if(!cache.has(c))cache.set(c,mat(c));c=cache.get(c)}
 const m=new T.Mesh(geo,c);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;p.add(m);return m
}
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,48,32);
function box(p,c,x,y,z,w,h,d,sh=true){let m=make(p,cube,c,x,y,z,sh);m.scale.set(w,h,d);return m}
function egg(p,c,x,y,z,a,b,d){let m=make(p,sphere,c,x,y,z);m.scale.set(a,b,d);return m}
function rounded(p,c,x,y,z,w,h,d,r){
 const g=new T.BoxGeometry(w,h,d,10,6,8),a=g.attributes.position,b=g.attributes.normal;
 const v=new V(),n=new V(),mx=new V(w/2-r,h/2-r,d/2-r),mn=mx.clone().negate();
 for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i);n.copy(v);v.clamp(mn,mx);n.sub(v).normalize();v.addScaledVector(n,r);a.setXYZ(i,v.x,v.y,v.z);b.setXYZ(i,n.x,n.y,n.z)}
 return make(p,g,c,x,y,z)
}
function tube(p,c,r,pts,N=36,S=12,closed=false){
 let path=new T.CatmullRomCurve3(pts.map(a=>new V(...a)),closed);
 return make(p,new T.TubeGeometry(path,N,r,S,closed),c,0,0,0)
}
function torus(p,c,r,w,y,start=0,len=TAU){
 let m=make(p,new T.TorusGeometry(r,w,32,Math.ceil(128*len/TAU),len),c,0,y,0);
 m.rotation.x=-PI/2;m.rotation.z=start;return m
}
function cyl(p,c,x,y,z,top,bot,h,n=32){return make(p,new T.CylinderGeometry(top,bot,h,n),c,x,y,z)}
function texture(w,h,draw){
 const a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'),w,h);
 const t=new T.CanvasTexture(a);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=min(8,R.capabilities.getMaxAnisotropy());t.encoding=T.sRGBEncoding;return t
}
await stage('Загружаем вид на город…',.15);
const panorama=await new Promise(resolve=>{
 const loader=new T.TextureLoader();let finished=false;
 const finish=(image)=>{if(finished){image?.dispose();return}finished=true;clearTimeout(timeout);resolve(image)};
 const timeout=setTimeout(()=>finish(null),9000);
 loader.load('./skyline.webp',image=>finish(image),undefined,()=>finish(null))
})||texture(256,128,(c,w,h)=>{
 const gradient=c.createLinearGradient(0,0,0,h);
 gradient.addColorStop(0,'#55639b');gradient.addColorStop(.7,'#eb9d87');gradient.addColorStop(1,'#515967');
 c.fillStyle=gradient;c.fillRect(0,0,w,h)
});
await stage('Готовим террасу…',.35);
const skymat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{pano:{value:panorama}},vertexShader:`
varying vec3 wp;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
fragmentShader:`uniform sampler2D pano;
varying vec3 wp;
void main(){
 vec3 n=normalize(wp-cameraPosition);
 float u=atan(n.x,-n.z)/6.2831853+0.5;
 float v=asin(n.y)/.97+0.313;
 vec3 c=texture2D(pano,vec2(u*2.-0.5,clamp(v,0.001,0.999)),0.34).rgb;
 c=mix(c,vec3(.32,.45,.72),smoothstep(.88,1.28,v));
 c=mix(c,vec3(.28,.24,.31),1.-smoothstep(-.05,.11,v));
 gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
 #include <encodings_fragment>
}`});
panorama.wrapS=T.MirroredRepeatWrapping;
const sky=make(scene,new T.SphereGeometry(112,56,36),skymat,0,0,0,false);sky.renderOrder=-10;sky.frustumCulled=false;
const sun=new T.DirectionalLight(0xffce97,1.51);
sun.position.set(-5.3,5.4,-12);scene.add(sun,new T.HemisphereLight(0xffebec,0x70c0ee,.32));
sun.castShadow=true;sun.shadow.mapSize.set(compact?1024:1536,compact?1024:1536);Object.assign(sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.1,far:36});sun.shadow.normalBias=.012;sun.shadow.bias=-.00015;
const fill=new T.DirectionalLight(0xffe6d5,.33);fill.position.set(6,7,5);scene.add(fill);
// Roof deck
const roof=group(scene);
const wood=texture(1024,1024,(ctx,w,h)=>{
 for(let i=0;i<16;i++){
 let y=i*64;ctx.fillStyle='hsl(23 41% '+(43+9*rnd())+'%)';ctx.fillRect(0,y,w,64);
 for(let k=0;k<260;k++){ctx.fillStyle=rnd()<.5?'#48251a1a':'#ffcd8e19';ctx.fillRect(rnd()*w,y+rnd()*62,rnd()*500,.3+rnd()*2)}
 ctx.fillStyle='#432d25';ctx.fillRect(0,y,w,2);ctx.fillRect(rnd()*w,y,1,64)
 }
});wood.repeat.set(3,3);
const deck=mat(0xffdfbe,.55,0,{map:wood,bumpMap:wood,bumpScale:.017});
box(roof,deck,0,-.36,0,17,.34,11,false);
const stucco=texture(256,256,(c,w,h)=>{for(let i=0;i<w*h;i++){let n=196+Math.floor(rnd()*52);c.fillStyle='rgb('+n+','+(n-8)+','+(n-19)+')';c.fillRect(i%w,i>>8,1,1)}});
const stone=mat(0xffeee1,.45,0,{map:stucco,bumpMap:stucco,bumpScale:.005});
const bronze=mat(0x503931,.34,.58),metal=mat(0xfff3e0,.21,.89),gold=plain(0xffdd98), linen=mat(0xfff4dc,.8), coral=mat(0xe96041,.8);
const halo=texture(96,96,c=>{const grd=c.createRadialGradient(48,48,0,48,48,48);grd.addColorStop(0,'white');grd.addColorStop(.18,'#ffba6caa');grd.addColorStop(1,'#ff932100');c.fillStyle=grd;c.fillRect(0,0,96,96)});
function lamp(p,x,y,z){
 let g=group(p,x,y,z);
 box(g,bronze,0,.03,0,.26,.06,.26);box(g,gold,0,.23,0,.19,.36,.19,false);
 box(g,bronze,0,.43,0,.26,.05,.26);
 for(let i of [-1,1])for(let j of [-1,1])box(g,bronze,i*.11,.23,j*.11,.018,.4,.018);
 let o=new T.Sprite(new T.SpriteMaterial({map:halo,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}));o.scale.setScalar(1.3);o.position.set(0,.28,.14);g.add(o);
}
const facade=texture(1024,512,(c,w,h)=>{
 c.fillStyle='#192439';c.fillRect(0,0,w,h);
 for(let i=0;i<16;i++)for(let j=0;j<4;j++){
 const lit=rnd()<.42,grad=c.createLinearGradient(0,j*128,0,j*128+128);
 grad.addColorStop(0,lit?'#b56c47':'#28243a');grad.addColorStop(.58,lit?'#ffd496':'#524256');grad.addColorStop(1,'#291e2a');
 c.fillStyle=grad;c.fillRect(i*64+3,j*128+10,58,106);
 c.fillStyle='#19192491';c.fillRect(i*64+5,j*128+10,rnd()*36,106)
 }
});facade.repeat.set(1,3);
box(roof,plain(0xb9a7a4,{map:facade}),0,-14.5,0,16.6,28,10.65,false);
for(let f=0;f<10;f++){
 box(roof,0x42353c,0,-.58-f*2.33,0,16.91,.22,10.96,false);
 box(roof,plain(0xffaf63),0,-.70-f*2.33,0,16.8,.028,10.85,false);
}
const glass=plain(0xb6edff,{transparent:true,opacity:.075,depthWrite:false});
for(let k of [-1,1]){
 for(let i=0;i<10;i++)box(roof,stone,(i-4.5)*1.052,-.081,k*3.13,1.049,.30,.264);
 for(let i=0;i<6;i++)box(roof,stone,k*5.13,-.081,i-2.5,.264,.30,.997);
 box(roof,gold,0,-.035,k*3.265,10.52,.02,.01,false);
 box(roof,gold,k*5.265,-.035,0,.01,.02,6,false);
 box(roof,glass,0,.30,k*5.45,16.8,.98,.012,false);
 box(roof,glass,k*8.4,.30,0,.012,.98,10.9,false);
 box(roof,metal,0,.806,k*5.45,16.84,.025,.028,false);
 box(roof,metal,k*8.4,.806,0,.028,.025,10.9,false);
 for(let j=-4;j<=4;j++)box(roof,metal,j*2.1,.31,k*5.45,.023,1,.022,false);
 for(let j=-1;j<=1;j++)box(roof,metal,k*8.4,.31,j*2.75,.022,1,.022,false);
 for(let j of [-1,1]){
 let chair=group(roof,k*6.74,-.19,j*1.32);chair.rotation.y=k===1?0:PI;
 for(let a of [-1,1])for(let b of [-1,1])box(chair,bronze,a*.86,.12,b*.39,.08,.24,.08);
 rounded(chair,0x79422b,0,.24,0,2.32,.14,1.03,.05);
 rounded(chair,linen,-.35,.37,0,1.6,.17,1.01,.076);
 rounded(chair,linen,.79,.65,0,.95,.18,1.01,.08).rotation.z=.72;
 rounded(chair,coral,.70,.79,0,.32,.18,.73,.084).rotation.z=.72;
 rounded(chair,0xf5804e,-.7,.47,0,.37,.036,1.03,.017);
 for(let n of [-1,1])box(chair,linen,-.7+.13*n,.49,0,.03,.006,1.03);
 lamp(roof,5.66*k,-.19,3.58*j)
 }
 cyl(roof,bronze,k*6.6,.04,0,.075,.2,.46);cyl(roof,stone,k*6.6,.28,0,.38,.38,.058);lamp(roof,k*6.6,.31,0)
}
// Individually curved palm leaflets
function palm(x,z,h){
 const g=group(roof,x,-.19,z);cyl(g,stone,0,.32,0,.55,.39,.64);cyl(g,bronze,0,.65,0,.50,.50,.02);
 tube(g,0x845336,.104,[[0,.52,0],[.15,h*.56,.08],[0,h,0]]);
 const verts=[],cols=[];
 for(let j=0;j<18;j++){
 const a=j*2.4,l=1.28+rnd()*.94,dy=.55+j*.109;
 const color=new T.Color(j%2?0x33542a:0x193b2e).multiplyScalar(.6+rnd()*.8);
 function pos(u,w,f){return [cos(a)*l*u-sin(a)*w,h+dy*u-1.55*u*u-f,sin(a)*l*u+cos(a)*w]}
 tube(g,0x4f7431,.016,[pos(0,0,0),pos(.48,0,0),pos(1,0,0)],12,5);
 for(let i=1;i<27;i++)for(let k of [-1,1]){
 let t=i/28,b=(.18*sin(PI*t)+.06)*k;
 let base=pos(t,0,0),tail=pos(t+.05,0,0),end=pos(t+.13,b,.15+rnd()*.13),mid=pos(t+.11,b*.74,.052);
 verts.push(...base,...tail,...mid,...base,...mid,...end,...mid,...tail,...end);
 for(let n=0;n<9;n++)cols.push(color.r,color.g,color.b)
 }}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();make(g,geo,mat(0xffffff,.54,0,{vertexColors:true,side:T.DoubleSide}),0,0,0)
}
palm(-6,-3.86,3.12);palm(6.35,-3.94,3.38);palm(7,4,3);palm(-7,4.4,3.22);
for(let k of [-1,1]){
 tube(roof,metal,.039,[[k*4.3,0,3.64],[k*4.3,.49,3.55],[k*4.3,.61,3.21],[k*4.3,.48,2.91],[k*4.3,-.09,2.89]]);
 tube(roof,metal,.039,[[k*3.65,0,3.64],[k*3.65,.49,3.55],[k*3.65,.61,3.21],[k*3.65,.48,2.91],[k*3.65,-.09,2.89]])
}

// Refracted pool floor and water
await stage('Готовим воду…',.52);
const cells=texture(256,256,(ctx,w,h)=>{
 const img=ctx.createImageData(w,h),pts=Array.from({length:64},()=>[rnd(),rnd()]);
 for(let i=0;i<w*h;i++){
 let x=i%w/w*8,y=Math.floor(i/w)/h*8,ix=Math.floor(x),iy=Math.floor(y),f=20,s=20;
 for(let a=ix-1;a<=ix+1;a++)for(let b=iy-1;b<=iy+1;b++){
 const p=pts[(a+8)%8*8+(b+8)%8],r=(a+p[0]-x)**2+(b+p[1]-y)**2;
 if(r<f){s=f;f=r}else if(r<s)s=r
 }
 let v=Math.exp(-10*(sqrt(s)-sqrt(f)));img.data.set([255*v,255*sqrt(f),255*rnd(),255],4*i)
 }ctx.putImageData(img,0,0)
});cells.encoding=T.LinearEncoding;
const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(960,540);
const U={tm:{value:0},mirrorMap:{value:target.texture},reflectVP:{value:new T.Matrix4()},caus:{value:cells},
splashes:{value:Array.from({length:5},()=>new V(0,0,-30))},objects:{value:Array.from({length:5},()=>new V())}};
const water=make(scene,new T.PlaneGeometry(10.015,6.015,compact?100:150,compact?60:90),new T.ShaderMaterial({uniforms:U,vertexShader:`
uniform float tm;
uniform vec3 splashes[5];
varying vec3 pos;
varying vec2 slope;
void main(){
 vec2 p=vec2(position.x,-position.y);
 float t=tm;
 vec4 a=vec4(dot(p,vec2(2.7,4.2))+1.95*t,dot(p,vec2(-5.3,1.4))+2.5*t,dot(p,vec2(-2.5,-7.7))+2.76*t,dot(p,vec2(7.7,-6.6))+3.2*t);
 vec4 c=cos(a)*vec4(.015,.012,.007,.005);
 float y=dot(sin(a),vec4(.015,.012,.007,.005));
 slope=vec2(dot(c,vec4(2.7,-5.3,-2.5,7.7)),dot(c,vec4(4.2,1.4,-7.7,-6.6)));
 for(int i=0;i<5;i++){
 vec2 d=p-splashes[i].xy;float age=t-splashes[i].z;
 float r=length(d),q=r-age*2.25;
 float amp=.095*exp(-3.3*q*q-age*.94);
 y+=sin(12.*q)*amp;
 slope+=d/max(.01,r)*amp*(12.*cos(12.*q)-6.6*q*sin(12.*q));
 }
 pos=vec3(p.x,y,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`,fragmentShader:`
uniform float tm;
uniform vec3 objects[5];
uniform sampler2D mirrorMap,caus;
uniform mat4 reflectVP;
varying vec3 pos;varying vec2 slope;
void main(){
 float t=tm;vec2 p=pos.xz;
 vec3 v=normalize(cameraPosition-pos);
 vec2 s=slope;
 s+=.022*vec2(sin(16.*p.x+9.*p.y+t*3.+sin(p.y*6.)),cos(15.*p.y-12.*p.x+3.1*t+sin(p.x*5.)));
 s+=.012*vec2(sin(33.*p.x-7.*p.y+t*4.),sin(24.*p.y+17.*p.x-t*4.));
 float shade=1.,ambient=1.;
 for(int i=0;i<5;i++){
 vec2 q=p-objects[i].xy;float size=objects[i].z,d=length(q);
 float e=d-size*.86;
 s+=.055*q/max(d,.04)*sin(28.*e-t*4.5)*exp(-4.6*abs(e));
 shade*=1.-.48*exp(-pow(length(q-vec2(.19,.35)*size)/size,2.)*1.35);
 ambient*=1.-.48*exp(-d*d/(size*size)*1.7);
 }
 vec3 n=normalize(vec3(-s.x,1.,-s.y));
 vec3 ray=refract(-v,n,.751);
 vec2 wall=(sign(ray.xz)*vec2(5.,3.)-p)/max(abs(ray.xz),vec2(.0001))*sign(ray.xz);
 float floorD=(1.63+pos.y)/max(-ray.y,.01);
 float depth=min(floorD,min(wall.x,wall.y));
 vec3 hit=pos+ray*depth;
 vec2 uv=hit.xz;
 if(depth<floorD)uv=vec2(wall.x<wall.y?hit.z:hit.x,hit.y);
 vec2 grid=uv*7.;
 vec2 edge=abs(fract(grid)-.5);
 float aa=clamp(length(fwidth(grid))*.38,.01,.23);
 float grout=smoothstep(.47-aa,.47+aa,max(edge.x,edge.y));
 float mosaic=fract(sin(dot(floor(grid),vec2(34.13,91.5)))*4125.);
 vec2 u=uv*.398;
 u+=.063*vec2(sin(uv.y*3.+t*.84),sin(uv.x*3.4-t*.7))+.033*vec2(sin(uv.x*4.+uv.y*5.+t),cos(uv.x*6.-uv.y*4.+t*.9));
 float f1=texture2D(caus,u+t*.027).r;
 float f2=texture2D(caus,u.yx*1.24-t*.022).r;
 float lines=pow(max(.0,f1+f2),1.7);
 vec3 col=mix(vec3(.002,.185,.315),vec3(.004,.52,.62),.42+.24*mosaic+.13*sin(hit.x*1.5+hit.z*2.));
 if(depth<floorD)col*=.64;
 col+=vec3(.09,.13,.11)*grout*.52;
 col+=vec3(.25,.57,.53)*lines*.52;
 col+=vec3(.01,.19,.18)*exp(-2.*abs(hit.y));
 col*=shade*ambient*.92;
 vec4 proj=reflectVP*vec4(pos,1.);
 vec2 coord=proj.xy/proj.w*.5+.5;
 vec2 wave=(viewMatrix*vec4(n.x,0.,n.z,0.)).xy;
 coord+=vec2(wave.x,wave.y+n.z*.36)*.17;
 vec3 ref=texture2D(mirrorMap,clamp(coord,.002,.998)).rgb;
 float fres=.135+.65*pow(1.-clamp(dot(v,n),0.,1.),3.);
 float colorSpan=max(max(ref.r,ref.g),ref.b)-min(min(ref.r,ref.g),ref.b);
 fres+=.205*smoothstep(.32,.78,colorSpan);
 col=mix(col,ref,min(.93,fres));
 float glint=max(dot(reflect(-v,n),normalize(vec3(-.39,.104,-1.))),0.);
 col+=vec3(1.,.57,.23)*(.20*pow(glint,24.)+1.95*pow(glint,380.)+3.*pow(glint,1300.));
 gl_FragColor=vec4(col,1.);
 #include <encodings_fragment>
}`}),0,0,0,false);
water.frustumCulled=false;

// Inflatables
await stage('Готовим игрушки…',.67);
const toys=[];
function toy(x,z,size,angle){
 const g=group(scene,x,0,z);g.userData={x,z,size,angle,vx:0,vz:0};toys.push(g);return g
}
const pink=vinyl(0xff1268),rose=vinyl(0xff4087),yellow=vinyl(0xffc000,.29),black=vinyl(0x161225),white=vinyl(0xfff8ea),orange=vinyl(0xff6103);
const eyeshine=plain(0xfffaff);
let duck=toy(-1.18,1.05,.77,-.50);
egg(duck,yellow,-.04,.22,0,.76,.53,.555);
egg(duck,yellow,.29,.88,0,.511,.5,.5);
egg(duck,orange,.826,.707,0,.286,.105,.27);
egg(duck,orange,.822,.787,0,.307,.098,.29);
egg(duck,0xc04316,.996,.746,0,.119,.018,.213);
egg(duck,yellow,-.622,.405,0,.326,.156,.285).rotation.z=-.66;
for(let k of [-1,1]){
 egg(duck,yellow,-.17,.314,k*.448,.436,.244,.154).rotation.z=-.23;
 egg(duck,black,.594,.969,k*.38,.092,.102,.083);
 egg(duck,eyeshine,.639,1.009,k*.442,.025,.025,.025);
 egg(duck,eyeshine,.66,.953,k*.429,.011,.011,.011);
 egg(duck,0xbd450a,.868,.88,k*.092,.025,.008,.014);
}
const flamingo=toy(1.81,-.74,1.27,3.54);
torus(flamingo,pink,.896,.318,.188);
torus(flamingo,rose,1.212,.008,.20);
torus(flamingo,rose,.579,.009,.20);
function loft(p,c,points,radii){
 let path=new T.CatmullRomCurve3(points.map(q=>new V(...q))),g=new T.TubeGeometry(path,90,1,36,false),v=g.attributes.position;
 for(let i=0;i<=90;i++){
 const center=path.getPointAt(i/90),u=path.getUtoTmapping(i/90)*(radii.length-1);
 const r=T.MathUtils.lerp(radii[Math.floor(u)],radii[Math.min(radii.length-1,Math.floor(u)+1)],u%1);
 for(let j=0;j<=36;j++){
 let n=i*37+j,a=new V().fromBufferAttribute(v,n).sub(center).multiplyScalar(r).add(center);
 v.setXYZ(n,a.x,a.y,a.z)
 }}
 g.computeVertexNormals();return make(p,g,c,0,0,0)
}
loft(flamingo,pink,[[.83,.19,0],[.94,.52,0],[.86,.94,0],[.72,1.36,0],[.78,1.7,0],[1.04,1.88,0],[1.3,1.84,0]],[.293,.243,.177,.16,.17,.22,.186]);
egg(flamingo,pink,1.163,1.837,0,.339,.251,.254);
egg(flamingo,white,1.43,1.776,0,.219,.182,.2).rotation.z=-.35;
loft(flamingo,black,[[1.52,1.782,0],[1.641,1.68,0],[1.675,1.527,0],[1.618,1.391,0]],[.144,.13,.088,.005]);
for(let k of [-1,1]){
 egg(flamingo,black,1.29,1.903,k*.225,.058,.062,.032);
 egg(flamingo,eyeshine,1.305,1.927,k*.252,.013,.013,.013);
 for(let i=0;i<3;i++){
 let feather=egg(flamingo,i===1?pink:rose,-.126-.078*i,.37+.09*i,k*(1.042-.06*i),.609-.054*i,.125,.139);
 feather.rotation.z=-.16-i*.052
 }
 egg(flamingo,pink,-1.088,.488,k*.095,.406,.133,.15).rotation.z=-.62
}
let ball=toy(.49,1.88,.496,0),spin=group(ball,0,.332,0);
[vinyl(0xff343e),white,vinyl(0x00a6ef),white,yellow,white].forEach((c,i)=>{
 let g=new T.SphereGeometry(.497,24,44,i*PI/3,PI/3+.0005),v=g.attributes.position;
 for(let j=0;j<v.count;j++){let a=new V().fromBufferAttribute(v,j).multiplyScalar(1+.016*sin(PI*(j%25)/24));v.setXYZ(j,a.x,a.y,a.z)}
 g.computeVertexNormals();make(spin,g,c,0,0,0)
});
for(let k of [-1,1])egg(spin,white,0,k*.493,0,.117,.02,.117);
const red=vinyl(0xf23a12),rope=mat(0xffedd5,.8);
let buoy=toy(3.43,1.3,.786,.32);
for(let i=0;i<4;i++){
 let a=i*PI/2;torus(buoy,red,.528,.185,.115,a,PI/3+.002);torus(buoy,white,.528,.19,.115,a+PI/3,PI/6+.002);
}
tube(buoy,rope,.022,Array.from({length:48},(_,i)=>{let a=i*TAU/48+PI/12,r=.763-.058*cos(4*a);return [r*cos(a),.118-.046*sin(4*a),r*sin(a)]}),120,8,true);
let boat=toy(-3.16,-.85,.99,-.17);
const navy=mat(0x15213c,.53),teak=mat(0x91482d,.52);
function hull(c,y,a,b,h){
 const m=cyl(boat,c,0,y,0,a,b,h,48);m.scale.z=.513;return m
}
hull(navy,.102,.935,.69,.467);hull(0xd98837,.261,.919,.902,.045);hull(teak,.339,.953,.937,.061);hull(0xe4a85d,.373,.89,.883,.02);
for(let k of [-1,1])for(let i=-2;i<=2;i++){let x=i*.282;egg(boat,metal,x,.15,k*.439*sqrt(1-x*x/.744),.065,.065,.028);egg(boat,navy,x,.15,k*.455*sqrt(1-x*x/.744),.045,.045,.02)}
cyl(boat,teak,0,1.16,0,.029,.045,1.86);
for(let y of [.57,1.67])box(boat,teak,0,y,0,1.568,.049,.048);
const sailTex=texture(512,512,c=>{
 c.fillStyle='#19273f';c.fillRect(0,0,512,512);
 c.fillStyle='#ffedcd';
 for(let i=0;i<2;i++){c.save();c.translate(256,351);c.rotate(i?.34:-.34);c.fillRect(-145,-12,290,24);
 for(let k of [-1,1])for(let j of [-1,1]){c.beginPath();c.arc(k*145,j*12,19,0,TAU);c.fill()}c.restore()}
 c.beginPath();c.ellipse(256,195,103,91,0,0,TAU);c.fill();
 for(let k=-1;k<=1;k++)c.fillRect(244+k*32,261,24,40);
 c.fillStyle='#19273f';for(let k of [-1,1]){c.beginPath();c.ellipse(256+k*42,202,25,30,k*.53,0,TAU);c.fill()}
 c.beginPath();c.moveTo(256,224);c.lineTo(242,246);c.lineTo(270,246);c.fill()
});
const sg=new T.PlaneGeometry(1.4,1.094,32,28),sv=sg.attributes.position;
for(let j=0;j<sv.count;j++){let y=sv.getY(j),x=sv.getX(j);sv.setXYZ(j,x*(1.0-y*.155),y,.065+.221*cos(y*2.85)+.017*sin(x*14))}sg.computeVertexNormals();
make(boat,sg,mat(0xffffff,.69,0,{side:T.DoubleSide,map:sailTex}),0,1.12,0);
for(let k of [-1,1])tube(boat,rope,.009,[[k*.77,1.666,0],[k*.813,.936,.12],[k*.853,.361,0]],12,6);
let flag=make(boat,new T.PlaneGeometry(.536,.256,16,3),mat(0xfa3f26,.65,0,{side:T.DoubleSide}),-.27,1.933,0);
egg(boat,metal,0,2.104,0,.057,.057,.057);

// Interaction and camera
const mirrorClip=[new T.Plane(new V(0,1,0),.012)],look=new V();
let time=0,mode=1,paused=false,tour=false,shot=0,clean=false,tipTimer,selected=0;
const cam={a:.14,e:.29,r:8.6,y:.88,x:0,z:0},goal={...cam};
function message(str,ms=3000){clearTimeout(tipTimer);$('#tip').textContent=str;$('#tip').style.opacity=1;tipTimer=setTimeout(()=>$('#tip').style.opacity=0,ms)}
const buttons=[...document.querySelectorAll('[data-view]')];
function status(){
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',selected===i&&!tour));
 $('#tour').setAttribute('aria-pressed',tour);
 $('#play').title=paused?'Продолжить':'Пауза';$('#play').setAttribute('aria-label',$('#play').title);
 $('#play svg').innerHTML=paused?'<path fill="currentColor" d="M7 4L20 12 7 20Z"/>':'<path stroke-width="3.6" d="M8 5v14m8-14v14"/>';
}
function view(i){
 selected=i;tour=false;
 let [a,e,r,y,x,z]=[[.10,.248,8.63,.65,0,0],[-.24,.185,4.87,.48,-.67,.24],[.001,1.494,9.78,.05,0,0]][i];
 Object.assign(goal,{a:a+TAU*Math.round((cam.a-a)/TAU),e,r,y,x,z});status()
}
buttons.forEach((b,i)=>b.onclick=()=>view(i));
function fit(){
 const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();
 let density=[.85,(compact?1:Math.min(1.5,devicePixelRatio)),2][mode];
 let ratio=min(density,sqrt([1150000,2300000,8400000][mode]/(w*h)),R.capabilities.maxTextureSize/max(w,h));
 R.setPixelRatio(ratio);R.setSize(w,h,false);
 target.setSize(Math.max(1,Math.floor(w*ratio*[.42,.62,.86][mode])),Math.max(1,Math.floor(h*ratio*[.42,.62,.86][mode])));
 R.shadowMap.enabled=mode!==0;$('#quality').textContent=['Эко','HD','2×'][mode];
}
window.addEventListener('resize',fit);fit();view(0);Object.assign(cam,goal);
$('#quality').onclick=()=>{mode=(mode+1)%3;fit();message(['Экономичный режим','Высокое качество','Максимальная детализация'][mode])};
function hideMenu(h){clean=h;document.body.classList.toggle('hide',h);
 for(let e of document.querySelectorAll('.toolbar'))e.inert=h}
$('#clean').onclick=()=>hideMenu(true);
$('#play').onclick=()=>{paused=!paused;status()};
let tourClock=0;
$('#tour').onclick=()=>{tour=!tour;selected=-1;paused=false;tourClock=0;status()};
document.addEventListener('keydown',e=>{
 if(e.code==='Escape')hideMenu(false);
 if(e.code==='KeyH')hideMenu(!clean);
 if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();$('#play').click()}
 if(['Digit1','Digit2','Digit3'].includes(e.code))view(Number(e.code.slice(-1))-1)
});
function draw(){
 const narrow=clamp((1.28-camera.aspect)/.86,0,1);
 const portrait=max(1,(1.23/camera.aspect)**.85);
 let radius=cam.r*portrait,el=cam.e+narrow*.065*cos(cam.e),az=cam.a+narrow*.14*cos(cam.e);
 look.set(cam.x,cam.y,cam.z);
 camera.position.set(radius*cos(el)*sin(az),radius*sin(el),radius*cos(el)*cos(az)).add(look);
 camera.lookAt(look);camera.updateMatrixWorld();
 mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
 mirror.position.copy(camera.position);mirror.position.y*=-1;mirror.up.set(0,-1,0);
 mirror.lookAt(look.x,-look.y,look.z);mirror.updateMatrixWorld();
 U.reflectVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 roof.visible=water.visible=false;R.clippingPlanes=mirrorClip;
 R.setRenderTarget(target);R.render(scene,mirror);
 roof.visible=water.visible=true;R.clippingPlanes=[];R.setRenderTarget(null);R.render(scene,camera)
}
$('#photo').onclick=()=>{
 const w=camera.aspect>1?3840:Math.round(3840*camera.aspect),h=camera.aspect>1?Math.round(3840/camera.aspect):3840;
 try{
 R.setPixelRatio(1);R.setSize(w,h,false);target.setSize(Math.round(w*.65),Math.round(h*.65));draw();
 canvas.toBlob(blob=>{if(!blob){message('Не удалось создать кадр');return}const link=document.createElement('a');link.download='Rooftop-'+Date.now()+'.png';link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)},'image/png');
 }finally{fit();draw()}
};
const ray=new T.Raycaster(),sea=new T.Plane(new V(0,1,0),0),pointers=new Map();
let drag=null;
function mapPointer(e){
 ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
 return ray.ray.intersectPlane(sea,new V())
}
function wave(x,z,k=1){
 U.splashes.value[shot++%5].set(x,z,time);
 for(let g of toys){
 const u=g.userData,dx=g.position.x-x,dz=g.position.z-z,f=k*1.63/(.31+dx*dx+dz*dz);
 u.vx+=dx*f;u.vz+=dz*f
 }}
function manual(){if(tour||selected!==-1){tour=false;selected=-1;status()}}
function span(){let [a,b]=[...pointers.values()];return max(2,Math.hypot(a.x-b.x,a.y-b.y))}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>=2){manual();drag={span:span(),r:goal.r};return}
 let hit=mapPointer(e),obj=ray.intersectObjects(toys,true)[0]?.object;
 while(obj&&!toys.includes(obj))obj=obj.parent;
 drag={x:e.clientX,y:e.clientY,a:goal.a,e:goal.e,obj,hit,move:false};
 if(obj){manual();drag.base=obj.position.clone();obj.userData.vx=obj.userData.vz=0}
};
canvas.onpointermove=e=>{
 if(!drag||!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(drag.span){if(pointers.size>=2)goal.r=clamp(drag.r*drag.span/span(),3.4,17);return}
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.move&&Math.hypot(dx,dy)<4)return;
 drag.move=true;manual();
 if(drag.obj&&drag.hit){
 let hit=mapPointer(e);if(!hit)return;
 let u=drag.obj.userData,p=drag.obj.position;
 let x=clamp(drag.base.x+hit.x-drag.hit.x,u.size-5,5-u.size),z=clamp(drag.base.z+hit.z-drag.hit.z,u.size-3,3-u.size);
 u.vx=clamp((x-p.x)*13,-2,2);u.vz=clamp((z-p.z)*13,-2,2);
 u.x=p.x=x;u.z=p.z=z;
 if(!paused&&(!drag.last||time-drag.last>.3)){wave(x,z,.15);drag.last=time}
 }else{goal.a=drag.a-dx*.006;goal.e=clamp(drag.e+dy*.005,.055,1.547)}
};
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);
 if(drag&&!drag.span&&!drag.move){
 if(clean)hideMenu(false);
 else if(drag.obj){wave(drag.obj.position.x,drag.obj.position.z);drag.obj.userData.vx+=1.46}
 else if(drag.hit&&abs(drag.hit.x)<5&&abs(drag.hit.z)<3)wave(drag.hit.x,drag.hit.z);
 }drag=null
};
canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null};
canvas.onwheel=e=>{e.preventDefault();manual();goal.r=clamp(goal.r*Math.exp(e.deltaY*.001),3.4,17)};
function simulate(dt){
 time+=dt;U.tm.value=time;
 for(let i=0;i<5;i++){
 let g=toys[i],u=g.userData,p=g.position;
 if(g!==drag?.obj&&dt>0){
 u.vx+=(u.x+.24*sin(time*.53+i*2)-p.x-1.32*u.vx)*dt;
 u.vz+=(u.z+.22*cos(time*.61+i*2)-p.z-1.32*u.vz)*dt;
 p.x+=dt*u.vx;p.z+=dt*u.vz;
 }
 }
 for(let step=0;step<3;step++)toys.forEach((g,i)=>{
 let u=g.userData,p=g.position;
 for(let j=0;j<i;j++){
 let h=toys[j],v=h.userData,x=p.x-h.position.x,z=p.z-h.position.z,d=Math.hypot(x,z)||.001,over=u.size+v.size-d;
 if(over>0){x/=d;z/=d;
 const ratio=drag?.obj===g?0:drag?.obj===h?1:.5;
 p.x+=x*over*ratio;p.z+=z*over*ratio;
 h.position.x-=x*over*(1-ratio);h.position.z-=z*over*(1-ratio);
 let force=Math.min(0,(u.vx-v.vx)*x+(u.vz-v.vz)*z)*.76;
 u.vx-=force*x;u.vz-=force*z;v.vx+=force*x;v.vz+=force*z;
 }}
 if(abs(p.x)>5-u.size)u.vx*=-.58;if(abs(p.z)>3-u.size)u.vz*=-.58;
 p.x=clamp(p.x,u.size-5,5-u.size);p.z=clamp(p.z,u.size-3,3-u.size)
 });
 toys.forEach((g,i)=>{
 let u=g.userData,p=g.position;
 p.y=.026*sin(time*2+i)+.014*cos(time*2.79+i*2);
 for(let a of U.splashes.value){let age=time-a.z,q=Math.hypot(a.x-p.x,a.y-p.z)-age*2.25;p.y+=.059*sin(8*q)*Math.exp(-3*q*q-age)}
 g.rotation.set(.045*cos(time*2+i),u.angle+.24*sin(time*.59+i),.043*sin(time*2.12+i));U.objects.value[i].set(p.x,p.z,u.size)
 });
 spin.rotation.set(time*.24,time*.33,.75);
 let pos=flag.geometry.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setZ(i,.064*sin(18*pos.getX(i)+time*4.5)*(.27-pos.getX(i))*2);
 pos.needsUpdate=true
}
await stage('Настраиваем свет…',.82);
const studio=new T.Scene();studio.add(sky);
for(let [x,y,z,w,h] of [[-5,4,-10,5,3],[8,6,3,3,7],[-8,4,5,2,6],[1,8,2,7,2]]){
 const q=make(studio,new T.PlaneGeometry(w,h),plain(new T.Color(2.1,2.05,1.89),{side:T.DoubleSide}),x,y,z,false);q.lookAt(0,0,0)
}
const pmrem=new T.PMREMGenerator(R);
const cubeTarget=new T.WebGLCubeRenderTarget(compact?64:128,{type:T.HalfFloatType});
new T.CubeCamera(.1,150,cubeTarget).update(R,studio);
scene.environment=pmrem.fromCubemap(cubeTarget.texture).texture;
cubeTarget.dispose();pmrem.dispose();scene.add(sky);


await stage('Открываем бассейн…',.96);
let previous=performance.now();
function frame(now){
 const dt=clamp((now-previous)/1000,0,.06);previous=now;
 if(tour&&!paused){
 tourClock+=dt;const f=tourClock*.21;
 goal.a=TAU*Math.round(cam.a/TAU)+.54*sin(f);goal.e=.255+.175*sin(f*.86);goal.r=6.88+1.58*cos(f);goal.y=.76;goal.x=.67*sin(f*.7);goal.z=.22;
 }
 let still=true;
 for(let key of Object.keys(cam)){let delta=goal[key]-cam[key];if(abs(delta)>.0001)still=false;cam[key]+=delta*(1-Math.exp(-dt*6))}
 if(!paused||!still||drag||needsPaint){simulate(paused?0:dt);draw();needsPaint=false}
 requestAnimationFrame(frame)
}
let needsPaint=true;window.addEventListener('resize',()=>needsPaint=true);
$('#quality').addEventListener('click',()=>needsPaint=true);
frame(previous);$('#load-progress').value=1;start.style.opacity=0;start.style.pointerEvents='none';start.setAttribute('aria-hidden','true');message($('#tip').textContent,5500);
}
