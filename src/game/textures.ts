import * as THREE from 'three';
import type { ArenaThemeConfig } from './rules';

export function createBridgeDeckTexture(theme: ArenaThemeConfig, maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base fill
  ctx.fillStyle = theme.bridgeDeckBase;
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, w, h);

  // Horizontal planks along bridge length
  const plankCount = 24;
  const plankH = h / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    ctx.fillStyle = i % 2 === 0 ? theme.bridgeDeckBase : theme.bridgePlankAlt;
    ctx.fillRect(0, y, w, plankH - 2);

    // subtle grain / cyber lines
    ctx.strokeStyle = theme.id === 'cyber' ? 'rgba(34,211,238,0.22)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = theme.id === 'cyber' ? 2 : 1.5;
    for (let g = 0; g < 4; g++) {
      const gy = y + (g + 0.5) * (plankH / 4);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy + (Math.sin(i * 3.1 + g) * 2.5));
      ctx.stroke();
    }

    // plank seam
    ctx.fillStyle = theme.id === 'cyber' ? 'rgba(232,121,249,0.25)' : 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y + plankH - 3, w, 3);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, y + plankH - 4, w, 4);

    // rivets / bolts on sides
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(46, y + plankH * 0.5, 4, 0, Math.PI * 2);
    ctx.arc(w - 46, y + plankH * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Painted center duel arena ring & centerline
  ctx.save();
  ctx.strokeStyle = theme.id === 'cyber' ? 'rgba(34,211,238,0.75)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 130, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 60);
  ctx.lineTo(w / 2, h - 60);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center emblem star
  ctx.fillStyle = theme.id === 'cyber' ? 'rgba(232,121,249,0.22)' : 'rgba(250,204,21,0.22)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hazard caution stripes along left/right edges
  const drawCautionStrip = (x: number, width: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, width, h);
    ctx.clip();
    ctx.fillStyle = theme.cautionB;
    ctx.fillRect(x, 0, width, h);
    ctx.fillStyle = theme.cautionA;
    for (let y = -h; y < h * 2; y += 52) {
      ctx.beginPath();
      ctx.moveTo(x - 8, y);
      ctx.lineTo(x + width + 8, y + 26);
      ctx.lineTo(x + width + 8, y + 52);
      ctx.lineTo(x - 8, y + 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawCautionStrip(0, 30);
  drawCautionStrip(w - 30, 30);

  // End danger strips (front/back edges)
  const drawEndCaution = (y: number, height: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, w, height);
    ctx.clip();
    ctx.fillStyle = theme.cautionB;
    ctx.fillRect(0, y, w, height);
    ctx.fillStyle = theme.cautionA;
    for (let x = -height; x < w + height; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x + 24 + 26, y + height);
      ctx.lineTo(x + 26, y + height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawEndCaution(0, 34);
  drawEndCaution(h - 34, 34);

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(topHex: number, bottomHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cTop = new THREE.Color(topHex);
  const cBot = new THREE.Color(bottomHex);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `#${cTop.getHexString()}`);
  grad.addColorStop(0.62, `#${cBot.getHexString()}`);
  grad.addColorStop(1, `#${cBot.clone().lerp(new THREE.Color(0xffffff), 0.14).getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAbyssTexture(kind: ArenaThemeConfig['abyssKind'], maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'lava') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 65; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 24 + Math.random() * 58;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.35, '#f97316');
      g.addColorStop(0.75, '#dc2626');
      g.addColorStop(1, 'rgba(124,45,18,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'cyber') {
    ctx.fillStyle = '#090420';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(34,211,238,0.55)';
    ctx.lineWidth = 3;
    const step = 64;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(232,121,249,0.28)';
    ctx.lineWidth = 1.5;
    for (let p = step / 2; p < size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  } else if (kind === 'sunset') {
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 36 + Math.random() * 80;
      const g = ctx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, 'rgba(254,240,138,0.75)');
      g.addColorStop(0.6, 'rgba(244,114,182,0.45)');
      g.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 40 + Math.random() * 76;
      const g = ctx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.7, 'rgba(186,230,253,0.55)');
      g.addColorStop(1, 'rgba(224,242,254,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}
