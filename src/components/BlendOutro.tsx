import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp } from '../utils/anim';
import { OddlyLogo } from './OddlyLogo';

const ease = { ...clamp, easing: Easing.inOut(Easing.quad) };

/** BLENDOUTRO: wraps the last scene; from frame `from` (absolute) it melts into blur within 1 s. The slight zoom hides the soft edges of the blur. */
export const BlendBlur: React.FC<{ from: number; children: React.ReactNode }> = ({ from, children }) => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const k = interpolate(frame, [from, from + fps], [0, 1], ease);
  return <AbsoluteFill style={k > 0 ? { filter: `blur(${(30 * k).toFixed(2)}px)`, transform: `scale(${1 + 0.09 * k})` } : undefined}>{children}</AbsoluteFill>;
};

/** bare logo, no background: fades in 0.5 s .. 1 s, then stays until the end */
export const BlendLogo: React.FC = () => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const k = interpolate(frame, [fps * 0.5, fps], [0, 1], ease);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: k }}>
      <div style={{ transform: `scale(${0.96 + 0.04 * k})`, filter: 'drop-shadow(0 6px 22px rgba(8,14,30,0.45))' }}><OddlyLogo size={170} /></div>
    </AbsoluteFill>
  );
};
