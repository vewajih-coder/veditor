// Five seconds that show a look at work: its title, a comparison in its three colours, and how things enter and leave.
// Played live in the app wherever a look is chosen or edited.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {BarCompare} from './components/data';
import {TitleCard} from './components/titles';
import {ensureFonts} from './fonts';
import {ThemeProvider} from './lib/context';
import type {Theme} from './theme';

export const SAMPLE = {fps: 30, frames: 150, width: 1920, height: 1080};

const SCALE = 1.35;
// A smaller frame drawn larger, so a long title still wraps inside it.
const BOX = {inset: 'auto', width: SAMPLE.width / SCALE, height: SAMPLE.height / SCALE, transform: `scale(${SCALE})`, transformOrigin: 'top left'};

export const LookSample: React.FC<{theme: Theme; title?: string}> = ({theme, title = 'Make It Make Sense'}) => {
  // The first frame is measured again once the fonts are there, so a still never shows the wrong one.
  const [, ready] = useState(false);
  useEffect(() => {
    let on = true;
    void ensureFonts(Object.values(theme.fonts), theme.fontFiles).then(() => on && ready(true));
    return () => void (on = false);
  }, [theme]);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.colors.background}} />
      {/* Larger than in a video, because it is mostly seen on a small card. */}
      <AbsoluteFill style={BOX}>
        <Sequence durationInFrames={72} layout="none"><TitleCard dur={72} title={title} accent={title.split(' ').pop()} kicker="One clear question" /></Sequence>
        <Sequence from={74} durationInFrames={76} layout="none">
          <BarCompare dur={76} position="center" title="Minutes saved" bars={[{label: 'Monday', value: 24, color: 'primary'}, {label: 'Tuesday', value: 38, color: 'info'}, {label: 'Friday', value: 52, color: 'alt'}]} />
        </Sequence>
      </AbsoluteFill>
    </ThemeProvider>
  );
};
