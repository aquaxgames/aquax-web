import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';


// Vite is configured with base '/aquax-web/' (see vite.config.js), so
// import.meta.env.BASE_URL is '/aquax-web/' in the deployed build. Every
// public/ asset must go through asset() so it resolves under that base
// instead of the domain root.
const base = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
const asset = (path) => `${base}${path.replace(/^\/+/, '')}`;

// --- On-screen missing-asset notice ---------------------------------------
// A failed asset must never leave a silent black/empty scene: name the
// missing file on screen and say which fallback is being shown instead.
const missingAssets = new Set();
let fallbackNotice;
function reportMissingAsset(filename, fallbackLabel) {
  console.error(`Missing asset: ${filename} — showing ${fallbackLabel}`);
  if (missingAssets.has(filename)) return;
  missingAssets.add(filename);
  if (!fallbackNotice) {
    fallbackNotice = document.createElement('div');
    fallbackNotice.id = 'asset-fallback-notice';
    fallbackNotice.setAttribute('role', 'status');
    fallbackNotice.style.cssText = [
      'position:fixed', 'top:16px', 'left:50%', 'transform:translateX(-50%)',
      'z-index:10', 'max-width:min(92vw,560px)', 'padding:10px 16px',
      'border-radius:10px', 'background:rgba(4,32,48,.88)',
      'color:#eaf6fb', 'font:14px/1.45 system-ui,sans-serif',
      'text-align:center', 'pointer-events:none',
      'box-shadow:0 4px 24px rgba(0,0,0,.35)',
    ].join(';');
    document.body.appendChild(fallbackNotice);
  }
  const item = document.createElement('div');
  item.textContent = `Missing asset: ${filename} — showing ${fallbackLabel}.`;
  fallbackNotice.appendChild(item);
}

const scene = new THREE.Scene();
const zenithColor = new THREE.Color(0x0b3b5c);
const horizonColor = new THREE.Color(0x5b96b0);
// Background and fog share the horizon colour so the water disc melts into
// the sky at the horizon; neither is ever black, even before/without HDR.
scene.background = horizonColor.clone();
scene.fog = new THREE.FogExp2(horizonColor, 0.028);

// Gradient sky dome: the always-present alternative sky. It renders whether
// or not the HDR loads, so a missing ivy-beach.hdr cannot black out the page.
function makeSkyDome() {
  const geometry = new THREE.SphereGeometry(90, 32, 16);
  const positions = geometry.attributes.position;
  const colors = [];
  const deepColor = new THREE.Color(0x0e4d73);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / 90; // -1 (below) .. 1 (zenith)
    if (y >= 0) color.copy(horizonColor).lerp(zenithColor, Math.pow(y, 0.35));
    else color.copy(horizonColor).lerp(deepColor, Math.min(1, -y * 3));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.name = 'fallback-sky-dome';
  sky.renderOrder = -1;
  return sky;
}
scene.add(makeSkyDome());

// Pulled back andlowered, at a three-quarter angle.
const BASE_FOV = 58;const camera = new THREE.PerspectiveCamera(BASE_FOV, innerWidth / innerHeight, 0.1, 200);
camera.position.set(3.9, 1.35, -3.5); // low, close, behind at a three-quarter angle
camera.lookAt(-2.3, 0.9, 3.8); // look forward past the craft, not at it

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(horizonColor, 1); // never a black clear colour
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15; // lifts HDR reflections without clipping

document.body.appendChild(renderer.domElement);

const hemisphere = new THREE.HemisphereLight(0xdff2fb, 0x0b3b5c, 0.7);
scene.add(hemisphere);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 6, 5);
scene.add(sun);

