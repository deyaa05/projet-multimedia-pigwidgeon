// ─────────────────────────────────────────────────────────────
// RÉGLAGES : tous les nombres qu'on peut ajuster sont ici
// ─────────────────────────────────────────────────────────────

// Ressources (versions figées, comme en cours)
export const ASSETS    = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r186/examples/';
export const MP_WASM   = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';
export const MP_MODELS = 'https://storage.googleapis.com/mediapipe-models/';
export const SOUNDS    = { cheer: 'cheer.mp3', refuse: 'refuse.mp3' };   // à placer à côté d'index.html

export const BIRD_NAME = 'Pigwidgeon';

// Géométrie de la scène
export const FOV         = 50;    // champ de vision de la caméra 3D (degrés)
export const VIDEO_DEPTH = 10;    // distance du fond vidéo
export const HEAD_DEPTH  = 6;     // profondeur où l'on place la tête, la main et l'oiseau
export const BIRD_SIZE   = 0.7;   // taille de l'oiseau
export const BIRD_YAW    = 0;     // mettre Math.PI si l'oiseau vole à reculons

// Gestes
export const PINCH_THRESHOLD = 0.05;  // distance pouce–index (coordonnées image)
export const GESTURE_SCORE   = 0.5;  // confiance minimale pour accepter un geste
export const PALM_HOLD       = 500;   // ms : la main ouverte doit être tenue ce temps (anti-rebond)

// Peur
export const SCARE_THRESHOLD = 0.15;  // volume (RMS) qui fait peur
export const SCARE_DURATION  = 3000;  // ms
export const MAX_SCARES      = 1;     // au-delà de 1 frayeur : candidature refusée

// Courrier
export const AWAY_DURATION = 3500;    // ms passées hors de l'écran à chercher la lettre
