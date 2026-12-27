import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT } from '../theme';
import { AnchorTrack } from '../types';
import { clamp, pop } from '../utils/anim';
import { rng } from '../three/math';

export type Fx = {
  at: number;
  until: number;
  type: 'speedlines' | 'shock' | 'sweat' | 'sparkle' | 'question' | 'burst' | 'flash' | 'tears' | 'thought' | 'stamp' | 'vignette' | 'rain' | 'notes' | 'diary' | 'gas' | 'bank' | 'chat' | 'card' | 'timer' | 'call' | 'siren' | 'blackout' | 'memory' | 'title' | 'vcall' | 'calc' | 'wa' | 'letter' | 'product' | 'crack' | 'statcards' | 'rec' | 'capt' | 'pill';
  start?: number;
  rate?: number;
  title?: string;
  rows?: Array<[string, string, string?]>;
  messages?: Array<{ from: string; text: string; color?: string }>;
  driftX?: number;
  driftY?: number;
  size?: number;
  lines?: string[];
  step?: number;
  count?: number;
  opacity?: number;
  anchor?: string;
  x?: number; // 0..1 when no anchor
  y?: number;
  text?: string;
  color?: string;
  dx?: number;
  dy?: number;
  pip?: string;
  slip?: number;
  // sw14 'calc': animated salary breakdown card (times = local frames since `at` for each row; balance = saldo after each row)
  sub?: string;
  times?: number[];
  icons?: string[];
  balance?: number[];
  chips?: string[];
  chipsAt?: number;
  emph?: boolean;
  // st01 'wa': polished WhatsApp personal chat (frames are scene-local, NOT cue-resolved: t / hl / scroll / typing / zoom)
  msgs?: WaMsg[];
  h?: number;
  scroll?: Array<[number, number]>;
  typing?: { text: string; t0: number; t1: number; send?: number };
  zoom?: Array<[number, number]>;
  origin?: [number, number];
  hold?: boolean;
};
export type WaMsg = { side: 'in' | 'out' | 'chip' | 'unread'; text: string; time?: string; tick?: 0 | 1 | 2 | 3; t?: number; hl?: [number, number]; blueAt?: number };
const kf = (f: number, ks: Array<[number, number]> | undefined, d: number) => {
  if (!ks || !ks.length) return d;
  if (f <= ks[0][0]) return ks[0][1];
  for (let k = 1; k < ks.length; k++) {
    if (f <= ks[k][0]) {
      const a = ks[k - 1], b = ks[k];
      const u = (f - a[0]) / Math.max(1, b[0] - a[0]);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      return a[1] + (b[1] - a[1]) * e;
    }
  }
  return ks[ks.length - 1][1];
};
const Ticks: React.FC<{ n: number; size?: number }> = ({ n, size = 30 }) => {
  if (!n) return null;
  const col = n === 3 ? '#53BDEB' : '#8696A0';
  return (
    <svg viewBox="0 0 18 12" width={size * 1.5} height={size} style={{ marginLeft: 6, flexShrink: 0 }}>
      {n >= 2 && <path d="M5.2 6.6l3 3.1L16.4 1.6" fill="none" stroke={col} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />}
      <path d={n >= 2 ? 'M1.2 6.6l3 3.1L12.4 1.6' : 'M3.6 6.4l3.2 3.3L15 1.6'} fill="none" stroke={col} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
const WaAvatar: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 40 40" width={size} height={size} style={{ borderRadius: 999, flexShrink: 0, background: '#CFD8DC' }}>
    <path d="M6 40c1-8 7-11 14-11s13 3 14 11z" fill="#2F5D46" />
    <path d="M16 29l4 5 4-5" fill="#E9E2D2" />
    <circle cx="20" cy="18" r="8.5" fill="#B07A55" />
    <path d="M11.6 16.5c0-6 4-8.6 8.4-8.6s8.4 2.6 8.4 8.6c-1.6-3.2-4.4-4.2-8.4-4.2s-6.8 1-8.4 4.2z" fill="#D9D9D9" />
    <path d="M16 21.6c1.4-.9 2.6-.9 4-.2 1.4-.7 2.6-.7 4 .2-1.3 1-2.6 1.1-4 .4-1.4.7-2.7.6-4-.4z" fill="#E6E6E6" />
    <circle cx="17" cy="18" r="0.9" fill="#2A1C14" /><circle cx="23" cy="18" r="0.9" fill="#2A1C14" />
  </svg>
);

const CALC_ICONS: Record<string, string> = {
  wallet: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a2 2 0 0 1-2-2V7zm0 0l12-4v4M16 13.5h2',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  grad: 'M2 9l10-5 10 5-10 5L2 9zm4 2.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M21 9v6',
  pill: 'M8.5 3.5a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7-7l5-5zM6 11l7 7',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  home: 'M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-5h4v5',
  car: 'M3 15l2-5c.4-1 1.2-1.5 2.2-1.5h9.6c1 0 1.8.5 2.2 1.5l2 5v3H3v-3zM3 15h18M7 18v1.5M17 18v1.5M6.5 13h.5M17 13h.5',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2',
  hand: 'M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V10m0-4a1.5 1.5 0 0 1 3 0v5m0-2a1.5 1.5 0 0 1 3 0v4c0 4-3 7-7 7s-6-2-7.5-5L3 11.5a1.5 1.5 0 0 1 2.5-1.5L7 12',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9c0-3.5 3-6 7-6s7 2.5 7 6',
  down: 'M12 4v14M6 12l6 6 6-6',
  check: 'M4 12.5l5 5L20 6.5',
};
const fmtRp = (n: number) => (n < 0 ? '−' : '') + 'Rp' + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const easeOut = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const mixHex = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16)), pb = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16));
  return '#' + pa.map((v, k) => Math.round(v + (pb[k] - v) * t).toString(16).padStart(2, '0')).join('');
};
const balColor = (r: number) => (r <= 0 ? '#E5484D' : r < 0.15 ? mixHex('#E5484D', '#E8962A', r / 0.15) : r < 0.5 ? mixHex('#E8962A', '#1E9E5A', (r - 0.15) / 0.35) : '#1E9E5A');
const CalcIcon: React.FC<{ name: string; bg: string; size?: number }> = ({ name, bg, size = 56 }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.32, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.12)' }}>
    <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={CALC_ICONS[name] ?? CALC_ICONS.wallet} /></svg>
  </div>
);

