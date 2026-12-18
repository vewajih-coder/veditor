// Fonts available to themes. Add a font here (from @remotion/google-fonts) to use it in a theme.
import {loadFont as barlowCondensed} from '@remotion/google-fonts/BarlowCondensed';
import {loadFont as inter} from '@remotion/google-fonts/Inter';
import {loadFont as jetbrains} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as marker} from '@remotion/google-fonts/PermanentMarker';
import {loadFont as spaceGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as plexMono} from '@remotion/google-fonts/IBMPlexMono';
import {loadFont as oswald} from '@remotion/google-fonts/Oswald';
import {loadFont as bebas} from '@remotion/google-fonts/BebasNeue';
import {loadFont as playfair} from '@remotion/google-fonts/PlayfairDisplay';
// The Auto Editor's bundled families (../library/fonts), used by the ae-* themes.
import {loadFont as manrope} from '@remotion/google-fonts/Manrope';
import {loadFont as dmSans} from '@remotion/google-fonts/DMSans';
import {loadFont as sourceSerif} from '@remotion/google-fonts/SourceSerif4';
// Reel type: a tight grotesk paired with a high-contrast italic serif.
import {loadFont as interTight} from '@remotion/google-fonts/InterTight';
import {loadFont as instrumentSerif} from '@remotion/google-fonts/InstrumentSerif';
import {loadFont as montserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as roboto} from '@remotion/google-fonts/Roboto';

const loaders: Record<string, () => unknown> = {
  'Barlow Condensed': () => barlowCondensed('normal', {weights: ['600', '700', '800'], subsets: ['latin']}),
  Inter: () => inter('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}),
  'JetBrains Mono': () => jetbrains('normal', {weights: ['400', '500', '700'], subsets: ['latin']}),
  'Permanent Marker': () => marker('normal', {weights: ['400'], subsets: ['latin']}),
  'Space Grotesk': () => spaceGrotesk('normal', {weights: ['500', '700'], subsets: ['latin']}),
  'IBM Plex Mono': () => plexMono('normal', {weights: ['400', '500', '700'], subsets: ['latin']}),
  Oswald: () => oswald('normal', {weights: ['500', '700'], subsets: ['latin']}),
  'Bebas Neue': () => bebas('normal', {weights: ['400'], subsets: ['latin']}),
  'Playfair Display': () => playfair('normal', {weights: ['500', '700'], subsets: ['latin']}),
  Manrope: () => manrope('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'DM Sans': () => dmSans('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}),
  'Source Serif 4': () => sourceSerif('normal', {weights: ['500', '600', '700'], subsets: ['latin']}),
  'Inter Tight': () => {
    interTight('normal', {weights: ['300', '400', '600', '800', '900'], subsets: ['latin']});
    interTight('italic', {weights: ['300', '800'], subsets: ['latin']});
  },
  'Instrument Serif': () => {
    instrumentSerif('normal', {weights: ['400'], subsets: ['latin']});
    instrumentSerif('italic', {weights: ['400'], subsets: ['latin']});
  },
  Montserrat: () => montserrat('normal', {weights: ['600', '800', '900'], subsets: ['latin']}),
  Roboto: () => roboto('normal', {weights: ['400', '500', '700'], subsets: ['latin']}),
};

const loaded = new Set<string>();
export const ensureFonts = (families: string[]) => {
  for (const f of families) {
    if (loaded.has(f)) continue;
    const l = loaders[f];
    if (l) {
      l();
      loaded.add(f);
    }
  }
};