// Water surface: a smooth, lightly reflective disc that picks up the sun
// and the HDR environment, fading into the horizon-coloured FogExp2.
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 140, 72, 72), // segmented so waves can move
  new THREE.MeshStandardMaterial({
    color: 0x07506e,
    roughness: 0.38,
    metalness: 0,
    envMapIntensity: 0.45,
    transparent: true,
    opacity: 0.96,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.03;
scene.add(water); const waterBasePositions = water.geometry.attributes.position.array.slice(); const sparklePositions = new Float32Array(800 * 3); for (let i = 0; i < 800; i += 1) { const angle = i * 2.399963; const radius = 2 + 58 * Math.abs(Math.sin(i * 12.9898)); sparklePositions[i * 3] = Math.cos(angle) * radius; sparklePositions[i * 3 + 1] = 0; sparklePositions[i * 3 + 2] = Math.sin(angle) * radius; } const sparkleGeometry = new THREE.BufferGeometry(); sparkleGeometry.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3)); const waterSparkles = new THREE.Points(sparkleGeometry, new THREE.PointsMaterial({ color: 0xcdf1ff, size: 0.07, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); waterSparkles.name = 'animated-water-reflections'; waterSparkles.position.y = 0.03; waterSparkles.frustumCulled = false; scene.add(waterSparkles); function updateWater(t) { const positions = water.geometry.attributes.position; for (let i = 0; i < positions.count; i += 1) { const x = waterBasePositions[i * 3]; const y = waterBasePositions[i * 3 + 1]; positions.setZ(i, Math.sin(x * 0.32 + t * 1.4) * 0.035 + Math.sin(y * 0.27 - t * 1.1) * 0.03 + Math.sin((x + y) * 0.13 + t * 0.7) * 0.025); } positions.needsUpdate = true; water.geometry.computeVertexNormals(); waterSparkles.rotation.y = t * 0.012; waterSparkles.position.y = 0.025 + Math.sin(t * 1.7) * 0.015; waterSparkles.material.opacity = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.3)); water.material.envMapIntensity = 0.45 + Math.sin(t * 0.8) * 0.12; water.material.roughness = 0.32 + 0.08 * (0.5 + 0.5 * Math.sin(t * 1.3 + 1)); }

// HDR is used for image-based lighting/reflections only; the visible sky is
// the gradient dome above. If it is missing, keep the dome, brighten the
// hemisphere light so models stay readable, and name the file on screen.
new RGBELoader().load(asset('env/ivy-beach.hdr'), (texture) => {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = texture;
  scene.environmentIntensity = 1.0;
}, undefined, (error) => {
  console.error('HDR failed to load', error);
  hemisphere.intensity = 1.15;
  reportMissingAsset('ivy-beach.hdr', 'the gradient sky and plain lighting');
});

// Scale a model to a known size, centre it on X/Z and rest it on y = 0.
function normalize(object, targetSize, dimension) {
  object.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  const current = dimension === 'height' ? size.y : Math.max(size.x, size.z);
  if (current > 0) object.scale.multiplyScalar(targetSize / current);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box.min.y;
  return object;
}

// Make sure loaded models actually reflect the HDR environment.
function applyEnvironmentReflections(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if ('envMapIntensity' in material) material.envMapIntensity = 1.1;
    }
  });
}

// --- Alternative models ----------------------------------------------------
// Simple, clearly visible stand-ins so a missing GLB shows a placeholder
// craft/rider in the scene instead of empty water.
function fallbackMaterial(color, roughness = 0.45) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 1.1 });
}

function makeFallbackJetski() {
  const group = new THREE.Group();
  group.name = 'fallback-maverick'; group.rotation.y = -Math.PI / 2; // nose +X -> rig forward +Z
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), fallbackMaterial(0x12a5b8));
  hull.scale.set(1.6, 0.34, 0.55);
  hull.position.y = 0.3;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.78), fallbackMaterial(0xf2f7f9));
  deck.position.set(-0.1, 0.52, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, 0.5), fallbackMaterial(0x123a4d, 0.7));
  seat.position.set(-0.45, 0.72, 0);
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), fallbackMaterial(0x0b6e8c));
  cowl.scale.set(1.15, 0.75, 0.95);
  cowl.position.set(0.95, 0.66, 0);
  const bars = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 24), fallbackMaterial(0x222222, 0.6));
  bars.position.set(0.72, 0.98, 0);
  bars.rotation.y = Math.PI / 2;
  group.add(hull, deck, seat, cowl, bars);
  return group;
}

function makeFallbackPlayer() {
  const group = new THREE.Group();
  group.name = 'fallback-player'; group.rotation.y = -Math.PI / 2; group.position.set(0, -0.6, 0.2);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.5, 6, 14), fallbackMaterial(0xffcf3f, 0.65));
  torso.position.set(-0.35, 1.25, 0);
  torso.rotation.z = -0.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), fallbackMaterial(0xe8b08a, 0.6));
  head.position.set(-0.22, 1.78, 0);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.42), fallbackMaterial(0x14506e, 0.7));
  legs.position.set(0.05, 0.82, 0);
  legs.rotation.z = -0.12;
  group.add(torso, head, legs);
  return group;
}

