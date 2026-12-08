// ─────────────────────────────────────────────────────────────
// WEBCAM : la vidéo en fond (miroir) + conversion des repères MediaPipe en 3D
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { scene, onResize, viewSizeAt } from './scene.js';
import { VIDEO_DEPTH } from './config.js';

export const video = document.createElement('video');
video.muted = true;          // on ne joue pas le son de la vidéo → pas de larsen
video.playsInline = true;

const texture = new THREE.VideoTexture(video);   // mise à jour automatique à chaque image
texture.colorSpace = THREE.SRGBColorSpace;       // texture de couleur → sRGB
texture.repeat.x = -1;                           // u' = 1 - u : effet miroir
texture.offset.x = 1;

const background = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: texture })   // Basic : la vidéo n'est pas éclairée
);
background.position.z = -VIDEO_DEPTH;
scene.add(background);

let planeW = 1, planeH = 1;   // taille réelle du fond dans la scène

// Le fond couvre tout l'écran sans déformer la vidéo (comme object-fit: cover)
function fitBackground() {
  const view = viewSizeAt(VIDEO_DEPTH);
  const videoAspect = (video.videoWidth || 4) / (video.videoHeight || 3);
  if (view.w / view.h > videoAspect) { planeW = view.w; planeH = view.w / videoAspect; }
  else                               { planeH = view.h; planeW = view.h * videoAspect; }
  background.scale.set(planeW, planeH, 1);
}
video.addEventListener('loadedmetadata', fitBackground);
onResize(fitBackground);

export async function startVideo(stream) {
  video.srcObject = stream;
  await video.play();
  fitBackground();
}

// Repère MediaPipe (x, y dans [0,1], origine en haut à gauche) → position 3D.
// 1) le point sur le fond vidéo : 0.5 - x (miroir) et 0.5 - y (y vers le haut en 3D) ;
// 2) on le ramène à la profondeur voulue le long du rayon caméra → fond (règle de trois) :
//    il reste exactement au même endroit à l'écran.
export function toWorld(lm, depth) {
  const k = depth / VIDEO_DEPTH;
  return new THREE.Vector3((0.5 - lm.x) * planeW * k, (0.5 - lm.y) * planeH * k, -depth);
}

// Même règle pour une largeur (ex. largeur du visage) au lieu d'une position
export function widthToWorld(dx, depth) {
  return dx * planeW * (depth / VIDEO_DEPTH);
}
