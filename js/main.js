// ─────────────────────────────────────────────────────────────
// MAIN : démarrage + boucle de rendu + règles du jeu (l'histoire)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { scene, camera, renderer } from './scene.js';
import { video, startVideo, toWorld, widthToWorld } from './webcam.js';
import { bird, updateOrbit, flyTowards, animateWings } from './bird.js';
import { burst, updateFeathers, lostCount, resetLost } from './feathers.js';
import { showStatus } from './panel.js';
import { setupAudio, audioReady, chirp, micLevel, isQuiet, playJingle, stopJingle } from './audio.js';
import { initVision, detect } from './vision.js';
import { attachToBird, dropInHand, followHand, openLetter, closeLetter, updateLetter } from './letter.js';
import { HEAD_DEPTH, PALM_HOLD, SCARE_THRESHOLD, SCARE_DURATION, MAX_SCARES, AWAY_DURATION, BIRD_NAME } from './config.js';

// ── 1. Textes du panneau, selon la situation ────────────────
const TEXTS = {
  noface:    ['Où es-tu ?',                 'Place ton visage face à la caméra'],
  orbit:     [`${BIRD_NAME} 🦜`,            'Fais-lui coucou 🖐️ pour qu\'il t\'apporte ton courrier de Poudlard…'],
  perch:     ['Posé sur ton doigt',         'Relâche pour le laisser repartir'],
  scared:    ['Effrayé !',                  'Chut… il perd ses plumes'],
  away:      [`${BIRD_NAME} est parti…`,    'Il va chercher ton courrier'],
  returning: ['Le voilà !',                 'Montre ta main : il va y déposer la lettre'],
  delivered: ['Une lettre pour toi ✉️',     'Ferme la main ✊ sur la lettre pour l\'ouvrir (ou Espace)'],
  opened:    ['Lettre ouverte',             'Espace pour recommencer'],
};

// ── 2. Démarrage (sur un clic : permissions + politique autoplay) ──
const overlay  = document.getElementById('overlay');
const statusEl = document.getElementById('status');

function errorMessage(e) {
  switch (e.name) {
    case 'NotAllowedError':  return 'Accès refusé : autorise la caméra et le micro puis recharge la page.';
    case 'NotFoundError':    return 'Aucune caméra ou aucun micro trouvé.';
    case 'NotReadableError': return 'Caméra ou micro déjà utilisé par une autre application.';
    default:                 return 'Erreur : ' + e.message;
  }
}

document.getElementById('start').onclick = async () => {
  try {
    statusEl.textContent = 'Demande d\'accès à la caméra et au micro…';
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
    await startVideo(stream);
    setupAudio(stream, bird);
    statusEl.textContent = 'Chargement de la vision…';
    await initVision();
    overlay.remove();
  } catch (e) {
    statusEl.textContent = errorMessage(e);
  }
};

// ── 3. L'histoire du courrier : une machine à états ─────────
// free → away → returning → delivered → opened → (Espace) free
let phase = 'free', awayUntil = 0, scareCount = 0;

function startMail() {
  if (phase !== 'free') return;
  phase = 'away';
  awayUntil = performance.now() + AWAY_DURATION;
}
function deliver() { phase = 'delivered'; dropInHand(); }
function open() {
  phase = 'opened';
  const accepted = scareCount <= MAX_SCARES;
  openLetter(accepted, scareCount, lostCount());
  playJingle(accepted ? 'cheer' : 'refuse');
}
function reset() { phase = 'free'; closeLetter(); stopJingle(); scareCount = 0; resetLost(); }

addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();                       // sinon Espace fait défiler la page
    if (phase === 'delivered') open();
    else if (phase === 'opened') reset();
  }
  if (e.code === 'KeyL') startMail();         // plan B si le geste n'est pas reconnu
});

// ── 4. Boucle de rendu (ne s'arrête jamais, n'attend jamais) ─
const timer = new THREE.Timer();
const headPos = new THREE.Vector3(0, 0, -HEAD_DEPTH);
const aboveHead = new THREE.Vector3();                         // centre du cercle de vol
const target = new THREE.Vector3();
const AWAY_POINT   = new THREE.Vector3(9, 4, -HEAD_DEPTH);   // hors de l'écran, en haut à droite
const PERCH_OFFSET = new THREE.Vector3(0, 0.25, 0);          // un peu au-dessus des doigts
const WAIT_OFFSET  = new THREE.Vector3(0, -0.6, 1.5);        // devant toi, quand il attend ta main
let faceVisible = false, faceWidth = 1.5, faceWidthTarget = 1.5, hand = null;
let palmSince = 0, palmLastSeen = 0, lastGesture = 'None';
let scaredUntil = 0, nextChirp = 0, panelKey = '';

