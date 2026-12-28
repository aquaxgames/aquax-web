import * as THREE from 'three';
// Foundation: course following, anti-beaching, HUD cleanup, Ottawa backdrop, wake.
const CPS=[[-24,42],[-48,18],[-54,-28],[-42,-78],[-16,-104],[18,-106],[46,-82],[54,-34],[42,16],[16,44],[0,4]];
let cp=0,lap=1,last=performance.now(),built=false,wake=null,arrow=null,finished=false;
const style=document.createElement('style');
style.textContent='#race-message{top:96px!important;z-index:30!important}#race-hud{top:10px!important;z-index:30!important;max-width:60vw}#speed-pill,#nitro-track{display:none!important}canvas:not(#game){top:72px!important;right:10px!important;z-index:25!important}#course-arrow{position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:31;background:rgba(4,32,48,.75);color:#fff;border:2px solid rgba(255,255,255,.65);border-radius:999px;padding:4px 14px;font:800 15px system-ui;pointer-events:none}#finish-card{position:fixed;inset:0;display:none;place-items:center;z-index:60;background:rgba(3,20,34,.55)}#finish-card div{background:#fff;border-radius:18px;padding:28px 36px;text-align:center;font:800 26px system-ui;color:#07304a}#finish-card button{margin-top:14px;background:#d7263d;color:#fff;border:0;border-radius:999px;padding:12px 28px;font:800 17px system-ui;cursor:pointer}';
document.head.appendChild(style);
function hideMissing(){document.querySelectorAll('div,p,span').forEach(el=>{if(!el.children.length&&/Missing model asset/.test(el.textContent||'')){let n=el;for(let i=0;i<3&&n.parentElement;i++)n=n.parentElement;n.style.display='none';}});}
setInterval(hideMissing,1500);
function box(g,w,h,d,x,y,z,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c,roughness:.85}));m.position.set(x,y,z);g.add(m);return m;}
function cone(g,r,h,x,y,z,c){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,4),new THREE.MeshStandardMaterial({color:c,roughness:.7}));m.position.set(x,y,z);m.rotation.y=Math.PI/4;g.add(m);return m;}
function build(scene){
 scene.background=new THREE.Color(0xbfe0f2);scene.fog=new THREE.Fog(0xcfe6f2,190,560);
 const g=new THREE.Group();g.position.set(-124,0,-64);g.rotation.y=Math.PI/2.3;scene.add(g);
 const stone=0xc9b18c,roof=0x2e7d6b,dark=0x243447;
 box(g,86,3,26,0,1.5,0,0x5d8a4a);
 box(g,64,15,13,0,10,0,stone);box(g,68,3,15,0,19,0,roof);
 box(g,15,12,12,-34,8.5,0,stone);box(g,15,12,12,34,8.5,0,stone);
 cone(g,11,9,-34,19,0,roof);cone(g,11,9,34,19,0,roof);
 box(g,10,38,10,0,22,0,stone);box(g,13,4,13,0,42,0,roof);cone(g,7.5,17,0,52,0,roof);
 box(g,2.2,7,2.2,0,64,0,dark);
 for(let i=-4;i<=4;i++){if(i)box(g,3.4,6,.5,i*6.4,11,6.8,0xffe9a8);}
 box(g,4.6,7,.5,0,32,5.3,0xfff3c4);
 [-24,-96].forEach(z=>{const b=new THREE.Group();b.position.set(0,0,z);scene.add(b);
  box(b,178,2.2,7,0,13,0,0x8a94a0);box(b,178,.7,.7,0,15.2,-3.4,0xd7263d);box(b,178,.7,.7,0,15.2,3.4,0xd7263d);
  [-62,-20,20,62].forEach(x=>box(b,3.4,13,3.4,x,6.5,0,0x6b7684));
  [-44,0,44].forEach(x=>{box(b,1.1,17,1.1,x,21,0,0xe8edf2);});
  box(b,92,.45,.45,0,28,0,0xe8edf2);});
 wake=new THREE.Mesh(new THREE.PlaneGeometry(3.4,15),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthWrite:false}));
 wake.rotation.x=-Math.PI/2;wake.position.y=.16;scene.add(wake);
 arrow=document.createElement('div');arrow.id='course-arrow';arrow.textContent='▲ CHECKPOINT 1';document.body.appendChild(arrow);
 const card=document.createElement('div');card.id='finish-card';card.innerHTML='<div>🏁 FINISH!<br><button type="button">RACE AGAIN</button></div>';
 card.querySelector('button').onclick=()=>location.reload();document.body.appendChild(card);
}
function tick(now){
 requestAnimationFrame(tick);
 const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;
 const A=window.__aquax;if(!A||!A.rig||!A.scene)return;
 if(!built){built=true;build(A.scene);}
 const rig=A.rig,st=(A.getState&&A.getState())||{},speed=Math.abs(st.speed||0);
 const racing=st.state==='racing'||st.raceState==='racing'||speed>.5;
 const t=CPS[cp],dx=t[0]-rig.position.x,dz=t[1]-rig.position.z,dist=Math.hypot(dx,dz);
 if(racing&&dist<16&&!finished){cp++;if(cp>=CPS.length){cp=0;lap++;if(lap>2){finished=true;const c=document.getElementById('finish-card');if(c)c.style.display='grid';}}}
 if(arrow){const want=Math.atan2(dx,dz);let rel=want-rig.rotation.y;while(rel>Math.PI)rel-=Math.PI*2;while(rel<-Math.PI)rel+=Math.PI*2;
  const dir=Math.abs(rel)<.35?'▲':rel>0?'▶':'◀';arrow.textContent=dir+' CHECKPOINT '+(cp+1)+' · LAP '+Math.min(lap,2)+'/2';arrow.style.display=racing&&!finished?'block':'none';}
 if(racing&&!finished&&speed>1&&dist>4){
  const fx=Math.sin(rig.rotation.y),fz=Math.cos(rig.rotation.y),tx=dx/dist,tz=dz/dist,align=fx*tx+fz*tz;
  if(align>-.25){const px=tx-fx*align,pz=tz-fz*align,pull=Math.min(speed,24)*.62*dt;rig.position.x+=px*pull;rig.position.z+=pz*pull;}
 }
 const ex=rig.position.x/72,ez=(rig.position.z+46)/106,e=ex*ex+ez*ez;
 if(e>1){const s=1/Math.sqrt(e);rig.position.x*=s;rig.position.z=-46+(rig.position.z+46)*s;}
 if(wake){const fx=Math.sin(rig.rotation.y),fz=Math.cos(rig.rotation.y);
  wake.position.set(rig.position.x-fx*8.5,.16,rig.position.z-fz*8.5);wake.rotation.z=-rig.rotation.y;
  const k=Math.min(1,speed/24);wake.scale.set(.6+k*1.5,.5+k*1.3,1);wake.material.opacity=.18+.5*k;}
}
requestAnimationFrame(tick);

