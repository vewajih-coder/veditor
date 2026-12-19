// Fonts available to themes. Add a font here (from @remotion/google-fonts) to use it in a theme.
import {continueRender, delayRender, staticFile} from 'remotion';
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
// What the animation styles of styles.ts are set in.
import {loadFont as frauncesFont} from '@remotion/google-fonts/Fraunces';
import {loadFont as archivoFont} from '@remotion/google-fonts/Archivo';
import {loadFont as archivoBlackFont} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as specialEliteFont} from '@remotion/google-fonts/SpecialElite';
import {loadFont as courierPrimeFont} from '@remotion/google-fonts/CourierPrime';
import {loadFont as baloo2Font} from '@remotion/google-fonts/Baloo2';
import {loadFont as nunitoFont} from '@remotion/google-fonts/Nunito';
import {loadFont as patrickHandFont} from '@remotion/google-fonts/PatrickHand';
import {loadFont as kalamFont} from '@remotion/google-fonts/Kalam';
import {loadFont as plusJakartaSansFont} from '@remotion/google-fonts/PlusJakartaSans';
import {loadFont as righteousFont} from '@remotion/google-fonts/Righteous';
import {loadFont as bangersFont} from '@remotion/google-fonts/Bangers';
import {loadFont as comicNeueFont} from '@remotion/google-fonts/ComicNeue';
import {loadFont as pressStart2PFont} from '@remotion/google-fonts/PressStart2P';
import {loadFont as jerseyFont} from '@remotion/google-fonts/Jersey15';
import {loadFont as pixelifySansFont} from '@remotion/google-fonts/PixelifySans';
import {loadFont as vT323Font} from '@remotion/google-fonts/VT323';
import {loadFont as fredokaFont} from '@remotion/google-fonts/Fredoka';
import {loadFont as antonFont} from '@remotion/google-fonts/Anton';
import {loadFont as jostFont} from '@remotion/google-fonts/Jost';
import {loadFont as limelightFont} from '@remotion/google-fonts/Limelight';
import {loadFont as josefinSansFont} from '@remotion/google-fonts/JosefinSans';
import {loadFont as caveatFont} from '@remotion/google-fonts/Caveat';
import {loadFont as newsreaderFont} from '@remotion/google-fonts/Newsreader';
import {loadFont as poppinsFont} from '@remotion/google-fonts/Poppins';

const loaders: Record<string, () => {waitUntilDone: () => Promise<unknown>}> = {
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
    return interTight('italic', {weights: ['300', '800'], subsets: ['latin']});
  },
  'Instrument Serif': () => {
    instrumentSerif('normal', {weights: ['400'], subsets: ['latin']});
    return instrumentSerif('italic', {weights: ['400'], subsets: ['latin']});
  },
  Montserrat: () => montserrat('normal', {weights: ['600', '800', '900'], subsets: ['latin']}),
  Roboto: () => roboto('normal', {weights: ['400', '500', '700'], subsets: ['latin']}),
  'Fraunces': () => frauncesFont('normal', {weights: ['600', '700', '900'], subsets: ['latin']}),
  'Archivo': () => archivoFont('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'Archivo Black': () => archivoBlackFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Special Elite': () => specialEliteFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Courier Prime': () => courierPrimeFont('normal', {weights: ['400', '700'], subsets: ['latin']}),
  'Baloo 2': () => baloo2Font('normal', {weights: ['600', '700', '800'], subsets: ['latin']}),
  'Nunito': () => nunitoFont('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'Patrick Hand': () => patrickHandFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Kalam': () => kalamFont('normal', {weights: ['400', '700'], subsets: ['latin']}),
  'Plus Jakarta Sans': () => plusJakartaSansFont('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'Righteous': () => righteousFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Bangers': () => bangersFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Comic Neue': () => comicNeueFont('normal', {weights: ['400', '700'], subsets: ['latin']}),
  'Press Start 2P': () => pressStart2PFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Jersey 15': () => jerseyFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Pixelify Sans': () => pixelifySansFont('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}),
  'VT323': () => vT323Font('normal', {weights: ['400'], subsets: ['latin']}),
  'Fredoka': () => fredokaFont('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']}),
  'Anton': () => antonFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Jost': () => jostFont('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'Limelight': () => limelightFont('normal', {weights: ['400'], subsets: ['latin']}),
  'Josefin Sans': () => josefinSansFont('normal', {weights: ['400', '600', '700'], subsets: ['latin']}),
  'Newsreader': () => newsreaderFont('normal', {weights: ['400', '500', '600', '700', '800'], subsets: ['latin']}),
  'Poppins': () => poppinsFont('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}),
  'Caveat': () => caveatFont('normal', {weights: ['500', '700'], subsets: ['latin']}),
};

/** Jameel Noori Nastaleeq, the Kasheeda cut first. It is a file of his or a font installed in Windows, never part of the app. */
export const URDU_FILE = 'VEditor Urdu';
export const URDU_FONTS = `'${URDU_FILE}', 'Jameel Noori Nastaleeq Kasheeda', 'Jameel Noori Nastaleeq', 'Urdu Typesetting', serif`;

/** The font package spells digits out in the names it registers, so these are asked for by the spelled name. */
const SPELLED: Record<string, string> = {'Press Start 2P': 'Press Start TwoP', 'Source Serif 4': 'Source Serif Four', 'Baloo 2': 'Baloo Two', 'VT323': 'VTThreeTwoThree', 'Jersey 15': 'Jersey OneFive'};
export const spelled = (family: string) => SPELLED[family] ?? family;

/** Families every look can use without installing anything. */
export const GOOGLE_FONTS = Object.keys(loaders).sort();

const loaded = new Map<string, Promise<unknown>>();
/** Loads what is needed, once. Families that are neither here nor in `files` are ones installed in Windows. */
export const ensureFonts = (families: string[], files: {family: string; file: string}[] = []) => {
  for (const {family, file} of files) {
    const key = `${family} ${file}`;
    if (loaded.has(key) || !file) continue;
    const handle = delayRender(`Loading ${family}`);
    const src = /^(https?|data|blob):/.test(file) ? file : staticFile(file);
    loaded.set(key, new FontFace(family, `url("${src}")`, {weight: '100 900'}).load()
      .then((f) => document.fonts.add(f))
      .catch(() => console.error(`The font ${family} could not be loaded`))
      .finally(() => continueRender(handle)));
  }
  for (const f of families) if (!loaded.has(f) && loaders[f]) loaded.set(f, loaders[f]().waitUntilDone().catch(() => {}));
  return Promise.all(loaded.values());
};