// --- Maverick + player: one shared rig ------------------------------------
// Rig forward is +Z (nose), rear is -Z. The Maverick and the player are
// children of the same rig, so bob, heading, speed and lean move them
// together; neither model is positioned in world space on its own.
const CONFIG = Object.freeze({ RIDER_BOTTOM_Y: -0.35, RIDER_Z: -0.15, DOCK_VISIBLE_DEFAULT: true }); const RIDER_BOTTOM_Y = CONFIG.RIDER_BOTTOM_Y; // rider bottom (feet) below the rig origin
const RIDER_BACK_OFFSET = CONFIG.RIDER_Z; // rider centre behind the origin, to the tail
const RIDER_BASE_LEAN_X = 0.12; // resting forward lean of the rider
const MAX_SPEED = 9; const NITRO_MAX_SPEED = 14.5; // m/s at full throttle

const rig = new THREE.Group();
rig.name = 'maverick-player-rig';
scene.add(rig);
const maverickGroup = new THREE.Group();
maverickGroup.name = 'maverick';
rig.add(maverickGroup);
const riderGroup = new THREE.Group();
riderGroup.name = 'player-rider';
riderGroup.position.set(0, RIDER_BOTTOM_Y, RIDER_BACK_OFFSET);
rig.add(riderGroup);

// Fixed muzzle/exhaust points, left and right, in rig space at the tail.
// These are constants on purpose: they are never derived from model bounds,
// so swapping or rescaling the Maverick model cannot move the emitters.
const MUZZLE_EXHAUST_POINTS = Object.freeze({
  left: Object.freeze(new THREE.Vector3(-0.34, 0.34, -1.58)),
  right: Object.freeze(new THREE.Vector3(0.34, 0.34, -1.58)),
});
const muzzleExhaust = {};
for (const [side, point] of Object.entries(MUZZLE_EXHAUST_POINTS)) {
  const emitter = new THREE.Object3D();
  emitter.name = `muzzle-exhaust-${side}`;
  emitter.position.copy(point);
  rig.add(emitter);
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.075, 0.18, 14),
    fallbackMaterial(0x1c2b33, 0.55),
  );
  nozzle.rotation.x = Math.PI / 2; // cylinder axis -> rig Z, mouth at the tail
  emitter.add(nozzle);
  const count = 70;
  const positions = new Float32Array(count * 3);
  const seeds = Float32Array.from({ length: count }, (_, i) => (i + 0.5) / count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const spray = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0xe8fbff,
      size: 0.075,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  spray.name = `muzzle-exhaust-${side}-spray`;
  spray.frustumCulled = false;
  emitter.add(spray);
  muzzleExhaust[side] = { emitter, spray, positions, seeds };
}
function updateExhaust(t, speedNorm) {
  for (const { spray, positions, seeds } of Object.values(muzzleExhaust)) {
    for (let i = 0; i < seeds.length; i += 1) {
      const phase = (t * (0.55 + speedNorm * 1.9) + seeds[i]) % 1;
      const back = phase * (0.65 + speedNorm * 2.6);
      positions[i * 3] = Math.sin(seeds[i] * 39.7) * 0.09 * phase;
      positions[i * 3 + 1] = phase * (0.12 + speedNorm * 0.22);
      positions[i * 3 + 2] = -0.08 - back; // spray streams out behind the tail
    }
    spray.geometry.attributes.position.needsUpdate = true;
    spray.material.opacity = Math.min(0.92, 0.14 + speedNorm * 0.5 + nitroAmount * 0.25);
    spray.material.size = 0.06 + speedNorm * 0.06 + nitroAmount * 0.04;
  }
}

