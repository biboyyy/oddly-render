import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { BackgroundMusic } from '../components/BackgroundMusic';
import { HeaderOverlay } from '../components/HeaderOverlay';
import { NarratorOverlay } from '../components/NarratorOverlay';
import { BlendBlur, BlendLogo } from '../components/BlendOutro'; // BLENDOUTRO
import { OutroComponent } from '../components/OutroComponent';
import { SceneContainer } from '../components/SceneContainer';
import { SoundEffects } from '../components/SoundEffect';
import { COLORS } from '../theme';
import { EpisodeData } from '../types';
import { loadFonts } from '../utils/fonts';
import { Watermark } from '../components/Watermark';

loadFonts();

export type VideoProps = { data: EpisodeData };

export const VideoComposition: React.FC<VideoProps> = ({ data }) => {
  const card = data.outro.style === 'card';
  return (
    <AbsoluteFill style={{ background: COLORS.navy }}>
      {data.scenes.map((s, i) => {
        const last = !card && i === data.scenes.length - 1; // the last shot keeps running under the outro
        const seq = (
          <Sequence key={s.id} from={s.from} durationInFrames={s.frames + (last ? data.outro.frames : 0)} name={`${s.id} · ${s.title}`}>
            <SceneContainer scene={s} punch={data.layout?.subtitle === 'punch'} />
          </Sequence>
        );
        return last ? <BlendBlur key={s.id} from={data.outro.from}>{seq}</BlendBlur> : seq;
      })}
      <Sequence from={data.outro.from} durationInFrames={data.outro.frames} name="Outro">
        {card ? <OutroComponent lines={data.outro.lines} /> : <BlendLogo />}
        <SoundEffects sfx={card ? [{ at: 2, name: 'whoosh', volume: 0.35 }, { at: 12, name: 'ding', volume: 0.35 }] : [{ at: 0, name: 'whoosh', volume: 0.18 }, { at: 16, name: 'ding', volume: 0.22 }]} />
      </Sequence>
      {(data.layout?.header ?? true) && <HeaderOverlay header={data.header} hideFrom={data.outro.from} progressTotal={data.outro.from} mode={data.layout?.header === 'full' ? 'full' : 'logo'} />}
      {data.layout?.watermark && <Watermark hideFrom={data.outro.from} />}
      {(data.layout?.narrator ?? true) === true && <NarratorOverlay scenes={data.scenes} hideFrom={data.outro.from} />}
      {data.layout?.narrator === 'bookends' && (
        <>
          <Sequence from={0} durationInFrames={data.scenes[0].frames} layout="none">
            <NarratorOverlay scenes={data.scenes} hideFrom={data.scenes[0].frames - 8} />
          </Sequence>
          <Sequence from={data.scenes[data.scenes.length - 1].from} layout="none">
            <NarratorOverlay scenes={data.scenes} hideFrom={data.outro.from} offset={data.scenes[data.scenes.length - 1].from} />
          </Sequence>
        </>
      )}
      <BackgroundMusic data={data} />
    </AbsoluteFill>
  );
};
