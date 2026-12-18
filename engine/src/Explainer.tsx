import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Credit} from './components/text';
import {Media} from './components/diagrams';
import {OverlayLayer} from './components/registry';
import {ensureFonts} from './fonts';
import {ThemeProvider, asset} from './lib/context';
import type {Clip, ExplainerProject} from './schema';
import {resolveTheme} from './theme';

/** A background clip with the slow push-in measured in the reference (1.00 -> ~1.06). */
const BgClip: React.FC<{clip: Clip; dur: number}> = ({clip, dur}) => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [0, dur], [1, clip.zoom ?? 1.06]);
  return (
    <AbsoluteFill style={{transform: `scale(${s})`}}>
      <Media src={clip.src} label={clip.label ?? 'footage'} />
    </AbsoluteFill>
  );
};

/** Faceless mode: narrated footage montage with the data-overlay kit on top. */
export const Explainer: React.FC<ExplainerProject> = (p) => {
  const theme = resolveTheme(p.theme);
  void ensureFonts(Object.values(theme.fonts), theme.fontFiles);
  const {fps} = useVideoConfig();
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.colors.background}}>
        {p.clips.map((c, i) => {
          const dur = Math.max(1, Math.round((c.end - c.start) * fps));
          return (
            <Sequence key={i} from={Math.round(c.start * fps)} durationInFrames={dur} name={`clip ${i + 1}`}>
              <BgClip clip={c} dur={dur} />
              {(c.credit || c.tag) && <Credit dur={dur} text={c.credit ?? ''} tag={c.tag} />}
            </Sequence>
          );
        })}
        {/* constant scrim so white text reads on any footage */}
        <AbsoluteFill style={{background: theme.colors.scrim}} />
        <OverlayLayer overlays={p.overlays} />
        {p.voice && <Audio src={asset(p.voice)} />}
        {p.music && <Audio src={asset(p.music)} volume={p.musicVolume ?? 0.12} loop />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};
