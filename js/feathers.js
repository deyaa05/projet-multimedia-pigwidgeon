// ─────────────────────────────────────────────────────────────
// PLUMES : 60 plumes dessinées en UN SEUL draw call (InstancedMesh)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { scene } from './scene.js';

const COUNT  = 60;
const COLORS = [0xd62828, 0x2a9d3f, 0x1d6fd6, 0xf4c430];   // couleurs d'un perroquet

const mesh = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.05, 0.16),
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
  COUNT
);
// three.js calcule la sphère englobante des instances UNE SEULE FOIS, au premier rendu
// (toutes les plumes sont alors invisibles en 0,0,0), puis ne la met plus à jour.
// Sans cette ligne, les plumes qui tombent seraient jugées hors champ et pas dessinées.
mesh.frustumCulled = false;
scene.add(mesh);

// Une couleur par instance
const color = new THREE.Color();
for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, color.set(COLORS[i % COLORS.length]));
mesh.instanceColor.needsUpdate = true;

// État de chaque plume (côté CPU)
const feathers = Array.from({ length: COUNT }, () => ({
  life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
  rot: new THREE.Euler(), spin: new THREE.Vector3(),
}));
const rand = (a, b) => a + Math.random() * (b - a);

let lost = 0;
export const lostCount = () => lost;
export const resetLost = () => { lost = 0; };

// Lâcher n plumes depuis une position (on réutilise les plumes inactives)
export function burst(origin, n = 15) {
  let k = 0;
  for (const f of feathers) {
    if (k >= n) break;
    if (f.life > 0) continue;
    f.life = 4;
    f.pos.copy(origin);
    f.vel.set(rand(-1, 1), rand(0.3, 1.2), rand(-0.5, 0.5));
    f.rot.set(rand(0, Math.PI), rand(0, Math.PI), rand(0, Math.PI));
    f.spin.set(rand(-4, 4), rand(-4, 4), rand(-4, 4));
    k++; lost++;
  }
}

// Physique très simple : gravité + frottement de l'air + balancement
const dummy = new THREE.Object3D();
export function updateFeathers(dt, time) {
  feathers.forEach((f, i) => {
    if (f.life > 0) {
      f.life -= dt;
      f.vel.y -= 1.5 * dt;                          // gravité (faible : une plume est légère)
      f.vel.multiplyScalar(Math.exp(-2 * dt));      // frottement de l'air
      f.pos.addScaledVector(f.vel, dt);
      f.pos.x += Math.sin(time * 3 + i) * 0.3 * dt; // balancement
      f.rot.x += f.spin.x * dt; f.rot.y += f.spin.y * dt; f.rot.z += f.spin.z * dt;
      dummy.position.copy(f.pos);
      dummy.rotation.copy(f.rot);
      dummy.scale.setScalar(1);
    } else {
      dummy.scale.setScalar(0);                     // plume inactive : invisible
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;           // renvoyer les matrices au GPU
}
