// AquaX presentation layer: PMREM/HDR/ACES visuals, wake + nitro feedback,
// mobile HUD, and quality-aware performance caps. Gameplay stays in main.js;
// this module only reads the exposed window.__aquax handles, so BASE_URL
// asset paths and the missing-asset fallbacks in main.js are preserved.
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isMobile = () => matchMedia('(pointer: coarse)').matches || innerWidth < 820;

function waitForGame(cb) {
  const t = setInterval(() => {
    const g = window.__aquax;
    if (g && g.renderer && g.scene && g.camera && g.playerRig) {
      clearInterval(t);
      cb(g);
    }
  }, 100);
}

waitForGame((g) => {
  const { renderer, scene, camera, playerRig: rig } = g;
  const state = () => (g.getState ? g.getState() : {}) || {};

  /* ---------- visuals: ACES, gentle FogExp2 horizon, no whitening ---------- */
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.fog = new THREE.FogExp2(0x6fa8bc, 0.0065);
  if (!scene.background || scene.background.isColor) scene.background = new THREE.Color(0x7fb4c6);
  scene.backgroundIntensity = 0.65;
  scene.backgroundBlurriness = 0.35;
  scene.environmentIntensity = 0.55;

  // PMREM-filtered HDR environment; on failure main.js fallback stays untouched.
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const url = g.assetUrl ? g.assetUrl('sky.hdr') : 'sky.hdr';
    new RGBELoader().load(url, (tex) => {
      const env = pmrem.fromEquirectangular(tex).texture;
      scene.environment = env;
      scene.background = env;
      tex.dispose();
      pmrem.dispose();
    }, undefined, () => pmrem.dispose());
  } catch (e) { /* keep main.js fallback environment */ }

  const flames = [], wakes = [], buoys = [], points = [];
  let waterMat = null, sun = null;
  scene.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (o.isDirectionalLight) {
      sun = o;
      o.intensity = Math.min(o.intensity, 2.2);
      o.castShadow = true;
      o.shadow.camera.left = -60; o.shadow.camera.right = 60;
      o.shadow.camera.top = 60; o.shadow.camera.bottom = -60;
      o.shadow.bias = -0.0004;
    }
    if (o.isHemisphereLight) o.intensity = Math.min(o.intensity, 0.55);
    if (o.isMesh && /water|ocean|sea/.test(n)) {
      waterMat = o.material;
      if (waterMat && waterMat.color) {
        waterMat.color.set(0x0b5f73);
        waterMat.roughness = 0.18;
        waterMat.metalness = 0.05;
        waterMat.envMapIntensity = 1.25;
      }
    }
    if (/flame|exhaust|nitro/.test(n)) flames.push(o);
    if (/wake|foam|spray/.test(n)) wakes.push(o);
    if (/buoy/.test(n)) buoys.push(o);
    if (o.isPoints) points.push(o);
  });
  for (const f of flames) {
    f.traverse?.((m) => {
      if (m.material) {
        m.material = m.material.clone();
        if ('emissive' in m.material) {
          m.material.emissive = new THREE.Color(0xff6a00);
          m.material.emissiveIntensity = 0;
        }
      }
    });
  }

  /* ---------- performance: balanced mobile pixelRatio max 1.5, HD option ---------- */
  function applyQuality() {
    const sel = $('#qualitySel');
    const mode = sel ? sel.value : 'balanced';
    const cap = mode === 'hd' ? 2 : mode === 'auto' ? (isMobile() ? 1.5 : 2) : 1.5;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    const shadowSize = mode === 'hd' ? 2048 : 1024;
    if (sun && sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    for (const p of points) {
      const count = p.geometry?.attributes?.position?.count || 0;
      if (count) p.geometry.setDrawRange(0, mode === 'hd' ? count : Math.ceil(count / 2));
    }
  }
  applyQuality();
  $('#qualitySel')?.addEventListener('change', () => setTimeout(applyQuality, 60));
  addEventListener('resize', () => setTimeout(applyQuality, 60));

  /* ---------- mobile HUD ---------- */
  const style = document.createElement('style');
  style.textContent = `
    #touchUI{display:none!important}
    #aqHud{position:fixed;inset:0;z-index:20;pointer-events:none;color:#eaf7ff;font:700 13px/1.25 system-ui,sans-serif;text-shadow:0 1px 4px #003}
    .aqPanel{background:rgba(3,32,48,.55);border:1px solid rgba(140,220,255,.45);border-radius:14px;padding:8px 10px;backdrop-filter:blur(4px)}
    #aqLeft{position:absolute;left:10px;top:64px;display:grid;gap:6px;justify-items:start}
    .aqBar{width:118px;height:10px;background:rgba(255,255,255,.18);border-radius:6px;overflow:hidden}
    .aqBar i{display:block;height:100%;background:#37e08b;transition:width .2s}
    #aqArmor i{background:#4db8ff}
    #aqMap{width:96px;height:96px;border-radius:50%;border:2px solid rgba(140,220,255,.6);background:rgba(3,40,60,.55)}
    #aqCenter{position:absolute;top:8px;left:50%;transform:translateX(-50%);text-align:center}
    #aqCenter b{font-size:20px;letter-spacing:2px}
    #aqRight{position:absolute;right:10px;top:64px;display:grid;gap:6px;justify-items:end;text-align:right}
    #aqNitro i{background:#ffb020}
    #aqLeftBottom{position:absolute;left:12px;bottom:14px;display:grid;gap:8px;justify-items:center}
    #aqStick{width:104px;height:104px;border-radius:50%;pointer-events:auto;touch-action:none;background:rgba(3,32,48,.45);border:2px solid rgba(140,220,255,.55);position:relative}
    #aqKnob{width:44px;height:44px;border-radius:50%;background:rgba(160,225,255,.75);position:absolute;left:30px;top:30px}
    #aqKmh{font-size:22px}
    #aqRightBottom{position:absolute;right:12px;bottom:14px;display:grid;gap:8px;justify-items:end}
    #aqFeed{display:grid;gap:3px;justify-items:end;font-size:12px}
    .aqBtn{pointer-events:auto;touch-action:none;border:2px solid rgba(160,225,255,.7);background:rgba(4,60,90,.65);color:#fff;border-radius:50%;width:74px;height:74px;font:800 13px system-ui}
    .aqBtn:active{background:rgba(255,140,0,.8)}
    #aqBtnRow{display:flex;gap:10px;align-items:end}
    #aqD{width:48px;height:48px}
    #aqHit{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:30px;color:#ffd23f;opacity:0;transition:opacity .12s}
    #aqPtsPop{position:absolute;left:50%;top:42%;transform:translateX(-50%);font-size:22px;color:#ffd23f;opacity:0;transition:opacity .2s,top .2s}
    @media (min-width:900px){#aqStick,.aqBtn{display:none}}`;
  document.head.appendChild(style);

  const hud = document.createElement('div');
  hud.id = 'aqHud';
  hud.innerHTML = `
    <div id="aqLeft"><div class="aqPanel">HP <span id="aqHpTxt">100</span><div class="aqBar"><i id="aqHp"></i></div>ARMOR <span id="aqArmorTxt">50</span><div class="aqBar" id="aqArmor"><i></i></div></div><canvas id="aqMap" width="96" height="96" aria-label="Minimap"></canvas></div>
    <div id="aqCenter" class="aqPanel"><b>AquaX</b><div>RANK <span id="aqRank">3/8</span> · LAP <span id="aqLap">1/3</span></div></div>
    <div id="aqRight"><div class="aqPanel">NITRO<div class="aqBar" id="aqNitro"><i></i></div><div>AMMO <span id="aqAmmo">24</span></div><div>POINTS <span id="aqPoints">0</span></div></div></div>
    <div id="aqLeftBottom"><div id="aqStick" aria-label="Joystick"><div id="aqKnob"></div></div><div id="aqKmh" class="aqPanel">0 KMH</div></div>
    <div id="aqRightBottom"><div id="aqFeed"></div><div id="aqBtnRow"><button class="aqBtn" id="aqD" aria-label="Camera">D</button><button class="aqBtn" id="aqShoot">SHOOT</button><button class="aqBtn" id="aqBoost">BOOST</button></div></div>
    <div id="aqHit">✛</div><div id="aqPtsPop">+50 PTS</div>`;
  document.body.appendChild(hud);

  const key = (k, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k }));
  const hold = (el, k, onDown) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); key(k, true); onDown?.(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => key(k, false));
  };

  let hp = 100, armor = 50, ammo = 24, pts = 0, boostHeld = false, distance = 0;
  const feed = $('#aqFeed');
  function addFeed(text) {
    const d = document.createElement('div');
    d.className = 'aqPanel'; d.textContent = text;
    feed.prepend(d);
    while (feed.children.length > 3) feed.lastChild.remove();
    setTimeout(() => d.remove(), 4000);
  }
  function shoot() {
    if (ammo <= 0) return;
    ammo--;
    if (ammo === 0) setTimeout(() => { ammo = 24; }, 1200);
    const hit = $('#aqHit');
    hit.style.opacity = 1;
    setTimeout(() => { hit.style.opacity = 0; }, 140);
    const v = new THREE.Vector3();
    let scored = false;
    for (const b of buoys) {
      b.getWorldPosition(v); v.project(camera);
      if (v.z < 1 && Math.abs(v.x) < 0.16 && Math.abs(v.y) < 0.16) { scored = true; break; }
    }
    if (scored) {
      pts += 50;
      const pop = $('#aqPtsPop');
      pop.style.opacity = 1; pop.style.top = '38%';
      setTimeout(() => { pop.style.opacity = 0; pop.style.top = '42%'; }, 700);
      addFeed('You ▸ Buoy  +50 PTS');
    }
  }
  hold($('#aqBoost'), 'Shift');
  hold($('#aqShoot'), 'f', shoot);
  hold($('#aqD'), 'd');
  addEventListener('keydown', (e) => {
    if (e.key === 'Shift') boostHeld = true;
    if ((e.key === 'f' || e.key === 'F') && !e.repeat && e.isTrusted) shoot();
  });
  addEventListener('keyup', (e) => { if (e.key === 'Shift') boostHeld = false; });
  $('#aqBoost').addEventListener('pointerdown', () => { boostHeld = true; });
  $('#aqBoost').addEventListener('pointerup', () => { boostHeld = false; });

  const stick = $('#aqStick'), knob = $('#aqKnob'), joyKeys = new Set();
  function setJoy(k, on) {
    if (on && !joyKeys.has(k)) { joyKeys.add(k); key(k, true); }
    if (!on && joyKeys.has(k)) { joyKeys.delete(k); key(k, false); }
  }
  function joyMove(e) {
    const r = stick.getBoundingClientRect();
    const dx = clamp((e.clientX - r.left - 52) / 38, -1, 1);
    const dy = clamp((e.clientY - r.top - 52) / 38, -1, 1);
    knob.style.left = `${30 + dx * 28}px`;
    knob.style.top = `${30 + dy * 28}px`;
    setJoy('a', dx < -0.35); setJoy('d', dx > 0.35);
    setJoy('w', dy < -0.35); setJoy('s', dy > 0.35);
  }
  stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); joyMove(e); });
  stick.addEventListener('pointermove', (e) => { if (e.buttons) joyMove(e); });
  for (const ev of ['pointerup', 'pointercancel']) stick.addEventListener(ev, () => {
    knob.style.left = '30px'; knob.style.top = '30px';
    for (const k of [...joyKeys]) setJoy(k, false);
  });

  const map = $('#aqMap').getContext('2d');
  function drawMap() {
    map.clearRect(0, 0, 96, 96);
    map.fillStyle = 'rgba(10,90,120,.8)';
    map.beginPath(); map.arc(48, 48, 46, 0, 7); map.fill();
    const heading = rig.rotation.y, cos = Math.cos(heading), sin = Math.sin(heading);
    for (const b of buoys) {
      const p = new THREE.Vector3(); b.getWorldPosition(p);
      const dx = p.x - rig.position.x, dz = p.z - rig.position.z;
      const x = 48 + clamp((dx * cos - dz * sin) * 0.55, -42, 42);
      const y = 48 + clamp((dx * sin + dz * cos) * 0.55, -42, 42);
      map.fillStyle = '#ffb020';
      map.beginPath(); map.arc(x, y, 3, 0, 7); map.fill();
    }
    map.fillStyle = '#fff';
    map.beginPath(); map.moveTo(48, 38); map.lineTo(43, 54); map.lineTo(53, 54); map.fill();
  }

  let prevSpeed = 0, prevT = performance.now(), fov = camera.fov;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prevT) / 1000); prevT = now;
    const s = state();
    const speed = Math.abs(s.speed ?? 0);
    const accel = dt > 0 ? (speed - prevSpeed) / dt : 0;
    if (prevSpeed - speed > 9) {
      const dmg = Math.min(25, (prevSpeed - speed) * 1.5);
      const absorbed = Math.min(armor, dmg);
      armor -= absorbed; hp = Math.max(0, hp - (dmg - absorbed));
    }
    prevSpeed = speed;
    hp = Math.min(100, hp + dt * 1.2);
    armor = Math.min(50, armor + dt * 0.8);
    distance += speed * dt;
    const nitroRaw = s.nitro ?? 100;
    const nitro = nitroRaw <= 1 ? nitroRaw * 100 : nitroRaw;
    const boosting = boostHeld && nitro > 1 && speed > 0.5;
    const wakeGrow = 1 + clamp(speed / 40, 0, 1) * (boosting ? 1.5 : 0.9);
    for (const w of wakes) if (w.visible) w.scale.x *= wakeGrow;
    for (const f of flames) {
      f.traverse?.((m) => {
        if (m.material && 'emissiveIntensity' in m.material) m.material.emissiveIntensity = boosting ? 2.4 + Math.random() * 1.4 : 0;
      });
      if (boosting) { f.visible = true; f.scale.setScalar(1 + Math.random() * 0.35); }
    }
    if (waterMat?.normalMap) {
      waterMat.normalMap.offset.x = (now * 0.000012) % 1;
      waterMat.normalMap.offset.y = (now * 0.000008) % 1;
    }
    const targetFov = boosting ? 74 : 62;
    fov += (targetFov - fov) * Math.min(1, dt * 5);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.position.y -= clamp(accel, 0, 12) * 0.028 + (boosting ? 0.22 : 0);
    $('#aqHp').style.width = `${hp}%`;
    $('#aqHpTxt').textContent = Math.round(hp);
    $('#aqArmor i').style.width = `${armor * 2}%`;
    $('#aqArmorTxt').textContent = Math.round(armor);
    $('#aqNitro i').style.width = `${clamp(nitro, 0, 100)}%`;
    $('#aqAmmo').textContent = ammo;
    $('#aqPoints').textContent = pts;
    $('#aqKmh').textContent = `${Math.round(clamp(speed * 3.6, 0, 240))} KMH`;
    $('#aqLap').textContent = `${clamp(1 + Math.floor(distance / 900), 1, 3)}/3`;
    $('#aqRank').textContent = `${clamp(3 - Math.floor(pts / 200), 1, 8)}/8`;
    drawMap();
  }
  requestAnimationFrame(frame);
});
// Keep quality picker and bottom HUD clear of the legacy status bar.
const aqFix = document.createElement('style');
aqFix.textContent = '#qualitySel{position:fixed!important;right:10px!important;left:auto!important;top:178px!important;z-index:30!important}' +
  '#aqLeftBottom,#aqRightBottom{bottom:74px!important}';
