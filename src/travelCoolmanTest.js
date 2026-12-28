import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const q=new URLSearchParams(location.search), view=q.get('view')||'hero', tParam=parseFloat(q.get('t')||'0');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x87b7d6);scene.fog=new THREE.Fog(0x87b7d6,18,55);
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.1,100);
const sun=new THREE.DirectionalLight(0xfff2dd,3);sun.position.set(5,8,4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun,new THREE.HemisphereLight(0xbfe3ff,0x24313a,1.2));
const ground=new THREE.Mesh(new THREE.CircleGeometry(9,64),new THREE.MeshStandardMaterial({color:0x31566b,roughness:.35,metalness:.05}));ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;scene.add(ground);
const rig=new THREE.Group();scene.add(rig);
const texLoader=new THREE.TextureLoader();
function tex(name,srgb=false){const t=texLoader.load(import.meta.env.BASE_URL+'test-assets/travel/'+name);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;return t}
function recolorTexture(src,greyRed=false){return new Promise(res=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4){let r=d.data[i],g=d.data[i+1],b=d.data[i+2];const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(g>r*.92&&g>b*.95&&mx>40&&mx-mn>18){const lum=.25*r+.65*g+.1*b;d.data[i]=Math.min(255,lum*1.7+45);d.data[i+1]=lum*.10;d.data[i+2]=lum*.14}else if(greyRed&&mx>72&&mx-mn<28){const lum=mx;d.data[i]=Math.min(255,lum*1.65);d.data[i+1]=lum*.13;d.data[i+2]=lum*.16}else if(r>g*1.35&&r>b*1.25&&mx>55){const lum=.35*r+.5*g+.15*b;d.data[i]=lum*.32;d.data[i+1]=lum*.32;d.data[i+2]=lum*.35}}x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;res(t)};img.src=src})}
let jetski,rider,bones={},mixer,basePose={};
function fit(obj,targetLen){const b=new THREE.Box3().setFromObject(obj),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());const k=targetLen/Math.max(s.x,s.z);obj.scale.multiplyScalar(k);obj.position.sub(c.multiplyScalar(k));const b2=new THREE.Box3().setFromObject(obj);obj.position.y-=b2.min.y;return new THREE.Box3().setFromObject(obj)}
function logoPlane(){const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d');x.clearRect(0,0,1024,256);x.font='italic 900 150px Arial';x.fillStyle='white';x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=10;x.strokeText('AquaX',70,170);x.fillText('AquaX',70,170);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.Mesh(new THREE.PlaneGeometry(1.15,.29),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}))}
async function load(){
 const [bc1,bc2]=await Promise.all([recolorTexture(import.meta.env.BASE_URL+'test-assets/travel/uv_Mat_BaseColor.png'),recolorTexture(import.meta.env.BASE_URL+'test-assets/travel/uv_Mat.1_BaseColor.png',true)]);
 jetski=await new FBXLoader().loadAsync(import.meta.env.BASE_URL+'test-assets/travel/toSF.fbx');
 let mi=0;jetski.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];o.material=mats.map((m,j)=>{const idx=m.name.includes('.1')?1:0;return new THREE.MeshPhysicalMaterial({map:idx?bc2:bc1,normalMap:tex(idx?'uv_Mat.1_Normal.png':'uv_Mat_Normal.png'),roughnessMap:tex(idx?'uv_Mat.1_Roughness.png':'uv_Mat_Roughness.png'),metalnessMap:tex(idx?'uv_Mat.1_Metallic.png':'uv_Mat_Metallic.png'),roughness:.42,metalness:0,clearcoat:.75,clearcoatRoughness:.18})});mi+=mats.length}});
 rig.add(jetski);let jb=fit(jetski,3.35);console.log('jetski box',jb.min,jb.max);
 // orient longest axis to Z, bow toward -Z if needed via query
 if(q.get('rotY'))jetski.rotation.y=parseFloat(q.get('rotY'));
 const l1=logoPlane(),l2=logoPlane();l1.position.set(.74,.52,-.35);l1.rotation.y=Math.PI/2;l2.position.set(-.74,.52,-.35);l2.rotation.y=-Math.PI/2;rig.add(l1,l2);
 const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'test-assets/cool/source/dhana.gltf');rider=gltf.scene;
 rider.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){o.castShadow=true;o.frustumCulled=false;const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{m.roughness=m.name.includes('Glasses')?.18:m.name.includes('Skin')?.58:.72;m.metalness=m.name.includes('Glasses')?.25:0;m.envMapIntensity=.75;if(m.name.includes('Outfit_Top'))m.color.set(0xff3b30);if(m.name.includes('Outfit_Bottom'))m.color.set(0x18242e)})}});
 console.log('bones',Object.keys(bones));console.log('anims',gltf.animations.map(a=>a.name));
 mixer=new THREE.AnimationMixer(rider);const sit=gltf.animations.find(a=>a.name==='sit');if(sit){const act=mixer.clipAction(sit);act.play();mixer.update(1.2);act.paused=true}
 rig.add(rider);
 // scale/place rider seated around rear-center; tuned from screenshots / query overrides
 const rb=new THREE.Box3().setFromObject(rider),rs=rb.getSize(new THREE.Vector3());const scale=1.95/Math.max(rs.y,.001);rider.scale.setScalar(scale);
 rider.position.set(parseFloat(q.get('rx')||'0'),parseFloat(q.get('ry')||'.34'),parseFloat(q.get('rz')||'.42'));rider.rotation.y=parseFloat(q.get('rry')||'3.14159');
 rider.updateMatrixWorld(true);
 Object.values(bones).forEach(b=>basePose[b.name]=b.quaternion.clone());
 window.__bones=bones;window.__rider=rider;window.__jetski=jetski;
 document.querySelector('#status').textContent='Ultra test • CC BY credits in ASSETS.md • drag buttons for views';
 setView(view);animate();
}
function setView(v){const views={hero:[3.4,1.65,-4.0],side:[5.4,1.35,.2],front:[0,1.5,-5.6],rear:[2.4,1.75,5.2],top:[.01,7,.01]};camera.position.fromArray(views[v]||views.hero);camera.lookAt(0,.75,0)}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
const V=new THREE.Vector3(),V2=new THREE.Vector3(),Q=new THREE.Quaternion();
// Two-bone IK: rotate upper toward target, bend mid by law of cosines around pole axis.
function solveIK(root,mid,end,target,poleDir){
 root.updateWorldMatrix(true,false);mid.updateWorldMatrix(true,false);end.updateWorldMatrix(true,false);
 const rp=root.getWorldPosition(new THREE.Vector3()),mp=mid.getWorldPosition(new THREE.Vector3()),ep=end.getWorldPosition(new THREE.Vector3());
 const a=rp.distanceTo(mp),b=mp.distanceTo(ep);let d=Math.min(rp.distanceTo(target),a+b-.001);
 const dir=target.clone().sub(rp).normalize();
 // aim root local +Y? Mixamo bones point along local Y to child in this export; use quaternion delta from current upper dir to desired upper dir
 const cosA=(a*a+d*d-b*b)/(2*a*d),angA=Math.acos(THREE.MathUtils.clamp(cosA,-1,1));
 const pole=poleDir.clone().sub(dir.clone().multiplyScalar(poleDir.dot(dir))).normalize();
 const desiredMid=rp.clone().add(dir.clone().multiplyScalar(Math.cos(angA)*a)).add(pole.multiplyScalar(Math.sin(angA)*a));
 aimBone(root,mp,desiredMid);
 root.updateWorldMatrix(true,true);const mp2=mid.getWorldPosition(new THREE.Vector3()),ep2=end.getWorldPosition(new THREE.Vector3());aimBone(mid,ep2,target);
}
function aimBone(bone,fromWorld,toWorld){const bp=bone.getWorldPosition(new THREE.Vector3());const cur=fromWorld.clone().sub(bp).normalize(),des=toWorld.clone().sub(bp).normalize();const dq=new THREE.Quaternion().setFromUnitVectors(cur,des);const parentQ=bone.parent.getWorldQuaternion(new THREE.Quaternion());const local=parentQ.clone().invert().multiply(dq).multiply(parentQ);bone.quaternion.premultiply(local);bone.updateWorldMatrix(true,true)}
function pose(time){
 if(!rider)return;const lean=Math.sin(time*.9)*.16,bob=Math.sin(time*2.2)*.025;
 rig.rotation.z=lean;rig.position.y=bob;rig.rotation.x=Math.sin(time*1.7)*.018;
 Object.entries(basePose).forEach(([n,qq])=>bones[n].quaternion.copy(qq));
 const spine=bones['mixamorigSpine1']||bones['mixamorigSpine'];if(spine){spine.rotation.x+=.22;spine.rotation.z+=-lean*.55}
 const neck=bones['mixamorigNeck'];if(neck)neck.rotation.z+=lean*.35;
 rider.updateMatrixWorld(true);
 const handL=new THREE.Vector3(-.34,.92,-.72),handR=new THREE.Vector3(.34,.92,-.72);
 const footL=new THREE.Vector3(-.50,.36,.12),footR=new THREE.Vector3(.50,.36,.12);
 // targets are in rig space; convert through rig matrix (rider is child of rig, bones world includes rig)
 rig.updateMatrixWorld(true);[handL,handR,footL,footR].forEach(p=>rig.localToWorld(p));
 const B=n=>bones['mixamorig'+n];
 if(B('LeftArm'))solveIK(B('LeftArm'),B('LeftForeArm'),B('LeftHand'),handL,new THREE.Vector3(-1,-.4,.4));
 if(B('RightArm'))solveIK(B('RightArm'),B('RightForeArm'),B('RightHand'),handR,new THREE.Vector3(1,-.4,.4));
 if(B('LeftUpLeg'))solveIK(B('LeftUpLeg'),B('LeftLeg'),B('LeftFoot'),footL,new THREE.Vector3(-.5,.3,-1));
 if(B('RightUpLeg'))solveIK(B('RightUpLeg'),B('RightLeg'),B('RightFoot'),footR,new THREE.Vector3(.5,.3,-1));
}
let start=performance.now();
function animate(){requestAnimationFrame(animate);const t=tParam||((performance.now()-start)/1000);pose(t);renderer.render(scene,camera);if(q.get('ready'))document.title='READY'}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
load().catch(e=>{console.error(e);document.querySelector('#status').textContent='Error: '+e.message});