for (const [side, entry] of Object.entries(muzzleExhaust)) { const flame = new THREE.Group(); flame.name = 'nitro-flame-' + side; flame.position.copy(MUZZLE_EXHAUST_POINTS[side]); flame.position.z -= 0.08; flame.visible = false; const outerGeometry = new THREE.ConeGeometry(0.17, 1, 20); outerGeometry.rotateX(-Math.PI / 2); outerGeometry.translate(0, 0, -0.5); const outerMaterial = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); flame.add(new THREE.Mesh(outerGeometry, outerMaterial)); const innerGeometry = new THREE.ConeGeometry(0.095, 1, 16); innerGeometry.rotateX(-Math.PI / 2); innerGeometry.translate(0, 0, -0.5); const innerMaterial = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); const innerFlame = new THREE.Mesh(innerGeometry, innerMaterial); innerFlame.scale.set(1, 1, 0.72); flame.add(innerFlame); rig.add(flame); entry.flame = flame; entry.flameMaterials = [outerMaterial, innerMaterial]; } const nitroLight = new THREE.PointLight(0xff7a1a, 0, 8, 2); nitroLight.position.set(0, 0.45, -2.1); rig.add(nitroLight); function updateNitroFlames(t) { const flicker = 0.82 + 0.18 * Math.sin(t * 47) + 0.1 * Math.sin(t * 83 + 1); for (const entry of Object.values(muzzleExhaust)) { entry.flame.visible = nitroAmount > 0.02; entry.flame.scale.set(0.75 + nitroAmount * 0.45 * flicker, 0.75 + nitroAmount * 0.45 * flicker, 0.35 + nitroAmount * 1.9 * flicker); entry.flameMaterials[0].opacity = nitroAmount * 0.82; entry.flameMaterials[1].opacity = nitroAmount * 0.95; } nitroLight.intensity = nitroAmount * (7 + flicker * 4); } const foamCanvas = document.createElement('canvas'); foamCanvas.width = 128; foamCanvas.height = 128; const foamContext = foamCanvas.getContext('2d'); foamContext.clearRect(0, 0, 128, 128); for (let i = 0; i < 90; i += 1) { const fx = 64 + Math.sin(i * 39.7) * 52 * Math.abs(Math.sin(i * 7.3)); const fy = 64 + Math.cos(i * 27.1) * 52 * Math.abs(Math.cos(i * 5.9)); foamContext.beginPath(); foamContext.arc(fx, fy, 3 + 9 * Math.abs(Math.sin(i * 11.7)), 0, Math.PI * 2); foamContext.fillStyle = 'rgba(255,255,255,' + (0.16 + 0.5 * Math.abs(Math.sin(i * 3.1))) + ')'; foamContext.fill(); } const foamTexture = new THREE.CanvasTexture(foamCanvas); const wakeTexture = foamTexture.clone(); wakeTexture.wrapS = THREE.RepeatWrapping; wakeTexture.wrapT = THREE.RepeatWrapping; wakeTexture.repeat.set(2, 4); wakeTexture.needsUpdate = true; const wakeGeometry = new THREE.BufferGeometry(); wakeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.38, 0, 0, 0.38, 0, 0, -1, 0, -1, 1, 0, -1]), 3)); wakeGeometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0.4, 1, 0.6, 1, 0, 0, 1, 0]), 2)); wakeGeometry.setIndex([0, 2, 1, 1, 2, 3]); const wakeSheet = new THREE.Mesh(wakeGeometry, new THREE.MeshBasicMaterial({ map: wakeTexture, color: 0xeafcff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); wakeSheet.name = 'expanding-wake-foam'; wakeSheet.position.set(0, 0.045, -1.45); wakeSheet.renderOrder = 2; rig.add(wakeSheet); const foamPool = []; const foamGeometry = new THREE.CircleGeometry(0.55, 20); for (let i = 0; i < 80; i += 1) { const foam = new THREE.Mesh(foamGeometry, new THREE.MeshBasicMaterial({ map: foamTexture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.y = 0.04; foam.visible = false; foam.renderOrder = 2; foam.userData = { life: 0, maxLife: 1, growth: 1 }; scene.add(foam); foamPool.push(foam); } let foamTimer = 0; let foamIndex = 0; const sideSprayPositions = new Float32Array(220 * 3); const sideSpraySeeds = Float32Array.from({ length: 220 }, (unused, i) => (i + 0.5) / 220); const sideSprayGeometry = new THREE.BufferGeometry(); sideSprayGeometry.setAttribute('position', new THREE.BufferAttribute(sideSprayPositions, 3)); const sideSpray = new THREE.Points(sideSprayGeometry, new THREE.PointsMaterial({ color: 0xeafcff, size: 0.07, transparent: true, opacity: 0, depthWrite: false })); sideSpray.name = 'hull-side-spray'; sideSpray.frustumCulled = false; rig.add(sideSpray); function updateWake(dt, t, speedNorm) { wakeSheet.scale.set(0.8 + speedNorm * 2.4 + nitroAmount * 0.9, 1, 1.4 + speedNorm * 6.5 + nitroAmount * 2.6); wakeSheet.material.opacity = Math.min(0.82, speedNorm * 0.58 + nitroAmount * 0.18); wakeTexture.offset.y = -(t * (0.35 + speedNorm * 0.9 + nitroAmount * 0.5)) % 1; for (let i = 0; i < sideSpraySeeds.length; i += 1) { const phase = (t * (0.7 + speedNorm * 1.5 + nitroAmount * 0.6) + sideSpraySeeds[i]) % 1; const sideSign = i % 2 === 0 ? -1 : 1; sideSprayPositions[i * 3] = sideSign * (0.42 + phase * (0.65 + speedNorm * 1.15 + nitroAmount * 0.55)); sideSprayPositions[i * 3 + 1] = 0.07 + Math.sin(phase * Math.PI) * (0.18 + speedNorm * 0.5 + nitroAmount * 0.22); sideSprayPositions[i * 3 + 2] = 0.95 - phase * (2.1 + speedNorm * 3.6 + nitroAmount * 1.4); } sideSprayGeometry.attributes.position.needsUpdate = true; sideSpray.material.opacity = Math.min(0.88, speedNorm * 0.72 + nitroAmount * 0.2); sideSpray.material.size = 0.055 + speedNorm * 0.05 + nitroAmount * 0.025; if (speed > 0.6) { foamTimer -= dt; const interval = Math.max(0.024, 0.085 - speedNorm * 0.045 - nitroAmount * 0.02); while (foamTimer <= 0) { foamTimer += interval; const foam = foamPool[foamIndex]; foamIndex = (foamIndex + 1) % foamPool.length; const forwardX = Math.sin(heading); const forwardZ = Math.cos(heading); const lateral = (Math.random() - 0.5) * (0.55 + speedNorm * 0.6 + nitroAmount * 0.4); foam.position.set(rig.position.x - forwardX * 1.75 + forwardZ * lateral, 0.04, rig.position.z - forwardZ * 1.75 - forwardX * lateral); foam.rotation.z = Math.random() * Math.PI * 2; const startScale = 0.55 + speedNorm * 0.75 + nitroAmount * 0.55; foam.scale.set(startScale, startScale, startScale); foam.userData.life = 0; foam.userData.maxLife = 1.5 + speedNorm * 0.9 + nitroAmount * 0.5; foam.userData.growth = 0.9 + speedNorm * 1.5 + nitroAmount * 0.9; foam.material.opacity = 0.78; foam.visible = true; } } for (const foam of foamPool) { if (!foam.visible) continue; foam.userData.life += dt; const foamScale = foam.scale.x + foam.userData.growth * dt; foam.scale.set(foamScale, foamScale, foamScale); foam.material.opacity = 0.78 * Math.max(0, 1 - foam.userData.life / foam.userData.maxLife); if (foam.userData.life >= foam.userData.maxLife) foam.visible = false; } } // dock_env lives outside the race: it is shown while not racing and can be
// toggled with D in that state. Entering race mode (R) always hides it.
const dockGroup = new THREE.Group();
dockGroup.name = 'dock_env';
dockGroup.position.set(-11, 0, -9);
dockGroup.rotation.y = 0.45;
scene.add(dockGroup);
let raceMode = false;
let dockVisible = CONFIG.DOCK_VISIBLE_DEFAULT;

function makeFallbackDock() {
  const group = new THREE.Group();
  group.name = 'fallback-dock_env';
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(9, 0.25, 3),
    fallbackMaterial(0x8a6a4a, 0.9),
  );
  deck.position.y = 0.55;
  group.add(deck);
  for (const x of [-4, -1.4, 1.4, 4]) {
    for (const z of [-1.2, 1.2]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1.3, 10),
        fallbackMaterial(0x5f4630, 0.95),
      );
      post.position.set(x, 0.1, z);
      group.add(post);
    }
  }
  return group;
}

const loader = new GLTFLoader();
let mixer = null;
function loadGlbWithFallback(path, fallbackLabel, makeFallback, parent, onLoad) {
  loader.load(
    asset(path),
    (gltf) => {
      try {
        applyEnvironmentReflections(gltf.scene); onLoad(gltf);
      } catch (error) {
        console.error(`${path.split('/').pop()} failed to prepare`, error);
        parent.add(makeFallback());
        reportMissingAsset(path.split('/').pop(), fallbackLabel);
      }
    },
    undefined,
    (error) => {
      console.error(`${path.split('/').pop()} failed to load`, error);
      parent.add(makeFallback());
      reportMissingAsset(path.split('/').pop(), fallbackLabel);
    },
  );
}

loadGlbWithFallback(
  'models/jetski_lobby.glb',
  'a placeholder Maverick jet ski',
  makeFallbackJetski,
  maverickGroup,
  (gltf) => {
    const maverick = normalize(gltf.scene, 3.2, 'length');
    maverick.name = 'maverick-model';
    maverickGroup.add(maverick);
    // Maverick ready on the shared rig.
  },
);

loadGlbWithFallback(
  'models/player_lobby.glb',
  'a placeholder rider',
  makeFallbackPlayer,
  riderGroup,
  (gltf) => {
    const player = normalize(gltf.scene, 1.75, 'height');
    player.name = 'player-model';
    // Bottom stays at y=0 inside riderGroup, so RIDER_BOTTOM_Y and
    // RIDER_BACK_OFFSET alone place the rider on the Maverick.
    // Keep normalize()'s centred, bottom-at-y=0 position.
    riderGroup.add(player); seatRider(player);
    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(gltf.scene);
      const idle = gltf.animations.find((clip) => /idle/i.test(clip.name)) ?? gltf.animations[0]; mixer.clipAction(idle).play();
    }
    // Rider ready on the shared rig.
  },
);

loadGlbWithFallback(
  'models/dock_env.glb',
  'a placeholder dock',
  makeFallbackDock,
  dockGroup,
  (gltf) => {
    const dock = normalize(gltf.scene, 9, 'length');
    dock.name = 'dock_env-model';
    dockGroup.add(dock);
    // Dock ready outside the race.
  },
);

// --- Speed / turn / lean ---------------------------------------------------
// W/S throttle (D is reserved for the dock), A or arrow keys turn.
const keys = new Set();
let speed = 0; let nitroAmount = 0;
let heading = -0.55;
let leanRoll = 0;
let frameCount = 0;
const hud = document.createElement('div');
hud.id = 'aquax-hud';
hud.style.cssText =
  'position:fixed;left:16px;bottom:16px;z-index:10;padding:8px 12px;' +
  'border-radius:999px;background:rgba(4,32,44,.72);color:#e8fbff;' +
  'font:600 13px system-ui,sans-serif;pointer-events:none';
document.body.append(hud);
function updateHud() {
  hud.textContent =
    `${raceMode ? 'Race' : 'Outside race'} · dock ${dockGroup.visible ? 'on' : 'off'} (D) · ` +
    `${speed.toFixed(1)} m/s${nitroAmount > 0.1 ? ' NITRO' : ''} — W/S throttle, Shift/Space nitro, A/←/→ turn, R race`;
}
function applyDockVisibility() {
  dockGroup.visible = dockVisible && !raceMode; // dock only outside a race
  updateHud();
}
addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key.startsWith('arrow') || key === ' ') event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === 'd' && !raceMode) {
    toggleDock();
    applyDockVisibility();
  } else if (key === 'r') {
    raceMode = !raceMode;
    applyDockVisibility();
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
applyDockVisibility();

window.__aquax = {
  rig,
  maverickGroup,
  riderGroup,
  dockGroup,
  muzzleExhaust, water, waterSparkles, wakeSheet, sideSpray, camera,
  MUZZLE_EXHAUST_POINTS,
  RIDER_BOTTOM_Y,
  RIDER_BACK_OFFSET,
  getState: () => ({
    speed,
    heading,
    leanRoll, nitroAmount, cameraFov: camera.fov,
    raceMode,
    dockVisible: dockGroup.visible,
  }),

};
// --- Player rig groups, seating, and dock toggle -------------------------
// Axis contract: playerRig local +Y is up and +Z is forward (the nose),
// matching the heading movement above; the rear, muzzle, and exhaust points
// are at -Z (MUZZLE_EXHAUST_POINTS, unchanged). The jet and rider models are
// rotated to face +Z inside their own groups, so the rig itself is never
// flipped and movement is unchanged. playerRig/jetGroup alias the existing
// rig/maverick groups (same objects), so heading, bob, camera, and lean
// code is untouched.
const playerRig = rig;
playerRig.name = 'playerRig';
const jetGroup = maverickGroup;
jetGroup.name = 'jet';
riderGroup.name = 'rider';

function toggleDock() {
  dockVisible = !dockVisible;
  applyDockVisibility();
  return dockVisible;
}

// Seat the rider by its measured bounds: shift the rider's contents inside
// riderGroup until their Box3 bottom sits on the group origin, then place
// the group at CONFIG.RIDER_BOTTOM_Y / CONFIG.RIDER_Z. Shifting the contents
// (not the group) matters because animate() rewrites the group's Y/Z every
// frame for bob and lean-back. playerRig only yaws about Y, so world Y
// offsets map straight onto riderGroup local Y; no axis flip is needed.
function seatRider(object) {
  const target = object || riderGroup;
  if (target === riderGroup && riderGroup.children.length === 0) return false;
  playerRig.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(target);
  if (box.isEmpty()) return false;
  const groupWorldY = riderGroup.getWorldPosition(new THREE.Vector3()).y;
  const dy = -(box.min.y - groupWorldY);
  if (target === riderGroup) {
    for (const child of riderGroup.children) child.position.y += dy;
  } else {
    target.position.y += dy;
  }
  riderGroup.position.set(0, CONFIG.RIDER_BOTTOM_Y, CONFIG.RIDER_Z);
  playerRig.updateMatrixWorld(true);
  return true;
}

seatRider();
Object.assign(window.__aquax, {
  renderer,scene,camera,
  CONFIG, playerRig, jetGroup, riderGroup, seatRider, toggleDock,
});


function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

let rafId = null; let lastTime = performance.now(); let elapsed = 0;
const cameraForward = new THREE.Vector3(); const cameraRight = new THREE.Vector3(); const cameraDesired = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
// Elapsed time only accumulates while running (tab visible).
function  animate(now=performance.now()){
  rafId = requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now; elapsed += dt;
  const t = elapsed;

  const throttle =
    (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
    (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  const nitroActive = (keys.has('shift') || keys.has(' ')) && throttle >= 0; nitroAmount += ((nitroActive ? 1 : 0) - nitroAmount) * Math.min(1, dt * 5); if (!nitroActive && nitroAmount < 0.001) nitroAmount = 0; const turnInput =
    (keys.has('arrowright') ? 1 : 0) -
    (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  speed += throttle * (throttle < 0 ? 9 : 5.5) * dt; speed += nitroAmount * 8.5 * dt;
  if (throttle === 0) speed -= speed * 0.45 * dt; // water drag
  const speedCap = MAX_SPEED + (NITRO_MAX_SPEED - MAX_SPEED) * nitroAmount; speed = Math.max(0, speed > speedCap ? Math.max(speedCap, speed - dt * 4) : speed);
  const speedNorm = speed / MAX_SPEED;

  heading += turnInput * dt * (0.35 + speedNorm * 0.9);
  rig.position.x += Math.sin(heading) * speed * dt;
  rig.position.z += Math.cos(heading) * speed * dt;
  const radius = Math.hypot(rig.position.x, rig.position.z);
  if (radius > 30) {
    rig.position.x *= 30 / radius;
    rig.position.z *= 30 / radius;
  }

  // Lean into the turn in proportion to turn and speed; rider leans further
  // and shifts back as speed builds, feet pinned at RIDER_BOTTOM_Y.
  const leanTarget = -turnInput * speedNorm * 0.42;
  leanRoll += (leanTarget - leanRoll) * Math.min(1, dt * 5);
  const bobAmp = 1 - speedNorm * 0.55;
  rig.position.y = Math.sin(t * 1.6) * 0.06 * bobAmp + speedNorm * 0.05;
  rig.rotation.set(
    Math.sin(t * 0.9 + 1) * 0.02 * bobAmp - speedNorm * 0.06,
    heading,
    Math.sin(t * 1.1) * 0.03 * bobAmp + leanRoll,
  );
  riderGroup.position.y = RIDER_BOTTOM_Y;
  riderGroup.position.z = RIDER_BACK_OFFSET - speedNorm * 0.18;
  riderGroup.rotation.z = leanRoll * 0.65;
  riderGroup.rotation.x = RIDER_BASE_LEAN_X - speedNorm * 0.14;

  updateWater(t); updateExhaust(t, speedNorm); updateNitroFlames(t); updateWake(dt, t, speedNorm);
  cameraForward.set(Math.sin(heading), 0, Math.cos(heading)); cameraRight.set(cameraForward.z, 0, -cameraForward.x); cameraDesired.copy(rig.position).addScaledVector(cameraForward, -5.1 - nitroAmount * 0.7).addScaledVector(cameraRight, 1.55); cameraDesired.y = 1.32 + rig.position.y * 0.45;
  camera.position.lerp(cameraDesired, 1 - Math.exp(-dt * 4.5)); const targetFov = BASE_FOV + Math.min(speedNorm, 1) * 10 + nitroAmount * 10; camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 3.5)); camera.updateProjectionMatrix();
  cameraTarget.copy(rig.position).addScaledVector(cameraForward, 4.6); cameraTarget.y = 0.92 + rig.position.y; camera.lookAt(cameraTarget);
  if (mixer) mixer.update(dt);
  frameCount += 1;
  if (frameCount % 12 === 0) updateHud();
  renderer.render(scene, camera);
}
// Render loop, paused while the tab is hidden.

function startLoop() {
  if (rafId !== null) return; {
    lastTime = performance.now();
    rafId = requestAnimationFrame(animate);
  }
}
function stopLoop() {
  if (rafId === null) return; cancelAnimationFrame(rafId);
  rafId = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});
if (!document.hidden) startLoop();

// --- Quality: applyQuality('auto' | 'hd' | 'balanced') -------------------
// auto:     DPR up to 2, 2048 shadows, adapts DPR down/up to stay smooth.
// hd:       DPR up to 2, 2048 shadows, fixed (no adaptation).
// balanced: DPR up to 1.5, 1024 shadows, fixed (lighter on battery/GPU).
// Antialiasing is enabled where the renderer is created above.
const QUALITY_PRESETS = {
  auto: { dprCap: 2, shadowMapSize: 2048 },
  hd: { dprCap: 2, shadowMapSize: 2048 },
  balanced: { dprCap: 1.5, shadowMapSize: 1024 },
};
let qualityMode = 'auto';
let qualityDpr = Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS.auto.dprCap);