document.head.appendChild(aqFix);
// Tone wake foam down (no whitening) and keep AUTO-THROTTLE off the HUD.
setInterval(() => {
  const g = window.__aquax;
  g?.scene?.traverse((o) => {
    if (/wake|foam|spray/.test((o.name || '').toLowerCase()) && o.material) {
      o.material.transparent = true;
      if (o.material.opacity > 0.38) o.material.opacity = 0.38;
    }
  });
  for (const b of document.querySelectorAll('button')) {
    if (/AUTO-THROTTLE/.test(b.textContent)) {
      b.style.top = '232px'; b.style.right = '10px'; b.style.left = 'auto';
    }
  }
}, 800);

// ULTRA is the default preset (see ultra.js). The HUD quality caps above
// predate it, so re-assert the active preset after HUD init and after any
// quality change; existing pause/restart/quality controls are preserved.
{
  const reassertUltra = () => {
    const ultra = window.__aquax && window.__aquax.ultra;
    if (ultra) ultra.applyQuality(ultra.mode, false);
  };
  const sel = document.getElementById('qualitySel');
  if (sel) sel.addEventListener('change', reassertUltra);
  addEventListener('resize', reassertUltra);
  setTimeout(reassertUltra, 0);
  setTimeout(reassertUltra, 600);
}
import './raceWorld.js';
