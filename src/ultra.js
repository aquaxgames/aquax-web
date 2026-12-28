// AquaX ULTRA preset: dense Gerstner water, HDR/PMREM, post-processing,
// instanced architecture, landing splash, jump feel and layered spatial audio.
// Installed from main.js with the live scene handles; BASE_URL asset fallbacks,
// visibility handling and the existing HUD controls are preserved.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const QUALITY_PRESETS = {
  ultra:    { pixelRatioCap: 2.5,  shadowMap: 4096, composer: true,  architecture: true,  denseWater: true,  splash: 1 },
  hd:       { pixelRatioCap: 2,    shadowMap: 2048, composer: true,  architecture: true,  denseWater: true,  splash: 0.7 },
  auto:     { pixelRatioCap: 1.75, shadowMap: 2048, composer: false, architecture: true,  denseWater: true,  splash: 0.5 },
  balanced: { pixelRatioCap: 1.25, shadowMap: 2048, composer: false, architecture: false, denseWater: false, splash: 0.35 },
};
const STORE_KEY = 'aquax.quality.v2';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const waterUniforms = { uTime: { value: 0 } };

function makeWaterMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x0a637f, metalness: 0, roughness: 0.14,
    clearcoat: 0.65, clearcoatRoughness: 0.22,
    envMapIntensity: 1.5, transparent: true, opacity: 0.97,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vCrest;
      vec3 gPos; vec3 gNormal; float gCrest;
      vec3 gerstner(vec2 p) {
        vec2 dirs[6] = vec2[6](normalize(vec2(1.0,0.35)), normalize(vec2(-0.7,1.0)),
          normalize(vec2(0.4,-1.0)), normalize(vec2(1.0,-0.55)),
          normalize(vec2(-1.0,-0.3)), normalize(vec2(0.15,1.0)));
        float lens[6] = float[6](52.0, 34.0, 21.0, 13.0, 8.0, 5.2);
        float steep[6] = float[6](0.055, 0.05, 0.045, 0.04, 0.032, 0.025);
        vec3 pos = vec3(p, 0.0);
        vec3 tanv = vec3(1.0, 0.0, 0.0);
        vec3 binv = vec3(0.0, 1.0, 0.0);
        float crest = 0.0;
        for (int i = 0; i < 6; i++) {
          float k = 6.2831853 / lens[i];
          float c = sqrt(9.8 / k);
          float f = k * (dot(dirs[i], p) - c * uTime);
          float a = steep[i] / k;
          float s = sin(f), co = cos(f);
          pos.x += dirs[i].x * a * co;
          pos.y += dirs[i].y * a * co;
          pos.z += a * s;
          float wa = k * a;
          tanv += vec3(-dirs[i].x*dirs[i].x*wa*s, -dirs[i].x*dirs[i].y*wa*s, dirs[i].x*wa*co);
          binv += vec3(-dirs[i].x*dirs[i].y*wa*s, -dirs[i].y*dirs[i].y*wa*s, dirs[i].y*wa*co);
          crest += a * s;
        }
        gNormal = normalize(cross(tanv, binv));
        gCrest = crest;
        return pos;
      }
    ` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>',
        'gPos = gerstner(position.xy); vec3 objectNormal = gNormal;')
      .replace('#include <begin_vertex>',
        'vec3 transformed = gPos; vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vCrest = gCrest;');
    shader.fragmentShader = `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vCrest;
      float whash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float wnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(whash(i),whash(i+vec2(1,0)),f.x),
                   mix(whash(i+vec2(0,1)),whash(i+vec2(1,1)),f.x), f.y);
      }
      float wfbm(vec2 p){ return wnoise(p)*0.55 + wnoise(p*2.13)*0.3 + wnoise(p*4.41)*0.15; }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float foamN = wfbm(vWorldPos.xz * 0.5 + vec2(uTime*0.35, -uTime*0.22));
        float foam = smoothstep(0.62, 1.05, vCrest + foamN * 0.6);
        foam += smoothstep(0.78, 0.97, wfbm(vWorldPos.xz * 1.4 - uTime * 0.3)) * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.98, 1.0), clamp(foam, 0.0, 1.0) * 0.8);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 dp1 = vWorldPos.xz * 0.32 + vec2(uTime*0.65, uTime*0.42);
        vec2 dp2 = vWorldPos.xz * 0.85 + vec2(-uTime*0.48, uTime*0.74);
        float gx = sin(dp1.x*3.1+dp1.y*1.7)*0.16 + sin(dp2.x*4.3-dp2.y*2.9)*0.1;
        float gz = cos(dp1.y*2.7-dp1.x*1.3)*0.16 + cos(dp2.y*3.7+dp2.x*2.1)*0.1;
        vec3 pertW = normalize(vec3(gx, 1.0, gz));
        vec3 pertV = normalize((viewMatrix * vec4(pertW, 0.0)).xyz);
        normal = normalize(mix(normal, pertV, 0.5));`);
  };
  mat.customProgramCacheKey = () => 'aquax-gerstner-water';
  return mat;
}
function buildArchitecture(scene) {
  const group = new THREE.Group();
  group.name = 'ultra-architecture';
  const dummy = new THREE.Object3D();
  const stone = new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x243447, roughness: 0.4, metalness: 0.6, envMapIntensity: 1.1 });
  const glowCyan = new THREE.MeshStandardMaterial({ color: 0x06333d, emissive: 0x00e5ff, emissiveIntensity: 2.6, roughness: 0.3 });
  const glowAmber = new THREE.MeshStandardMaterial({ color: 0x3d2406, emissive: 0xffa726, emissiveIntensity: 2.2, roughness: 0.3 });
  const rows = 32;
  const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.6, 26, 10), stone, rows * 2);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 1.3, 4.2), dark, rows * 2);
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 19, 0.28), glowCyan, rows * 2);
  let n = 0;
  for (let i = 0; i < rows; i++) {
    const z = 24 - i * 42;
    for (const side of [-1, 1]) {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(side * 32, 13, z); dummy.updateMatrix();
      pillars.setMatrixAt(n, dummy.matrix);
      dummy.position.y = 26.6; dummy.updateMatrix();
      caps.setMatrixAt(n, dummy.matrix);
      dummy.position.set(side * 30.4, 13, z); dummy.updateMatrix();
      strips.setMatrixAt(n, dummy.matrix);
      n++;
    }
  }
  pillars.castShadow = pillars.receiveShadow = true;
  caps.castShadow = true;
  const bridges = 6;
  const decks = new THREE.InstancedMesh(new THREE.BoxGeometry(68, 1.5, 5.5), dark, bridges);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(68, 0.3, 0.3), glowAmber, bridges * 2);
  const arches = new THREE.InstancedMesh(new THREE.TorusGeometry(32, 0.55, 8, 42, Math.PI), stone, bridges);
  for (let i = 0; i < bridges; i++) {
    const z = -170 - i * 240;
    dummy.rotation.set(0, 0, 0); dummy.position.set(0, 27.5, z); dummy.updateMatrix();
    decks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, 0, z); dummy.updateMatrix();
    arches.setMatrixAt(i, dummy.matrix);
    for (let s = 0; s < 2; s++) {
      dummy.position.set(0, 29.2, z + (s ? 2.6 : -2.6)); dummy.updateMatrix();
      rails.setMatrixAt(i * 2 + s, dummy.matrix);
    }
  }
  decks.castShadow = decks.receiveShadow = true;
  arches.castShadow = true;
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x66eaff, transparent: true, opacity: 0.055, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(6.5, 25, 20, 1, true), coneMat, rows);
  n = 0;
  for (let i = 0; i < rows; i += 2) {
    for (const side of [-1, 1]) {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(side * 30.4, 13.5, 24 - i * 42); dummy.updateMatrix();
      cones.setMatrixAt(n++, dummy.matrix);
    }
  }
  cones.count = n;
  cones.renderOrder = 5;
  group.add(pillars, caps, strips, decks, rails, arches, cones);
  const lods = [];
  for (let i = 0; i < 6; i++) {
    const lod = new THREE.LOD();
    const side = i % 2 ? 1 : -1;
    lod.position.set(side * 58, 0, -130 - i * 230);
    const high = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 52, 12), stone);
    tower.position.y = 26; tower.castShadow = true; high.add(tower);
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(5.4 - r * 0.5, 0.32, 8, 28), r % 2 ? glowAmber : glowCyan);
      ring.rotation.x = Math.PI / 2; ring.position.y = 12 + r * 11; high.add(ring);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), glowCyan);
    beacon.position.y = 54; high.add(beacon);
    const low = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 7, 52, 6), dark);
    low.position.y = 26;
    lod.addLevel(high, 0);
    lod.addLevel(low, 280);
    lod.autoUpdate = true;
    group.add(lod); lods.push(lod);
  }
  scene.add(group);
  return { group, coneMat, lods };
}

function buildSplash(scene) {
  const MAX = 700;
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.15, 6, 5),
    new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.88, depthWrite: false }),
    MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  scene.add(mesh);
  const pos = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX), maxLife = new Float32Array(MAX), size = new Float32Array(MAX);
  let cursor = 0;
  const dummy = new THREE.Object3D();
  function spawn(origin, count, power, forward) {
    for (let i = 0; i < count; i++) {
      const j = cursor; cursor = (cursor + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.6;
      pos[j*3] = origin.x + Math.cos(a) * r;
      pos[j*3+1] = Math.max(0.25, origin.y) + Math.random() * 0.3;
      pos[j*3+2] = origin.z + Math.sin(a) * r;
      const out = (1.5 + Math.random() * 4.5) * power;
      vel[j*3] = Math.cos(a) * out + (forward ? forward.x * 2 : 0);
      vel[j*3+1] = (4.5 + Math.random() * 7.5) * power;
      vel[j*3+2] = Math.sin(a) * out + (forward ? forward.z * 2 : 0);
      maxLife[j] = life[j] = 0.55 + Math.random() * 0.75;
      size[j] = 0.6 + Math.random() * 1.7 * power;
    }
  }
  function update(dt) {
    for (let j = 0; j < MAX; j++) {
      if (life[j] <= 0) { dummy.scale.setScalar(0); }
      else {
        life[j] -= dt;
        vel[j*3+1] -= 21 * dt;
        pos[j*3] += vel[j*3] * dt; pos[j*3+1] += vel[j*3+1] * dt; pos[j*3+2] += vel[j*3+2] * dt;
        if (pos[j*3+1] < 0.05) life[j] = Math.min(life[j], 0.05);
        const s = size[j] * clamp(life[j] / maxLife[j], 0, 1);
        dummy.scale.set(s, s * 1.5, s);
      }
      dummy.position.set(pos[j*3], pos[j*3+1], pos[j*3+2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(j, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  const rings = [];
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1, 56),
      new THREE.MeshBasicMaterial({ color: 0xbdf3ff, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.22; ring.visible = false; ring.renderOrder = 7;
    scene.add(ring);
    rings.push({ ring, t: 1e9, power: 1 });
  }
  let ringCursor = 0;
  function shockwave(origin, power) {
    const slot = rings[ringCursor]; ringCursor = (ringCursor + 1) % rings.length;
    slot.t = 0; slot.power = power;
    slot.ring.position.set(origin.x, 0.22, origin.z);
    slot.ring.visible = true;
  }
  function updateRings(dt) {
    for (const slot of rings) {
      if (!slot.ring.visible) continue;
      slot.t += dt;
      const k = slot.t / 0.9;
      if (k >= 1) { slot.ring.visible = false; continue; }
      const s = 1 + k * 15 * slot.power;
      slot.ring.scale.set(s, s, 1);
      slot.ring.material.opacity = 0.75 * (1 - k);
    }
  }
  return { spawn, update, shockwave, updateRings };
}
function buildAudio() {
  let ctx = null, master, engineOsc, engineSub, engineGain, engineFilter;
  let waterGain, windGain, nitroGain, nitroFilter, muted = false;
  function noiseBuffer() {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 + white * 0.25;
    }
    return buf;
  }
  function noiseLayer(type, freq, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(); src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return { filter, gain };
  }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85;
    master.connect(comp);
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 700; engineFilter.Q.value = 2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 62;
    engineSub = ctx.createOscillator(); engineSub.type = 'square'; engineSub.frequency.value = 31;
    const subGain = ctx.createGain(); subGain.gain.value = 0.6;
    engineOsc.connect(engineFilter); engineSub.connect(subGain).connect(engineFilter);
    engineFilter.connect(engineGain).connect(master);
    engineOsc.start(); engineSub.start();
    waterGain = noiseLayer('bandpass', 520, 0.6).gain;
    windGain = noiseLayer('highpass', 1400, 0.4).gain;
    const nitro = noiseLayer('bandpass', 900, 1.4);
    nitroGain = nitro.gain; nitroFilter = nitro.filter;
  }
  function pannerAt(pos) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = 8; p.maxDistance = 220; p.rolloffFactor = 1;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(master);
    return p;
  }
  function impact(pos, intensity) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.45);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(clamp(0.25 + intensity * 0.55, 0, 0.95), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    src.connect(filter).connect(gain).connect(pannerAt(pos));
    src.start(t); src.stop(t + 0.6);
    const thump = ctx.createOscillator(); thump.type = 'sine';
    thump.frequency.setValueAtTime(118, t);
    thump.frequency.exponentialRampToValueAtTime(38, t + 0.4);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(clamp(intensity * 0.7, 0, 0.8), t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    thump.connect(tg).connect(pannerAt(pos));
    thump.start(t); thump.stop(t + 0.5);
  }
  function chime(pos) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    for (const [freq, delay] of [[880, 0], [1318, 0.09]]) {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.22, t + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.5);
      osc.connect(gain).connect(pannerAt(pos));
      osc.start(t + delay); osc.stop(t + delay + 0.55);
    }
  }
  const fwd = new THREE.Vector3();
  function update(state, camera, airborne) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const speed = Math.abs(state.speed || 0);
    const nitro = clamp(state.nitroAmount || 0, 0, 1);
    const rpm = 58 + speed * 3.4 + nitro * 46;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    engineSub.frequency.setTargetAtTime(rpm / 2, t, 0.06);
    engineFilter.frequency.setTargetAtTime(520 + speed * 42 + nitro * 900, t, 0.08);
    engineGain.gain.setTargetAtTime(0.05 + clamp(speed / 42, 0, 1) * 0.11 + nitro * 0.05, t, 0.09);
    waterGain.gain.setTargetAtTime(airborne ? 0.015 : 0.05 + clamp(speed / 40, 0, 1) * 0.16, t, 0.12);
    windGain.gain.setTargetAtTime(clamp((speed - 14) / 90, 0, 0.22) + nitro * 0.1, t, 0.15);
    nitroGain.gain.setTargetAtTime(nitro * 0.2, t, 0.07);
    nitroFilter.frequency.setTargetAtTime(800 + nitro * 2100, t, 0.07);
    const listener = ctx.listener;
    camera.getWorldDirection(fwd);
    if (listener.positionX) {
      listener.positionX.value = camera.position.x;
      listener.positionY.value = camera.position.y;
      listener.positionZ.value = camera.position.z;
      listener.forwardX.value = fwd.x; listener.forwardY.value = fwd.y; listener.forwardZ.value = fwd.z;
      listener.upX.value = 0; listener.upY.value = 1; listener.upZ.value = 0;
    } else if (listener.setPosition) {
      listener.setPosition(camera.position.x, camera.position.y, camera.position.z);
      listener.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }
  return {
    ensure, impact, chime, update,
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.85; return muted; },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    get started() { return !!ctx; },
  };
}
export function installUltra(ctx) {
  const { renderer, scene, camera, water, sun, playerRig, gates, asset, reportMissingAsset } = ctx;
  if (window.__aquax && window.__aquax.ultra) return window.__aquax.ultra;
  const getState = () => {
    const aq = window.__aquax || {};
    try { if (typeof aq.getState === 'function') return aq.getState() || {}; } catch (e) { /* fall through */ }
    return aq.state || {};
  };
  let mode = 'ultra';
  try {
    const stored = localStorage.getItem(STORE_KEY);
    if (stored && QUALITY_PRESETS[stored]) mode = stored;
  } catch (e) { /* storage unavailable: stay on ULTRA */ }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // PMREM HDR environment through the existing BASE_URL-aware asset() helper.
  // The PMREM texture is for reflections only; the game's sky stays as background.
  (async () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    try {
      const hdr = await new RGBELoader().loadAsync(asset('assets/sky.hdr'));
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
    } catch (err) {
      if (reportMissingAsset) reportMissingAsset('assets/sky.hdr', 'procedural environment');
      try { scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; }
      catch (e) { /* keep the scene's existing lighting */ }
    } finally { pmrem.dispose(); }
  })();

  const originalWater = { geometry: water.geometry, material: water.material };
  const denseGeometry = new THREE.PlaneGeometry(320, 320, 224, 224);
  const denseMaterial = makeWaterMaterial();
  water.receiveShadow = true;

  const architecture = buildArchitecture(scene);
  const splash = buildSplash(scene);
  const audio = buildAudio();

  const boostEmissive = (root, intensity) => {
    if (!root) return;
    root.traverse((obj) => {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) if (m && m.emissive && m.emissiveIntensity !== undefined)
        m.emissiveIntensity = Math.max(m.emissiveIntensity, intensity);
    });
  };
  boostEmissive(gates, 2.4);
  boostEmissive(ctx.jetGroup, 2.0);

  // EffectComposer: Render -> Bloom -> light Afterimage (nitro) -> Output.
  // Default render target (HalfFloat in current three) for widest support.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.55, 0.72);
  composer.addPass(bloom);
  const afterimage = new AfterimagePass(0.82);
  afterimage.enabled = false;
  composer.addPass(afterimage);
  composer.addPass(new OutputPass());
  let composerBroken = false;

  const qualitySel = document.getElementById('qualitySel');
  if (qualitySel && !qualitySel.querySelector('option[value="ultra"]')) {
    const opt = document.createElement('option');
    opt.value = 'ultra'; opt.textContent = 'ULTRA';
    qualitySel.insertBefore(opt, qualitySel.firstChild);
  }
  const styleBtn = (el) => {
    el.style.cssText = 'pointer-events:auto;cursor:pointer;background:rgba(4,32,48,.72);' +
      'color:#dff6ff;border:1px solid rgba(0,229,255,.55);border-radius:999px;' +
      'padding:8px 14px;font:700 13px system-ui,sans-serif;backdrop-filter:blur(6px)';
    return el;
  };
  let balancedBtn = document.getElementById('balancedBtn');
  if (!balancedBtn) {
    balancedBtn = styleBtn(document.createElement('button'));
    balancedBtn.id = 'balancedBtn';
    balancedBtn.style.cssText += ';position:fixed;top:64px;right:14px;z-index:30';
    document.body.appendChild(balancedBtn);
  }
  const jumpBtn = styleBtn(document.createElement('button'));
  jumpBtn.id = 'jumpBtn'; jumpBtn.textContent = '⤒ JUMP (J)';
  jumpBtn.style.cssText += ';position:fixed;right:16px;bottom:330px;z-index:30;padding:14px 18px';
  document.body.appendChild(jumpBtn);
  const muteBtn = styleBtn(document.createElement('button'));
  muteBtn.id = 'muteBtn'; muteBtn.textContent = '🔊';
  muteBtn.style.cssText += ';position:fixed;top:112px;left:14px;z-index:30';
  document.body.appendChild(muteBtn);
  const toast = document.createElement('div');
  toast.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:31;' +
    'background:rgba(4,32,48,.85);color:#dff6ff;border:1px solid rgba(255,167,38,.7);border-radius:12px;' +
    'padding:10px 16px;font:600 13px system-ui,sans-serif;display:none;pointer-events:none';
  document.body.appendChild(toast);
  let toastTimer = 0;
  const showToast = (msg, ms = 4200) => {
    toast.textContent = msg; toast.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.display = 'none'; }, ms);
  };

  function applyQuality(next, announce = true) {
    if (!QUALITY_PRESETS[next]) next = 'ultra';
    mode = next;
    const preset = QUALITY_PRESETS[mode];
    try { localStorage.setItem(STORE_KEY, mode); } catch (e) { /* ignore */ }
    const pixelRatio = Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(innerWidth, innerHeight);
    const maxTex = renderer.capabilities.maxTextureSize || 2048;
    const shadowSize = Math.min(preset.shadowMap, maxTex);
    if (sun && sun.shadow && sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    if (preset.denseWater) { water.geometry = denseGeometry; water.material = denseMaterial; }
    else { water.geometry = originalWater.geometry; water.material = originalWater.material; }
    architecture.group.visible = preset.architecture;
    if (qualitySel && qualitySel.value !== mode) qualitySel.value = mode;
    balancedBtn.textContent = mode === 'balanced' ? '✦ ULTRA' : '⚠ BALANCED';
    balancedBtn.title = mode === 'balanced' ? 'Back to the ULTRA preset' : 'Emergency: switch to Balanced for performance';
    if (announce) showToast(mode === 'ultra'
      ? `ULTRA · pixelRatio ${pixelRatio.toFixed(2)} · shadows ${shadowSize}`
      : `${mode.toUpperCase()} · pixelRatio ${pixelRatio.toFixed(2)} · shadows ${shadowSize}`);
  }
  if (qualitySel) qualitySel.addEventListener('change', () => applyQuality(qualitySel.value));
  balancedBtn.addEventListener('click', () => applyQuality(mode === 'balanced' ? 'ultra' : 'balanced'));
  muteBtn.addEventListener('click', () => { audio.ensure(); muteBtn.textContent = audio.toggleMute() ? '🔇' : '🔊'; });
  const jump = { y: 0, vy: 0, airborne: false };
  let shake = 0, fovDip = 0, sprayAcc = 0, gatePulse = 0;
  const forward = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  function tryJump() {
    audio.ensure();
    if (jump.airborne || document.hidden) return;
    const speed = Math.abs(getState().speed || 0);
    jump.airborne = true;
    jump.vy = 8.6 + clamp(speed, 0, 42) * 0.09;
    splash.spawn(playerRig.position, Math.round(46 * QUALITY_PRESETS[mode].splash), 0.55, null);
  }
  jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); tryJump(); });
  addEventListener('keydown', (e) => {
    audio.ensure();
    if (e.code === 'KeyJ' && !e.repeat) tryJump();
  });
  addEventListener('pointerdown', () => audio.ensure(), { passive: true });

  function onLanding(impactSpeed) {
    const speed = Math.abs(getState().speed || 0);
    const intensity = clamp(impactSpeed / 13 + speed / 90, 0.35, 1.6);
    const count = Math.round((150 + intensity * 190) * QUALITY_PRESETS[mode].splash);
    playerRig.getWorldDirection(forward);
    splash.spawn(playerRig.position, count, 0.7 + intensity * 0.55, forward);
    splash.shockwave(playerRig.position, 0.7 + intensity * 0.6);
    shake = Math.min(1, 0.35 + intensity * 0.5);
    fovDip = 1;
    audio.impact(playerRig.position, intensity);
  }

  const gateZs = [];
  if (gates) gates.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'TorusGeometry') gateZs.push(o.position.z); });
  let prevZ = playerRig.position.z;
  let fpsEma = 60, slowTime = 0, elapsed = 0, warnedSlow = false;
  function frame(dt) {
    elapsed += dt;
    waterUniforms.uTime.value += dt;
    const state = getState();
    const speed = Math.abs(state.speed || 0);
    const nitro = clamp(state.nitroAmount || 0, 0, 1);
    if (jump.airborne) {
      jump.vy -= 22 * dt;
      jump.y += jump.vy * dt;
      if (jump.y <= 0 && jump.vy < 0) {
        const impactSpeed = -jump.vy;
        jump.y = 0; jump.vy = 0; jump.airborne = false;
        onLanding(impactSpeed);
      }
    }
    if (!jump.airborne && speed > 9) {
      sprayAcc += dt * (speed * 1.6 + nitro * 90) * QUALITY_PRESETS[mode].splash;
      const n = Math.floor(sprayAcc); sprayAcc -= n;
      if (n > 0) {
        playerRig.getWorldDirection(forward);
        splash.spawn(playerRig.position, Math.min(n, 26), 0.32 + nitro * 0.3, forward);
      }
    }
    splash.update(dt);
    splash.updateRings(dt);
    architecture.coneMat.opacity = 0.045 + Math.sin(elapsed * 1.7) * 0.015 + nitro * 0.03;
    let gateGlow = 0;
    for (const gz of gateZs) gateGlow = Math.max(gateGlow, clamp(1 - Math.abs(gz - playerRig.position.z) / 90, 0, 1));
    // Gate crossing: spatial chime + Bloom pulse.
    for (const gz of gateZs) {
      if ((prevZ > gz && playerRig.position.z <= gz) || (prevZ < gz && playerRig.position.z >= gz)) {
        if (Math.abs(playerRig.position.x) < 13) {
          gatePulse = 1;
          audio.chime(tmpV.set(playerRig.position.x, 6, gz));
        }
      }
    }
    prevZ = playerRig.position.z;
    gatePulse = Math.max(0, gatePulse - dt * 1.8);
    bloom.strength = lerp(bloom.strength,
      0.42 + nitro * 0.85 + gateGlow * 0.4 + gatePulse * 0.7, 1 - Math.exp(-dt * 7));
    afterimage.enabled = QUALITY_PRESETS[mode].composer && nitro > 0.12;
    if (afterimage.uniforms && afterimage.uniforms.damp)
      afterimage.uniforms.damp.value = 0.76 + nitro * 0.14;
    audio.update(state, camera, jump.airborne);
    shake = Math.max(0, shake - dt * 2.6);
    fovDip = Math.max(0, fovDip - dt * 3.2);
    if (dt > 0) fpsEma = lerp(fpsEma, 1 / dt, 0.04);
    if (mode === 'ultra' && elapsed > 7 && fpsEma < 28) {
      slowTime += dt;
      if (slowTime > 4 && !warnedSlow) {
        warnedSlow = true;
        showToast('ULTRA is running slowly here — tap ⚠ BALANCED for a smoother ride.', 7000);
      }
    } else slowTime = 0;
  }

  const originalRender = renderer.render.bind(renderer);
  let lastNow = performance.now();
  renderer.render = (renderScene, renderCamera) => {
    if (renderScene !== scene || renderCamera !== camera) return originalRender(renderScene, renderCamera);
    const now = performance.now();
    const dt = clamp((now - lastNow) / 1000, 0, 0.05);
    lastNow = now;
    if (!document.hidden) frame(dt);
    const baseRigY = playerRig.position.y;
    const baseCamPos = camera.position.clone();
    const baseFov = camera.fov;
    playerRig.position.y = baseRigY + jump.y;
    if (shake > 0.001) {
      const a = shake * shake * 0.35;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    const nitro = clamp(getState().nitroAmount || 0, 0, 1);
    camera.fov = baseFov - fovDip * fovDip * 6 + nitro * 2.5;
    camera.updateProjectionMatrix();
    try {
      if (QUALITY_PRESETS[mode].composer && !composerBroken && !document.hidden) {
        try { composer.render(); }
        catch (err) {
          composerBroken = true;
          console.error('[AquaX] composer failed, falling back to direct render', err);
          showToast('Post-processing unavailable here — direct render fallback.', 6000);
          renderer.setRenderTarget(null);
          originalRender(scene, camera);
        }
      } else {
        renderer.setRenderTarget(null);
        originalRender(scene, camera);
      }
    } finally {
      playerRig.position.y = baseRigY;
      camera.position.copy(baseCamPos);
      camera.fov = baseFov;
      camera.updateProjectionMatrix();
    }
  };

  addEventListener('resize', () => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[mode].pixelRatioCap);
    renderer.setPixelRatio(pixelRatio);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(innerWidth, innerHeight);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.suspend();
    else { audio.resume(); lastNow = performance.now(); }
  });

  applyQuality(mode, false);
  const api = {
    applyQuality,
    tryJump,
    get mode() { return mode; },
    stats: () => ({
      mode,
      fps: Math.round(fpsEma),
      pixelRatio: renderer.getPixelRatio(),
      shadowMap: sun && sun.shadow ? sun.shadow.mapSize.x : null,
      composer: QUALITY_PRESETS[mode].composer && !composerBroken,
      composerBroken,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      airborne: jump.airborne,
      audioStarted: audio.started,
    }),
  };
  if (window.__aquax) window.__aquax.ultra = api;
  return api;
}

// Self-install fallback: main.js installs ULTRA explicitly, but if anything
// in its first synchronous frame throws before that call is reached, install
// from the published runtime handles instead so ULTRA still comes up.
{
  let attempts = 0;
  const timer = setInterval(() => {
    attempts++;
    const aq = window.__aquax;
    if (aq && aq.ultra) { clearInterval(timer); return; }
    if (!aq || !aq.renderer || !aq.scene || !aq.camera || !aq.playerRig) {
      if (attempts > 200) clearInterval(timer);
      return;
    }
    clearInterval(timer);
    try {
      let sun = aq.sun || null;
      if (!sun) aq.scene.traverse((o) => { if (!sun && o.isDirectionalLight) sun = o; });
      let gates = aq.scene.getObjectByName('ultra-gates');
      if (!gates) {
        gates = new THREE.Group(); gates.name = 'ultra-gates';
        const mats = [0x00e5ff, 0xffa726].map((emissive) => new THREE.MeshStandardMaterial({
          color: 0x0a2028, emissive, emissiveIntensity: 2.6, roughness: 0.25, metalness: 0.4 }));
        for (let i = 0; i < 9; i++) {
          const gate = new THREE.Mesh(new THREE.TorusGeometry(11, 0.42, 10, 48), mats[i % 2]);
          gate.position.set(0, 8, -150 - i * 165);
          gates.add(gate);
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 9, 8), mats[0]);
            post.position.set(side * 11, 4.5, -150 - i * 165);
            gates.add(post);
          }
        }
        aq.scene.add(gates);
      }
      const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
      installUltra({
        renderer: aq.renderer, scene: aq.scene, camera: aq.camera,
        water: aq.sea || aq.water, sun, playerRig: aq.playerRig,
        jetGroup: aq.jetGroup, gates,
        asset: (p) => `${base.endsWith('/') ? base : base + '/'}${p.replace(/^\//, '')}`,
        reportMissingAsset: (name) => console.warn('[AquaX] missing asset, using fallback:', name),
      });
    } catch (err) {
      console.error('[AquaX] ULTRA install failed', err);
      const el = document.createElement('div');
      el.id = 'ultraError';
      el.textContent = 'ULTRA failed to start: ' + (err && err.message ? err.message : err);
      el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;background:#5b1020;color:#fff;' +
        'padding:10px 14px;border-radius:10px;font:600 13px system-ui,sans-serif;max-width:85vw';
      document.body.appendChild(el);
    }
  }, 100);
}