renderer.setAnimationLoop((t) => {
  timer.update(t);
  const dt = Math.min(timer.getDelta(), 0.1);   // secondes (plafonné si l'onglet était caché)
  const now = performance.now();
  // Lissage indépendant du nombre d'images/s : même vitesse à 30 ou 120 i/s
  const follow = (k) => 1 - Math.exp(-k * dt);

  // A. Vision : seulement quand la webcam a produit une nouvelle image
  const v = detect(video, now);
  if (v) {
    faceVisible = v.face !== null;
    if (v.face) {
      headPos.copy(toWorld(v.face.nose, HEAD_DEPTH));
      faceWidthTarget = widthToWorld(v.face.width, HEAD_DEPTH);
    }
    hand = v.hand && {
      pinch: v.hand.pinch,
      pinchPos: toWorld(v.hand.pinchPoint, HEAD_DEPTH),
      palmPos: toWorld(v.hand.palm, HEAD_DEPTH),
    };
    if (v.gesture !== lastGesture) {
      lastGesture = v.gesture;
      if (v.gesture === 'Closed_Fist' && phase === 'delivered') open();    // tu refermes la main sur la lettre
    }
    // Anti-rebond : la main ouverte doit être tenue PALM_HOLD ms. On tolère de courtes
    // absences (< 250 ms) : MediaPipe rate parfois le geste sur une image isolée.
    if (v.gesture === 'Open_Palm') { if (!palmSince) palmSince = now; palmLastSeen = now; }
    else if (now - palmLastSeen > 250) palmSince = 0;
  }
  if (palmSince && now - palmSince > PALM_HOLD) startMail();

  // B. Micro : on compte les PASSAGES calme → effrayé (un long cri = 1 seule frayeur)
  const wasScared = now < scaredUntil;
  if (micLevel() > SCARE_THRESHOLD && !isQuiet(now)) {
    if (!wasScared) { scareCount++; burst(bird.position); }
    scaredUntil = now + SCARE_DURATION;
  }
  const scared = now < scaredUntil;

  // C. Où va l'oiseau ?
  // Largeur du visage lissée : si tu t'approches, le cercle grandit en douceur
  faceWidth = THREE.MathUtils.lerp(faceWidth, faceWidthTarget, follow(5));
  // Il vole AU-DESSUS de la tête : le nez est au centre du visage, le haut du crâne
  // est environ une largeur de visage plus haut, + une marge
  aboveHead.copy(headPos);
  aboveHead.y += faceWidth * 1.25;
  const radius = faceWidth * 0.9 * (scared ? 2 : 1);
  const orbitTarget = updateOrbit(dt, aboveHead, radius, scared ? 3 : 1, follow(10));
  let mode;
  if (phase === 'away') {
    mode = 'away';
    target.copy(AWAY_POINT);
    if (now > awayUntil) { phase = 'returning'; attachToBird(bird); }
  } else if (phase === 'returning') {
    mode = 'returning';
    if (hand) {
      target.copy(hand.palmPos).add(PERCH_OFFSET);
      if (bird.position.distanceTo(target) < 0.3) deliver();
    } else target.copy(headPos).add(WAIT_OFFSET);
  } else if (!scared && hand?.pinch) {
    mode = 'perch';
    target.copy(hand.pinchPos).add(PERCH_OFFSET);
  } else {
    mode = 'orbit';
    target.copy(orbitTarget);
  }
  flyTowards(target, follow(mode === 'away' ? 2 : 8), mode === 'perch' || mode === 'returning');
  animateWings(dt, mode === 'perch' ? 0.3 : scared ? 2.5 : mode === 'orbit' ? 1 : 1.5);

  // D. L'enveloppe suit ta main, la lettre se déplie, les plumes tombent
  if (phase === 'delivered' && hand) followHand(hand.palmPos, follow(10));
  updateLetter(follow(6));
  updateFeathers(dt, now / 1000);

  // E. Chant
  if (audioReady() && now > nextChirp) {
    chirp(scared);
    nextChirp = now + (scared ? 600 : 2500 + Math.random() * 3000);
  }

  // F. Panneau (redessiné seulement quand le texte change)
  const key = scared ? 'scared' : phase !== 'free' ? phase : !faceVisible ? 'noface' : mode;
  if (key !== panelKey) { panelKey = key; showStatus(...TEXTS[key]); }

  renderer.render(scene, camera);
});
