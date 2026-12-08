// ─────────────────────────────────────────────────────────────
// SCÈNE : les 3 objets de base de three.js + lumières + redimensionnement
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { FOV } from './config.js';

export const scene  = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 100);
scene.add(camera);   // nécessaire car le panneau, la lettre et l'oreille sont enfants de la caméra

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));   // plafonné : limite le coût des fragments
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));   // ciel / sol
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 2);
scene.add(sun);

// Taille visible (largeur, hauteur) à une distance d devant la caméra.
// Sert à placer des objets par rapport aux bords de l'écran.
export function viewSizeAt(d) {
  const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  return { w: h * camera.aspect, h };
}

// Les autres modules s'inscrivent ici pour être prévenus d'un redimensionnement
const resizeCallbacks = [];
export function onResize(fn) { resizeCallbacks.push(fn); }

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  resizeCallbacks.forEach((fn) => fn());
});
