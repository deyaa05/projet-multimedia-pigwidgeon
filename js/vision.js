// ─────────────────────────────────────────────────────────────
// VISION : MediaPipe visage + gestes de la main (dans le navigateur)
// Le Gesture Recognizer donne les 21 repères de la main ET le nom du geste.
// ─────────────────────────────────────────────────────────────
import { FilesetResolver, FaceLandmarker, GestureRecognizer } from '@mediapipe/tasks-vision';
import { MP_WASM, MP_MODELS, PINCH_THRESHOLD, GESTURE_SCORE } from './config.js';

let face = null, gestures = null, lastVideoTime = -1;

// Essai sur le GPU, repli sur le CPU si ça échoue
async function createTask(fileset, Task, path, options) {
  const make = (delegate) => Task.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MP_MODELS + path, delegate },
    runningMode: 'VIDEO', ...options,
  });
  try { return await make('GPU'); } catch { return await make('CPU'); }
}

export async function initVision() {
  const fileset = await FilesetResolver.forVisionTasks(MP_WASM);   // le runtime WASM
  face = await createTask(fileset, FaceLandmarker,
    'face_landmarker/face_landmarker/float16/1/face_landmarker.task', { numFaces: 1 });
  gestures = await createTask(fileset, GestureRecognizer,
    'gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', { numHands: 1 });
}

// Analyse UNIQUEMENT une nouvelle image de la webcam (caméra 30 i/s, rendu 60 i/s).
// Renvoie null s'il n'y a rien de nouveau, sinon les infos utiles en coordonnées image [0,1].
export function detect(video, now) {
  if (!face || !gestures || video.currentTime === lastVideoTime) return null;
  lastVideoTime = video.currentTime;
  const out = { face: null, hand: null, gesture: 'None' };

  const f = face.detectForVideo(video, now);
  if (f.faceLandmarks.length) {
    const lm = f.faceLandmarks[0];
    out.face = {
      nose: lm[1],                              // repère 1 = bout du nez
      width: Math.abs(lm[454].x - lm[234].x),   // 234 et 454 = bords des joues
    };
  }

  const g = gestures.recognizeForVideo(video, now);
  if (g.landmarks.length) {
    const lm = g.landmarks[0];
    out.hand = {
      // Pince : règle à nous, distance pouce (4) – index (8) < seuil
      pinch: Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) < PINCH_THRESHOLD,
      pinchPoint: { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 },
      palm: lm[9],                              // base du majeur ≈ centre de la paume
    };
    // Geste nommé : reconnu par le modèle MediaPipe lui-même
    const top = g.gestures[0]?.[0];
    if (top && top.score > GESTURE_SCORE) out.gesture = top.categoryName;
  }
  return out;
}
