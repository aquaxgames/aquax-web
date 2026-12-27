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

// Pulled back and lowered, at a three-quarter angle.
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
camera.position.set(4.4, 1.55, 6.4);
camera.lookAt(0, 0.95, 0);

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
  new THREE.CircleGeometry(70, 64),
  new THREE.MeshStandardMaterial({
    color: 0x0e4d73,
    roughness: 0.22,
    metalness: 0.05,
    envMapIntensity: 1.1,
    transparent: true,
    opacity: 0.94,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.03;
scene.add(water);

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
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05, envMapIntensity: 1.1 });
}

function makeFallbackJetski() {
  const group = new THREE.Group();
  group.name = 'fallback-jetski';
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
  group.name = 'fallback-player';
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

const rig = new THREE.Group();
scene.add(rig);

const loader = new GLTFLoader();
let mixer;

function loadModel(path, fallbackLabel, makeFallback, onLoad) {
  const filename = path.split('/').pop();
  loader.load(asset(path), (gltf) => {
    applyEnvironmentReflections(gltf.scene);
    onLoad(gltf);
  }, undefined, (error) => {
    console.error(`${filename} failed to load`, error);
    rig.add(makeFallback());
    reportMissingAsset(filename, fallbackLabel);
  });
}

loadModel('models/jetski_lobby.glb', 'a placeholder jet ski', makeFallbackJetski, (gltf) => {
  const jetski = normalize(gltf.scene, 3.2, 'length');
  rig.add(jetski);
});

loadModel('models/player_lobby.glb', 'a placeholder rider', makeFallbackPlayer, (gltf) => {
  const player = normalize(gltf.scene, 1.75, 'height');
  player.position.y += 0.12;  player.position.z -= 0.55;  player.rotation.x = 0.12;
  rig.add(player);
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    const idle = gltf.animations.find((clip) => /idle/i.test(clip.name)) ?? gltf.animations[0];
    mixer.clipAction(idle).play();
  }
});

rig.rotation.y = -0.55;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// --- Render loop, paused while the tab is hidden ---------------------------
// Elapsed time only accumulates while running, so resuming does not jump
// the bobbing/animation forward by the time spent in the background.
let rafId = null;
let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  rafId = requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;
  const t = elapsed;
  rig.position.y = Math.sin(t * 1.6) * 0.06;
  rig.rotation.z = Math.sin(t * 1.1) * 0.03;
  rig.rotation.x = Math.sin(t * 0.9 + 1) * 0.02;
  mixer?.update(dt);
  renderer.render(scene, camera);
}

function startLoop() {
  if (rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(animate);
}

function stopLoop() {
  if (rafId === null) return;
  cancelAnimationFrame(rafId);
  rafId = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});

if (!document.hidden) startLoop();
