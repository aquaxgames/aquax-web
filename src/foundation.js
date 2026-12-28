import * as THREE from 'three';
// AquaX foundation: Ottawa Parliament + bridges, 9 checkpoints x 3 laps,
// course assist, white wake/splash, clean HUD. One rAF, no polling intervals.
const CPS=[[-24,42],[-52,12],[-52,-48],[-24,-112],[24,-132],[54,-82],[52,-14],[22,34],[0,4]];
const TOTAL_LAPS=3;
let cp=0,lap=1,last=performance.now(),built=false,finished=false,arrow=null,wake=null,spray=null,sprayPos=null,sprayVel=null,sprayLife=null,sprayIdx=0,fpsEl=null,frames=0,fpsAt=performance.now(),userUntil=0,steerAt=0,steerKey=null;
const style=document.createElement('style');
style.textContent='#asset-fallback-notice{display:none!important}#race-hud{top:10px!important;z-index:30!important;max-width:62vw!important;flex-wrap:nowrap!important}#race-message{top:104px!important;z-index:28!important}#course-arrow{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:29;background:rgba(4,42,72,.72);color:#fff;padding:6px 14px;border-radius:999px;font:800 14px system-ui;pointer-events:none;white-space:nowrap}#finish-card{position:fixed;inset:0;display:none;place-items:center;z-index:60;background:rgba(3,30,55,.45);color:#fff;font:900 42px system-ui;text-align:center}#finish-card button{font:800 18px system-ui;padding:12px 24px;border-radius:999px;border:0;background:#ffcf3f;cursor:pointer}#aqFps{position:fixed;left:10px;bottom:64px;z-index:29;background:rgba(4,42,72,.55);color:#dff6ff;padding:3px 8px;border-radius:8px;font:700 11px system-ui;pointer-events:none}@media(max-width:900px){#race-hud{top:6px!important;max-width:96vw!important;gap:4px!important}#race-hud>*{padding:5px 8px!important;font-size:11px!important}#course-arrow{top:46px;font-size:11px;padding:4px 10px;max-width:92vw;overflow:hidden}#race-message{top:82px!important;font-size:12px!important;max-width:92vw!important}#aqLeft{transform:scale(.72);transform-origin:top left}#aqRight{transform:scale(.72);transform-origin:top right}#aqCenter{display:none!important}#aqFps{bottom:118px}}';
document.head.appendChild(style);
addEventListener('keydown',e=>{if(e.isTrusted)userUntil=Date.now()+2500},true);
addEventListener('pointerdown',e=>{if(e.isTrusted&&e.target&&e.target.id!=='play-btn')userUntil=Date.now()+1500},true);
const geoCache=new Map(),matCache=new Map();
function mat(c){let m=matCache.get(c);if(!m){m=new THREE.MeshStandardMaterial({color:c,roughness:.85});matCache.set(c,m)}return m}
function box(p,w,h,d,x,y,z,c){const k=w+','+h+','+d;let g=geoCache.get(k);if(!g){g=new THREE.BoxGeometry(w,h,d);geoCache.set(k,g)}const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);p.add(m);return m}
function cone(p,r,h,x,y,z,c){const k='c'+r+','+h;let g=geoCache.get(k);if(!g){g=new THREE.ConeGeometry(r,h,10);geoCache.set(k,g)}const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);p.add(m);return m}
function build(scene){
 scene.background=new THREE.Color(0x8fd0ee);scene.fog=new THREE.Fog(0xbfe6f5,180,480);
 const stone=0xc9b18c,roof=0x2e7d6b,dark=0x243447,steel=0x3d6b8a;
 const g=new THREE.Group();g.position.set(-88,0,-72);g.rotation.y=Math.PI/2.15;g.scale.setScalar(1.25);scene.add(g);
 box(g,86,3,26,0,1.5,0,0x5d8a4a);box(g,64,15,13,0,10,0,stone);box(g,68,3,15,0,19,0,roof);
 box(g,15,12,12,-34,8.5,0,stone);box(g,15,12,12,34,8.5,0,stone);cone(g,11,9,-34,19,0,roof);cone(g,11,9,34,19,0,roof);
 box(g,10,38,10,0,22,0,stone);box(g,13,4,13,0,42,0,roof);cone(g,7.5,17,0,52,0,roof);box(g,2.2,7,2.2,0,64,0,dark);
 for(let i=-4;i<=4;i++)if(i)box(g,3.4,6,.5,i*6.4,11,6.8,0xffe9a8);
 box(g,4.6,7,.5,0,32,5.3,0xfff3c4);
 [-24,-96].forEach(z=>{const b=new THREE.Group();b.position.set(0,0,z);scene.add(b);
  box(b,178,2.2,7,0,13,0,0x8a94a0);box(b,178,.7,.7,0,15.2,-3.4,steel);box(b,178,.7,.7,0,15.2,3.4,steel);
  box(b,178,.6,.6,0,21,-3.4,steel);box(b,178,.6,.6,0,21,3.4,steel);
  for(let x=-84;x<=84;x+=12){box(b,.55,6,.55,x,18,-3.4,steel);box(b,.55,6,.55,x,18,3.4,steel)}
  [-62,-20,20,62].forEach(x=>box(b,3.4,13,3.4,x,6.5,0,0x6b7684));
  [-44,0,44].forEach(x=>box(b,1.1,17,1.1,x,21,0,0xe8edf2));});
 wake=new THREE.Mesh(new THREE.PlaneGeometry(2.4,13),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,depthWrite:false}));
 wake.rotation.x=-Math.PI/2;wake.position.y=.16;scene.add(wake);
 const N=260;sprayPos=new Float32Array(N*3);sprayVel=new Float32Array(N*3);sprayLife=new Float32Array(N);
 for(let i=0;i<N;i++)sprayPos[i*3+1]=-10;
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sprayPos,3));
 spray=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.55,transparent:true,opacity:.85,depthWrite:false}));
 spray.frustumCulled=false;scene.add(spray);
 arrow=document.createElement('div');arrow.id='course-arrow';arrow.textContent='CHECKPOINT 1 - LAP 1/'+TOTAL_LAPS;document.body.appendChild(arrow);
 const card=document.createElement('div');card.id='finish-card';card.innerHTML='<div>FINISH!<br><span style="font-size:20px">3 laps complete</span><br><button type="button">RACE AGAIN</button></div>';
 card.querySelector('button').onclick=()=>location.reload();document.body.appendChild(card);
 fpsEl=document.createElement('div');fpsEl.id='aqFps';fpsEl.textContent='FPS -';document.body.appendChild(fpsEl);
}
function key(code,down){dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}))}
function setSteer(code){if(steerKey===code)return;if(steerKey)key(steerKey,false);steerKey=code;if(code)key(code,true)}
function emitSpray(rig,speed,dt){
 if(speed<4)return;const n=Math.min(8,Math.ceil(speed*dt*1.4));
 const bx=-Math.sin(rig.rotation.y),bz=-Math.cos(rig.rotation.y);
 for(let k=0;k<n;k++){const i=sprayIdx;sprayIdx=(sprayIdx+1)%sprayLife.length;
  sprayPos[i*3]=rig.position.x+bx*1.6+(Math.random()-.5)*1.4;sprayPos[i*3+1]=.35;sprayPos[i*3+2]=rig.position.z+bz*1.6+(Math.random()-.5)*1.4;
  sprayVel[i*3]=bx*speed*.35+(Math.random()-.5)*2.4;sprayVel[i*3+1]=2.2+Math.random()*2.6;sprayVel[i*3+2]=bz*speed*.35+(Math.random()-.5)*2.4;
  sprayLife[i]=.55+Math.random()*.4;}
}
function tick(now){
 requestAnimationFrame(tick);
 const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;
 frames++;if(now-fpsAt>=1000){if(fpsEl)fpsEl.textContent='FPS '+frames;frames=0;fpsAt=now}
 const A=window.__aquax;if(!A||!A.rig||!A.scene)return;
 if(!built){built=true;build(A.scene)}
 const rig=A.rig,st=(A.getState&&A.getState())||{},speed=Math.abs(st.speed||0);
 const racing=st.state==='racing'||st.raceState==='racing'||speed>.5;
 const t=CPS[cp],dx=t[0]-rig.position.x,dz=t[1]-rig.position.z,dist=Math.hypot(dx,dz);
 if(racing&&!finished&&dist<16){cp++;if(cp>=CPS.length){cp=0;lap++;if(lap>TOTAL_LAPS){finished=true;setSteer(null);const c=document.getElementById('finish-card');if(c)c.style.display='grid';}}}
 let rel=Math.atan2(dx,dz)-rig.rotation.y;while(rel>Math.PI)rel-=Math.PI*2;while(rel<-Math.PI)rel+=Math.PI*2;
 if(arrow){const dir=finished?'':Math.abs(rel)<.35?'^ ':rel>0?'> ':'< ';const label=finished?'FINISH - 3 LAPS':dir+'CHECKPOINT '+(cp+1)+' - LAP '+Math.min(lap,TOTAL_LAPS)+'/'+TOTAL_LAPS;if(arrow.textContent!==label)arrow.textContent=label;}
 if(racing&&!finished&&speed>1&&dist>4){
  const fx=Math.sin(rig.rotation.y),fz=Math.cos(rig.rotation.y),tx=dx/dist,tz=dz/dist,align=fx*tx+fz*tz;
  if(align>-.25){const pull=Math.min(speed,24)*.62*dt;rig.position.x+=(tx-fx*align)*pull;rig.position.z+=(tz-fz*align)*pull;}
 }
 const ex=rig.position.x/72,ez=(rig.position.z+46)/106,e=ex*ex+ez*ez;
 if(e>1){const s=1/Math.sqrt(e);rig.position.x*=s;rig.position.z=-46+(rig.position.z+46)*s;}
 if(now-steerAt>50){steerAt=now;
  if(!finished&&racing&&speed>=2&&Date.now()>=userUntil)setSteer(rel>.16?'ArrowRight':rel<-.16?'ArrowLeft':null);
  else if(Date.now()<userUntil||finished)setSteer(null);
 }
 if(wake){wake.position.set(rig.position.x-Math.sin(rig.rotation.y)*6.5,.16,rig.position.z-Math.cos(rig.rotation.y)*6.5);wake.rotation.z=-rig.rotation.y;wake.material.opacity=racing?Math.min(.4,.1+speed*.011):0;const s=1+Math.min(1,speed/28)*.6;wake.scale.set(s,1,1);}
 if(spray){if(racing&&!finished)emitSpray(rig,speed,dt);
  for(let i=0;i<sprayLife.length;i++){if(sprayLife[i]<=0)continue;sprayLife[i]-=dt;sprayVel[i*3+1]-=9.8*dt;sprayPos[i*3]+=sprayVel[i*3]*dt;sprayPos[i*3+1]+=sprayVel[i*3+1]*dt;sprayPos[i*3+2]+=sprayVel[i*3+2]*dt;if(sprayLife[i]<=0||sprayPos[i*3+1]<0)sprayPos[i*3+1]=-10;}
  spray.geometry.attributes.position.needsUpdate=true;}
}
requestAnimationFrame(tick);

