// ─────────────────────────────────────────────────────────────
// TEXTE EN 3D : HTMLTexture si disponible, sinon CanvasTexture
// (détection de fonctionnalité, jamais de détection de navigateur)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { camera, renderer, onResize, viewSizeAt } from './scene.js';

// On teste la fonction que three.js utilise VRAIMENT pour envoyer le HTML au GPU.
// Sans elle (drapeau Chrome désactivé), une HTMLTexture reste noire.
const useHTML = 'texElementImage2D' in renderer.getContext();

// Crée une surface de texte (un plan texturé).
// widthPx/heightPx : résolution de la texture ; worldW : largeur dans la scène.
export function createTextSurface(widthPx, heightPx, worldW, style) {
  let texture, el, canvas;
  if (useHTML) {
    el = document.createElement('div');
    el.style.cssText = `width:${widthPx}px;height:${heightPx}px;box-sizing:border-box;padding:20px;` +
      `background:${style.bg};color:${style.color};font-family:${style.font};border-top:8px solid ${style.accent}`;
    texture = new THREE.HTMLTexture(el);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = widthPx; canvas.height = heightPx;
    texture = new THREE.CanvasTexture(canvas);
  }
  texture.colorSpace = THREE.SRGBColorSpace;

  const worldH = worldW * heightPx / widthPx;   // garder les proportions de la texture
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), new THREE.MeshBasicMaterial({ map: texture }));

  // lines : [{ text, size, bold }]
  function setLines(lines) {
    if (useHTML) {
      // Le navigateur fait la mise en page (retour à la ligne, accents, emoji…)
      el.replaceChildren(...lines.map((l) => {
        const p = document.createElement('div');
        p.textContent = l.text;
        p.style.cssText = `font-size:${l.size}px;font-weight:${l.bold ? 'bold' : 'normal'};margin-bottom:8px`;
        return p;
      }));
    } else {
      drawCanvas(canvas, style, lines);
      texture.needsUpdate = true;   // renvoyer la texture au GPU
    }
  }
  return { mesh, setLines };
}

// Version Canvas : on fait la mise en page à la main (retour à la ligne compris)
function drawCanvas(canvas, style, lines) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = style.bg;     ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = style.accent; ctx.fillRect(0, 0, canvas.width, 8);
  ctx.fillStyle = style.color;
  let y = 24;
  for (const l of lines) {
    ctx.font = `${l.bold ? 'bold ' : ''}${l.size}px ${style.font}`;
    let line = '';
    for (const word of l.text.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > canvas.width - 40) {
        y += l.size * 1.25; ctx.fillText(line, 20, y); line = word;
      } else line = test;
    }
    y += l.size * 1.25; ctx.fillText(line, 20, y);
    y += l.size * 0.4;
  }
}

// Le panneau d'état, en haut à gauche de l'écran
const panel = createTextSurface(512, 192, 1.2,
  { bg: '#16395e', color: '#fff', font: 'system-ui, sans-serif', accent: '#e1611e' });
camera.add(panel.mesh);   // enfant de la caméra : toujours au même endroit à l'écran

function placePanel() {
  const d = 3, view = viewSizeAt(d);
  panel.mesh.position.set(-view.w / 2 + 0.7, view.h / 2 - 0.35, -d);
}
placePanel();
onResize(placePanel);

export function showStatus(title, hint) {
  panel.setLines([{ text: title, size: 36, bold: true }, { text: hint, size: 24 }]);
}
