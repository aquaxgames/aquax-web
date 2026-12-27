import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const base = import.meta.env.BASE_URL;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b3b5c);
scene.fog = new THREE.Fog(0x0b3b5c, 14, 48);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 2.0, 6.8);
camera.lookAt(0, 1.05, 0);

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

// HDR is used for image-based lighting only; the background stays 0x0b3b5c.
new RGBELoader().load(`${base}assets/env/ivy-beach.hdr`, (texture) => {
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

loader.load(`${base}assets/models/jetski_lobby.glb`, (gltf) => {
  const jetski = normalize(gltf.scene, 3.2, 'length');
  rig.add(jetski);
}, undefined, (error) => console.error('Jetski failed to load', error));

loader.load(`${base}assets/models/player_lobby.glb`, (gltf) => {
  const player = normalize(gltf.scene, 1.75, 'height');
  // Stand the player in the jetski footwells, slightly behind its centre,
  // so the jetski stays visible underneath the player.
  player.position.y += 0.45;
  player.position.z -= 0.25;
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