/** Anime / manga style 2D accents layered over the toon 3D render. */
export const FxLayer: React.FC<{ fx: Fx[]; anchors: Record<string, AnchorTrack> }> = ({ fx, anchors }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fx.map((e, i) => {
        if (frame < e.at || frame >= e.until) return null;
        const local = frame - e.at;
        const life = e.until - e.at;
        const out = interpolate(frame, [e.until - 5, e.until], [1, 0], clamp);
        let x = (e.x ?? 0.5) * width;
        let y = (e.y ?? 0.45) * height;
        if (e.anchor) {
          const p = anchors[e.anchor]?.[Math.min((anchors[e.anchor]?.length ?? 1) - 1, frame)];
          if (p) {
            x = p[0] * width;
            y = p[1] * height;
          }
        }
        x += e.dx ?? 0;
        y += e.dy ?? 0;
        const s = pop(frame, e.at, fps, 9);
        switch (e.type) {
          case 'speedlines': {
            const r = rng(e.at * 31 + Math.floor(local / 2));
            const lines = Array.from({ length: 46 }, (_, k) => {
              const a = (k / 46) * Math.PI * 2 + r() * 0.08;
              const r0 = 380 + r() * 260;
              const r1 = 1500;
              const w = 4 + r() * 10;
              const cx = width / 2, cy = height * 0.45;
              const p1 = [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0];
              const p2 = [cx + Math.cos(a + w / 900) * r1, cy + Math.sin(a + w / 900) * r1];
              const p3 = [cx + Math.cos(a - w / 900) * r1, cy + Math.sin(a - w / 900) * r1];
              return <polygon key={k} points={`${p1.join(',')} ${p2.join(',')} ${p3.join(',')}`} fill={e.color ?? COLORS.white} />;
            });
            return (
              <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: 0.55 * out * Math.min(1, local / 3) }}>
                {lines}
              </svg>
            );
          }
          case 'shock':
          case 'question': {
            const txt = e.text ?? (e.type === 'shock' ? '!' : '?');
            const wob = Math.sin(local / 2.5) * 6;
            return (
              <div key={i} style={{ position: 'absolute', left: x - 60, top: y - 140, width: 120, textAlign: 'center', transform: `scale(${s}) rotate(${wob - 8}deg)`, opacity: out, fontFamily: FONT, fontWeight: 900, fontSize: 150, color: e.color ?? COLORS.yellow, WebkitTextStroke: `10px ${COLORS.navy}`, paintOrder: 'stroke fill', lineHeight: 1 }}>
                {txt}
              </div>
            );
          }
          case 'sweat': {
            const fall = interpolate(local, [0, life], [0, 70], clamp);
            return (
              <svg key={i} width={80} height={110} viewBox="0 0 80 110" style={{ position: 'absolute', left: x, top: y + fall, opacity: out, transform: `scale(${s})` }}>
                <path d="M40,6 C52,34 70,54 70,72 A30,30 0 0 1 10,72 C10,54 28,34 40,6 Z" fill="#9ED6FF" stroke={COLORS.navy} strokeWidth={6} />
                <ellipse cx={30} cy={70} rx={6} ry={10} fill="#FFFFFF" />
              </svg>
            );
          }
          case 'sparkle': {
            const r = rng(e.at * 17 + i);
            return (
              <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: out }}>
                {Array.from({ length: 7 }, (_, k) => {
                  const a = r() * Math.PI * 2;
                  const d = 90 + r() * 170;
                  const px = x + Math.cos(a) * d;
                  const py = y + Math.sin(a) * d;
                  const tw = Math.max(0, Math.sin((local + k * 5) / 4));
                  const sz = (18 + r() * 22) * tw * s;
                  return <path key={k} d={`M${px},${py - sz} L${px + sz * 0.28},${py - sz * 0.28} L${px + sz},${py} L${px + sz * 0.28},${py + sz * 0.28} L${px},${py + sz} L${px - sz * 0.28},${py + sz * 0.28} L${px - sz},${py} L${px - sz * 0.28},${py - sz * 0.28} Z`} fill={e.color ?? COLORS.yellow} stroke={COLORS.navy} strokeWidth={4} />;
                })}
              </svg>
            );
          }
          case 'burst': {
            const pts = Array.from({ length: 24 }, (_, k) => {
              const a = (k / 24) * Math.PI * 2;
              const rr = k % 2 ? 120 : 190;
              return `${Math.cos(a) * rr},${Math.sin(a) * rr}`;
            }).join(' ');
            return (
              <div key={i} style={{ position: 'absolute', left: x - 200, top: y - 200, width: 400, height: 400, transform: `scale(${s}) rotate(${-6 + local * 0.4}deg)`, opacity: out }}>
                <svg viewBox="-200 -200 400 400" width={400} height={400} style={{ position: 'absolute', inset: 0 }}>
                  <polygon points={pts} fill={e.color ?? COLORS.yellow} stroke={COLORS.navy} strokeWidth={10} strokeLinejoin="round" />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 64, color: COLORS.navy, transform: 'rotate(-8deg)' }}>{e.text ?? 'AH!'}</div>
              </div>
            );
          }
          case 'tears': {
            // emoji-style waterfall tears from both eyes (anchor = head)
            const sp = e.dx ?? 46;
            return (
              <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: out }}>
                {[-1, 1].map((sd) => {
                  const ex = x + sd * sp;
                  const ey = y - 10;
                  const len = Math.min(1, local / 6) * 260;
                  const wob = Math.sin(local / 2 + sd) * 6;
                  return (
                    <g key={sd}>
                      <path d={`M${ex - 14},${ey} Q${ex + sd * 40 + wob},${ey + len * 0.4} ${ex + sd * 70},${ey + len} L${ex + sd * 100},${ey + len} Q${ex + sd * 60 + wob},${ey + len * 0.4} ${ex + 14},${ey} Z`} fill="#7FC8FF" stroke={COLORS.navy} strokeWidth={6} strokeLinejoin="round" />
                      {[0, 1, 2].map((k) => {
                        const t = ((local + k * 4) % 12) / 12;
                        return <circle key={k} cx={ex + sd * (85 + 40 * t)} cy={ey + len + 10 - 30 * Math.sin(t * Math.PI)} r={9 * (1 - t) + 3} fill="#7FC8FF" stroke={COLORS.navy} strokeWidth={4} />;
                      })}
                    </g>
                  );
                })}
              </svg>
            );
          }
          case 'thought': {
            return (
              <div key={i} style={{ position: 'absolute', left: x - 230, top: y - 300, width: 460, transform: `scale(${s})`, transformOrigin: '30% 100%', opacity: out }}>
                <svg viewBox="0 0 460 300" width={460} height={300} style={{ position: 'absolute', inset: 0 }}>
                  <path d="M80,190 C20,190 20,110 80,110 C70,40 170,30 190,70 C220,10 330,20 330,80 C420,70 440,170 370,190 C380,240 290,260 260,220 C230,260 120,250 120,210 C100,215 85,205 80,190 Z" fill="#FFFFFF" stroke={COLORS.navy} strokeWidth={8} />
                  <circle cx={110} cy={250} r={18} fill="#FFFFFF" stroke={COLORS.navy} strokeWidth={6} />
                  <circle cx={80} cy={285} r={10} fill="#FFFFFF" stroke={COLORS.navy} strokeWidth={5} />
                </svg>
                <div style={{ position: 'absolute', left: 60, top: 70, width: 340, height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 44, lineHeight: 1.05, color: COLORS.navy }}>{e.text ?? '...'}</div>
              </div>
            );
          }
          case 'stamp': {
            // big comic word slammed onto the screen
            const sc = 2.2 - 1.2 * s;
            return (
              <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: y - 90, display: 'flex', justifyContent: 'center', opacity: out * Math.min(1, s * 2) }}>
                <div style={{ transform: `scale(${sc}) rotate(${-6 + (1 - s) * -10}deg)`, fontFamily: FONT, fontWeight: 900, fontSize: Math.min(130, Math.round(1100 / Math.max(1, (e.text ?? '').length))), color: e.color ?? COLORS.yellow, WebkitTextStroke: `14px ${COLORS.navy}`, paintOrder: 'stroke fill', textShadow: `0 12px 0 ${COLORS.navy}`, letterSpacing: 2, whiteSpace: 'nowrap' }}>{e.text}</div>
              </div>
            );
          }
          case 'bank': {
            // mobile-banking style breakdown: rows slide in one by one
            const rows = e.rows ?? [];
            const step = e.step ?? 14;
            const enter = Math.min(1, local / 8);
            return (
              <div key={i} style={{ position: 'absolute', left: 170, right: 170, top: (e.y ?? 0.16) * height, opacity: out * enter, transform: `translateY(${(1 - enter) * 50}px)`, fontFamily: FONT }}>
                <div style={{ background: '#FFFFFF', borderRadius: 40, border: `8px solid ${COLORS.navy}`, overflow: 'hidden', boxShadow: '0 16px 0 rgba(16,27,50,0.45)' }}>
                  <div style={{ background: '#1E5AA8', color: '#FFFFFF', padding: '22px 30px', fontWeight: 900, fontSize: 34, letterSpacing: 1 }}>{e.title ?? 'm-Banking'}</div>
                  <div style={{ padding: '14px 30px 22px' }}>
                    {rows.map(([label, amt, col], k) => {
                      const a = Math.max(0, Math.min(1, (local - 6 - k * step) / 6));
                      if (a <= 0) return null;
                      const last = k === rows.length - 1;
                      return (
                        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: last ? '16px 0 4px' : '10px 0', borderTop: last ? `4px dashed ${COLORS.navy}33` : 'none', opacity: a, transform: `translateX(${(1 - a) * 40}px)` }}>
                          <span style={{ fontSize: last ? 36 : 31, fontWeight: last ? 900 : 700, color: COLORS.navy }}>{label}</span>
                          <span style={{ fontSize: last ? 46 : 33, fontWeight: 900, color: col ?? (amt.startsWith('-') ? '#E5484D' : '#1E9E5A') }}>{amt}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }
          case 'chat': {
            // family group chat: bubbles pop in one by one
            const msgs = e.messages ?? [];
            const step = e.step ?? 24;
            const enter = Math.min(1, local / 8);
            return (
              <div key={i} style={{ position: 'absolute', left: 140, right: 140, top: (e.y ?? 0.15) * height, opacity: out * enter, transform: `translateY(${(1 - enter) * 50}px)`, fontFamily: FONT }}>
                <div style={{ background: '#EFE7DD', borderRadius: 40, border: `8px solid ${COLORS.navy}`, overflow: 'hidden', boxShadow: '0 16px 0 rgba(16,27,50,0.45)' }}>
                  <div style={{ background: '#128C7E', color: '#FFFFFF', padding: '20px 30px', fontWeight: 900, fontSize: 32 }}>{e.title ?? 'Keluarga Besar'}</div>
                  <div style={{ padding: '18px 22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {msgs.map((m, k) => {
                      const a = Math.max(0, Math.min(1, (local - 6 - k * step) / 5));
                      if (a <= 0) return null;
                      return (
                        <div key={k} style={{ alignSelf: 'flex-start', maxWidth: '88%', background: '#FFFFFF', borderRadius: 22, padding: '12px 20px', boxShadow: '0 3px 0 rgba(0,0,0,0.12)', transform: `scale(${0.85 + 0.15 * a})`, transformOrigin: 'left top', opacity: a }}>
                          <div style={{ fontSize: 24, fontWeight: 900, color: m.color ?? '#C2185B' }}>{m.from}</div>
                          <div style={{ fontSize: 32, fontWeight: 700, color: '#1B1E2B', lineHeight: 1.25 }}>{m.text}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }
          case 'timer': {
            // "since your heart stopped" clock: starts at e.start seconds, runs e.rate x real time
            const sec = Math.max(0, (e.start ?? 0) + (local / fps) * (e.rate ?? 1));
            const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60);
            const red = e.color === 'red';
            const blink = red ? 0.55 + 0.45 * Math.abs(Math.sin(local / 6)) : 1;
            return (
              <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.09) * height, display: 'flex', justifyContent: 'center', opacity: out, fontFamily: FONT }}>
                <div style={{ background: 'rgba(10,14,24,0.82)', borderRadius: 26, padding: '14px 36px 18px', textAlign: 'center', border: `3px solid ${red ? '#FF5A5F' : 'rgba(255,255,255,0.25)'}` }}>
                  <div style={{ color: '#C9D3E0', fontWeight: 800, fontSize: 26, letterSpacing: 3 }}>{e.text ?? 'SEJAK JANTUNGMU BERHENTI'}</div>
                  <div style={{ color: red ? '#FF5A5F' : '#FFFFFF', fontWeight: 900, fontSize: 96, lineHeight: 1, letterSpacing: 4, opacity: blink, fontVariantNumeric: 'tabular-nums' }}>{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}</div>
                </div>
              </div>
            );
          }
          case 'vcall': {
            // sw10: full-screen WhatsApp-style video call UI over the 3D 'phone camera' view (no fade-out: consecutive call scenes join)
            const sec = Math.floor((e.start ?? 0) + local / fps);
            const tm = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
            const jig = e.slip != null && local >= e.slip ? Math.max(0, 1 - (local - e.slip) / 10) : 0;
            const jx = jig * 18 * Math.sin(local * 2.3), jy = jig * 12 * Math.cos(local * 1.7);
            return (
              <AbsoluteFill key={i} style={{ fontFamily: FONT, transform: `translate(${jx}px, ${jy}px)` }}>
                <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300, background: 'linear-gradient(rgba(0,0,0,0.62), rgba(0,0,0,0))' }} />
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 360, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.6))' }} />
                <div style={{ position: 'absolute', left: 60, top: 150, color: '#FFFFFF' }}>
                  <div style={{ fontSize: 30, fontWeight: 700, opacity: 0.85, letterSpacing: 1 }}>🔒 Panggilan video</div>
                  <div style={{ fontSize: 64, fontWeight: 900, marginTop: 4, textShadow: '0 3px 10px rgba(0,0,0,0.5)' }}>{e.title ?? 'Ibu ❤'}</div>
                  <div style={{ fontSize: 38, fontWeight: 700, opacity: 0.9, fontVariantNumeric: 'tabular-nums' }}>{e.text ?? tm}</div>
                </div>
                {e.pip !== 'none' && (
                  <div style={{ position: 'absolute', right: 50, top: 150, width: 220, height: 330, borderRadius: 28, overflow: 'hidden', border: '4px solid rgba(255,255,255,0.85)',
                    background: 'linear-gradient(#3B4A6B, #1C2436)', boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>
                    <div style={{ position: 'absolute', left: 30, right: 30, bottom: -40, height: 170, borderRadius: '50% 50% 20px 20px', background: '#DCE9F5' }} />
                    <div style={{ position: 'absolute', left: 58, top: 70, width: 104, height: 118, borderRadius: '50%', background: '#E9B48C' }} />
                    <div style={{ position: 'absolute', left: 52, top: 56, width: 116, height: 52, borderRadius: '60px 60px 20px 20px', background: '#1B1E2B' }} />
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 10, textAlign: 'center', color: '#FFFFFF', fontSize: 24, fontWeight: 800 }}>{e.pip ?? 'Kamu'}</div>
                  </div>
                )}
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 120, display: 'flex', justifyContent: 'center', gap: 56 }}>
                  {['#3A3F4B', '#3A3F4B', '#3A3F4B', '#E5484D'].map((c, k) => (
                    <div key={k} style={{ width: 118, height: 118, borderRadius: 999, background: c, opacity: 0.92, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50, color: '#fff' }}>
                      {['🎤', '📷', '🔄', '✆'][k]}
                    </div>
                  ))}
                </div>
              </AbsoluteFill>
            );
          }
          case 'call': {
            // incoming call card with pulsing ring
            const enter = Math.min(1, local / 8);
            const ring = 1 + 0.06 * Math.sin(local / 3);
            return (
              <div key={i} style={{ position: 'absolute', left: 230, right: 230, top: (e.y ?? 0.2) * height, opacity: out * enter, transform: `translateY(${(1 - enter) * 40}px)`, fontFamily: FONT, textAlign: 'center' }}>
                <div style={{ background: 'linear-gradient(#24324F, #101B32)', borderRadius: 48, padding: '40px 30px 44px', border: `8px solid ${COLORS.navy}`, boxShadow: '0 16px 0 rgba(0,0,0,0.4)' }}>
                  <div style={{ width: 150, height: 150, borderRadius: 999, margin: '0 auto 18px', background: '#E3AE86', border: '6px solid #FFFFFF', transform: `scale(${ring})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 70, fontWeight: 900, color: '#FFFFFF' }}>{(e.title ?? 'Ibu').slice(0, 1)}</div>
                  <div style={{ color: '#FFFFFF', fontWeight: 900, fontSize: 56 }}>{e.title ?? 'Ibu ❤'}</div>
                  <div style={{ color: '#C9D3E0', fontWeight: 700, fontSize: 32, marginTop: 6 }}>{e.text ?? 'memanggil...'}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 34 }}>
                    <div style={{ width: 110, height: 110, borderRadius: 999, background: '#E5484D' }} />
                    <div style={{ width: 110, height: 110, borderRadius: 999, background: '#2FBF71', transform: `scale(${ring})` }} />
                  </div>
                </div>
              </div>
            );
          }
          case 'memory': {
            // warm faded flashback look: sepia/soft backdrop, glowing white edges, drifting light leak, grain
            const k = Math.min(1, local / 8) * out;
            const leak = 0.5 + 0.5 * Math.sin(local / 23);
            const am = e.opacity ?? 1; // st01: <1 = lighter flashback (less sepia/haze, readable faces); default unchanged
            return (
              <AbsoluteFill key={i} style={{ opacity: k }}>
                <AbsoluteFill style={{ backdropFilter: am < 1 ? `sepia(${0.55 * am}) saturate(${1 - 0.15 * am}) brightness(1.02) contrast(1.0)` : 'sepia(0.55) saturate(0.85) brightness(1.06) contrast(0.92) blur(0.8px)' }} />
                <AbsoluteFill style={{ background: `rgba(255,190,120,${0.16 * Math.max(am, 0.6)})`, mixBlendMode: 'soft-light' }} />
                <AbsoluteFill style={{ background: `radial-gradient(circle at ${20 + 60 * leak}% 15%, rgba(255,210,150,${0.45 * am}), rgba(255,210,150,0) 45%)` }} />
                <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0) ${55 + 15 * (1 - am)}%, rgba(255,246,230,${0.85 * am}) 100%)` }} />
                <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: 0.12, mixBlendMode: 'overlay' }}>
                  <filter id={`gr${i}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" seed={frame % 7} /></filter>
                  <rect width="100%" height="100%" filter={`url(#gr${i})`} />
                </svg>
              </AbsoluteFill>
            );
          }
          case 'blackout': {
            const k = Math.min(1, local / (e.step ?? 10));
            return <AbsoluteFill key={i} style={{ background: '#000', opacity: k * out }} />;
          }
          case 'siren': {
            const red = Math.floor(local / 9) % 2 === 0;
            const c = red ? 'rgba(255,40,60,0.55)' : 'rgba(40,110,255,0.55)';
            return <AbsoluteFill key={i} style={{ background: `radial-gradient(ellipse at ${red ? '0%' : '100%'} 20%, ${c} 0%, rgba(0,0,0,0) 60%)`, opacity: out }} />;
          }
          case 'title': {
            // trailer-style kinetic title: big serif caps revealed letter by letter, slow push, soft glow
            const txt: string = e.text ?? '';
            const cps = (e as any).cps ?? 16; // letters per second
            const shown = Math.min(txt.length, Math.floor((local / fps) * cps));
            const push = 1 + 0.04 * Math.min(1, local / (fps * 4));
            const size = e.size ?? 86;
            return (
              <div key={i} style={{ position: 'absolute', left: 70, right: 70, top: (e.y ?? 0.36) * height, opacity: out, textAlign: 'center', whiteSpace: 'pre-line', transform: `scale(${push})`, transformOrigin: '50% 50%' }}>
                <div style={{ fontFamily: '"Cormorant Garamond", serif', fontWeight: 600, fontSize: size, lineHeight: 1.08, letterSpacing: 6, color: e.color ?? '#F5EBDD', textShadow: '0 0 28px rgba(255,200,120,0.35), 0 4px 18px rgba(0,0,0,0.85)' }}>
                  {txt.split('').map((ch, k) => (
                    <span key={k} style={{ opacity: k < shown ? 1 : k === shown ? ((local / fps) * cps) % 1 : 0 }}>{ch}</span>
                  ))}
                </div>
              </div>
            );
          }
          case 'calc': {
            // sw14: 'hitungan dalam hati' card. Rows slide in at e.times (local frames); the big saldo ticks down to e.balance[k].
            const rows = e.rows ?? [];
            const times = e.times ?? rows.map((_, k) => 8 + k * (e.step ?? 20));
            const icons = e.icons ?? [];
            const bal = e.balance;
            const t0 = e.start ?? 0;
            const enterT = easeOut(local / 10);
            const over = 1 + 0.035 * Math.sin(Math.min(1, local / 12) * Math.PI);
            const exitT = interpolate(frame, [e.until - 7, e.until], [1, 0], clamp);
            // current saldo: ease from previous value to the new one over 16 frames after each row lands
            let shown = t0, prev = t0, lastK = -1;
            if (bal) for (let k = 0; k < bal.length; k++) {
              if (local < times[k]) break;
              const p = easeOut((local - times[k] - 3) / 16);
              shown = prev + (bal[k] - prev) * p; prev = bal[k]; lastK = k;
            }
            const ratio = bal ? shown / Math.max(1, t0) : 1;
            const col = balColor(ratio);
            const neg = shown < 0;
            const shake = neg ? Math.sin(local * 2.3) * 5 * Math.max(0, 1 - (local - (times[lastK] ?? 0) - 18) / 30) : 0;
            const nRows = rows.length;
            return (
              <div key={i} style={{ position: 'absolute', left: 74, right: 74, top: (e.y ?? 0.07) * height, opacity: exitT * enterT, transform: `translateY(${(1 - enterT) * 60}px) scale(${(0.94 + 0.06 * enterT) * over})`, transformOrigin: '50% 0%', fontFamily: FONT }}>
                <div style={{ position: 'relative', background: 'linear-gradient(180deg, rgba(255,251,243,0.97) 0%, rgba(255,243,226,0.96) 100%)', borderRadius: 46, padding: '26px 34px 30px', boxShadow: '0 34px 70px rgba(45,22,5,0.42), 0 0 0 4px rgba(255,255,255,0.75), inset 0 0 0 2px rgba(160,110,60,0.18)', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 10, background: 'linear-gradient(90deg,#F2C94C,#E8962A,#E5484D)' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 6 }}>
                    <div style={{ width: 62, height: 62, borderRadius: 20, background: 'linear-gradient(160deg,#3A2A1E,#1B1E2B)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px rgba(0,0,0,0.25)' }}>
                      <svg viewBox="0 0 24 24" width={36} height={36} fill="none" stroke="#F2C94C" strokeWidth={2} strokeLinecap="round"><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01M8.5 18.5h7" /></svg>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 34, fontWeight: 900, color: '#2B1B12', letterSpacing: 0.5, lineHeight: 1.05 }}>{e.title ?? 'Hitungan dalam hati'}</div>
                      {e.sub && <div style={{ fontSize: 24, fontWeight: 700, color: '#9A7A5A', marginTop: 4 }}>{e.sub}</div>}
                    </div>
                  </div>
                  {bal && (
                    <div style={{ marginTop: 18, padding: '16px 22px 18px', borderRadius: 30, background: neg ? 'rgba(229,72,77,0.12)' : 'rgba(255,255,255,0.75)', boxShadow: 'inset 0 0 0 2px rgba(160,110,60,0.14)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span style={{ fontSize: 22, fontWeight: 900, letterSpacing: 4, color: '#9A7A5A' }}>SALDO</span>
                        <span style={{ fontSize: 22, fontWeight: 800, color: '#B49A7C' }}>{Math.max(0, Math.round(ratio * 100))}%</span>
                      </div>
                      <div style={{ fontSize: 86, fontWeight: 900, color: col, lineHeight: 1.0, letterSpacing: 1, fontVariantNumeric: 'tabular-nums', transform: `translateX(${shake}px)`, textShadow: neg ? '0 0 24px rgba(229,72,77,0.35)' : 'none' }}>{fmtRp(shown)}</div>
                      <div style={{ marginTop: 12, height: 16, borderRadius: 8, background: '#EADCC8', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, height: '100%', borderRadius: 8, background: `linear-gradient(90deg, ${col}, ${mixHex(col, '#FFFFFF', 0.35)})` }} />
                      </div>
                    </div>
                  )}
                  <div style={{ marginTop: 12 }}>
                    {rows.map(([label, amt, c], k) => {
                      const a = easeOut((local - times[k]) / 9);
                      if (local < times[k]) return null;
                      const last = (e.emph ?? true) && k === nRows - 1;
                      const flash = Math.max(0, 1 - (local - times[k]) / 18);
                      const minus = amt.startsWith('-') || amt.startsWith('−');
                      const ac = c ?? (minus ? '#E5484D' : '#1E9E5A');
                      const pulse = last ? 1 + 0.035 * Math.sin((local - times[k]) / 4) * Math.max(0, 1 - (local - times[k]) / 60) : 1;
                      return (
                        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: last ? '16px 18px' : '10px 18px', marginTop: last ? 14 : 4, borderRadius: 24,
                          background: last ? `${ac}1F` : `rgba(242,201,76,${0.28 * flash})`, borderTop: last ? 'none' : undefined, opacity: a, transform: `translateX(${(1 - a) * 70}px) scale(${pulse})` }}>
                          <CalcIcon name={icons[k] ?? 'wallet'} bg={last ? ac : minus ? '#C97C5D' : '#5E8C6A'} size={last ? 64 : 54} />
                          <span style={{ flex: 1, fontSize: last ? 36 : 32, fontWeight: last ? 900 : 800, color: '#2B1B12', lineHeight: 1.1 }}>{label}</span>
                          <span style={{ fontSize: last ? 48 : 34, fontWeight: 900, color: ac, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{amt}</span>
                        </div>
                      );
                    })}
                  </div>
                  {e.chips && local >= (e.chipsAt ?? 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14, justifyContent: 'center' }}>
                      {e.chips.map((ch, k) => {
                        const a = easeOut((local - (e.chipsAt ?? 0) - k * 4) / 8);
                        return <span key={k} style={{ fontSize: 26, fontWeight: 900, color: '#FFFFFF', background: k === e.chips!.length - 1 ? '#E5484D' : '#8C6A4A', padding: '8px 18px', borderRadius: 999, opacity: a, transform: `translateY(${(1 - a) * 20}px) scale(${0.8 + 0.2 * a})` }}>{ch}</span>;
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          }
          case 'card': {
            // centred caption card (data / "bersambung")
            const enter = Math.min(1, local / 10);
            return (
              <div key={i} style={{ position: 'absolute', left: 90, right: 90, top: (e.y ?? 0.2) * height, opacity: out * enter, transform: `translateY(${(1 - enter) * 30}px)`, fontFamily: FONT, textAlign: 'center' }}>
                <div style={{ background: 'rgba(16,27,50,0.86)', borderRadius: 34, padding: '30px 36px', border: `4px solid ${e.color ?? COLORS.yellow}` }}>
                  {e.title && <div style={{ color: e.color ?? COLORS.yellow, fontWeight: 900, fontSize: 64, lineHeight: 1.05 }}>{e.title}</div>}
                  {e.text && <div style={{ color: '#FFFFFF', fontWeight: 700, fontSize: 36, marginTop: 12, lineHeight: 1.3 }}>{e.text}</div>}
                </div>
              </div>
            );
          }
          case 'gas': {
            // cartoon fart cloud: puffs bloom out of the anchor and linger (no convection in zero-g)
            const sz = e.size ?? 1;
            const sec = local / fps;
            const gx = x + (e.driftX ?? 0) * sec;
            const gy = y + (e.driftY ?? 0) * sec;
            const puffs = [[0, 0], [-120, -50], [110, -70], [-50, 95], [95, 85], [-165, 60], [170, 10], [15, -145]];
            return (
              <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: out * 0.92 }}>
                {puffs.map(([px, py], k) => {
                  const t0 = k * 2.5;
                  const g = Math.max(0, Math.min(1, (local - t0) / 12));
                  if (g <= 0) return null;
                  const wob = Math.sin(local / 9 + k) * 10;
                  const rad = (70 + (k % 3) * 30) * sz * (0.4 + 0.6 * g) * (1 + 0.06 * Math.sin(local / 7 + k));
                  return <circle key={k} cx={gx + px * sz * (0.5 + 0.5 * g) + wob} cy={gy + py * sz * (0.5 + 0.5 * g) - wob * 0.5} r={rad} fill={e.color ?? '#B5E36B'} fillOpacity={0.78} stroke={COLORS.navy} strokeWidth={6} />;
                })}
                {e.text && (
                  <text x={gx + 170 * sz} y={gy - 150 * sz} fontFamily={FONT} fontWeight={900} fontSize={Math.round(70 * Math.max(1, sz * 1.3))} fill={COLORS.yellow} stroke={COLORS.navy} strokeWidth={10} paintOrder="stroke" transform={`rotate(-10 ${gx + 170 * sz} ${gy - 150 * sz})`} opacity={Math.min(1, local / 4)}>{e.text}</text>
                )}
              </svg>
            );
          }
          case 'notes': {
            // floating music notes rising from an anchor
            const glyphs = ['♪', '♫', '♩', '♬'];
            return (
              <div key={i} style={{ position: 'absolute', inset: 0, opacity: out }}>
                {Array.from({ length: 6 }, (_, k) => {
                  const t = ((local + k * 11) % 66) / 66;
                  const nx = x + Math.sin(k * 2.1 + t * 5) * 60 + (k - 2.5) * 34;
                  const ny = y - t * 360;
                  return <div key={k} style={{ position: 'absolute', left: nx, top: ny, fontSize: 64 + (k % 2) * 20, fontWeight: 900, color: e.color ?? COLORS.yellow, WebkitTextStroke: `5px ${COLORS.navy}`, paintOrder: 'stroke fill', opacity: Math.sin(t * Math.PI), transform: `rotate(${Math.sin(t * 6 + k) * 18}deg)` }}>{glyphs[k % 4]}</div>;
                })}
              </div>
            );
          }
          case 'diary': {
            // notebook page: entries appear one by one, each previous one gets crossed out
            const lines = e.lines ?? [];
            const step = e.step ?? 22;
            const shown = Math.min(lines.length, Math.floor(local / step) + 1);
            const enter = Math.min(1, local / 8);
            return (
              <div key={i} style={{ position: 'absolute', left: 110, right: 110, top: (e.y ?? 0.2) * height, opacity: out * enter, transform: `translateY(${(1 - enter) * 40}px) rotate(-2deg)` }}>
                <div style={{ background: '#FFF8E6', border: `6px solid ${COLORS.navy}`, borderRadius: 18, padding: '26px 34px 30px 70px', boxShadow: `0 14px 0 rgba(16,27,50,0.45)`, backgroundImage: 'repeating-linear-gradient(transparent 0 63px, #BFD7EE 63px 66px)', position: 'relative' }}>
                  <div style={{ position: 'absolute', left: 46, top: 0, bottom: 0, width: 4, background: '#F28C8C' }} />
                  {lines.slice(0, shown).map((ln, k) => {
                    const struck = k < shown - 1;
                    const sp = struck ? Math.min(1, (local - (k + 1) * step) / 8) : 0;
                    const typed = Math.min(ln.length, Math.floor(Math.max(0, local - k * step) * 1.6));
                    return (
                      <div key={k} style={{ position: 'relative', fontFamily: '"Comic Sans MS", "Patrick Hand", cursive', fontSize: 42, lineHeight: '66px', color: struck ? '#6B7A90' : COLORS.navy, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {ln.slice(0, typed)}
                        {struck && <div style={{ position: 'absolute', left: -6, top: 30, height: 7, width: `${sp * 102}%`, background: COLORS.red, borderRadius: 4, transform: 'rotate(-1.5deg)' }} />}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }
          case 'rain': {
            const n = e.count ?? 70;
            const drops = [] as React.ReactNode[];
            for (let k = 0; k < n; k++) {
              const sx = ((k * 9301 + 49297) % 233280) / 233280;
              const sp = 0.6 + (((k * 4271 + 1237) % 1000) / 1000) * 0.6;
              const yy = (((k * 0.137 + (frame * 0.045 * sp)) % 1) + 1) % 1;
              const xx = sx * (width + 200) - 100 - yy * 120;
              const len = 40 + sp * 50;
              drops.push(<line key={k} x1={xx} y1={yy * (height + 200) - 100} x2={xx - len * 0.22} y2={yy * (height + 200) - 100 + len} stroke="rgba(220,235,255,0.55)" strokeWidth={3 * sp} strokeLinecap="round" />);
            }
            return <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: (e.opacity ?? 0.7) * out }}>{drops}</svg>;
          }
          case 'wa': {
            // st01: WhatsApp personal chat UI (phone screen card). Messages anchored to the bottom like WA; `scroll` px moves
            // the column down to reveal older bubbles; `hl` glows the bubble being read; `typing` types into the input bar;
            // `zoom` scales the whole card around `origin` (motivated push onto a detail, e.g. the single grey tick).
            const H = (e.h ?? 0.5) * height;
            const top = (e.y ?? 0.05) * height;
            const enter = e.hold ? 1 : Math.min(1, local / 8);
            const fade = e.hold ? 1 : out;
            const sc = kf(local, e.zoom, 1);
            const org = e.origin ?? [50, 50];
            const scrollY = kf(local, e.scroll, 0);
            const ty = e.typing;
            let typed = '';
            if (ty && local >= ty.t0 && (ty.send == null || local < ty.send)) typed = ty.text.slice(0, Math.round(ty.text.length * Math.min(1, (local - ty.t0) / Math.max(1, ty.t1 - ty.t0))));
            const caret = ty && local >= ty.t0 && (ty.send == null || local < ty.send) && Math.floor(local / 9) % 2 === 0;
            const msgs = (e.msgs ?? []).filter((m) => m.t == null || local >= m.t);
            return (
              <div key={i} style={{ position: 'absolute', left: 54, right: 54, top, height: H, opacity: fade * enter, transform: `translateY(${(1 - enter) * 40}px) scale(${sc})`, transformOrigin: `${org[0]}% ${org[1]}%`, fontFamily: '"Helvetica Neue", Roboto, Arial, sans-serif' }}>
                <div style={{ position: 'absolute', inset: 0, borderRadius: 58, background: '#0B0F12', boxShadow: '0 24px 60px rgba(0,0,0,0.55)', padding: 12 }}>
                  <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 48, overflow: 'hidden', background: '#EFEAE2', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ height: 124, background: '#008069', display: 'flex', alignItems: 'center', padding: '0 26px 0 18px', gap: 16, flexShrink: 0 }}>
                      <svg viewBox="0 0 24 24" width={44} height={44}><path d="M15 5l-7 7 7 7" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
                      <WaAvatar size={80} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ color: '#FFFFFF', fontSize: 42, fontWeight: 700, lineHeight: 1.1 }}>{e.title ?? 'Bapak'}</div>
                        <div style={{ color: 'rgba(255,255,255,0.86)', fontSize: 26, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.sub ?? 'online'}</div>
                      </div>
                      <svg viewBox="0 0 24 24" width={44} height={44}><path d="M3 7.5h11v9H3zM14 11l6-3.5v9L14 13" fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round" /></svg>
                      <svg viewBox="0 0 24 24" width={40} height={40} style={{ marginLeft: 14 }}><path d="M6.6 3.5l3 3.4-1.8 2.3a12 12 0 0 0 7 7l2.3-1.8 3.4 3-1.6 2.8C11 19.8 4.2 13 3.8 5.1z" fill="#fff" /></svg>
                      <svg viewBox="0 0 24 24" width={36} height={36} style={{ marginLeft: 10 }}><circle cx="12" cy="5" r="2" fill="#fff" /><circle cx="12" cy="12" r="2" fill="#fff" /><circle cx="12" cy="19" r="2" fill="#fff" /></svg>
                    </div>
                    <div style={{ flex: 1, position: 'relative', overflow: 'hidden', backgroundImage: 'radial-gradient(rgba(84,101,111,0.07) 2px, transparent 2.5px), radial-gradient(rgba(84,101,111,0.05) 1.5px, transparent 2px)', backgroundSize: '46px 46px, 31px 31px', backgroundPosition: '0 0, 15px 20px' }}>
                      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '20px 24px 18px', display: 'flex', flexDirection: 'column', gap: 12, transform: `translateY(${scrollY}px)` }}>
                        {msgs.map((m, k) => {
                          const a = m.t == null ? 1 : easeOut((local - m.t) / 6);
                          const hl = m.hl ? Math.min(easeOut((local - m.hl[0]) / 8), 1 - easeOut((local - m.hl[1]) / 8)) : 0;
                          if (m.side === 'chip') return (
                            <div key={k} style={{ alignSelf: 'center', background: '#FFFFFF', color: '#54656F', fontSize: 24, fontWeight: 600, padding: '8px 20px', borderRadius: 14, boxShadow: '0 1px 1px rgba(0,0,0,0.12)', opacity: a, letterSpacing: 0.5 }}>{m.text}</div>
                          );
                          if (m.side === 'unread') return (
                            <div key={k} style={{ alignSelf: 'stretch', margin: '6px -24px', background: 'rgba(255,255,255,0.72)', color: '#54656F', fontSize: 25, fontWeight: 700, textAlign: 'center', padding: '9px 0', opacity: a, letterSpacing: 0.5 }}>{m.text}</div>
                          );
                          const me = m.side === 'out';
                          return (
                            <div key={k} style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '80%', position: 'relative', opacity: a, transform: `scale(${(0.92 + 0.08 * a) * (1 + 0.025 * hl)})`, transformOrigin: me ? 'right bottom' : 'left bottom' }}>
                              <div style={{ background: me ? '#D9FDD3' : '#FFFFFF', borderRadius: 24, borderTopLeftRadius: me ? 24 : 6, borderTopRightRadius: me ? 6 : 24, padding: '14px 22px 10px', boxShadow: hl > 0 ? `0 0 0 ${4 * hl}px rgba(255,204,64,${0.95 * hl}), 0 0 ${34 * hl}px rgba(255,190,60,${0.6 * hl})` : '0 1px 1.5px rgba(0,0,0,0.13)' }}>
                                <div style={{ fontSize: 36, color: '#111B21', lineHeight: 1.32 }}>{m.text}</div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: 2 }}>
                                  <span style={{ fontSize: 22, color: '#667781' }}>{m.time ?? ''}</span>
                                  {me && <Ticks n={m.blueAt != null && local >= m.blueAt ? 3 : m.tick ?? 3} size={22} />}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div style={{ height: 112, background: '#F0F2F5', display: 'flex', alignItems: 'center', gap: 14, padding: '0 18px', flexShrink: 0 }}>
                      <div style={{ flex: 1, height: 78, borderRadius: 40, background: '#FFFFFF', display: 'flex', alignItems: 'center', padding: '0 26px', gap: 16, overflow: 'hidden' }}>
                        <svg viewBox="0 0 24 24" width={38} height={38}><circle cx="12" cy="12" r="9" fill="none" stroke="#8696A0" strokeWidth={1.8} /><circle cx="9" cy="10" r="1.2" fill="#8696A0" /><circle cx="15" cy="10" r="1.2" fill="#8696A0" /><path d="M8 14.5c2.2 2.3 5.8 2.3 8 0" fill="none" stroke="#8696A0" strokeWidth={1.8} strokeLinecap="round" /></svg>
                        <div style={{ flex: 1, fontSize: 34, color: typed ? '#111B21' : '#8696A0', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                          {typed || (ty && local >= ty.t0 && (ty.send == null || local < ty.send) ? '' : 'Ketik pesan')}
                          {caret ? <span style={{ display: 'inline-block', width: 3, height: 38, background: '#00A884', verticalAlign: 'middle', marginLeft: 2 }} /> : null}
                        </div>
                      </div>
                      <div style={{ width: 80, height: 80, borderRadius: 999, background: '#00A884', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {typed ? <svg viewBox="0 0 24 24" width={40} height={40}><path d="M4 12l16-8-6 16-2.5-6.5z" fill="#fff" /></svg>
                               : <svg viewBox="0 0 24 24" width={38} height={38}><rect x="9" y="3" width="6" height="11" rx="3" fill="#fff" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" /></svg>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          case 'letter': {
            // sw17: handwritten letter on a lined school-notebook page (Caveat). Raw local frames: `times[k]` = line k starts
            // writing (cps chars/s); lines with no time are already written. `title` = date line, `sign` = signature,
            // `hold` = no fade-out (consecutive scenes), `tilt` deg, `w` = card width px, `size` = font px.
            const L: string[] = e.lines ?? [];
            const tms: number[] = e.times ?? [];
            const cps = (e as any).cps ?? 20;
            const enter = Math.min(1, local / 9);
            const op = ((e as any).hold ? 1 : out) * enter;
            const fs = e.size ?? 60;
            const lh = Math.round(fs * 1.32);
            const w = (e as any).w ?? 900;
            const shownOf = (k: number) => (tms[k] == null ? L[k].length : Math.max(0, Math.min(L[k].length, Math.floor(((local - tms[k]) / fps) * cps))));
            const lastT = tms.length ? Math.max(...tms.map((t, k) => t + (L[k]?.length ?? 0) / cps * fps)) : 0;
            const signOp = (e as any).sign ? Math.min(1, Math.max(0, (local - lastT - 6) / 10)) : 0;
            return (
              <div key={i} style={{ position: 'absolute', left: (width - w) / 2, width: w, top: (e.y ?? 0.07) * height, opacity: op,
                                    transform: `translateY(${(1 - enter) * 36}px) rotate(${(e as any).tilt ?? -1.6}deg)`, transformOrigin: '50% 0%' }}>
                <div style={{ position: 'relative', background: '#FBF6E8', borderRadius: 10, padding: `${Math.round(fs * 0.55)}px 40px ${Math.round(fs * 0.5)}px 104px`,
                              boxShadow: '0 22px 40px rgba(0,0,0,0.45), 0 3px 0 rgba(0,0,0,0.08)',
                              backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.35), rgba(0,0,0,0.035)), repeating-linear-gradient(transparent 0 ${lh - 3}px, #B9CCE6 ${lh - 3}px ${lh}px)`,
                              backgroundPosition: `0 0, 0 ${Math.round(fs * 0.55) + 6}px` }}>
                  <div style={{ position: 'absolute', left: 82, top: 0, bottom: 0, width: 3, background: '#E79A9A' }} />
                  {[0.16, 0.5, 0.84].map((p, k) => (
                    <div key={k} style={{ position: 'absolute', left: 26, top: `${p * 100}%`, width: 26, height: 26, marginTop: -13, borderRadius: 13, background: 'rgba(40,30,20,0.55)', boxShadow: 'inset 0 3px 4px rgba(0,0,0,0.5)' }} />
                  ))}
                  {e.title && <div style={{ fontFamily: '"Caveat", cursive', fontSize: Math.round(fs * 0.7), lineHeight: `${lh}px`, color: '#5A6B8A', textAlign: 'right', fontWeight: 500 }}>{e.title}</div>}
                  {L.map((ln, k) => (
                    <div key={k} style={{ fontFamily: '"Caveat", cursive', fontSize: fs, lineHeight: `${lh}px`, minHeight: lh, color: '#1D3473', fontWeight: 600, whiteSpace: 'pre' }}>
                      {ln.slice(0, shownOf(k))}
                    </div>
                  ))}
                  {(e as any).sign && <div style={{ fontFamily: '"Caveat", cursive', fontSize: Math.round(fs * 0.9), lineHeight: `${lh}px`, color: '#1D3473', fontWeight: 600, textAlign: 'right', opacity: signOp }}>{(e as any).sign}</div>}
                </div>
              </div>
            );
          }
          case 'product': {
            // sw20: affiliate product card — rounded white card with the real product photo (`src` in public/),
            // caption `text` + small `sub` line with a yellow-basket icon; springs in, soft fade out. y = top (0..1).
            const enter = interpolate(local, [0, 12], [0, 1], clamp);
            const sp = 1 - Math.pow(1 - enter, 3);
            const bounce = 1 + 0.04 * Math.sin(Math.min(1, local / 16) * Math.PI);
            const w = (e as any).w ?? 720;
            return (
              <div key={i} style={{ position: 'absolute', left: (width - w) / 2, width: w, top: (e.y ?? 0.1) * height, opacity: out * sp,
                                    transform: `translateY(${(1 - sp) * 60}px) scale(${(0.9 + 0.1 * sp) * bounce})`, transformOrigin: '50% 0%', fontFamily: FONT }}>
                <div style={{ background: '#FFFFFF', borderRadius: 44, padding: 28, boxShadow: '0 26px 60px rgba(0,0,0,0.45), 0 4px 0 rgba(0,0,0,0.06)' }}>
                  <div style={{ borderRadius: 28, overflow: 'hidden', background: '#F2EEE8', aspectRatio: '1 / 1' }}>
                    <Img src={staticFile((e as any).src)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </div>
                  <div style={{ color: '#1B1E2B', fontWeight: 800, fontSize: 40, lineHeight: 1.22, marginTop: 24, textAlign: 'center' }}>{e.text}</div>
                  {e.sub && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#FFC928', borderRadius: 999, padding: '8px 22px 8px 16px' }}>
                        <svg viewBox="0 0 24 24" width={34} height={34}><path d="M3 4h2.2l2.3 10.2a1.6 1.6 0 0 0 1.6 1.3h7.7a1.6 1.6 0 0 0 1.6-1.2L20.6 8H6.4" fill="none" stroke="#1B1E2B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /><circle cx="9.5" cy="19.5" r="1.6" fill="#1B1E2B" /><circle cx="16.5" cy="19.5" r="1.6" fill="#1B1E2B" /></svg>
                        <span style={{ color: '#1B1E2B', fontWeight: 800, fontSize: 30 }}>{e.sub}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          }
          case 'crack': {
            // bg01: cracked lens. Jagged radial cracks from the impact point (x, y) + broken rings; pops in on frame `at`, stays until `until`
            const r = rng(41); const n = 15; const cx = x, cy = y; const R = 1500;
            const rays = Array.from({ length: n }, (_, k) => {
              const a = ((k + (r() - 0.5) * 0.6) / n) * Math.PI * 2; const L = (0.2 + 0.8 * Math.pow(r(), 1.5)) * R; const pts: Array<[number, number]> = [[cx, cy]]; let d = 0; let aa = a;
              while (d < L) { d += 45 + r() * 85; aa = a + (r() - 0.5) * 0.16; pts.push([cx + Math.cos(aa) * d, cy + Math.sin(aa) * d]); }
              return pts;
            });
            const rings = [70, 150, 265].map((rr) => rays.map((p, k) => { const q = rays[(k + 1) % n]; const at = (pp: Array<[number, number]>) => { let b = pp[pp.length - 1]; for (const v of pp) if (Math.hypot(v[0] - cx, v[1] - cy) >= rr) { b = v; break; } const h = Math.hypot(b[0] - cx, b[1] - cy) || 1; const u = Math.min(1, (rr * (0.85 + 0.3 * r())) / h); return [cx + (b[0] - cx) * u, cy + (b[1] - cy) * u]; }; return r() > 0.3 ? [at(p), at(q)] : null; }).filter(Boolean) as number[][][]);
            const dStr = [...rays.map((p) => 'M' + p.map((v) => `${v[0].toFixed(0)} ${v[1].toFixed(0)}`).join('L')), ...rings.flat().map((s) => `M${s[0].map((v) => v.toFixed(0)).join(' ')}L${s[1].map((v) => v.toFixed(0)).join(' ')}`)].join('');
            return (
              <svg key={i} width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: e.opacity ?? 0.85 }}>
                <defs><radialGradient id={`crk${i}`}><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
                <circle cx={cx} cy={cy} r={120} fill={`url(#crk${i})`} />
                <path d={dStr} fill="none" stroke="rgba(6,10,24,0.55)" strokeWidth={6} transform="translate(3 4)" strokeLinejoin="bevel" />
                <path d={dStr} fill="none" stroke="rgba(235,244,255,0.9)" strokeWidth={2.6} strokeLinejoin="bevel" />
              </svg>
            );
          }
          case 'statcards': {
            // bg01: row of small upright record cards. rows [number, label, colour?], times = local frames per card, `sub` = badge on the last card
            const rows = e.rows ?? []; const W = 272;
            return (
              <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: (e.y ?? 0.7) * height, display: 'flex', justifyContent: 'center', gap: 20, fontFamily: FONT }}>
                {rows.map(([num, lab, col], k) => {
                  const t0 = e.times?.[k] ?? k * 10; const q = pop(frame, e.at + t0, fps, 11); const on = local >= t0;
                  return (
                    <div key={k} style={{ position: 'relative', width: W, opacity: on ? 1 : 0, transform: `scale(${1.5 - 0.5 * q})`, background: 'rgba(10,16,34,0.88)', border: `4px solid ${col ?? COLORS.yellow}`, borderRadius: 22, padding: '14px 8px 16px', textAlign: 'center', boxShadow: '0 12px 28px rgba(0,0,0,0.45)' }}>
                      <div style={{ color: '#FFFFFF', fontWeight: 900, fontSize: 88, lineHeight: 1 }}>{num}</div>
                      <div style={{ color: col ?? COLORS.yellow, fontWeight: 900, fontSize: 36, letterSpacing: 2, marginTop: 4 }}>{lab}</div>
                      {e.sub && k === rows.length - 1 && <div style={{ position: 'absolute', right: -20, top: -34, transform: `rotate(8deg) scale(${pop(frame, e.at + t0 + 9, fps, 9)})`, background: '#FFFFFF', color: col ?? COLORS.navy, fontWeight: 900, fontSize: 40, lineHeight: 1, padding: '10px 14px', borderRadius: 16, border: `4px solid ${col ?? COLORS.navy}` }}>{e.sub}</div>}
                    </div>
                  );
                })}
              </div>
            );
          }
          case 'rec': {
            // bg01: camcorder viewfinder (corner brackets, blinking REC dot, running timecode from `start` seconds)
            const sec = (e.start ?? 0) + local / fps; const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60), ff = Math.floor((sec % 1) * fps); const p2 = (v: number) => String(v).padStart(2, '0');
            const c = 'rgba(255,255,255,0.8)', m = 54, L = 70; const B = (st: React.CSSProperties) => <div style={{ position: 'absolute', width: L, height: L, ...st }} />;
            return (
              <AbsoluteFill key={i} style={{ fontFamily: FONT, fontWeight: 800, color: '#fff' }}>
                {B({ left: m, top: 170, borderLeft: `5px solid ${c}`, borderTop: `5px solid ${c}` })}{B({ right: m, top: 170, borderRight: `5px solid ${c}`, borderTop: `5px solid ${c}` })}
                {B({ left: m, bottom: 210, borderLeft: `5px solid ${c}`, borderBottom: `5px solid ${c}` })}{B({ right: m, bottom: 210, borderRight: `5px solid ${c}`, borderBottom: `5px solid ${c}` })}
                <div style={{ position: 'absolute', left: m + 26, top: 194, display: 'flex', alignItems: 'center', gap: 14, fontSize: 36, textShadow: '0 2px 8px rgba(0,0,0,0.7)' }}><div style={{ width: 24, height: 24, borderRadius: 99, background: '#FF3B40', opacity: Math.floor(sec * 2) % 2 ? 0.25 : 1 }} />REC</div>
                <div style={{ position: 'absolute', right: m + 26, top: 196, fontSize: 32, fontVariantNumeric: 'tabular-nums', textShadow: '0 2px 8px rgba(0,0,0,0.7)' }}>{`${p2(mm)}:${p2(ss)}:${p2(ff)}`}</div>
              </AbsoluteFill>
            );
          }
          case 'vignette': {
            const pulse = 0.75 + 0.25 * Math.sin(local / 5);
            const fadeIn = Math.min(1, local / 10);
            return <AbsoluteFill key={i} style={{ background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, ${e.color ?? 'rgba(160,10,30,0.55)'} 100%)`, opacity: fadeIn * pulse * out }} />;
          }
          case 'capt': {
            // af02: small explaining caption near the top (thin blue rule, no box over faces)
            const q = interpolate(local, [0, 7], [0, 1], clamp);
            return (
              <div key={i} style={{ position: 'absolute', left: e.x ? e.x * width : 0, right: 0, top: (e.y ?? 0.1) * height, display: 'flex', justifyContent: e.x ? 'flex-start' : 'center', opacity: q * out, transform: `translateY(${(1 - q) * 14}px)`, fontFamily: FONT }}>
                <div style={{ background: 'rgba(8,14,26,0.72)', borderLeft: '5px solid #8fd0ff', borderRadius: 10, padding: '14px 24px', color: '#EAF4FF', fontWeight: 700, fontSize: e.size ?? 34, lineHeight: 1.25, textAlign: 'center', whiteSpace: 'pre-line' }}>{e.text}</div>
              </div>
            );
          }
          case 'pill': {
            // af02: small yellow basket pill, bottom left, where the TikTok cart sits
            const q = interpolate(local, [0, 9], [0, 1], clamp), b = 1 + 0.06 * Math.sin(Math.min(1, local / 14) * Math.PI);
            return (
              <div key={i} style={{ position: 'absolute', left: e.x ? e.x * width : 60, top: (e.y ?? 0.8) * height, opacity: q * out, transform: `translateY(${(1 - q) * 30}px) scale(${b})`, transformOrigin: '0% 50%', display: 'flex', alignItems: 'center', gap: 12, background: '#FFC928', borderRadius: 999, padding: '12px 28px 12px 20px', fontFamily: FONT, boxShadow: '0 10px 26px rgba(0,0,0,0.45)' }}>
                <svg viewBox="0 0 24 24" width={42} height={42}><path d="M3 4h2.2l2.3 10.2a1.6 1.6 0 0 0 1.6 1.3h7.7a1.6 1.6 0 0 0 1.6-1.2L20.6 8H6.4" fill="none" stroke="#1B1E2B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /><circle cx="9.5" cy="19.5" r="1.6" fill="#1B1E2B" /><circle cx="16.5" cy="19.5" r="1.6" fill="#1B1E2B" /></svg>
                <span style={{ color: '#1B1E2B', fontWeight: 800, fontSize: 36 }}>{e.text}</span>
              </div>
            );
          }
          case 'flash':
            return <AbsoluteFill key={i} style={{ background: e.color ?? '#FFFFFF', opacity: interpolate(local, [0, life], [0.7, 0], clamp) }} />;
          default:
            return null;
        }
      })}
    </AbsoluteFill>
  );
};