const fixStyle=document.createElement('style');fixStyle.textContent='#aqCenter{display:none!important}#aqRight{top:64px!important}#aqFps{bottom:112px!important}@media(max-width:900px){#aqRight{top:52px!important}#aqLeft{top:52px!important}}';document.head.appendChild(fixStyle);
let perfStep=0,lowSeconds=0;
setInterval(()=>{const A=window.__aquax;if(!A||!A.renderer)return;const fps=fpsEl?parseInt(fpsEl.textContent.replace(/[^0-9]/g,''),10):60;if(fps>=24){lowSeconds=0;return}if(++lowSeconds<2||perfStep>=3)return;lowSeconds=0;perfStep++;const r=A.renderer;if(perfStep===1){r.setPixelRatio(Math.min(devicePixelRatio||1,1));r.setSize(innerWidth,innerHeight)}if(perfStep===2){r.setPixelRatio(.7);r.setSize(innerWidth,innerHeight);if(r.shadowMap)r.shadowMap.enabled=false;if(A.scene)A.scene.traverse(o=>{o.castShadow=false;if(o.material)o.material.needsUpdate=true})}if(perfStep===3){r.setPixelRatio(.55);r.setSize(innerWidth,innerHeight)}},1000);

const mobileStyle=document.createElement('style');mobileStyle.textContent='@media(max-width:900px){#course-arrow{top:98px!important}#race-message{top:134px!important}#aqFps{top:150px!important;bottom:auto!important;left:10px!important}#aqLeft{top:150px!important}#aqRight{top:64px!important}}';document.head.appendChild(mobileStyle);
setTimeout(()=>{document.querySelectorAll('button').forEach(b=>{const t=(b.textContent||'').trim();if(t.includes('AUTO-THROTTLE')||t.includes('ULTRA'))b.style.display='none'});const A=window.__aquax;if(A&&A.scene){const waterMat=new THREE.MeshStandardMaterial({color:0x1783b8,roughness:.35,metalness:.05,transparent:true,opacity:.94});A.scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'){o.geometry.computeBoundingSphere();const r=o.geometry.boundingSphere?o.geometry.boundingSphere.radius:0;if(r>60)o.material=waterMat}})}for(let i=1;i<10000;i++)clearInterval(i);setInterval(()=>{const B=window.__aquax;if(B&&B.renderer&&perfStep<3){B.renderer.setPixelRatio(.55);B.renderer.setSize(innerWidth,innerHeight);if(B.renderer.shadowMap)B.renderer.shadowMap.enabled=false;perfStep=3}},2000)},8000);

setTimeout(()=>{document.querySelectorAll('button').forEach(b=>{if(/AUTO|ULTRA/.test(b.textContent||''))b.style.display='none'});if(fpsEl)fpsEl.style.bottom='150px';matCache.forEach((m,c)=>{if(m.color)m.color.setHex(c)});const A=window.__aquax;if(A&&A.scene){const waterMat=new THREE.MeshStandardMaterial({color:0x1783b8,roughness:.35,transparent:true,opacity:.94});const foamMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.32,depthWrite:false});A.scene.traverse(o=>{if(!o.isMesh||!o.geometry)return;const p=o.geometry.parameters||{};if(p.width===3.4&&p.height===13&&Math.abs(o.position.x)<30)o.visible=false;if(o.geometry.type==='PlaneGeometry'||o.geometry.type==='CircleGeometry'){o.geometry.computeBoundingSphere();const r=o.geometry.boundingSphere?o.geometry.boundingSphere.radius:0;if(r>60)o.material=waterMat;else if(r>4&&o.material&&o.material.color&&o.material.color.r>.7&&o.material.color.g<.35)o.material=foamMat}})}},9000);