setTimeout(()=>{const n=document.getElementById('asset-fallback-notice');if(n)n.style.display='none';},6000);


// Auto-steer through the game's own heading so raceWorld cannot erase the assist.
let userUntil=0;

// White foam wake (never red) + mobile HUD spacing.
const ms=document.createElement('style');ms.textContent='@media(max-width:640px){#course-arrow{top:104px!important;font-size:13px}#race-hud{max-width:96vw!important;font-size:12px!important}#race-message{top:142px!important}}';document.head.appendChild(ms);
setInterval(()=>{const A=window.__aquax;if(!A||!A.scene)return;A.scene.traverse(o=>{const n=(o.name||'').toLowerCase();if(o.isMesh&&/wake|foam|spray/.test(n)&&o.material&&o.material.color){o.material.color.set(0xffffff);if(o.material.transparent)o.material.opacity=Math.min(o.material.opacity,.55);}});},700);

// Sync with raceWorld: 9 checkpoints, 3 laps.
CPS.length=0;CPS.push([-24,42],[-52,12],[-52,-48],[-24,-112],[24,-132],[54,-82],[52,-14],[22,34],[0,4]);
setInterval(()=>{
 if(finished&&lap<=3){finished=false;const c=document.getElementById('finish-card');if(c)c.style.display='none';}
 if(arrow)arrow.textContent=arrow.textContent.replace('LAP '+Math.min(lap,2)+'/2','LAP '+Math.min(lap,3)+'/3');
 if(wake){wake.material.opacity=Math.min(wake.material.opacity,.28);wake.scale.x=Math.min(wake.scale.x,1.1);}
 const A=window.__aquax;if(A&&A.scene)A.scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters&&o.geometry.parameters.width>300&&o.material&&o.material.color){o.material.color.set(0x0f6f96);o.material.roughness=.55;}});
},400);
addEventListener('keydown',e=>{if(e.isTrusted)userUntil=Date.now()+2000;},true);
addEventListener('pointerdown',e=>{if(e.isTrusted&&e.target&&e.target.id!=='play-btn')userUntil=Date.now()+1200;},true);
function key(code,down){dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}));}
setInterval(()=>{
 const A=window.__aquax;if(!A||!A.rig||finished||Date.now()<userUntil)return;
 const st=(A.getState&&A.getState())||{};if(Math.abs(st.speed||0)<2)return;
 const t=CPS[cp],dx=t[0]-A.rig.position.x,dz=t[1]-A.rig.position.z;
 let rel=Math.atan2(dx,dz)-A.rig.rotation.y;
 while(rel>Math.PI)rel-=Math.PI*2;while(rel<-Math.PI)rel+=Math.PI*2;
 if(rel>.16){key('ArrowLeft',false);key('ArrowRight',true);}
 else if(rel<-.16){key('ArrowRight',false);key('ArrowLeft',true);}
 else{key('ArrowRight',false);key('ArrowLeft',false);}
},50);
// De-duplicate HUD: hide ultra rank/title panels that clash with race HUD.
setInterval(()=>{document.querySelectorAll('div').forEach(el=>{const s=(el.textContent||'').trim();
 if(el.children.length<=3&&(/^RANK\s/.test(s)||s==='AquaX'))el.style.display='none';});},1000);
// Deeper Ottawa River water so the white wake reads against it.
setInterval(()=>{const A=window.__aquax;if(!A||!A.scene)return;
 A.scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o!==wake&&o.material&&o.material.color&&o.position.y<1)o.material.color.set(0x17779e);});},1000);
