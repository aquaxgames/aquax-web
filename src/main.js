import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const base = import.meta.env.BASE_URL;
const scene = new THREE.Scene();
const horizonColor = 0x0b3b5c;
scene.background = new THREE.Color(horizonColor);
scene.fog = new THREE.FogExp2(horizonColor, 0.03);

// Pulled back and lowered, at a three-quarter angle.
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 100);
camera.position.set(4.4, 1.55, 6.4);
camera.lookAt(0, 0.95, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x0b3b5c, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 6, 5);
scene.add(sun);

// Water surface: a smooth, lightly reflective disc that picks up the sun
// and the HDR environment, fading into the horizon-coloured fog.
const water = new THREE.Mesh(
  new THREE.CircleGeometry(70, 64),
  new THREE.MeshStandardMaterial({
    color: 0x0e4d73,
    roughness: 0.12,
    metalness: 0.05,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0.94,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.03;
scene.add(water);

// HDR is used for image-based lighting only; the background stays 0x0b3b5c.
new RGBELoader().load(`${base}env/ivy-beach.hdr`, (texture) => {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = texture;
}, undefined, (error) => console.error('HDR failed to load', error));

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

const rig = new THREE.Group();
scene.add(rig);

const loader = new GLTFLoader();
let mixer;

loader.load(`${base}models/jetski_lobby.glb`, (gltf) => {
  const jetski = normalize(gltf.scene, 3.2, 'length');
  rig.add(jetski);
}, undefined, (error) => console.error('Jetski failed to load', error));

loader.load(`${base}models/player_lobby.glb`, (gltf) => {
  const player = normalize(gltf.scene, 1.75, 'height');
  // Rider seated lower and further back on the jetski, with a slight
  // forward tilt, still in the same rig group so it bobs with the craft.
  player.position.y += 0.12;
  player.position.z -= 0.55;
  player.rotation.x = 0.12;
  rig.add(player);
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(player);
    mixer.clipAction(gltf.animations[0]).play();
  }
}, undefined, (error) => console.error('Player failed to load', error));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const t = clock.elapsedTime;
  if (mixer) mixer.update(delta);
  rig.position.y = Math.sin(t * 1.4) * 0.05;
  rig.rotation.z = Math.sin(t * 0.9) * 0.02;
  renderer.render(scene, camera);
}
animate();
