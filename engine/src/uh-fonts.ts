// Helvetica Neue and Helvetica Rounded Bold for the long-form kit, from public/fonts/helvetica. The font files are licensed,
// so they are not in git; without them the browser's own sans-serif is used.
// Headlines and numbers: Neue Black. Small lines: Neue Bold. Highlighted labels, lists and titles: Rounded Bold.
import React from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

export const NEUE = 'Helvetica Neue UH';
export const ROUNDED = 'Helvetica Rounded UH';

const FACES: [string, string, string][] = [
  [NEUE, 'HelveticaNeue-Bold.otf', '700'],
  [NEUE, 'HelveticaNeue-Heavy.otf', '800'],
  [NEUE, 'HelveticaNeue-Black.otf', '900'],
  [ROUNDED, 'HelveticaRounded-Bold.otf', '700'],
];

if (typeof document !== 'undefined') {
  const handle = delayRender('Loading Helvetica fonts');
  Promise.all(FACES.map(([family, file, weight]) => {
    const face = new FontFace(family, `url(${staticFile('fonts/helvetica/' + file)})`, {weight});
    return face.load().then((f) => document.fonts.add(f));
  })).then(() => continueRender(handle)).catch((e) => { console.error(e); continueRender(handle); });
}

/** Which family the shared headline (Head) uses: Neue Black by default, Rounded Bold inside the titles track. */
export const TitleFont = React.createContext<string>(NEUE);
