// AquaX race world: centred portrait camera, red jetski + attached rider,
// Ottawa Parliament/bridges/banks/buoys, rival AI, checkpoints/laps/position,
// capped speed + collision, wake foam that cannot white out, safe-area HUD.
// Hooks renderer.render: fixes apply after main.js updates, before drawing.
import * as THREE from 'three';
const MAX_SPEED = 26, LAPS = 3;
const CPS = [[-24,42],[-52,12],[-52,-48],[-24,-112],[24,-132],[54,-82],[52,-14],[22,34],[0,4]];
let tries = 0;
const boot = setInterval(() => {
  const A = window.__aquax;
  if (!A || !A.scene || !A.camera || !A.renderer || !A.playerRig) { if (++tries > 240) clearInterval(boot); return; }
  clearInterval(boot); start(A);
}, 50);
function start(A) {
  const T = THREE, scene = A.scene, camera = A.camera, rig = A.playerRig;
  const mat = (c, r = 0.75) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  const box = (w,h,d,c,x=0,y=0,z=0,ry=0) => { const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(c)); m.position.set(x,y,z); m.rotation.y=ry; m.castShadow=true; return m; };
  const cyl = (r1,r2,h,c,x=0,y=0,z=0) => { const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,10),mat(c)); m.position.set(x,y,z); m.castShadow=true; return m; };
  const cone = (r,h,c,x=0,y=0,z=0) => { const m=new T.Mesh(new T.ConeGeometry(r,h,8),mat(c)); m.position.set(x,y,z); m.castShadow=true; return m; };
  const sph = (r,c,x=0,y=0,z=0) => { const m=new T.Mesh(new T.SphereGeometry(r,14,10),mat(c,0.5)); m.position.set(x,y,z); m.castShadow=true; return m; };
  if (!scene.background) scene.background = new T.Color(0x9fd4ef);
  scene.fog = new T.Fog(0xbfe3f2, 190, 540);
  scene.add(new T.HemisphereLight(0xeaf6ff, 0x2e6b5e, 0.85));
  try { A.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); } catch (e) {}
  const world = new T.Group(); world.name = 'ottawa-race-world'; scene.add(world);
  const colliders = [];
  const water = new T.Mesh(new T.PlaneGeometry(580,580), new T.MeshStandardMaterial({color:0x1b7f9e,roughness:0.32,metalness:0.08}));
  water.rotation.x = -Math.PI/2; water.position.set(0,-0.04,-46); water.receiveShadow = true; world.add(water);
  for (let i=0;i<72;i++) {
    const a=i/72*Math.PI*2, x=Math.sin(a)*88, z=-46+Math.cos(a)*120;
    world.add(box(17,3.4,14,i%2?0x3f7a3a:0x4c8a42,x,0.7,z,-a));
    if (i%2===0) { world.add(cyl(0.22,0.32,1.7,0x6b4a2f,x,3.1,z)); world.add(cone(1.8,4.8,0x2e6b34,x,5.8,z)); }
  }
  world.add(box(210,2.6,30,0x477f3e,0,0.4,84)); world.add(box(210,2.6,30,0x477f3e,0,0.4,-184));
  const parl = new T.Group(); parl.position.set(-108,2.2,-46); parl.rotation.y = Math.PI/2; world.add(parl);
  parl.add(box(66,13,17,0xc9b18c,0,6.5,0)); parl.add(box(68,2,19,0x2f7d6b,0,14,0));
  for (const sx of [-26,-13,13,26]) { parl.add(box(7,18,15,0xbf9f78,sx,9,0)); parl.add(cone(5.4,7,0x2f7d6b,sx,21.5,0)); }
  parl.add(box(10,36,12,0xcbb28a,0,18,2)); parl.add(cone(6.4,11,0x2f7d6b,0,41.5,2));
  const clock = cyl(2.5,2.5,0.5,0xffffff,0,30,8.4); clock.rotation.x = Math.PI/2; parl.add(clock);
  parl.add(box(0.35,3.2,0.2,0x222222,0,30,8.8)); parl.add(box(2.2,0.35,0.2,0x222222,0,30,8.8));
  parl.add(cyl(0.12,0.12,6,0xdddddd,0,49,2)); parl.add(box(3.4,1.7,0.15,0xd80621,1.8,50.8,2));
  const lib = cyl(8,8,10,0xbf9f78,44,5,-2); parl.add(lib); parl.add(cone(8.6,7,0x2f7d6b,44,13.5,-2));
  for (let i=0;i<9;i++) parl.add(box(2.4,5,0.4,0x5b4632,-28+i*7,4.5,8.8));
  function bridge(z, colour, truss) {
    const g = new T.Group(); g.position.set(0,0,z); world.add(g);
    g.add(box(190,1.6,9,colour,0,10,0)); g.add(box(190,0.5,10.4,0x3a3f44,0,11,0));
    for (const px of [-72,-36,0,36,72]) { g.add(cyl(2.2,2.8,10,0x8d9299,px,5,0)); colliders.push({x:px,z:z,r:3.1}); }
    if (truss) for (let x=-88;x<=88;x+=11) { g.add(box(0.7,7,0.7,colour,x,14.5,-4.2)); g.add(box(0.7,7,0.7,colour,x,14.5,4.2)); g.add(box(0.55,0.55,9,colour,x,17.8,0)); }
    else for (let x=-84;x<=84;x+=14) { g.add(cyl(0.16,0.16,4.6,0x555c63,x,13.4,-4.4)); g.add(sph(0.42,0xffd98a,x,15.9,-4.4)); }
  }
  bridge(-24, 0x2e7f86, true); bridge(-96, 0x7d8894, false);
  const gates = [];
  CPS.forEach((cp, i) => {
    const nxt = CPS[(i+1)%CPS.length], dx = nxt[0]-cp[0], dz = nxt[1]-cp[1], len = Math.hypot(dx,dz) || 1;
    const px = -dz/len, pz = dx/len;
    for (const s of [-1,1]) {
      const bx = cp[0]+px*10*s, bz = cp[1]+pz*10*s;
      world.add(cyl(0.9,1.25,1.7,s<0?0xd80621:0x1faa59,bx,0.75,bz));
      world.add(sph(0.55,0xffffff,bx,1.95,bz)); colliders.push({x:bx,z:bz,r:1.7});
    }
    const ring = new T.Mesh(new T.TorusGeometry(6.5,0.32,10,36), new T.MeshStandardMaterial({color:0xffc400,emissive:0x8a5a00,transparent:true,opacity:0.35}));
    ring.position.set(cp[0],4.6,cp[1]); ring.rotation.y = Math.atan2(dx,dz); world.add(ring); gates.push(ring);
  });
  const paintRed = root => { if (!root) return; root.traverse(o => { if (o.isMesh && o.material && o.material.color) { const n=(o.name||'').toLowerCase(); if (!/seat|tire|tyre|black|glass|skin|face|hair/.test(n)) { o.material = o.material.clone(); o.material.color.set(0xd90429); if ('metalness' in o.material) o.material.metalness = 0.25; } o.castShadow = true; } }); };
  paintRed(rig);
  rig.add(box(1.06,0.34,2.7,0xd90429,0,0.52,0.05));
  const nose = cone(0.53,1.15,0xe5383b,0,0.52,1.85); nose.rotation.x = Math.PI/2; rig.add(nose);
  rig.add(box(0.72,0.28,1.35,0x17181c,0,0.78,-0.55));
  rig.add(box(0.9,0.12,0.16,0xffffff,0,0.72,1.18));
  const bar = cyl(0.05,0.05,0.85,0x22262b,0,1.12,0.62); bar.rotation.z = Math.PI/2; rig.add(bar);
  rig.add(cyl(0.06,0.06,0.5,0x22262b,0,0.92,0.62));
  const rider = new T.Group(); rider.name = 'attached-rider'; rider.position.set(0,0.82,-0.42); rig.add(rider);
  const torso = box(0.58,0.82,0.36,0xd90429,0,0.48,0); torso.rotation.x = 0.34; rider.add(torso);
  rider.add(box(0.62,0.22,0.4,0xffc400,0,0.34,0.05));
  rider.add(sph(0.27,0xf2c49b,0,1.08,0.24));
  const helmet = sph(0.31,0xd90429,0,1.16,0.2); helmet.scale.y = 0.82; rider.add(helmet);
  rider.add(box(0.46,0.14,0.1,0x17181c,0,1.1,0.5));
  for (const s of [-1,1]) {
    const arm = cyl(0.11,0.1,0.85,0x243b6b,s*0.42,0.62,0.42); arm.rotation.x = 1.05; arm.rotation.z = s*0.35; rider.add(arm);
    rider.add(sph(0.13,0xf2c49b,s*0.4,0.34,0.98));
    const thigh = cyl(0.15,0.13,0.8,0x243b6b,s*0.38,0.02,0.32); thigh.rotation.x = 1.25; rider.add(thigh);
    const shin = cyl(0.12,0.1,0.72,0x243b6b,s*0.44,-0.34,0.62); shin.rotation.x = 0.25; rider.add(shin);
    rider.add(box(0.2,0.13,0.42,0xffffff,s*0.46,-0.68,0.78));
  }
  function makeRival(colour, x, z, lane, pace) {
    const g = new T.Group(); g.position.set(x,0.15,z); world.add(g);
    g.add(box(1.05,0.36,2.8,colour,0,0.45,0));
    const n = cone(0.52,1.1,colour,0,0.45,1.9); n.rotation.x = Math.PI/2; g.add(n);
    g.add(box(0.7,0.26,1.3,0x17181c,0,0.72,-0.55));
    const r = new T.Group(); r.position.set(0,0.78,-0.4); g.add(r);
    const t = box(0.56,0.8,0.36,colour,0,0.48,0); t.rotation.x = 0.34; r.add(t);
    r.add(sph(0.3,colour,0,1.14,0.2)); r.add(box(0.44,0.13,0.1,0x17181c,0,1.08,0.48));
    for (const s of [-1,1]) { const a=cyl(0.1,0.09,0.82,0x243b6b,s*0.4,0.6,0.42); a.rotation.x=1.05; r.add(a); const l=cyl(0.14,0.12,0.78,0x243b6b,s*0.37,0,0.3); l.rotation.x=1.25; r.add(l); }
    const wake = new T.Mesh(new T.PlaneGeometry(1.7,7), new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.22,depthWrite:false}));
    wake.rotation.x = -Math.PI/2; wake.position.set(0,0.06,-4.6); g.add(wake);
    return { g, lane, pace, cp:0, lap:1, speed:0, seed:Math.random()*10 };
  }
  const rivals = [makeRival(0x1d6fe0,-4.5,-3,-5,15.2), makeRival(0xffc400,4.5,-3,5,14.4), makeRival(0x7b2ff7,-8,-8,-8,13.7), makeRival(0x1faa59,8,-8,8,14.9), makeRival(0xff7b00,0,-12,0,13.1)];
  const style = document.createElement('style');
  style.textContent = '#race-bar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:40;display:flex;gap:8px;pointer-events:none;font:800 15px system-ui,sans-serif;color:#fff}'
    + '#race-bar span{background:rgba(4,32,52,.72);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:7px 12px;white-space:nowrap}'
    + '#speed-pill{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 126px);z-index:40;pointer-events:none;text-align:center;color:#fff;font:900 30px system-ui,sans-serif;text-shadow:0 2px 10px rgba(0,0,0,.55)}'
    + '#speed-pill small{font-size:13px;font-weight:800;letter-spacing:.12em}'
    + '#nitro-track{width:168px;height:10px;margin:5px auto 0;background:rgba(4,32,52,.65);border:1px solid rgba(255,255,255,.4);border-radius:999px;overflow:hidden}'
    + '#nitro-fill2{height:100%;width:50%;background:linear-gradient(90deg,#00c2ff,#7CFC00);border-radius:999px}'
    + '#race-banner{position:fixed;left:50%;top:24%;transform:translate(-50%,-50%);z-index:41;pointer-events:none;color:#fff;font:900 34px system-ui,sans-serif;text-align:center;text-shadow:0 3px 16px rgba(0,0,0,.6)}'
    + '#status{bottom:calc(env(safe-area-inset-bottom,0px) + 196px) !important;left:12px !important;right:12px !important;text-align:center;pointer-events:none}'
    + '#hud{top:calc(env(safe-area-inset-top,0px) + 56px) !important}'
    + '.touch-btn{width:64px !important;height:64px !important;min-height:64px !important;max-height:64px !important}'
    + '#btn-jump,#btn-nitro{height:64px !important}'
    + '@media (max-width:560px){#race-bar{font-size:13px;gap:5px}#race-bar span{padding:6px 9px}#speed-pill{font-size:26px;bottom:calc(env(safe-area-inset-bottom,0px) + 118px)}}';
  document.head.appendChild(style);
  const barEl = document.createElement('div'); barEl.id = 'race-bar';
  barEl.innerHTML = '<span id="rb-pos">POS 6/6</span><span id="rb-lap">LAP 1/' + LAPS + '</span><span id="rb-cp">CHECKPOINT 1/' + CPS.length + '</span>';
  document.body.appendChild(barEl);
  const pill = document.createElement('div'); pill.id = 'speed-pill';
  pill.innerHTML = '<span id="sp-num">0</span> <small>KM/H</small><div id="nitro-track"><div id="nitro-fill2"></div></div><small>NITRO</small>';
  document.body.appendChild(pill);
  const banner = document.createElement('div'); banner.id = 'race-banner'; document.body.appendChild(banner);
  const el = id => document.getElementById(id);
  let cp = 0, lap = 1, finished = false, prev = null, last = performance.now(), frame = 0, bannerUntil = 0;
  const camPos = new T.Vector3(0,5,-11);
  function progress(l, c, x, z) { const t = CPS[c]; return (l-1)*CPS.length + c - Math.min(0.99, Math.hypot(x-t[0],z-t[1])/160); }
  function update(now) {
    const dt = Math.min(0.05, Math.max(0.001,(now-last)/1000)); last = now; frame++;
    const st = (A.getState && A.getState()) || {};
    const racing = st.state === 'racing' || st.raceState === 'racing' || (st.speed || 0) > 0.2;
    const heading = typeof st.heading === 'number' ? st.heading : rig.rotation.y;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const speed = Math.min(Math.abs(st.speed || 0), MAX_SPEED);
    if (racing && prev && !finished) {
      rig.position.x = prev.x + fx * speed * dt;
      rig.position.z = prev.z + fz * speed * dt;
      const ex = rig.position.x/74, ez = (rig.position.z+46)/108, e = ex*ex+ez*ez;
      if (e > 1) { const s = 1/Math.sqrt(e); rig.position.x *= s; rig.position.z = -46 + (rig.position.z+46)*s; }
      const hit = (x,z,r) => { const dx=rig.position.x-x, dz=rig.position.z-z, d=Math.hypot(dx,dz); if (d>0.001 && d<r) { rig.position.x=x+dx/d*r; rig.position.z=z+dz/d*r; } };
      for (const c of colliders) hit(c.x,c.z,c.r+1.1);
      for (const r of rivals) hit(r.g.position.x,r.g.position.z,2.6);
      const t = CPS[cp];
      if (Math.hypot(rig.position.x-t[0], rig.position.z-t[1]) < 15) {
        cp++;
        if (cp >= CPS.length) { cp = 0; lap++; banner.textContent = lap > LAPS ? 'FINISH!' : 'LAP ' + lap + ' / ' + LAPS; bannerUntil = now + 2600; if (lap > LAPS) finished = true; }
        else { banner.textContent = 'CHECKPOINT ' + cp + ' / ' + CPS.length; bannerUntil = now + 1400; }
      }
    }
    if (!racing) { prev = null; } else prev = { x: rig.position.x, z: rig.position.z };
    if (now > bannerUntil) banner.textContent = '';
    for (const r of rivals) {
      if (racing && !finished) {
        const t = CPS[r.cp], nxt = CPS[(r.cp+1)%CPS.length];
        const dx0=nxt[0]-t[0], dz0=nxt[1]-t[1], ll=Math.hypot(dx0,dz0)||1;
        const tx=t[0]-dz0/ll*r.lane, tz=t[1]+dx0/ll*r.lane;
        const dx=tx-r.g.position.x, dz=tz-r.g.position.z, d=Math.hypot(dx,dz)||1;
        const gap = progress(lap,cp,rig.position.x,rig.position.z) - progress(r.lap,r.cp,r.g.position.x,r.g.position.z);
        const target = Math.min(MAX_SPEED-4, Math.max(9, r.pace + gap*1.6 + Math.sin(now/1700+r.seed)*0.8));
        r.speed += Math.sign(target-r.speed) * Math.min(Math.abs(target-r.speed), 5*dt);
        r.g.position.x += dx/d*r.speed*dt; r.g.position.z += dz/d*r.speed*dt;
        r.g.rotation.y = Math.atan2(dx,dz);
        if (d < 13) { r.cp++; if (r.cp>=CPS.length) { r.cp=0; r.lap++; } }
      }
      r.g.position.y = 0.15 + Math.sin(now/380 + r.seed)*0.07;
      r.g.rotation.z = Math.sin(now/520 + r.seed)*0.05;
    }
    gates.forEach((g,i) => { const on = i===cp && !finished; g.material.opacity = on ? 0.75+Math.sin(now/180)*0.25 : 0.16; const s = on ? 1+Math.sin(now/180)*0.06 : 1; g.scale.set(s,s,s); });
    if (frame % 12 === 0) scene.traverse(o => { if (o.isMesh && o.material && o.material.transparent && o.material.color) { const c=o.material.color; if (c.r>0.85 && c.g>0.85 && c.b>0.85) { o.material.opacity = Math.min(o.material.opacity, 0.34); o.material.depthWrite = false; } } });
    const aspect = innerWidth / Math.max(1, innerHeight), portrait = aspect < 1;
    camera.fov = portrait ? 64 : 58; camera.aspect = aspect; camera.updateProjectionMatrix();
    const dist = portrait ? 11.5 : 9, height = portrait ? 4.6 : 3.6;
    const want = new T.Vector3(rig.position.x - fx*dist, height, rig.position.z - fz*dist);
    camPos.lerp(want, 1 - Math.pow(0.0001, dt));
    camera.position.copy(camPos);
    camera.lookAt(rig.position.x + fx*8, 1.1, rig.position.z + fz*8);
    const mine = progress(Math.min(lap,LAPS), cp, rig.position.x, rig.position.z);
    let pos = 1; for (const r of rivals) if (progress(r.lap,r.cp,r.g.position.x,r.g.position.z) > mine) pos++;
    el('rb-pos').textContent = 'POS ' + pos + '/6';
    el('rb-lap').textContent = 'LAP ' + Math.min(lap,LAPS) + '/' + LAPS;
    el('rb-cp').textContent = finished ? 'FINISH' : 'CHECKPOINT ' + (cp+1) + '/' + CPS.length;
    el('sp-num').textContent = String(Math.round(speed * 3.6));
    let nitro = st.nitro ?? st.nitroAmount ?? st.boost ?? st.energy;
    if (typeof nitro !== 'number') { const f = document.querySelector('#nitro-fill'); nitro = f ? parseFloat(f.style.width)/100 : 0.5; }
    if (nitro > 1) nitro /= 100;
    el('nitro-fill2').style.width = Math.round(Math.max(0,Math.min(1,nitro))*100) + '%';
    window.__AQUAX_RACE__ = { pos, lap, cp, finished, speed, rivals: rivals.length, maxSpeed: MAX_SPEED };
  }
  const render = A.renderer.render.bind(A.renderer);
  A.renderer.render = (s, c) => { try { update(performance.now()); } catch (e) { console.error('raceWorld', e); } render(s, c); };
}
// HUD safe-area polish + deep river colour (no pale whiteout water).
const polish = document.createElement('style');
polish.textContent = '#touchUI button{width:62px !important;height:62px !important;min-height:62px !important;max-height:62px !important;flex:0 0 auto !important}'
  + '#touchUI{align-items:flex-end !important;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 14px) !important}'
  + '#autoBtn{top:calc(env(safe-area-inset-top,0px) + 62px) !important}'
  + '#speed-pill{bottom:calc(env(safe-area-inset-bottom,0px) + 212px) !important}'
  + '#toast{top:calc(env(safe-area-inset-top,0px) + 112px) !important}'
  + '#race-bar{max-width:96vw;flex-wrap:wrap;justify-content:center}';
document.head.appendChild(polish);
setInterval(() => { const A = window.__aquax; if (!A || !A.scene) return; A.scene.traverse(o => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.width > 60 && o.material && o.material.color) { o.material.color.set(0x147d9c); if ('roughness' in o.material) o.material.roughness = 0.35; } }); }, 4000);
setInterval(() => { document.querySelectorAll('button').forEach(b => { if (/JUMP/.test(b.textContent)) { b.style.cssText += ';width:72px !important;height:62px !important;min-height:62px !important;max-height:62px !important;align-self:flex-end !important;flex:0 0 auto !important'; } }); }, 1500);