function applyQuality(mode = 'auto') {
  if (!Object.prototype.hasOwnProperty.call(QUALITY_PRESETS, mode)) mode = 'auto';
  qualityMode = mode;
  const preset = QUALITY_PRESETS[mode];
  qualityDpr = Math.min(window.devicePixelRatio || 1, preset.dprCap);

  renderer.setPixelRatio(qualityDpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.traverse((object) => {
    if (object.isDirectionalLight) {
      object.castShadow = true;
      object.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      object.shadow.bias = -0.0002;
      object.shadow.normalBias = 0.02;
      object.shadow.radius = 4;
      if (object.shadow.map) {
        object.shadow.map.dispose();
        object.shadow.map = null;
      }
    }
  });

  document.documentElement.dataset.quality = mode;
  try { localStorage.setItem('aquax-quality', mode); } catch (e) { /* private mode */ }
  return { mode, dpr: qualityDpr, shadowMapSize: preset.shadowMapSize };
}

window.applyQuality = applyQuality;
if (window.__aquax) window.__aquax.applyQuality = applyQuality;

window.addEventListener('resize', () => applyQuality(qualityMode));

// Auto mode only: adapt DPR in 0.25 steps to hold a smooth frame rate.
let qualityLastFrame = performance.now();
let qualityFrameEma = 16.7;
let qualityFrames = 0;
let qualityLastAdjust = 0;
function adaptQuality(now) {
  requestAnimationFrame(adaptQuality);
  const dt = now - qualityLastFrame;
  qualityLastFrame = now;
  if (qualityMode !== 'auto') return;
  if (dt > 0 && dt < 250) qualityFrameEma = qualityFrameEma * 0.95 + dt * 0.05;
  if (++qualityFrames < 90 || now - qualityLastAdjust < 3500) return;
  qualityFrames = 0;
  const cap = Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS.auto.dprCap);
  let next = qualityDpr;
  if (qualityFrameEma > 24 && qualityDpr > 1) next = Math.max(1, qualityDpr - 0.25);
  else if (qualityFrameEma < 17.2 && qualityDpr < cap) next = Math.min(cap, qualityDpr + 0.25);
  if (next !== qualityDpr) {
    qualityDpr = next;
    qualityLastAdjust = now;
    renderer.setPixelRatio(qualityDpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
requestAnimationFrame(adaptQuality);

applyQuality(
  new URLSearchParams(window.location.search).get('quality')
    || (() => { try { return localStorage.getItem('aquax-quality'); } catch (e) { return null; } })()
    || 'auto',
);

// --- ULTRA preset (default) -------------------------------------------------
// Glowing checkpoint gates for Bloom; ultra.js owns the rest of the preset.
import { installUltra } from './ultra.js';
const ultraGates = new THREE.Group();
ultraGates.name = 'ultra-gates';
{
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x062a33, emissive: 0x00e5ff, emissiveIntensity: 2.6,
    roughness: 0.25, metalness: 0.4,
  });
  const gateMatAlt = new THREE.MeshStandardMaterial({
    color: 0x331a06, emissive: 0xffa726, emissiveIntensity: 2.4,
    roughness: 0.25, metalness: 0.4,
  });
  for (let i = 0; i < 9; i++) {
    const gate = new THREE.Mesh(
      new THREE.TorusGeometry(11, 0.42, 10, 48), i % 2 ? gateMatAlt : gateMat);
    gate.position.set(0, 8, -150 - i * 165);
    ultraGates.add(gate);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 9, 8), gateMat);
      post.position.set(side * 11, 4.5, -150 - i * 165);
      ultraGates.add(post);
    }
  }
}
scene.add(ultraGates);
installUltra({
  renderer, scene, camera, sun, playerRig, jetGroup,
  water: water, gates: ultraGates, asset, reportMissingAsset,
});
// Re-assert the preset after main's own resize handler has run.
addEventListener('resize', () => {
  const ultra = window.__aquax && window.__aquax.ultra;
  if (ultra) ultra.applyQuality(ultra.mode, false);
});
import './raceWorld.js';
import './targetFixes.js';
import './foundation.js';
