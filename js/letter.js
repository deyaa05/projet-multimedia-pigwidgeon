// ─────────────────────────────────────────────────────────────
// COURRIER : l'enveloppe (primitives) et la lettre qui se déplie
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { scene, camera } from './scene.js';
import { createTextSurface } from './panel.js';
import { BIRD_NAME } from './config.js';

// Enveloppe = une boîte plate + un sceau de cire (un cylindre aplati)
const envelope = new THREE.Group();
const paper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.01),
  new THREE.MeshStandardMaterial({ color: 0xf3e7c9, roughness: 0.9 }));
const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 24),
  new THREE.MeshStandardMaterial({ color: 0x8b1a1a, roughness: 0.4 }));
seal.rotation.x = Math.PI / 2;   // le cylindre est vertical par défaut : on le couche face à nous
seal.position.z = 0.008;
envelope.add(paper, seal);
envelope.visible = false;

// La lettre dépliée : enfant de la caméra, au centre de l'écran
const letter = createTextSurface(768, 560, 1.6,
  { bg: '#f3e7c9', color: '#3b2a1a', font: 'Georgia, serif', accent: '#8b1a1a' });
letter.mesh.position.set(0, 0, -2.6);
letter.mesh.visible = false;
camera.add(letter.mesh);

let unfold = 0, unfoldTarget = 0;   // 0 = pliée, 1 = dépliée

// L'oiseau prend l'enveloppe dans son bec (elle devient son enfant)
export function attachToBird(bird) {
  envelope.position.set(0, -0.15, 0.25);   // sous le bec, dans le repère de l'oiseau
  envelope.rotation.set(0, 0, 0);
  envelope.visible = true;
  bird.add(envelope);
}

// Il la lâche : attach (et non add) garde sa position dans le monde, elle ne « saute » pas
export function dropInHand() {
  scene.attach(envelope);
  envelope.rotation.set(0, 0, 0);          // face à la caméra
}

export function followHand(pos, alpha) {
  envelope.position.lerp(pos, alpha);
}

export function openLetter(accepted, scares, feathers) {
  envelope.visible = false;
  const title = { text: 'ÉCOLE DE SORCELLERIE DE POUDLARD', size: 34, bold: true };
  letter.setLines(accepted ? [
    title,
    { text: `${BIRD_NAME} a vanté ta douceur : tu es admis(e) en première année !`, size: 30, bold: true },
    { text: 'Pense à ta baguette et aux graines du facteur. Départ le 1er septembre, voie 9 ¾.', size: 26 },
    { text: '— Minerva McGonagall, directrice adjointe', size: 24 },
  ] : [
    title,
    { text: 'Hem hem.', size: 26 },
    { text: `Candidature rejetée : ${scares} frayeurs infligées à notre facteur (${feathers} plumes perdues).`, size: 30, bold: true },
    { text: `${BIRD_NAME} se remet à l'infirmerie. Essaie Durmstrang.`, size: 26 },
    { text: '— Dolores Ombrage, Grande Inquisitrice', size: 24 },
  ]);
  letter.mesh.visible = true;
  unfoldTarget = 1;
}

export function closeLetter() {
  unfoldTarget = 0;
  envelope.removeFromParent();
  envelope.visible = false;
}

// Animation du dépliage : la lettre grandit verticalement, comme une feuille qu'on ouvre
export function updateLetter(alpha) {
  unfold = THREE.MathUtils.lerp(unfold, unfoldTarget, alpha);
  letter.mesh.scale.y = Math.max(unfold, 0.001);   // jamais 0 exactement (matrice non inversible)
  if (unfoldTarget === 0 && unfold < 0.01) letter.mesh.visible = false;
}
