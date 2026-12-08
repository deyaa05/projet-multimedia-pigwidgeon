// ─────────────────────────────────────────────────────────────
// OISEAU : modèle glTF animé + orbite autour de la tête (graphe de scène)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { scene } from './scene.js';
import { ASSETS, BIRD_SIZE, BIRD_YAW, HEAD_DEPTH } from './config.js';

// Graphe de scène, comme Soleil → Terre en séance 1 :
// pivot (sur la tête, il tourne) → orbitPoint (décalé sur le côté)
const pivot = new THREE.Object3D();
pivot.position.set(0, 0, -HEAD_DEPTH);
pivot.rotation.x = 0.2;               // cercle légèrement incliné : on le voit comme une ellipse
scene.add(pivot);

const orbitPoint = new THREE.Object3D();
orbitPoint.position.set(1.4, 0.3, 0);
pivot.add(orbitPoint);

// L'oiseau n'est PAS enfant du pivot : il SUIT le point d'orbite.
// Il peut ainsi quitter l'orbite (doigt, courrier) en douceur, sans changer de parent.
export const bird = new THREE.Group();
scene.add(bird);

let mixer = null;          // null tant que le modèle n'est pas chargé

new GLTFLoader().load(ASSETS + 'models/gltf/Parrot.glb', (gltf) => {
  const model = gltf.scene;
  // Normaliser la taille, quelle que soit l'échelle d'origine du fichier
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  model.scale.setScalar(BIRD_SIZE / Math.max(size.x, size.y, size.z));
  model.rotation.y = BIRD_YAW;
  bird.add(model);
  mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(gltf.animations[0]).play();   // battement d'ailes
}, undefined, () => console.error('Impossible de charger le perroquet'));

// Le pivot suit la tête et tourne. Renvoie la position MONDE du point d'orbite.
const orbitTarget = new THREE.Vector3();
export function updateOrbit(dt, headPos, radius, speed, alpha) {
  pivot.position.lerp(headPos, alpha);
  pivot.rotation.y += dt * 1.2 * speed;
  orbitPoint.position.x = radius;
  return orbitPoint.getWorldPosition(orbitTarget);
}

// Avance vers la cible et regarde dans la direction du mouvement.
// facePlayer : une fois immobile, il se tourne vers toi (la caméra est en 0,0,0).
const prev = new THREE.Vector3(), look = new THREE.Vector3();
export function flyTowards(target, alpha, facePlayer) {
  prev.copy(bird.position);
  bird.position.lerp(target, alpha);
  const moved = bird.position.distanceToSquared(prev);
  if (facePlayer && moved < 1e-4) look.set(0, bird.position.y, 0);
  else look.copy(bird.position).multiplyScalar(2).sub(prev);   // position + vitesse
  if (moved > 1e-8 || facePlayer) bird.lookAt(look);
}

// Battement d'ailes : speed = vitesse de lecture de l'animation
export function animateWings(dt, speed) {
  if (!mixer) return;      // le modèle n'est peut-être pas encore arrivé : la boucle n'attend pas
  mixer.timeScale = speed;
  mixer.update(dt);
}
