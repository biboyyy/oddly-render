import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Prim, G } from './prims';
import { outlineMat, toon, toonGradient, PAL } from './toon';
import { CharPose, fk, HIP_Z, L2, Look } from './rig';
import { Brain, BrainGeo, buildBrain } from './anatomy';
import { V3 } from './math';
import { Nt2Body, Nt2Boot, Nt2Head } from './Nt2Wear'; // nt02 costume layers (look.nt2 only)

const N: React.FC<{ m: THREE.Matrix4; children?: React.ReactNode }> = ({ m, children }) => (
  <group matrixAutoUpdate={false} matrix={m}>
    {children}
  </group>
);

const RX = 0.21, RY = 0.2, RZ = 0.227;
const faceY = (x: number, z: number, inset = 0.0) => {
  const dz = (z - 0.21) / RZ;
  const dx = x / RX;
  return -RY * Math.sqrt(Math.max(0, 1 - dx * dx - dz * dz)) - inset;
};

// ---------------------------------------------------------------- BENGIS canvas textures (cached per params)
const texCache = new Map<string, THREE.Texture>();
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texCache.set(key, t);
  return t;
};
const FONT = '"Arial Black", Impact, Montserrat, "DejaVu Sans", sans-serif';
/** waistband: gold band, text centred on the front (u = 0.5) with dark outline */
const bandTex = (bg: string, text: string) => canvasTex(`band|${bg}|${text}`, 2048, 168, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7);
  g.font = `900 ${Math.round(h * 0.78)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  // front text spans ~1/4 of the circumference (readable 3/4 views); a small repeat on the back
  const tw = g.measureText(text).width; const sx = Math.min(1, (w * 0.19) / tw);
  for (const [cx, sc] of [[w / 2, 1], [0, 0.6], [w, 0.6]] as const) {
    g.save(); g.translate(cx, h / 2 + 2); g.scale(sx * sc, sc);
    g.lineWidth = 8; g.strokeStyle = '#3A2A06'; g.strokeText(text, 0, 0); g.fillStyle = '#121214'; g.fillText(text, 0, 0);
    g.restore();
  }
});
/** graffiti chest print: white letters, thick accent outline, blue drop shadow, drips (transparent bg) */
const graffitiTex = (text: string, accent: string) => canvasTex(`graf|${text}|${accent}`, 1024, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 250; g.font = `italic 900 ${fs}px ${FONT}`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { fs = Math.floor(fs * (w * 0.86) / tw); g.font = `italic 900 ${fs}px ${FONT}`; }
  g.save(); g.translate(w / 2, h * 0.47); g.rotate(-0.07); g.lineJoin = 'round';
  g.lineWidth = 34; g.strokeStyle = '#2B5FD9'; g.strokeText(text, 10, 12);
  g.lineWidth = 26; g.strokeStyle = accent; g.strokeText(text, 0, 0);
  g.fillStyle = '#FFFFFF'; g.fillText(text, 0, 0);
  // drips under the letters
  const n = text.length, span = Math.min(w * 0.86, tw);
  g.fillStyle = '#FFFFFF';
  for (let i = 0; i < n * 2; i++) {
    const x = -span / 2 + ((i + 0.5) / (n * 2)) * span; const len = 18 + ((i * 37) % 5) * 14;
    if (i % 3 === 1) continue;
    g.beginPath(); g.roundRect(x - 6, fs * 0.36, 12, len, 6); g.fill();
    g.beginPath(); g.arc(x, fs * 0.36 + len, 9, 0, Math.PI * 2); g.fill();
  }
  g.restore();
});
/** small back print: white bold text with accent outline (transparent bg) */
const backTex = (text: string, accent: string) => canvasTex(`back|${text}|${accent}`, 1024, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 150; g.font = `900 ${fs}px ${FONT}`;
  const tw = g.measureText(text).width; if (tw > w * 0.9) { fs = Math.floor(fs * (w * 0.9) / tw); g.font = `900 ${fs}px ${FONT}`; }
  g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = accent; g.strokeText(text, w / 2, h / 2);
  g.fillStyle = '#FFFFFF'; g.fillText(text, w / 2, h / 2);
});
/** round green-blue globe logo (transparent outside the disc) */
const globeTex = () => canvasTex('globe', 256, 256, (g, w) => {
  const r = w / 2 - 6, c = w / 2;
  g.clearRect(0, 0, w, w);
  g.beginPath(); g.arc(c, c, r + 4, 0, Math.PI * 2); g.fillStyle = '#F2F2F2'; g.fill();
  const gr = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r); gr.addColorStop(0, '#46B8F0'); gr.addColorStop(1, '#1560B8');
  g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
  g.save(); g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#2DBE5A';
  for (const [x, y, rx, ry, a] of [[0.38, 0.35, 0.2, 0.13, 0.4], [0.62, 0.62, 0.16, 0.24, -0.3], [0.3, 0.7, 0.1, 0.08, 0], [0.72, 0.3, 0.1, 0.07, 0.6]]) {
    g.beginPath(); g.ellipse(x * w, y * w, rx * w, ry * w, a, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4;
  for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(c, c, r * Math.abs(Math.cos(k * 1.4)) || 2, r, 0, 0, Math.PI * 2); g.stroke(); }
  for (const k of [-0.45, 0, 0.45]) { g.beginPath(); g.moveTo(c - r, c + k * r); g.lineTo(c + r, c + k * r); g.stroke(); }
  g.restore();
});
/** nt01 matching Christmas batik: 'base|motif|accent' kawung ovals + holly dots */
const batikTex = (spec: string) => canvasTex(`batik|${spec}`, 512, 512, (g, w, h) => {
  const [a, b, c] = spec.split('|'); g.fillStyle = a; g.fillRect(0, 0, w, h); const s = 128;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    const x = i * s, y = j * s;
    for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4 + (k * Math.PI) / 2); g.beginPath(); g.ellipse(36, 0, 25, 13, 0, 0, 7); g.fillStyle = b; g.fill(); g.beginPath(); g.ellipse(36, 0, 14, 5, 0, 0, 7); g.fillStyle = a; g.fill(); g.restore(); }
    g.save(); g.translate(x + s / 2, y + s / 2); g.fillStyle = c; for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -17, 9, 16, 0, 0, 7); g.fill(); } g.fillStyle = b; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore();
  }
});
const texMat = (key: string, map: THREE.Texture, transparent = false) => {
  const k = `tm|${key}`;
  const hit = texCache.get(k) as unknown as THREE.MeshToonMaterial | undefined;
  if (hit) return hit;
  const m = new THREE.MeshToonMaterial({ map, gradientMap: toonGradient(), transparent, alphaTest: transparent ? 0.3 : 0, side: THREE.FrontSide });
  texCache.set(k, m as unknown as THREE.Texture);
  return m;
};
/** open cylinder band (Blender/toon Z-up local) with the texture centre (u = 0.5) facing -y (front) */
const BAND_GEO = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true, -Math.PI, Math.PI * 2); g.rotateX(Math.PI / 2); return g; })();
/** superellipse (|x/a|^n + |y/b|^n = 1) open tube, Z-up, height h centred on z 0; u = 0.5 at the front (-y) */
const superPt = (t: number, a: number, b: number, n: number): [number, number] => {
  const c = Math.cos(t), s = Math.sin(t);
  return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)];
};
const superTube = (a: number, b: number, n: number, h: number, seg = 96) => {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  // sample by angle (starting at the back, +y), then assign u by ARC LENGTH so text isn't stretched on the flat front (u 0.5 = front, -y)
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= seg; i++) pts.push(superPt(Math.PI / 2 + (i / seg) * Math.PI * 2, a, b, n));
  const cum = [0];
  for (let i = 1; i <= seg; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i <= seg; i++) {
    const [x, y] = pts[i]; const u = cum[i] / cum[seg];
    pos.push(x, y, -h / 2, x, y, h / 2); uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // outward normals: flip triangles if the first normal points inward
  const nrm = g.getAttribute('normal'); const p0 = new THREE.Vector3(pos[0], pos[1], 0), n0 = new THREE.Vector3(nrm.getX(0), nrm.getY(0), 0);
  if (p0.dot(n0) < 0) { const r: number[] = []; for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1]); g.setIndex(r); g.computeVertexNormals(); }
  return g;
};
const superCap = (a: number, b: number, n: number, k: number, seg = 96) => {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const [x, y] = superPt((i / seg) * Math.PI * 2, a, b, n);
    pos.push(x, y, 0, x * k, y * k, 0);
  }
  for (let i = 0; i < seg; i++) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nz = g.getAttribute('normal').getZ(0); if (nz < 0) { const r: number[] = []; for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1]); g.setIndex(r); g.computeVertexNormals(); }
  return g;
};
/** BENGIS robe: open-front superellipse shell following a z profile [z, a, b] (torso/breath frame, Z-up, front = -y).
 *  Angular span u0..u1 (u 0.5 = front, measured like superTube); scale k pushes a layer (lapel) slightly outside the shell. */
const ROBE_PROF: Array<[number, number, number]> = [[0.515, 0.262, 0.162], [0.3, 0.258, 0.164], [0.05, 0.262, 0.172], [-0.15, 0.278, 0.188], [-0.4, 0.302, 0.212]];
const ROBE_N = 4;
const robeAB = (z: number): [number, number] => {
  const P = ROBE_PROF;
  for (let i = 1; i < P.length; i++) if (z >= P[i][0]) { const t = (z - P[i][0]) / (P[i - 1][0] - P[i][0]); return [P[i][1] + (P[i - 1][1] - P[i][1]) * t, P[i][2] + (P[i - 1][2] - P[i][2]) * t]; }
  return [P[P.length - 1][1], P[P.length - 1][2]];
};
/** open-front V: half-gap (fraction of the circumference) per height: wide at the throat, narrower at the waist, open to the hem */
const robeGap = (z: number) => { const P: Array<[number, number]> = [[0.515, 0.062], [0.3, 0.04], [0.05, 0.032], [-0.4, 0.03]];
  for (let i = 1; i < P.length; i++) if (z >= P[i][0]) { const t = (z - P[i][0]) / (P[i - 1][0] - P[i][0]); return P[i][1] + (P[i - 1][1] - P[i][1]) * t; }
  return P[P.length - 1][1]; };
/** kind: 'main' = blue shell between the two V edges; 'lapL'/'lapR' = shawl lapel strips riding the V edges (width w, pushed out by k) */
const robeShell = (kind: 'main' | 'lapL' | 'lapR', k = 1, z0 = -0.4, z1 = 0.515, w = 0.032, segU = 80, segZ = 24) => {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= segU; j++) {
    for (let i = 0; i <= segZ; i++) {
      const z = z1 + ((z0 - z1) * i) / segZ; const g = robeGap(z);
      const [u0, u1] = kind === 'main' ? [0.5 + g, 1.5 - g] : kind === 'lapL' ? [0.5 + g - 0.003, 0.5 + g + w] : [1.5 - g - w, 1.5 - g + 0.003];
      const u = u0 + ((u1 - u0) * j) / segU; const t = -Math.PI / 2 + (u - 0.5) * Math.PI * 2;
      const [a, b] = robeAB(z); const [x, y] = superPt(t, a * k, b * k, ROBE_N);
      pos.push(x, y, z);
    }
  }
  for (let j = 0; j < segU; j++) for (let i = 0; i < segZ; i++) { const a = j * (segZ + 1) + i, b = (j + 1) * (segZ + 1) + i; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.getAttribute('normal'); const m0 = Math.floor(segU / 2) * (segZ + 1) + Math.floor(segZ / 2);
  if (n.getX(m0) * pos[m0 * 3] + n.getY(m0) * pos[m0 * 3 + 1] < 0) { const r: number[] = []; for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1]); g.setIndex(r); g.computeVertexNormals(); }
  return g;
};
/** flat shoulder yoke annulus (inner k0..outer k1 of the top profile) over the BACK/shoulders only, between the V edges (+ lapel width) */
const robeYoke = (k0: number, k1: number, extra: number, seg = 80) => {
  const [a, b] = robeAB(0.515); const g0 = robeGap(0.515) - extra; const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= seg; j++) {
    const u = 0.5 + g0 + ((1 - 2 * g0) * j) / seg; const t = -Math.PI / 2 + (u - 0.5) * Math.PI * 2;
    const [x, y] = superPt(t, a, b, ROBE_N); pos.push(x * k1, y * k1, 0, x * k0, y * k0, 0);
  }
  for (let j = 0; j < seg; j++) { const q = j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.getAttribute('normal').getZ(0) < 0) { const r: number[] = []; for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1]); g.setIndex(r); g.computeVertexNormals(); }
  return g;
};
const ROBE_GEO = robeShell('main');
const ROBE_LAPEL_L = robeShell('lapL', 1.012);
const ROBE_LAPEL_R = robeShell('lapR', 1.012);
const ROBE_HEM = robeShell('main', 1.014, -0.4, -0.37);
const ROBE_TOP = robeYoke(0.42, 1.0, 0);           // blue shoulder top (no front piece: the V is open)
const ROBE_SHAWL = robeYoke(0.5, 0.86, 0);     // cream shawl collar band round the back of the neck, meeting the lapels
/** generic text/emblem textures for the robe (no real logos) */
const robeBackTex = (t1: string, t2: string) => canvasTex(`rback|${t1}|${t2}`, 1024, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const gold = g.createLinearGradient(0, 0, 0, h); gold.addColorStop(0, '#FFE58A'); gold.addColorStop(0.5, '#E0B23A'); gold.addColorStop(1, '#B8861E');
  let fs = 250; g.font = `900 ${fs}px ${FONT}`; const tw = g.measureText(t1).width; if (tw > w * 0.94) { fs = Math.floor(fs * (w * 0.94) / tw); g.font = `900 ${fs}px ${FONT}`; }
  g.lineWidth = 22; g.strokeStyle = '#3A2606'; g.strokeText(t1, w / 2, h * 0.36); g.fillStyle = gold; g.fillText(t1, w / 2, h * 0.36);
  g.font = `900 ${Math.round(fs * 0.42)}px ${FONT}`; g.lineWidth = 12; g.strokeText(t2, w / 2, h * 0.8); g.fillText(t2, w / 2, h * 0.8);
});
const crestTex = () => canvasTex('crest', 256, 300, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const gold = g.createLinearGradient(0, 0, w, h); gold.addColorStop(0, '#FFE58A'); gold.addColorStop(1, '#B8861E');
  g.beginPath(); g.moveTo(w * 0.1, h * 0.08); g.lineTo(w * 0.9, h * 0.08); g.lineTo(w * 0.9, h * 0.5); g.quadraticCurveTo(w * 0.9, h * 0.85, w * 0.5, h * 0.97); g.quadraticCurveTo(w * 0.1, h * 0.85, w * 0.1, h * 0.5); g.closePath();
  g.fillStyle = gold; g.fill(); g.lineWidth = 12; g.strokeStyle = '#6A4A10'; g.stroke();
  g.fillStyle = '#6A4A10'; g.beginPath(); // simple star
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 28 : 62, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(w / 2 + r * Math.cos(a), h * 0.45 + r * Math.sin(a)); }
  g.closePath(); g.fill();
});
const flagTex = () => canvasTex('flagpatch', 256, 220, (g, w, h) => {
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#D71A28'; g.fillRect(0, 0, w, h * 0.42); g.fillStyle = '#F4F4F4'; g.fillRect(0, h * 0.42, w, h * 0.3);
  g.fillStyle = '#121214'; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.fillStyle = '#FFFFFF'; g.font = `900 ${Math.round(h * 0.2)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TIMUR', w / 2, h * 0.86);
  g.strokeStyle = '#E0B23A'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
});
const circlePatchTex = () => canvasTex('circpatch', 256, 256, (g, w) => {
  g.clearRect(0, 0, w, w); const c = w / 2;
  g.beginPath(); g.arc(c, c, c - 6, 0, Math.PI * 2); g.fillStyle = '#E0B23A'; g.fill();
  g.beginPath(); g.arc(c, c, c - 20, 0, Math.PI * 2); g.fillStyle = '#D71A28'; g.fill();
  g.fillStyle = '#FFFFFF'; g.font = `900 ${Math.round(w * 0.42)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K', c, c + 6);
});
const WAIST_GEO = superTube(0.228, 0.142, 6, 0.11, 384);
const WAIST_CAP = superCap(0.229, 0.143, 6, 0.8);
/** decal plane facing -y (front), texture upright (+z) */
const DECAL_GEO = (() => { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(Math.PI / 2); return g; })();
/** upper hemisphere (dome toward +z) */
const DOME_GEO = (() => { const g = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); return g; })();

/** short-crop hair shell (unit sphere, Z-up, front = -y) whose lower edge follows a hairline: polar angle limit phiMax(|azimuth from front|).
 *  Forehead edge high (just under a cap rim), temples covered, sideburn down to mid-ear (phi ~1.66 = below the ear centre), nape low. */
const HAIRLINE: Array<[number, number]> = [[0, 1.02], [0.4, 1.06], [0.7, 1.26], [0.95, 1.52], [1.2, 1.74], [1.4, 1.8], [1.65, 1.58], [2.1, 1.75], [2.6, 1.9], [Math.PI, 1.98]];
const hairlinePhi = (a: number) => {
  const x = Math.abs(a);
  for (let i = 1; i < HAIRLINE.length; i++) if (x <= HAIRLINE[i][0]) {
    const [a0, p0] = HAIRLINE[i - 1], [a1, p1] = HAIRLINE[i]; const t = (x - a0) / (a1 - a0); const k = t * t * (3 - 2 * t);
    return p0 + (p1 - p0) * k;
  }
  return HAIRLINE[HAIRLINE.length - 1][1];
};
const hairShell = (dphi = 0, frontLift = 0) => {
  const SEG = 96, ROWS = 18, pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let j = 0; j <= SEG; j++) {
    const az = -Math.PI + (j / SEG) * Math.PI * 2; // 0 = front (-y)
    const pm = hairlinePhi(az) + dphi - frontLift * Math.max(0, Math.cos(az));
    for (let i = 0; i <= ROWS; i++) {
      const ph = (i / ROWS) * pm;
      pos.push(Math.sin(ph) * Math.sin(az), -Math.sin(ph) * Math.cos(az), Math.cos(ph)); uv.push(j / SEG, 1 - i / ROWS);
    }
  }
  for (let j = 0; j < SEG; j++) for (let i = 0; i < ROWS; i++) {
    const a = j * (ROWS + 1) + i, b = (j + 1) * (ROWS + 1) + i;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.getAttribute('normal'); const k = Math.floor(ROWS / 2); // flip winding if normals point inward
  if (n.getZ(k) * pos[k * 3 + 2] + n.getX(k) * pos[k * 3] + n.getY(k) * pos[k * 3 + 1] < 0) {
    const r: number[] = []; for (let i = 0; i < idx.length; i += 3) r.push(idx[i], idx[i + 2], idx[i + 1]); g.setIndex(r); g.computeVertexNormals();
  }
  return g;
};
const HAIRCAP_GEO = hairShell();
/** short-crop hair texture (u = around the head, v = crown 1 -> hairline 0): near-black base, soft lighter crown sheen,
 *  fine short strokes for texture and a slightly lighter, softened hairline (no dots or blobs) */
const hairTex = (base: string) => canvasTex(`hair|${base}`, 1024, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(110,110,130,0.0)'); sh.addColorStop(0.25, 'rgba(110,110,130,0.16)'); sh.addColorStop(0.5, 'rgba(110,110,130,0.0)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = r() * w, y = r() * h, l = 4 + r() * 7;
    g.strokeStyle = `rgba(150,150,170,${0.05 + r() * 0.07})`; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y + l); g.stroke();
  }
  const ed = g.createLinearGradient(0, h * 0.86, 0, h); ed.addColorStop(0, 'rgba(70,52,42,0)'); ed.addColorStop(1, 'rgba(70,52,42,0.55)');
  g.fillStyle = ed; g.fillRect(0, h * 0.86, w, h * 0.14);
});
/** nape/side fade band: same hairline pushed ~0.13 rad lower (back/sides only), drawn just under the main shell in a hair-skin blend */
const HAIRFADE_GEO = hairShell(0.13, 0.13);

type Mats = { skin: THREE.MeshToonMaterial; skinBody: THREE.MeshToonMaterial; hair: THREE.MeshToonMaterial; face: THREE.MeshToonMaterial; mouth: THREE.MeshToonMaterial; top: string; topDark: string; legs: string };

const Hair: React.FC<{ look: Look; m: Mats }> = ({ look, m }) => {
  if (look.hairStyle === 'hijab') {
    return (
      <>
        <Prim kind="sphere" mat={m.hair} pos={[0, 0.07, 0.245]} scale={[0.25, 0.24, 0.255]} outline={0.008} />
        <group position={[0, -0.13, 0.21]} rotation={[Math.PI / 2, 0, 0]}>
          <Prim kind="torus" mat={m.hair} scale={[0.19, 0.24, 0.12]} args={{ tube: 0.12, seg: 32 }} outline={0.006} />
        </group>
      </>
    );
  }
  if (look.hairStyle === 'underhat') {
    if ((look as any).noNape) return null; // st06 Mbah Kung: no white sideburn/nape hair under the peci
    // worn under a hard hat / helmet attachment: only sideburns + a short nape below the hat line (top hair would poke through the dome)
    return (
      <>
        <Prim kind="sphere" mat={m.hair} pos={[0, 0.13, 0.17]} scale={[0.17, 0.08, 0.08]} outline={0.005} />
      </>
    );
  }
  if (look.hairStyle === 'cap') {
    return (
      <>
        <Prim kind="sphere" mat={toon('#2E8F89')} pos={[0, 0.015, 0.29]} scale={[0.228, 0.228, 0.16]} />
        <Prim kind="torus" mat={toon('#2E8F89')} pos={[0, 0.012, 0.27]} scale={[0.215, 0.215, 0.2]} args={{ tube: 0.08 }} outline={0.006} />
      </>
    );
  }
  if (look.capBack || look.shortHair) {
    // BENGIS short crop (ring/robe and under the backwards cap): one clean hair shell following a real hairline (temples covered,
    // sideburn to mid-ear, nape) + a fade band below it in a hair/skin blend = clean nape fade line; no scallops or tuft dots
    const k = look.capBack ? 1.04 : 1.065;
    return (
      <group position={[0, 0, 0.21]}>
        <mesh geometry={HAIRCAP_GEO} material={texMat(`hair${look.hair}`, hairTex(look.hair))} scale={[RX * k, RY * k, RZ * (k - 0.01)]} castShadow receiveShadow />
        <mesh geometry={HAIRCAP_GEO} material={outlineMat(0.005)} scale={[RX * k, RY * k, RZ * (k - 0.01)]} />
        <mesh geometry={HAIRFADE_GEO} material={toon(look.hairFade ?? '#3A2A22')} scale={[RX * 1.018, RY * 1.018, RZ * 1.012]} />
      </group>
    );
  }
  const spikes: Array<[number, number, number, number]> = look.hairStyle === 'spiky'
    ? [[-0.14, 0.37, 0.55, 0], [-0.07, 0.395, 0.25, 0.25], [0, 0.405, -0.05, 0.3], [0.075, 0.395, -0.3, 0.25], [0.14, 0.37, -0.55, 0.05], [-0.09, 0.445, 0.3, -0.5], [0.03, 0.46, -0.1, -0.6], [0.12, 0.435, -0.4, -0.5]]
    : [];
  return (
    <>
      {/* hatHair: hair flattened to fit under a hard hat (top ~0.36 instead of ~0.47) so a normal-sized helmet covers it */}
      <Prim kind="sphere" mat={m.hair} pos={[0, 0.03, (look as any).hatHair ? 0.235 : 0.262]} scale={[0.224, 0.217, (look as any).hatHair ? 0.125 : 0.207]} outline={0.008} />
      <Prim kind="sphere" mat={m.hair} pos={[0, 0.07, 0.19]} scale={[0.207, 0.162, 0.172]} outline={0.008} />
      {!(look as any).hatHair && [-1, 1].map((sx) => (
        <Prim key={sx} kind="box" mat={m.hair} pos={[sx * 0.2, -0.04, 0.24]} scale={[0.018, 0.04, 0.05]} outline={0.005} />
      ))}
      {spikes.map(([x, z, rz, rx], i) => (
        <Prim key={i} kind="cone" mat={m.hair} pos={[x, rx >= 0 ? -0.12 : 0.02, z]} scale={[0.06, 0.05, 0.13]} rot={[(110 * Math.PI) / 180 + rx, 0, rz]} args={{ seg: 6 }} outline={0.008} />
      ))}
      {look.hairStyle === 'bob' && (
        <>
          {[-1, 1].map((sx) => <Prim key={`bob${sx}`} kind="sphere" mat={m.hair} pos={[sx * 0.2, 0.03, 0.17]} scale={[0.07, 0.17, 0.2]} outline={0.008} />)}
          <Prim kind="sphere" mat={m.hair} pos={[0, 0.11, 0.15]} scale={[0.21, 0.12, 0.2]} outline={0.008} />
        </>
      )}
      {look.hairStyle === 'side' ? (
        <>
          <Prim kind="sphere" mat={m.hair} pos={[0.06, -0.11, (look as any).hatHair ? 0.29 : 0.37]} scale={[0.18, 0.095, 0.07]} rot={[0.4, 0, -0.35]} outline={0.008} />
          <Prim kind="cone" mat={m.hair} pos={[0.17, -0.12, (look as any).hatHair ? 0.26 : 0.31]} scale={[0.05, 0.04, 0.12]} rot={[2.6, 0, -0.6]} args={{ seg: 6 }} outline={0.006} />
        </>
      ) : (
        <Prim kind="sphere" mat={m.hair} pos={[0.02, look.shortHair ? -0.105 : -0.115, ((look as any).hatHair ? 0.29 : 0.37) + (look.shortHair ? 0.022 : 0)]} scale={look.shortHair ? [0.19, 0.088, 0.05] : look.hairStyle === 'spiky' ? [0.17, 0.09, 0.06] : [0.19, 0.1, 0.07]} rot={[0.35, 0, -0.12]} outline={0.008} />
      )}
    </>
  );
};

/** one articulated mouth: cavity + upper teeth + tongue, pushed-out lips on O/U, pressed line on M/B/P */
const VisMouth: React.FC<{ v: { h: number; w: number; r: number; te: number; to: number }; mat: THREE.MeshToonMaterial; big: number; smile: number }> = ({ v, mat, big, smile }) => {
  const W = 0.037 * v.w * (1 + 0.08 * Math.min(1, smile) * (1 - v.r)) * (v.h < 0.05 ? 0.9 : 1) * big, H = (0.0036 + 0.031 * v.h) * big, z = -0.004 * v.h;
  return (
    <group position={[0, 0, z]}>
      {v.r > 0.35 && <Prim kind="sphere" mat={toon('#B8626A')} pos={[0, 0.001, 0]} scale={[W + 0.0075 * v.r, 0.012 + 0.004 * v.r, H + 0.0075 * v.r]} outline={false} shadow={false} />}
      <Prim kind="sphere" mat={mat} pos={[0, -0.004 * v.r - 0.001, 0]} scale={[W, 0.013, H]} outline={false} shadow={false} />
      {v.te > 0.25 && v.h > 0.09 && <Prim kind="box" color="#FFFFFF" pos={[0, -0.0105, H * 0.52]} scale={[W * 0.62, 0.003, Math.min(0.0065, H * 0.24) * Math.min(1, v.te * 1.3)]} outline={false} shadow={false} />}
      {v.to > 0.3 && v.h > 0.22 && <Prim kind="sphere" mat={toon('#E8707F')} pos={[0, -0.006, -H * 0.5]} scale={[W * 0.52, 0.007, H * 0.34 * v.to]} outline={false} shadow={false} />}
    </group>
  );
};

/** Anime-style eye: dark iris + 2 highlights + lid line. */
const Eye: React.FC<{ side: 1 | -1; m: Mats; pose: CharPose; iris?: string; wink?: boolean; blind?: boolean }> = ({ side, m, pose, iris, wink, blind }) => {
  const ex = side * 0.078, ez = 0.215;
  const [ox, oz] = pose.face.eyeOff;
  const arc = pose.face.arc ?? 0, lid = pose.face.lid ?? 0;
  if (arc > 0.5) {
    // laugh: eye squeezed into a ^ arc (half torus, open side down)
    return (
      <group position={[ex + ox, faceY(ex, ez) - 0.004, ez + oz - 0.004]}>
        <G rot={[Math.PI / 2, 0, 0]} scale={[0.03, 0.03, 0.03]}>
          <Prim kind="torus" mat={m.face} args={{ arc: Math.PI, tube: 0.24, seg: 12 }} outline={false} />
        </G>
      </group>
    );
  }
  return (
    <>
    {lid > 0.05 && (
      /* heavy upper lid: thick dark lid line across the top of the (squashed) eye, tilted down toward the outer corner */
      <group position={[ex + ox, faceY(ex, ez + 0.046 * pose.face.eyes) - 0.006, ez + oz + 0.044 * Math.max(0.06, pose.face.eyes)]} rotation={[0, side * 0.12, 0]}>
        <Prim kind="box" mat={m.face} scale={[0.037, 0.008, 0.006 * lid]} outline={false} shadow={false} />
      </group>
    )}
    <group position={[ex + ox, faceY(ex, ez), ez + oz]} scale={[1, 1, Math.max(0.06, wink ? 0.05 : pose.face.eyes)]}>
      <Prim kind="sphere" mat={m.face} scale={[0.032, 0.012, 0.046]} outline={false} />
      <Prim kind="sphere" mat={toon(blind ? '#D9D4C6' : (iris ?? '#2865A5'))} pos={[0, -0.006, -0.014]} scale={[0.022, 0.008, 0.02]} outline={false} />
      {!blind && <Prim kind="sphere" mat={toon('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 1 })} pos={[side * 0.01, -0.012, 0.016]} scale={[0.01, 0.004, 0.011]} outline={false} shadow={false} />}
      {!blind && <Prim kind="sphere" mat={toon('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 1 })} pos={[-side * 0.008, -0.012, -0.018]} scale={[0.005, 0.003, 0.005]} outline={false} shadow={false} />}
      {blind && <Prim kind="sphere" mat={toon('#C7C2B4', { opacity: 0.4 })} pos={[0, -0.006, -0.005]} scale={[0.026, 0.009, 0.024]} outline={false} shadow={false} />}
    </group>
    </>
  );
};

export const Character: React.FC<{ id: string; look: Look; pose: CharPose; brain?: boolean }> = ({ id, look, pose, brain }) => {
  const local = useMemo(() => fk(pose), [pose]);
  const m: Mats = useMemo(() => ({
    skin: toon(look.skin, { unique: `${id}_skin` }),
    skinBody: toon(look.skin),
    hair: toon(look.hair, { unique: `${id}_hair` }),
    face: toon('#141824', { unique: `${id}_face` }),
    mouth: toon('#3A1F27', { unique: `${id}_mouth` }),
    top: look.top ?? { hoodie: PAL.blue, gown: '#BFE3FF', scrubs: '#3FA7A0', labcoat: '#F8FAFF', tee: '#6E8B74', suit: '#F2F4F8' }[look.outfit],
    topDark: look.topDark ?? { hoodie: '#1D4C80', gown: '#8CC6EE', scrubs: '#2B7F7A', labcoat: '#D7E3F2', tee: '#4F6A56', suit: '#C9D3E0' }[look.outfit],
    legs: look.legs ?? { hoodie: '#25324F', gown: '#BFE3FF', scrubs: '#2B7F7A', labcoat: '#25324F', tee: '#3B4660', suit: '#E8ECF2' }[look.outfit],
  }), [id, look]);
  const brainGeo: BrainGeo | null = useMemo(() => (brain ? buildBrain(3) : null), [brain]);

  // x-ray: glassy head
  const x = pose.xray;
  m.skin.opacity = 1 - 0.66 * x;
  m.skin.transparent = x > 0.001;
  m.skin.depthWrite = x < 0.5;
  m.skin.emissive.set('#7FC8FF');
  m.skin.emissiveIntensity = 0.45 * x;
  m.hair.opacity = 1 - 0.88 * x;
  m.hair.transparent = x > 0.001;
  m.hair.depthWrite = x < 0.5;
  m.face.opacity = 1 - 0.75 * x;
  m.face.transparent = x > 0.001;
  m.mouth.opacity = 1 - 0.8 * x;
  m.mouth.transparent = x > 0.001;
  const headOutline = x > 0.5 ? outlineMat(0.006, '#2865A5') : outlineMat(0.01);
  // grandpa costume: hair goes white, beard + moustache grow in
  const el = pose.elder;
  m.hair.color.set(look.hair).lerp(new THREE.Color('#F2F2F2'), el);
  const beard = toon('#F5F5F5');

  const f = pose.face;
  const smile = Math.max(0.0001, f.smile);
  const open = Math.max(0.0001, f.open);
  const mz = 0.115;
  // hard switch (never both): closed/idle = smile arc, open > 0.06 = single open mouth whose size follows `open`
  const vis = f.vis ?? null; // articulated lips replace arc + oval while a word is spoken (still exactly one mouth)
  const mOpen = vis ? 0 : open > 0.06 ? Math.min(1, 0.45 + open * 2.5) : 0;
  const mArc = vis || open > 0.06 ? 0 : 1;
  // BENGIS sheet: big laugh (arc eyes) / angry shout (frown + open > 1) get a wider, taller open mouth; other expressions unchanged
  const bigMouth = (f.arc ?? 0) > 0.5 || (f.frown > 0.5 && open > 1.0);
  const wideM = bigMouth ? 1.4 : 1, tallM = bigMouth ? 1.25 : 1;
  const legsMat = toon(m.legs);
  const topMat = look.batik ? texMat(`batik${look.batik}`, batikTex(look.batik)) : toon(m.top);
  const jkArm = look.jacketSleeves && (look.jacket ?? look.nt2?.sleeves) ? toon((look.jacket ?? look.nt2?.sleeves)!) : null; // nt01 jacket sleeves
  return (
    <N m={local.root}>
      <N m={local.hips}>
        {/* (hidden under Muay Thai shorts: its front corners poke through the waistband when the torso twists) */}
        {!look.shorts && <Prim kind="box" mat={legsMat} pos={[0, 0, 0]} scale={[0.18, 0.11, 0.07]} />}
        {look.shorts && (
          <>
            {/* BENGIS Muay Thai shorts pelvis: elliptic cylinder (stays inside the waistband even when the torso twists);
                its top (z 0.015) tucks up inside the waistband, which lives in the torso (breath) frame below */}
            <Prim kind="cyl" color={look.shorts} pos={[0, 0, -0.05]} scale={[0.2, 0.128, 0.13]} args={{ seg: 40, r2: 0.85 }} outline={0.006} />
          </>
        )}
        <N m={local.spine}>
          <N m={local.breath}>
            {/* torso: tapered rounded box */}
            <Prim kind="box" mat={topMat} pos={[0, 0, 0.235]} scale={[0.205, 0.118, 0.27]} args={{ round: 0.12 }} />
            <Prim kind="box" mat={topMat} pos={[0, 0, 0.42]} scale={[0.225, 0.12, 0.09]} args={{ round: 0.08 }} />
            {look.outfit === 'hoodie' && (
              <>
                <Prim kind="box" color="#FFFFFF" pos={[0, -0.118, 0.33]} scale={[0.045, 0.006, 0.16]} outline={0.004} />
                {[-1, 1].map((sx) => (
                  <Prim key={sx} kind="cyl" color={PAL.yellow} pos={[sx * 0.03, -0.124, 0.36]} scale={[0.008, 0.008, 0.13]} outline={0.003} />
                ))}
                <Prim kind="box" color={m.topDark} pos={[0, -0.122, 0.08]} scale={[0.13, 0.008, 0.055]} outline={0.004} />
                <Prim kind="box" color={PAL.yellow} pos={[0.12, -0.124, 0.4]} scale={[0.028, 0.005, 0.028]} outline={0.004} />
              </>
            )}
            {look.outfit === 'scrubs' && <Prim kind="box" color={m.topDark} pos={[0.1, -0.122, 0.33]} scale={[0.05, 0.006, 0.04]} outline={0.004} />}
            {look.outfit === 'labcoat' && (
              <>
                {/* blue shirt + tie in the open coat, lapels, pocket, pen, badge */}
                <Prim kind="box" color="#BFE3FF" pos={[0, -0.119, 0.36]} scale={[0.06, 0.006, 0.14]} outline={0.004} />
                <Prim kind="box" color={PAL.navy} pos={[0, -0.124, 0.33]} scale={[0.016, 0.005, 0.11]} outline={false} />
                {[-1, 1].map((sx) => <Prim key={sx} kind="box" color="#E4ECF7" pos={[sx * 0.075, -0.123, 0.38]} scale={[0.03, 0.006, 0.1]} rot={[0, sx * -0.35, 0]} outline={0.004} />)}
                <Prim kind="box" color="#E4ECF7" pos={[0.12, -0.122, 0.22]} scale={[0.05, 0.005, 0.045]} outline={0.004} />
                <Prim kind="box" color={PAL.yellow} pos={[0.105, -0.126, 0.27]} scale={[0.008, 0.004, 0.03]} outline={0.003} />
                <Prim kind="box" color={PAL.blue} pos={[-0.12, -0.124, 0.38]} scale={[0.035, 0.004, 0.018]} outline={0.003} />
                {/* coat skirt below the waist */}
                <Prim kind="box" color={m.top} pos={[0, 0.0, -0.1]} scale={[0.215, 0.13, 0.13]} args={{ round: 0.06 }} />
                {/* stethoscope */}
                <Prim kind="torus" color="#2B3F66" pos={[0, -0.02, 0.48]} scale={[0.12, 0.13, 0.2]} rot={[0.25, 0, 0]} args={{ tube: 0.09, seg: 24, arc: Math.PI * 1.3 }} outline={false} />
                <Prim kind="cyl" color="#C9D3E0" pos={[0.06, -0.13, 0.27]} scale={[0.025, 0.025, 0.012]} rot={[Math.PI / 2, 0, 0]} outline={0.004} />
              </>
            )}
            {look.outfit === 'tee' && look.hairStyle !== 'hijab' && !look.abs && <Prim kind="box" color={m.topDark} pos={[0, -0.118, 0.47]} scale={[0.07, 0.006, 0.02]} outline={0.003} />}
            {(look as any).jacket && (
              <>
                {/* sw19: oversized ride-hailing jacket (brand-free): loose shell over the torso + shoulders, short loose hem,
                    stand collar, zip, reflective bands, pocket flaps; optional folded paper sticking out of the right pocket */}
                <Prim kind="box" color={(look as any).jacket} pos={[0, 0.004, 0.235]} scale={[0.236, 0.145, 0.292]} args={{ round: 0.13 }} outline={0.008} />
                <Prim kind="box" color={(look as any).jacket} pos={[0, 0.004, 0.43]} scale={[0.262, 0.148, 0.1]} args={{ round: 0.09 }} outline={0.008} />
                <Prim kind="box" color={(look as any).jacket} pos={[0, 0.004, -0.035]} scale={[0.242, 0.152, 0.055]} args={{ round: 0.05 }} outline={0.006} />
                <Prim kind="box" color={(look as any).jacketDark ?? m.topDark} pos={[0, -0.01, 0.525]} scale={[0.14, 0.13, 0.035]} args={{ round: 0.03 }} outline={0.005} />
                <Prim kind="box" color={(look as any).jacketDark ?? m.topDark} pos={[0, -0.15, 0.22]} scale={[0.011, 0.004, 0.27]} outline={false} />
                {(look as any).jacketBands !== false && [0.31, 0.15].map((z) => <Prim key={z} kind="box" color="#C9CFC9" pos={[0, -0.149, z]} scale={[0.234, 0.004, 0.014]} outline={false} />)}
                {(look as any).jacketBands !== false && [0.31, 0.15].map((z) => <Prim key={`b${z}`} kind="box" color="#C9CFC9" pos={[0, 0.157, z]} scale={[0.234, 0.004, 0.014]} outline={false} />)}
                {[-1, 1].map((sx) => <Prim key={sx} kind="box" color={(look as any).jacketDark ?? m.topDark} pos={[sx * 0.125, -0.151, 0.06]} scale={[0.06, 0.004, 0.012]} outline={0.003} />)}
                {(look as any).pocketPaper && <Prim kind="box" color="#FAF7EE" pos={[0.12, -0.156, 0.1]} scale={[0.05, 0.005, 0.07]} rot={[0, 0.3, 0]} outline={0.004} />}
              </>
            )}
            {/* nt01: jacket stripe / open front / belly, caretaker vest */}
            {look.jacket && look.jacketStripe && [0.335, 0.295].map((z, i) => <Prim key={`js${i}`} kind="box" color={look.jacketStripe} pos={[0, 0.004, z]} scale={[0.2385, 0.1475, i ? 0.006 : 0.02]} args={{ round: 0.13 }} outline={false} />)}
            {look.jacket && look.jacketOpen && (
              <>
                <Prim kind="box" mat={topMat} pos={[0, -0.146, 0.27]} scale={[0.05, 0.007, 0.235]} args={{ round: 0.2 }} outline={0.004} />
                {[-1, 1].map((sx) => <Prim key={`jl${sx}`} kind="box" color={look.jacketDark ?? '#333'} pos={[sx * 0.075, -0.153, 0.43]} scale={[0.026, 0.008, 0.085]} rot={[0, sx * -0.32, 0]} outline={0.004} />)}
              </>
            )}
            {look.belly && <Prim kind="sphere" mat={look.jacket ? toon(look.jacket) : topMat} pos={[0, -0.055, 0.135]} scale={look.jacket ? [0.205, 0.128, 0.15] : [0.185, 0.115 * (look.belly === true ? 1 : look.belly), 0.15]} outline={0.007} />}
            {look.belly && look.jacket && <Prim kind="sphere" mat={topMat} pos={[0, -0.066, 0.135]} scale={[0.052, 0.12, 0.14]} outline={false} />}
            {look.vest && (
              <>
                <Prim kind="box" color={look.vest} pos={[0, 0.003, 0.225]} scale={[0.217, 0.129, 0.272]} args={{ round: 0.12 }} outline={0.007} />
                <Prim kind="box" color={m.top} pos={[0, -0.129, 0.4]} scale={[0.05, 0.005, 0.1]} outline={0.003} />
                {[-1, 1].map((sx) => <Prim key={`vl${sx}`} kind="box" color={look.vest} pos={[sx * 0.055, -0.132, 0.36]} scale={[0.02, 0.005, 0.1]} rot={[0, sx * 0.3, 0]} outline={0.003} />)}
                {[0.24, 0.17, 0.1].map((z) => <Prim key={z} kind="sphere" color="#E0B84A" pos={[0, -0.131, z]} scale={0.009} outline={false} />)}
              </>
            )}
            {look.nt2 && <Nt2Body n={look.nt2} top={m.top} />}
            {look.robe && (
              <>
                {/* BENGIS walkout robe: open-front satin shell (outside torso + waistband), cream shawl lapels down both edges, collar,
                    shoulder cap, hem trim, chest patches (generic), gold crest, gold BENGIS / DARI TIMUR back print */}
                <mesh geometry={ROBE_GEO} material={toon(look.robe)} castShadow receiveShadow />
                <mesh geometry={ROBE_GEO} material={toon('#141A33', { side: THREE.BackSide })} />
                <mesh geometry={ROBE_GEO} material={outlineMat(0.007)} />
                <mesh geometry={ROBE_TOP} material={toon(look.robe, { side: THREE.DoubleSide })} position={[0, 0, 0.515]} />
                <mesh geometry={ROBE_SHAWL} material={toon(look.robeLapel ?? '#E8D9A8', { side: THREE.DoubleSide })} position={[0, 0, 0.519]} />
                {[ROBE_LAPEL_L, ROBE_LAPEL_R].map((gq, i) => <mesh key={`lap${i}`} geometry={gq} material={toon(look.robeLapel ?? '#E8D9A8', { side: THREE.DoubleSide })} />)}
                <mesh geometry={ROBE_HEM} material={toon(look.robeLapel ?? '#E8D9A8', { side: THREE.DoubleSide })} />
                {/* rolled shawl edge round the BACK of the neck only (arc ends at the shoulders; nothing crosses the throat) */}
                <Prim kind="torus" color={look.robeLapel ?? '#E8D9A8'} pos={[0, 0.0, 0.528]} rot={[0, 0, -0.42]} scale={[0.15, 0.125, 0.11]} args={{ tube: 0.2, seg: 40, arc: Math.PI + 0.84 }} outline={0.005} />
                {/* bg01: rounded caps, the open torus ends showed as dark holes beside the neck in close-ups */}
                {[[0.137, -0.061], [-0.129, -0.044]].map(([cx, cy], i) => <Prim key={`shc${i}`} kind="sphere" color={look.robeLapel ?? '#E8D9A8'} pos={[cx, cy, 0.528]} scale={[0.031, 0.031, 0.0235]} outline={0.005} />)}
                {look.robePatches && (
                  <>
                    {/* patches ON the robe front panels (outside the cream lapels), oriented to the panel surface normal, 5 mm proud */}
                    <mesh geometry={DECAL_GEO} material={texMat('circpatch', circlePatchTex(), true)} position={[0.2104, -0.1473, 0.39]} rotation={[0, 0, 0.4507]} scale={[0.04, 1, 0.04]} />
                    <mesh geometry={DECAL_GEO} material={texMat('crest', crestTex(), true)} position={[-0.2104, -0.1473, 0.39]} rotation={[0, 0, -0.4507]} scale={[0.04, 1, 0.047]} />
                  </>
                )}
                {look.robeBack && (
                  <mesh geometry={DECAL_GEO} material={texMat(`rback${look.robeBack}${look.robeBackSub}`, robeBackTex(look.robeBack, look.robeBackSub ?? ''), true)} position={[0, 0.168, 0.26]} rotation={[0, 0, Math.PI]} scale={[0.2, 1, 0.1]} />
                )}
              </>
            )}
            {look.shorts && (
              <>
                {/* BENGIS waistband: superellipse tube (n = 6) that fully encloses the torso box (|x| 0.205, |y| 0.118) with margin;
                    torso bottom (z -0.035) ends inside it (band z -0.05..0.06). Top cap annulus closes the gap seen from above. */}
                <mesh geometry={WAIST_GEO} material={texMat(`band${look.shortsBand}${look.shortsText}`, bandTex(look.shortsBand ?? '#E0B23A', look.shortsText ?? ''))} position={[0, 0, 0.005]} castShadow receiveShadow />
                <mesh geometry={WAIST_GEO} material={outlineMat(0.006)} position={[0, 0, 0.005]} />
                <mesh geometry={WAIST_CAP} material={toon(look.shortsBand ?? '#E0B23A')} position={[0, 0, 0.06]} />
              </>
            )}
            {look.abs && (
              <>
                {/* BENGIS lean athletic torso: subtle pec + ab lines (darker skin) flush on the flat torso front */}
                {[-1, 1].map((sx) => <Prim key={`pec${sx}`} kind="box" color={look.abs} pos={[sx * 0.085, -0.119, 0.335]} scale={[0.075, 0.003, 0.0045]} rot={[0, sx * -0.18, 0]} outline={false} shadow={false} />)}
                <Prim kind="box" color={look.abs} pos={[0, -0.119, 0.215]} scale={[0.0035, 0.003, 0.085]} outline={false} shadow={false} />
                {[0.24, 0.17].map((z) => <Prim key={`ab${z}`} kind="box" color={look.abs} pos={[0, -0.119, z]} scale={[0.05, 0.003, 0.0035]} outline={false} shadow={false} />)}
              </>
            )}
            {look.tee && (
              <>
                {/* BENGIS oversized tee: loose shell (torso + shoulders + long hem), crew collar, graffiti print decal on the flat front */}
                <Prim kind="box" color={look.tee} pos={[0, 0.003, 0.225]} scale={[0.238, 0.148, 0.3]} args={{ round: 0.12 }} outline={0.008} />
                <Prim kind="box" color={look.tee} pos={[0, 0.003, 0.43]} scale={[0.262, 0.15, 0.1]} args={{ round: 0.14 }} outline={0.008} />
                <Prim kind="torus" color="#2A2A30" pos={[0, 0.0, 0.528]} scale={[0.072, 0.068, 0.1]} args={{ tube: 0.2, seg: 28 }} outline={false} />
                {look.teeBack && (
                  <mesh geometry={DECAL_GEO} material={texMat(`back${look.teeBack}${look.teeAccent}`, backTex(look.teeBack, look.teeAccent ?? '#1FB8A6'), true)} position={[0, 0.157, 0.4]} rotation={[0, 0, Math.PI]} scale={[0.15, 1, 0.0375]} />
                )}
                {look.teeText && (
                  <mesh geometry={DECAL_GEO} material={texMat(`graf${look.teeText}${look.teeAccent}`, graffitiTex(look.teeText, look.teeAccent ?? '#1FB8A6'), true)} position={[0, -0.153, 0.275]} scale={[0.2, 1, 0.1]} />
                )}
              </>
            )}
            {look.chain && (() => {
              /* BENGIS silver chain: beads in a U down the tee front (y = -0.158) then over the shoulder top to the neck; small cross pendant */
              const front = look.tee ? -0.158 : -0.128;
              const pts: V3[] = [];
              for (let i = 0; i <= 26; i++) {
                const ph = -1.38 + (2.76 * i) / 26;
                pts.push([0.098 * Math.sin(ph), front, 0.525 - 0.13 * Math.cos(ph)]);
              }
              for (const sx of [-1, 1]) for (let k = 1; k <= 6; k++) {
                const u = k / 6; pts.push([sx * (0.096 - 0.024 * u), front + (0.1) * u, 0.512 + 0.026 * Math.sin(u * Math.PI * 0.6)]);
              }
              return (
                <>
                  {pts.map((p, i) => <Prim key={`ch${i}`} kind="sphere" color={look.chain} pos={p} scale={0.0065} args={{ seg: 8 }} outline={false} shadow={false} />)}
                  {look.chainCross && (
                    <>
                      <Prim kind="box" color={look.chain} pos={[0, front - 0.004, 0.366]} scale={[0.006, 0.004, 0.022]} outline={0.002} />
                      <Prim kind="box" color={look.chain} pos={[0, front - 0.004, 0.372]} scale={[0.015, 0.004, 0.006]} outline={0.002} />
                    </>
                  )}
                </>
              );
            })()}
            {look.hairStyle === 'hijab' && (
              <>
                {/* khimar: soft cape over the shoulders + rounded front panel to mid-chest + back panel (replaces the old neck cone that poked through the shirt) */}
                <Prim kind="sphere" mat={m.hair} pos={[0, 0.0, 0.465]} scale={[0.27, 0.16, 0.115]} args={{ seg: 32 }} outline={0.007} />
                <Prim kind="sphere" mat={m.hair} pos={[0, -0.118, 0.39]} scale={[0.175, 0.04, 0.13]} args={{ seg: 32 }} outline={0.006} />
                <Prim kind="sphere" mat={m.hair} pos={[0, 0.118, 0.39]} scale={[0.185, 0.04, 0.13]} args={{ seg: 32 }} outline={0.006} />
                {look.necklace && (
                  <>
                    {/* SW16: gold chain (lower half-torus) lying on the khimar front + small pendant */}
                    <Prim kind="torus" color={look.necklace} pos={[0, -0.172, 0.47]} scale={[0.085, 0.09, 0.05]} rot={[-Math.PI / 2, 0, 0]} args={{ tube: 0.06, seg: 28, arc: Math.PI }} outline={false} />
                    <Prim kind="sphere" color={look.necklace} pos={[0, -0.175, 0.372]} scale={[0.017, 0.008, 0.021]} outline={0.002} />
                  </>
                )}
              </>
            )}
            {look.kurta && (
              <>
                {/* EP022 kurta: long shirt skirt below the waist + button placket */}
                <Prim kind="box" color={m.top} pos={[0, 0.0, -0.11]} scale={[0.215, 0.128, 0.14]} args={{ round: 0.06 }} />
                <Prim kind="box" color={m.topDark} pos={[0, -0.121, 0.36]} scale={[0.014, 0.005, 0.11]} outline={false} />
              </>
            )}
            {(look.sari || (look as any).sash) && (
              /* EP022 sari pallu: diagonal drape across the chest from the right hip over the left shoulder (st02: same drape = graduation sash `sash`) */
              <>
                <Prim kind="box" color={look.sari ?? (look as any).sash} pos={[0.02, -0.124, 0.26]} scale={[0.075, 0.012, 0.31]} rot={[0, -0.55, 0]} outline={0.005} />
                <Prim kind="box" color={look.sari ?? (look as any).sash} pos={[0.12, 0.03, 0.4]} scale={[0.07, 0.13, 0.05]} rot={[0, -0.3, 0]} outline={0.005} />
              </>
            )}
            {look.patch && (
              <group position={[-0.1, -0.123, 0.38]} rotation={[Math.PI / 2, 0, 0]}>
                <Prim kind="cyl" color={PAL.yellow} scale={[0.032, 0.032, 0.006]} args={{ seg: 20 }} outline={0.003} />
                <Prim kind="cyl" color={PAL.blue} pos={[0, 0, 0.004]} scale={[0.018, 0.018, 0.004]} args={{ seg: 20 }} outline={false} />
              </group>
            )}
            {look.outfit === 'suit' && (
              <>
                {/* chest control unit, belt, backpack (life support) */}
                <Prim kind="box" color="#D9DEE6" pos={[0.02, -0.13, 0.27]} scale={[0.09, 0.03, 0.06]} args={{ round: 0.015 }} outline={0.005} />
                {[[-0.02, '#FF5A5F'], [0.02, '#5BE59B'], [0.06, PAL.yellow]].map(([x, c], i) => <Prim key={i} kind="sphere" color={c as string} pos={[x as number, -0.162, 0.28]} scale={0.009} outline={false} />)}
                <Prim kind="box" color="#C9D3E0" pos={[0, 0, 0.07]} scale={[0.215, 0.125, 0.025]} outline={0.004} />
                <Prim kind="box" color="#E4E9F0" pos={[0, 0.17, 0.3]} scale={[0.2, 0.08, 0.26]} args={{ round: 0.04 }} />
                <Prim kind="box" color="#2B3F6B" pos={[0.1, -0.124, 0.43]} scale={[0.04, 0.005, 0.022]} outline={0.003} />
              </>
            )}
            {look.outfit === 'gown' && [0, 1, 2].map((i) => <Prim key={i} kind="sphere" color={PAL.blue} pos={[-0.08 + i * 0.08, -0.121, 0.2 + 0.07 * (i % 2)]} scale={[0.013, 0.004, 0.013]} outline={false} />)}
            <N m={local.chest}>
              {look.outfit === 'hoodie' && <Prim kind="sphere" color={m.topDark} pos={[0, 0.1, 0.02]} scale={[0.17, 0.08, 0.07]} />}
              <N m={local.neck}>
                <Prim kind="cyl" mat={m.skinBody} pos={[0, 0, 0.04]} scale={[0.055, 0.055, 0.09]} outline={0.006} />
                {look.hairStyle === 'hijab' && <Prim kind="cyl" mat={m.hair} pos={[0, 0.0, 0.03]} scale={[0.085, 0.08, 0.11]} args={{ seg: 28 }} outline={0.006} />}
                {look.helmet && <Prim kind="torus" color="#C9D3E0" pos={[0, 0, 0.0]} scale={[0.16, 0.16, 0.2]} args={{ tube: 0.22, seg: 32 }} outline={0.006} />}
                <N m={local.head}>
                  {look.helmet && (
                    <>
                      <mesh position={[0, -0.01, 0.2]} scale={[0.34, 0.34, 0.36]} renderOrder={5}>
                        <sphereGeometry args={[1, 32, 24]} />
                        <meshToonMaterial color="#CFEFFF" transparent opacity={0.18} depthWrite={false} />
                      </mesh>
                      <Prim kind="box" color="#FFFFFF" pos={[-0.17, -0.27, 0.33]} scale={[0.02, 0.004, 0.09]} rot={[0, 0.5, 0]} outline={false} shadow={false} />
                    </>
                  )}
                  <group>
                    <mesh geometry={HEAD_GEO} material={m.skin} position={[0, 0, 0.21]} scale={[RX, RY, RZ]} castShadow receiveShadow />
                    <mesh geometry={HEAD_GEO} material={headOutline} position={[0, 0, 0.21]} scale={[RX, RY, RZ]} />
                    <mesh geometry={HEAD_GEO} material={m.skin} position={[0, -0.03, 0.12]} scale={[0.165, 0.15, 0.11]} castShadow receiveShadow />
                  </group>
                  {look.hairStyle !== 'hijab' && [-1, 1].map((sx) => (
                    look.shortHair ? (
                      /* BENGIS ear: solid shaded shell (slightly darker skin rim) + darker concha, set out from the hair shell */
                      <group key={sx}>
                        <Prim kind="sphere" mat={toon(look.ear ?? look.skin)} pos={[sx * 0.214, 0.01, 0.198]} scale={[0.03, 0.032, 0.052]} rot={[0, sx * 0.2, 0]} outline={0.006} />
                        <Prim kind="sphere" mat={toon(look.abs ?? '#5C3620')} pos={[sx * 0.236, 0.008, 0.196]} scale={[0.009, 0.018, 0.03]} rot={[0, sx * 0.2, 0]} outline={false} shadow={false} />
                      </group>
                    ) : (
                    <Prim key={sx} kind="sphere" mat={m.skin} pos={[sx * 0.205, 0, 0.2]} scale={[0.035, 0.025, 0.05]} outline={x > 0.5 ? false : 0.006} />
                    )
                  ))}
                  <Prim kind="sphere" mat={m.skin} pos={[0, -0.205, 0.175]} scale={[0.02, 0.022, 0.024]} outline={false} />
                  {/* blush */}
                  {[-1, 1].map((sx) => (
                    <Prim key={`b${sx}`} kind="sphere" mat={toon(look.blush ?? '#FF9AA8', { opacity: 0.55 * (1 - x) })} pos={[sx * 0.115, faceY(sx * 0.115, 0.15 + 0.012 * (f.cheek ?? 0)) + 0.002 - 0.002 * (f.cheek ?? 0), 0.15 + 0.012 * (f.cheek ?? 0)]} scale={[0.03, 0.004, 0.014 + 0.003 * (f.cheek ?? 0)]} outline={false} shadow={false} />
                  ))}
                  {/* raised cheeks push the lower lid up (facial acting) */}
                  {(f.cheek ?? 0) > 0.12 && f.eyes > 0.3 && [-1, 1].map((sx) => (
                    <Prim key={`ck${sx}`} kind="sphere" mat={m.skin} pos={[sx * 0.078 + f.eyeOff[0], faceY(sx * 0.078, 0.17) - 0.003, 0.215 - 0.046 * f.eyes - 0.024 + 0.02 * Math.min(1.2, f.cheek ?? 0)]} scale={[0.045, 0.014, 0.024]} outline={false} shadow={false} />
                  ))}
                  <Eye side={1} m={m} pose={pose} iris={look.iris} blind={look.blindEye === 1} />
                  <Eye side={-1} m={m} pose={pose} iris={look.iris} wink={look.nt2?.wink} blind={look.blindEye === -1} />
                  {[1, -1].map((sx) => {
                    const extra = (sx === 1 ? (f.skew ?? 0) * 0.024 : 0) + (f.asym ?? 0) * (sx === 1 ? 0.017 : -0.006); // crooked smirk: one raised brow
                    return (
                      <group key={`br${sx}`} position={[sx * 0.08, faceY(sx * 0.08, 0.285) - 0.004, 0.285 + f.browZ + extra]} rotation={[0, f.browRot * sx, 0]}>
                        <Prim kind="box" mat={look.brow ? toon(look.brow) : m.face} scale={[0.045, 0.008, 0.011]} outline={false} />
                      </group>
                    );
                  })}
                  <group position={[0, faceY(0, mz) - 0.004, mz]}>
                    {/* ONE mouth at a time (fix: smile arc + open oval used to render together, 0.017 apart, reading as two mouths).
                        Closed/idle = smile arc; talking = a single open mouth centred where the arc was, width follows smile, not 'open'. */}
                    {mArc > 0.02 && (
                      (f.skew ?? 0) > 0.3 ? (
                        /* crooked one-sided smirk: flat line on one side curling up on the other (quarter arc + short bar) */
                        <group position={[0.012 * (f.skew ?? 0), 0, 0.006]} scale={[1.3, 1, 1.3]}>
                          <Prim kind="box" mat={m.mouth} pos={[-0.02, 0, 0]} scale={[0.026, 0.007, 0.0065]} outline={false} shadow={false} />
                          <G pos={[0.006, 0, 0.026]} rot={[-Math.PI / 2, 0, 0]} scale={[0.026, 0.026, 0.026]}>
                            <Prim kind="torus" mat={m.mouth} args={{ arc: Math.PI / 2, tube: 0.26, seg: 8 }} outline={false} />
                          </G>
                        </group>
                      ) : (
                      <G pos={[0, 0, 0.012]} rot={[f.frown > 0.5 ? Math.PI / 2 : -Math.PI / 2, 0, 0]} scale={[0.045 * Math.max(0.6, smile) * mArc, 0.045 * smile * mArc, 0.045]}>
                        <Prim kind="torus" mat={m.mouth} args={{ arc: Math.PI, tube: 0.2, seg: 12 }} outline={false} />
                      </G>
                      )
                    )}
                    {vis && <VisMouth v={vis} mat={m.mouth} big={bigMouth ? 1.25 : 1} smile={smile} />}
                    {mOpen > 0.02 && (
                      <>
                        <Prim kind="sphere" mat={m.mouth} pos={[0, 0, 0.004 - 0.006 * mOpen]} scale={[(f.round > 0.5 ? 0.024 : 0.036 + 0.01 * Math.min(1, smile)) * (0.55 + 0.45 * mOpen) * wideM, 0.012, (0.006 + 0.026 * Math.min(1, open) * mOpen) * tallM]} outline={false} />
                        {smile > 1.2 && open > 0.5 && <Prim kind="box" color="#FFFFFF" pos={[0, -0.004, 0.004 - 0.006 * mOpen + (0.006 + 0.026 * Math.min(1, open) * mOpen) * tallM * 0.62]} scale={[0.032 * wideM, 0.006, 0.0055]} outline={false} shadow={false} />}
                        {open > 0.45 && f.round <= 0.5 && <Prim kind="sphere" mat={toon('#E8707F')} pos={[0, 0.004, -0.008 - 0.006 * Math.min(1, open)]} scale={[0.017, 0.006, 0.006 * Math.min(1, open)]} outline={false} shadow={false} />}
                      </>
                    )}
                  </group>
                  {look.nt2 && <Nt2Head n={look.nt2} neckYaw={pose.neck?.[0] ?? 0} />}
                  {look.mask && <Prim kind="sphere" color={(look as any).maskColor ?? '#CFEAF7'} pos={[0, -0.06, 0.13]} scale={[0.19, 0.16, 0.1]} outline={0.008} />}
                  {look.mustache && [-1, 1].map((sx) => (
                    <Prim key={`ms${sx}`} kind="sphere" color={look.mustache} pos={[sx * 0.035, faceY(sx * 0.035, 0.15) - 0.012, 0.15]} scale={[0.045, 0.016, 0.017]} rot={[0, sx * 0.3, 0]} outline={0.004} />
                  ))}
                  {look.glasses && [-1, 1].map((sx) => (
                    <group key={`gls${sx}`} position={[sx * 0.078, faceY(sx * 0.078, 0.215) - 0.014, 0.215]} rotation={[Math.PI / 2, 0, 0]}>
                      <Prim kind="torus" color={PAL.navy} scale={[0.034, 0.028, 0.03]} args={{ tube: 0.08, seg: 24 }} outline={false} />
                    </group>
                  ))}
                  {look.glasses && <Prim kind="box" color={PAL.navy} pos={[0, faceY(0, 0.22) - 0.016, 0.22]} scale={[0.03, 0.004, 0.005]} outline={false} />}
                  {/* sw17: bigger reading glasses (look.specs = frame colour): thick rims, bridge, temple arms back to the ears */}
                  {(look as any).specs && [-1, 1].map((sx) => (
                    <group key={`spc${sx}`} position={[sx * 0.086, faceY(sx * 0.086, 0.215) - 0.026, 0.21]} rotation={[Math.PI / 2, 0, 0]}>
                      <Prim kind="torus" color={(look as any).specs} scale={[0.056, 0.045, 0.05]} args={{ tube: 0.15, seg: 28 }} outline={false} />
                    </group>
                  ))}
                  {(look as any).specs && <Prim kind="box" color={(look as any).specs} pos={[0, faceY(0, 0.22) - 0.034, 0.222]} scale={[0.04, 0.009, 0.009]} outline={false} />}
                  {(look as any).specs && !look.headphones && [-1, 1].map((sx) => (
                    <Prim key={`spt${sx}`} kind="box" color={(look as any).specs} pos={[sx * 0.15, faceY(sx * 0.13, 0.215) + 0.05, 0.215]} scale={[0.009, 0.13, 0.009]} rot={[0, 0, -sx * 0.35]} outline={false} />
                  ))}
                  {el > 0.02 && (
                    <group>
                      <Prim kind="sphere" mat={beard} pos={[0, -0.1, 0.06]} scale={[0.17 * el, 0.12 * el, 0.13 * el]} outline={0.008} />
                      <Prim kind="cone" mat={beard} pos={[0, -0.14, -0.04]} scale={[0.1 * el, 0.07 * el, 0.16 * el]} rot={[Math.PI, 0, 0]} args={{ seg: 10 }} outline={0.008} />
                      {[-1, 1].map((sx) => (
                        <Prim key={`mu${sx}`} kind="sphere" mat={beard} pos={[sx * 0.04, faceY(sx * 0.04, 0.145) - 0.01, 0.145]} scale={[0.055 * el, 0.02 * el, 0.022 * el]} rot={[0, sx * 0.35, 0]} outline={0.005} />
                      ))}
                      {[-1, 1].map((sx) => (
                        <group key={`gl${sx}`} position={[sx * 0.078, faceY(sx * 0.078, 0.215) - 0.012, 0.215]} rotation={[Math.PI / 2, 0, 0]} scale={el}>
                          <Prim kind="torus" color="#5A4632" scale={0.05} args={{ tube: 0.12, seg: 24 }} outline={false} />
                        </group>
                      ))}
                    </group>
                  )}
                  <Hair look={look} m={m} />
                  {/* nt01: hair bun, long back hair, tears */}
                  {look.bun && <><Prim kind="sphere" mat={m.hair} pos={[0, 0.06, 0.5]} scale={[0.11, 0.105, 0.095]} outline={0.007} /><Prim kind="torus" color="#C8262E" pos={[0, 0.05, 0.435]} rot={[-0.15, 0, 0]} scale={[0.075, 0.075, 0.08]} args={{ tube: 0.22, seg: 24 }} outline={0.004} /></>}
                  {look.quiff && [[-0.13, -0.1, 0.395, -0.5], [-0.065, -0.135, 0.42, -0.25], [0.01, -0.145, 0.43, 0.05], [0.08, -0.13, 0.418, 0.3], [0.14, -0.09, 0.39, 0.55], [-0.06, -0.03, 0.45, -0.2], [0.05, -0.02, 0.455, 0.25]].map(([x, y, z, r], i) => <Prim key={`qf${i}`} kind="sphere" mat={m.hair} pos={[x, y, z]} scale={[0.05, 0.075, 0.05]} rot={[-0.55, r, 0]} outline={0.005} />)}
                  {look.fringe && [[-0.125, 0.302, 0.55], [-0.06, 0.33, 0.35], [0.015, 0.338, 0.2], [0.085, 0.325, -0.3], [0.14, 0.295, -0.6]].map(([x, z, r]) => <Prim key={`fr${x}`} kind="sphere" mat={m.hair} pos={[x, faceY(x, z) + 0.004, z]} scale={[0.052, 0.022, 0.045]} rot={[0.35, r, 0]} outline={0.005} />)}
                  {look.longHair && <><Prim kind="sphere" mat={m.hair} pos={[0, 0.155, 0.02]} scale={[0.215, 0.085, 0.31]} outline={0.008} />{[-1, 1].map((sx) => <Prim key={`lh${sx}`} kind="sphere" mat={m.hair} pos={[sx * 0.195, 0.05, 0.1]} scale={[0.05, 0.1, 0.22]} outline={0.007} />)}</>}
                  {look.wet && [-1, 1].map((sx) => <Prim key={`wt${sx}`} kind="sphere" mat={toon('#D8F0FF', { emissive: '#BFE4FF', emissiveIntensity: 0.55 })} pos={[sx * 0.08, faceY(sx * 0.08, 0.176) - 0.004, 0.176]} scale={[0.026, 0.006, 0.006]} outline={false} shadow={false} />)}
                  {look.wet && [[1, 0.128, 0.0095, 0.017], [1, 0.152, 0.005, 0.02], [-1, 0.142, 0.0075, 0.014]].map(([sx, z, a, b], i) => <Prim key={`td${i}`} kind="sphere" mat={toon('#D8F0FF', { emissive: '#BFE4FF', emissiveIntensity: 0.6 })} pos={[sx * 0.098, faceY(sx * 0.098, z) - 0.004, z]} scale={[a, 0.006, b]} outline={false} shadow={false} />)}
                  {look.earring && [-1, 1].map((sx) => (
                    <Prim key={`er${sx}`} kind="sphere" color={look.earring} pos={look.shortHair ? [sx * 0.238, -0.002, 0.156] : [sx * 0.226, -0.012, 0.162]} scale={0.011} outline={0.002} shadow={false} />
                  ))}
                  {look.snapback && (
                    /* BENGIS snapback: structured dome + band + flat brim, globe logo on the front panel, worn tilted (yaw capTilt) */
                    /* capBack: worn backwards (Rz PI): brim + globe logo panel at the back, tipped back (+x tilt) so the forehead and
                       hairline show; the rear adjuster opening (hair visible + strap) now sits above the forehead */
                    <group rotation={[0, 0, look.capTilt ?? 0]}>
                     <group rotation={[0, 0, look.capBack ? Math.PI : 0]}>
                      <group rotation={[look.capBack ? 0.2 : -0.08, 0, 0]} position={[0, look.capBack ? -0.006 : 0.01, look.capBack ? 0.302 : 0.3]}>
                        {look.capBack && (
                          <>
                            {/* adjuster opening (arch of hair showing through) + snap strap across its bottom, on the cap's rear panel (+y here) */}
                            <Prim kind="sphere" color="#2A2A31" pos={[0, 0.204, 0.058]} scale={[0.052, 0.022, 0.034]} outline={0.004} shadow={false} />
                            <Prim kind="box" color="#3C3C44" pos={[0, 0.226, 0.03]} scale={[0.06, 0.006, 0.008]} outline={0.003} shadow={false} />
                            {[-0.035, -0.012, 0.012, 0.035].map((x) => <Prim key={`snap${x}`} kind="sphere" color="#9A9EA6" pos={[x, 0.232, 0.03]} scale={0.005} outline={false} shadow={false} />)}
                          </>
                        )}
                        <mesh geometry={DOME_GEO} material={toon(look.snapback, { side: THREE.DoubleSide })} scale={[0.226, 0.222, 0.165]} castShadow receiveShadow />
                        <mesh geometry={DOME_GEO} material={outlineMat(0.008)} scale={[0.226, 0.222, 0.165]} />
                        <Prim kind="cyl" color={look.snapback} pos={[0, 0, 0.012]} scale={[0.227, 0.223, 0.03]} args={{ seg: 40 }} outline={0.006} />
                        <Prim kind="sphere" color={look.snapback} pos={[0, 0, 0.163]} scale={[0.018, 0.018, 0.01]} outline={0.003} />
                        <Prim kind="cyl" color={look.snapback} pos={[0, -0.235, 0.004]} scale={[0.15, 0.13, 0.012]} rot={[look.capBack ? 0.22 : 0.1, 0, 0]} args={{ seg: 32 }} outline={0.006} />
                        {look.capLogo && (
                          <mesh geometry={DECAL_GEO} material={texMat('globe', globeTex(), true)} position={[0, -0.207, 0.07]} rotation={[-0.56, 0, 0]} scale={[0.046, 1, 0.046]} />
                        )}
                      </group>
                     </group>
                    </group>
                  )}
                  {look.headphones && (
                    /* bg01 studio headphones: band over the crown (torus arc in the x-z plane) + padded cups on the ears */
                    <>
                      <G pos={[0, 0.0, 0.215]} rot={[Math.PI / 2, 0, 0]} scale={[0.262, 0.285, 0.262]}>
                        <Prim kind="torus" color={look.headphones} args={{ arc: Math.PI, tube: 0.07, seg: 40 }} outline={0.005} />
                      </G>
                      {[-1, 1].map((sx) => (
                        <group key={`hp${sx}`}>
                          <Prim kind="cyl" color="#4A4F5E" pos={[sx * 0.232, 0, 0.2]} rot={[0, Math.PI / 2, 0]} scale={[0.066, 0.066, 0.04]} args={{ seg: 28 }} outline={0.006} />
                          <Prim kind="cyl" color={look.headphones} pos={[sx * 0.262, 0, 0.2]} rot={[0, Math.PI / 2, 0]} scale={[0.058, 0.058, 0.035]} args={{ seg: 28 }} outline={0.006} />
                          <Prim kind="cyl" color="#E0B23A" pos={[sx * 0.281, 0, 0.2]} rot={[0, Math.PI / 2, 0]} scale={[0.026, 0.026, 0.004]} args={{ seg: 24 }} outline={false} />
                        </group>
                      ))}
                    </>
                  )}
                  {look.turban && (
                    /* EP022 headcloth (pagri/gamcha): wrapped band + flattened crown */
                    <>
                      <Prim kind="torus" color={look.turban} pos={[0, 0.01, 0.31]} scale={[0.225, 0.225, 0.24]} args={{ tube: 0.13, seg: 28 }} outline={0.007} />
                      <Prim kind="sphere" color={look.turban} pos={[0, 0.02, 0.35]} scale={[0.215, 0.21, 0.12]} outline={0.007} />
                      <Prim kind="torus" color={look.turban} pos={[0.02, 0.0, 0.37]} scale={[0.19, 0.19, 0.2]} rot={[0.25, 0.15, 0]} args={{ tube: 0.1, seg: 24 }} outline={0.005} />
                    </>
                  )}
                  {look.bindi && <Prim kind="sphere" color={look.bindi} pos={[0, faceY(0, 0.3) - 0.004, 0.3]} scale={[0.012, 0.005, 0.012]} outline={false} shadow={false} />}
                  <N m={local.headC}>
                    {brainGeo && (
                      <group position={[0, 0.01, 0.025]} scale={0.29}>
                        <Brain geo={brainGeo} glow={pose.brainGlow} color={pose.brainColor} outline={x > 0.3} />
                      </group>
                    )}
                  </N>
                </N>
              </N>
              {(['L', 'R'] as const).map((side) => {
                const sx = side === 'L' ? 1 : -1;
                const forearmMat = look.outfit === 'hoodie' ? topMat : m.skinBody;
                return (
                  <N key={side} m={local[`sh${side}`]}>
                    <Prim kind="sphere" mat={topMat} pos={[0, 0, -0.02]} scale={0.075} outline={0.008} />
                    {look.outfit === 'gown' ? (
                      <>
                        <Prim kind="cyl" mat={topMat} pos={[0, 0, -0.08]} scale={[0.066, 0.066, 0.16]} />
                        <Prim kind="cyl" mat={m.skinBody} pos={[0, 0, -0.2]} scale={[0.048, 0.048, 0.15]} />
                      </>
                    ) : (
                      <Prim kind="cyl" mat={topMat} pos={[0, 0, -0.14]} scale={[0.058, 0.058, 0.29]} args={{ r2: 0.9 }} />
                    )}
                    {jkArm && <><Prim kind="sphere" mat={jkArm} pos={[0, 0, -0.012]} scale={0.09} outline={0.007} /><Prim kind="cyl" mat={jkArm} pos={[0, 0, -0.145]} scale={[0.076, 0.076, 0.29]} args={{ r2: 1.06, seg: 24 }} outline={0.007} />{look.jacketStripe && <Prim kind="cyl" color={look.jacketStripe} pos={[0, 0, -0.17]} scale={[0.0795, 0.0795, 0.035]} args={{ seg: 24 }} outline={false} />}</>}
                    {look.tee && <Prim kind="cyl" color={look.tee} pos={[0, 0, -0.1]} scale={[0.084, 0.084, 0.21]} args={{ r2: 0.92, seg: 24 }} outline={0.007} />}
                    {look.robe && (
                      <>
                        {/* BENGIS robe sleeve (upper arm) + shoulder puff blending into the robe shoulder */}
                        <Prim kind="sphere" color={look.robe} pos={[0, 0, -0.01]} scale={0.092} outline={0.007} />
                        <Prim kind="cyl" color={look.robe} pos={[0, 0, -0.15]} scale={[0.088, 0.088, 0.3]} args={{ r2: 0.95, seg: 24 }} outline={0.007} />
                        {look.robePatches && side === 'L' && (
                          /* flag + 'TIMUR' patch on the outer face of the upper-left sleeve */
                          <>
                            {[1, -1].map((q) => <mesh key={`flag${q}`} geometry={DECAL_GEO} material={texMat('flagpatch', flagTex())} position={[q * 0.093, 0, -0.1]} rotation={[0, 0, q * Math.PI / 2]} scale={[0.042, 1, 0.036]} />)}
                          </>
                        )}
                      </>
                    )}
                    <N m={local[`el${side}`]}>
                      <Prim kind="sphere" mat={forearmMat} scale={0.052} outline={0.006} />
                      <Prim kind="cyl" mat={forearmMat} pos={[0, 0, -0.11]} scale={[0.05, 0.05, 0.23]} args={{ r2: 0.85 }} />
                      {jkArm && <><Prim kind="sphere" mat={jkArm} scale={0.074} outline={0.006} /><Prim kind="cyl" mat={jkArm} pos={[0, 0, -0.1]} scale={[0.066, 0.066, 0.2]} args={{ r2: 1.08, seg: 24 }} outline={0.007} /><Prim kind="cyl" color={look.jacketDark ?? '#333'} pos={[0, 0, -0.205]} scale={[0.064, 0.064, 0.035]} args={{ seg: 24 }} outline={0.005} /></>}
                      {look.outfit === 'hoodie' && <Prim kind="cyl" color={m.topDark} pos={[0, 0, -0.215]} scale={[0.048, 0.048, 0.03]} outline={0.005} />}
                      {/* BENGIS: white hand wraps showing above the glove cuff; white wristband on the right wrist */}
                      {look.robe && (
                        <>
                          {/* BENGIS robe forearm sleeve + wide red cuff with white piping (covers the wraps; glove cuff tucks inside) */}
                          <Prim kind="sphere" color={look.robe} pos={[0, 0, 0]} scale={0.084} outline={0.006} />
                          <Prim kind="cyl" color={look.robe} pos={[0, 0, -0.05]} scale={[0.082, 0.082, 0.1]} args={{ r2: 0.97, seg: 24 }} outline={0.006} />
                          <Prim kind="cyl" color={look.robeCuff ?? '#C8161E'} pos={[0, 0, -0.135]} scale={[0.096, 0.096, 0.075]} args={{ r2: 0.97, seg: 24 }} outline={0.006} />
                          {[-0.099, -0.171].map((z) => <Prim key={`pip${z}`} kind="cyl" color="#F4F4F0" pos={[0, 0, z]} scale={[0.0935, 0.0935, 0.008]} args={{ seg: 24 }} outline={false} />)}
                        </>
                      )}
                      {look.gloves && look.wraps && !look.robe && <Prim kind="cyl" color={look.wraps} pos={[0, 0, -0.165]} scale={[0.053, 0.053, 0.085]} args={{ seg: 24 }} outline={0.005} />}
                      {look.gloves && look.wraps && !look.robe && [-0.145, -0.185].map((z) => <Prim key={`wr${z}`} kind="cyl" color="#D9D9D2" pos={[0, 0, z]} scale={[0.0545, 0.0545, 0.006]} args={{ seg: 24 }} outline={false} />)}
                      {look.wristR && side === 'R' && <Prim kind="cyl" color={look.wristR} pos={[0, 0, -0.215]} scale={[0.056, 0.056, 0.05]} args={{ seg: 24 }} outline={0.005} />}
                      <group position={[0, 0, -L2]}>
                        {look.gloves ? (
                          <>
                            {/* BENGIS boxing glove: padded fist + thumb + short cuff band */}
                            <Prim kind="sphere" color={look.gloves} pos={[0, -0.006, -0.012]} scale={[0.085, 0.078, 0.1]} outline={0.008} />
                            <Prim kind="sphere" color={look.gloves} pos={[-sx * 0.058, -0.04, 0.012]} scale={[0.03, 0.032, 0.05]} rot={[0, -sx * 0.3, 0]} outline={0.006} />
                            <Prim kind="cyl" color={look.gloves} pos={[0, 0, 0.075]} scale={[0.07, 0.07, 0.05]} args={{ seg: 24 }} outline={0.006} />
                            <Prim kind="cyl" color="#F4F4F0" pos={[0, 0, 0.075]} scale={[0.0715, 0.0715, 0.012]} args={{ seg: 24 }} outline={false} />
                          </>
                        ) : (
                          <>
                            <Prim kind="sphere" mat={m.skinBody} scale={[0.064, 0.052, 0.068]} outline={0.008} />
                            <Prim kind="sphere" mat={m.skinBody} pos={[-sx * 0.03, -0.035, 0]} scale={[0.018, 0.018, 0.032]} outline={0.005} />
                          </>
                        )}
                        {look.mic && side === 'R' && (
                          <>
                            {/* BENGIS hand mic: handle along the forearm axis through the fist, grille ball beyond it (toward the mouth) */}
                            <Prim kind="cyl" color="#26262B" pos={[0, 0, -0.07]} scale={[0.017, 0.017, 0.16]} args={{ r2: 1.25, seg: 16 }} outline={0.004} />
                            <Prim kind="cyl" color="#8A8E96" pos={[0, 0, -0.152]} scale={[0.024, 0.024, 0.018]} args={{ seg: 16 }} outline={0.003} />
                            <Prim kind="sphere" color="#B9BDC6" pos={[0, 0, -0.185]} scale={0.036} args={{ seg: 18 }} outline={0.005} />
                          </>
                        )}
                        {!look.gloves && pose.arms[side].finger > 0.05 && (
                          <Prim kind="cyl" mat={m.skinBody} pos={[0, 0, -0.085]} scale={[0.015 * pose.arms[side].finger, 0.015 * pose.arms[side].finger, 0.075 * pose.arms[side].finger]} outline={0.004} />
                        )}
                      </group>
                    </N>
                  </N>
                );
              })}
            </N>
          </N>
        </N>
        {(['L', 'R'] as const).map((side) => (
          <N key={side} m={local[`hip${side}`]}>
            <Prim kind="cyl" mat={legsMat} pos={[0, 0, -0.18]} scale={[0.08, 0.08, 0.38]} args={{ r2: 0.85 }} />
            {look.shorts && (
              /* BENGIS wide Muay Thai short leg (flared hem, thin gold hem stripe) */
              <>
                <Prim kind="cyl" color={look.shorts} pos={[0, 0, -0.125]} scale={[0.128, 0.122, 0.24]} args={{ r2: 0.78, seg: 28 }} outline={0.007} />
                <Prim kind="cyl" color={look.shortsBand ?? '#E0B23A'} pos={[0, 0, -0.232]} scale={[0.1295, 0.1235, 0.014]} args={{ r2: 0.99, seg: 28 }} outline={false} />
              </>
            )}
            <N m={local[`knee${side}`]}>
              <Prim kind="sphere" mat={legsMat} scale={0.068} outline={0.006} />
              {look.nt2?.santa && <Nt2Boot />}
              <Prim kind="cyl" mat={legsMat} pos={[0, 0, -0.16]} scale={[0.066, 0.066, 0.34]} args={{ r2: 0.9 }} />
              <N m={local[`ankle${side}`]}>
                {look.outfit === 'gown' && <Prim kind="cyl" mat={m.skinBody} pos={[0, 0, 0.02]} scale={[0.05, 0.05, 0.06]} />}
                {look.barefoot ? (
                  /* EP022 bare feet / thin sandal */
                  <>
                    <Prim kind="box" mat={m.skinBody} pos={[0, -0.04, -0.02]} scale={[0.05, 0.11, 0.035]} args={{ round: 0.03 }} outline={0.005} />
                    <Prim kind="box" color="#5A3A24" pos={[0, -0.04, -0.058]} scale={[0.056, 0.118, 0.008]} args={{ round: 0.006 }} outline={0.003} />
                  </>
                ) : (
                  <>
                    <Prim kind="box" color={look.shoe ?? '#F4F6FA'} pos={[0, -0.045, -0.015]} scale={[0.066, 0.13, 0.05]} args={{ round: 0.04 }} />
                    <Prim kind="box" color={look.sole ?? PAL.yellow} pos={[0, -0.045, -0.055]} scale={[0.069, 0.133, 0.014]} args={{ round: 0.01 }} outline={0.005} />
                  </>
                )}
              </N>
            </N>
          </N>
        ))}
        {(look as any).sarungShort && (() => {
          /* ST04 short checked sarung: wrapped cylinder from the waist down to (0.78 - len) above the floor, check lines (rings + vertical bars flush with the surface) and a lighter waistband */
          const len: number = (look as any).sarungLen ?? 0.36, top = 0.07, zc = top - len / 2;
          const dark: string = (look as any).sarungDark ?? '#3A2410', light: string = (look as any).sarungLight ?? '#D9C08A';
          const rx = 0.235, ry = 0.19;
          const bars = Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2);
          const rings = [0.1, 0.4, 0.7, 1.0].map((u) => top - 0.08 - u * (len - 0.1));
          return (
            <>
              <Prim kind="cyl" color={(look as any).sarungShort} pos={[0, 0, zc]} scale={[rx, ry, len]} args={{ r2: 1, seg: 32 }} />
              <Prim kind="cyl" color={light} pos={[0, 0, top - 0.025]} scale={[rx * 1.006, ry * 1.006, 0.05]} args={{ r2: 1, seg: 32 }} outline={false} />
              {rings.map((z, k) => (
                <Prim key={'r' + k} kind="cyl" color={dark} pos={[0, 0, z]} scale={[rx * 1.008, ry * 1.008, 0.026]} args={{ r2: 1, seg: 32 }} outline={false} />
              ))}
              {bars.map((a, k) => (
                <Prim key={'b' + k} kind="box" color={k % 2 ? dark : light} pos={[Math.cos(a) * rx * 1.003, Math.sin(a) * ry * 1.003, zc - 0.045]} rot={[0, 0, a + Math.PI / 2]} scale={[0.016, 0.004, (len - 0.1) / 2]} args={{ round: 0.02 }} outline={false} shadow={false} />
              ))}
            </>
          );
        })()}
        {look.sari && (
          /* EP022 sari skirt: ankle-length flared cone over the legs */
          <Prim kind="cone" color={look.sari} pos={[0, 0, -0.33]} scale={[0.24, 0.2, 0.8]} args={{ seg: 24 }} />
        )}
      </N>
    </N>
  );
};

const HEAD_GEO = new THREE.SphereGeometry(1, 36, 24);
export const HIPS_DEFAULT = HIP_Z;
export type { V3 };
