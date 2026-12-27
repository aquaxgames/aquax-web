import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
const base = import.meta.env.BASE_URL;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(0, 2.2, 6.5);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);
new RGBELoader().load(`${base}env/ivy-beach.hdr`, (hdr) => { hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = hdr; scene.background = hdr; });
const loader = new GLTFLoader(); let jetski;
loader.load(`${base}models/jetski_lobby.glb`, (gltf) => { jetski = gltf.scene; scene.add(jetski); });
loader.load(`${base}models/player_lobby.glb`, (gltf) => { scene.add(gltf.scene); });
function animate(t) { requestAnimationFrame(animate); if (jetski) { jetski.position.y = Math.sin(t * 0.003) * 0.12; camera.lookAt(jetski.position.x, jetski.position.y + 0.8, jetski.position.z); } renderer.render(scene, camera); }
animate(0);
