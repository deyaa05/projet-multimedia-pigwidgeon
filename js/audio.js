// ─────────────────────────────────────────────────────────────
// AUDIO : chant spatialisé, volume du micro, jingles (fichiers MP3)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { camera } from './scene.js';
import { SOUNDS } from './config.js';

let listener = null, analyser = null, chirpBus = null, timeData = null;
let quietUntil = 0;          // pendant un jingle, on ignore le micro
let currentJingle = null;
const jingles = {};          // nom → AudioBuffer décodé

export const audioReady = () => listener !== null;
export const isQuiet = (now) => now < quietUntil;

// Appelé après le clic sur « Démarrer » (politique autoplay)
export function setupAudio(stream, bird) {
  listener = new THREE.AudioListener();
  camera.add(listener);                       // l'oreille suit la caméra
  const ctx = listener.context;

  // Chant : les petits sons passent par chirpBus → PositionalAudio attaché à l'oiseau
  chirpBus = ctx.createGain();
  const sound = new THREE.PositionalAudio(listener);
  sound.setRefDistance(2);
  sound.setRolloffFactor(1.5);
  sound.setNodeSource(chirpBus);
  bird.add(sound);

  // Micro → analyseur SEULEMENT (vers les haut-parleurs, ce serait un larsen)
  analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  timeData = new Float32Array(analyser.fftSize);

  ctx.resume();
  loadJingles(ctx);
}

// Fichier MP3 (compressé) → fetch → decodeAudioData → échantillons PCM prêts à jouer
async function loadJingles(ctx) {
  for (const [name, url] of Object.entries(SOUNDS)) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      jingles[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      console.warn(`Son « ${url} » introuvable : la lettre s'ouvrira sans son.`);
    }
  }
}

// Jouer un jingle (non spatialisé : c'est une « musique de jeu », pas l'oiseau)
export function playJingle(name) {
  const buffer = jingles[name];
  if (!buffer) return;
  stopJingle();  
  const ctx = listener.context;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.8;
  source.connect(gain).connect(ctx.destination);
  source.start();
  currentJingle = source;
  source.onended = () => { if (currentJingle === source) currentJingle = null; };
  quietUntil = performance.now() + buffer.duration * 1000 + 300;   // sinon le micro entend le jingle
}

// Arrêter le jingle en cours (quand on referme la lettre)
export function stopJingle() {
  if (currentJingle) { currentJingle.stop(); currentJingle = null; }
  quietUntil = performance.now() + 300;       // petite marge : le son peut encore résonner
}

// Un « cui-cui » : quelques notes courtes qui montent en fréquence
export function chirp(excited) {
  const ctx = listener.context, t = ctx.currentTime;
  for (let i = 0; i < (excited ? 4 : 2); i++) {
    const start = t + i * 0.12;
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.frequency.setValueAtTime(1800 + Math.random() * 600, start);
    osc.frequency.exponentialRampToValueAtTime(3200 + Math.random() * 800, start + 0.08);
    env.gain.setValueAtTime(0.0001, start);                      // enveloppe : attaque rapide…
    env.gain.exponentialRampToValueAtTime(0.4, start + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);  // …puis extinction
    osc.connect(env).connect(chirpBus);
    osc.start(start); osc.stop(start + 0.11);
  }
}

// Volume du micro = RMS (racine de la moyenne des carrés) de la forme d'onde.
// Au carré car l'onde oscille autour de 0 : la moyenne simple serait ≈ 0.
export function micLevel() {
  if (!analyser) return 0;
  analyser.getFloatTimeDomainData(timeData);
  let sum = 0;
  for (const v of timeData) sum += v * v;
  return Math.sqrt(sum / timeData.length);
}