// Visual tuning from live verification: foam only on the highest crests,
// deeper water colour, and the jump button clear of the PLAY card/controls.
{
  let tuned = false;
  const tune = setInterval(() => {
    const aq = window.__aquax;
    const jumpBtn = document.getElementById('jumpBtn');
    if (jumpBtn) jumpBtn.style.bottom = '432px';
    if (tuned || !aq || !aq.ultra || !aq.sea) return;
    const mat = aq.sea.material;
    if (!mat || !mat.customProgramCacheKey ||
        String(mat.customProgramCacheKey()).indexOf('gerstner') === -1) return;
    tuned = true;
    clearInterval(tune);
    mat.color.set(0x075a75);
    mat.roughness = 0.18;
    mat.envMapIntensity = 1.1;
    const original = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      original(shader, renderer);
      shader.fragmentShader = shader.fragmentShader
        .replace('smoothstep(0.62, 1.05, vCrest + foamN * 0.6)',
                 'smoothstep(0.88, 1.28, vCrest + foamN * 0.35)')
        .replace('smoothstep(0.78, 0.97, wfbm(vWorldPos.xz * 1.4 - uTime * 0.3)) * 0.35',
                 'smoothstep(0.9, 0.99, wfbm(vWorldPos.xz * 1.4 - uTime * 0.3)) * 0.18')
        .replace('clamp(foam, 0.0, 1.0) * 0.8', 'clamp(foam, 0.0, 1.0) * 0.55');
    };
    mat.customProgramCacheKey = () => 'aquax-gerstner-water-tuned';
    mat.needsUpdate = true;
  }, 250);
  setTimeout(() => clearInterval(tune), 30000);
}

// Deeper water (less sky-white grazing reflection) and jump button at
// top-right, clear of the PLAY card, boat and touch controls.
{
  const tune2 = setInterval(() => {
    const aq = window.__aquax;
    const jumpBtn = document.getElementById('jumpBtn');
    if (jumpBtn) {
      jumpBtn.style.bottom = 'auto';
      jumpBtn.style.top = '112px';
      jumpBtn.style.right = '14px';
    }
    if (aq && aq.sea && aq.sea.material && aq.sea.material.isMeshPhysicalMaterial) {
      aq.sea.material.color.set(0x064e66);
      aq.sea.material.roughness = 0.32;
      aq.sea.material.envMapIntensity = 0.55;
      aq.sea.material.clearcoat = 0.35;
    }
  }, 500);
  setTimeout(() => clearInterval(tune2), 30000);
}
