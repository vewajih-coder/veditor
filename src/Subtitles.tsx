import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {CAPTIONS, defaultSubtitles, type CaptionName, type SubtitleStyle} from '../engine/src/look';
import {call, dressedLook, splitLook, type Project} from './api';
import {useApp} from './App';
import {Colour, FontPick, LookView} from './Looks';
import {Field, Note, Panel, Row, Segments, Switch} from './ui';

const PLACES = [['bottom', 'Bottom'], ['lower-third', 'Lower third'], ['middle', 'Middle'], ['top', 'Top'], ['custom', 'My own height']] as const;
const EDGES = [['none', 'None'], ['outline', 'Outline'], ['box', 'Box']] as const;

/** Most styles bring their own font and colours. Choosing one again after changing them brings those back. */
const worn = (s: SubtitleStyle, style: CaptionName): SubtitleStyle => {
  const c = CAPTIONS[style];
  if ('wear' in c) return {...s, style, font: {family: c.wear.font, source: 'google'}, text: c.wear.text, active: c.wear.active, edge: c.wear.edge};
  const kind = style === 'boxed' ? 'box' : s.edge.kind === 'box' ? 'outline' : s.edge.kind;
  return {...s, style, edge: {kind, color: s.edge.color}};
};

export const SubtitleFields: React.FC<{value: SubtitleStyle; set: (s: SubtitleStyle) => void; installed: string[]}> = ({value: s, set, installed}) => (
  <>
    <div className="field" role="group" aria-label="Subtitle style">
      <div className="pills">
        {(Object.keys(CAPTIONS) as CaptionName[]).map((k) => (
          <button key={k} type="button" aria-pressed={s.style === k} className={`pill ${s.style === k ? 'on' : ''}`} title={CAPTIONS[k].about} onClick={() => set(worn(s, k))}>{CAPTIONS[k].label}</button>
        ))}
      </div>
      <span className="hint">{CAPTIONS[s.style].about}</span>
    </div>
    <div className="field" role="group" aria-label="Subtitle font and colours">
      <FontPick label="Font" font={s.font} installed={installed} set={(font) => set({...s, font})} />
      <Colour label="Text" value={s.text} was={s.text} set={(text) => set({...s, text})} />
      <Colour label="Spoken word" value={s.active} was={s.active} set={(active) => set({...s, active})} />
      <div className="two">
        <Field label="Behind the text">
          <select value={s.edge.kind} onChange={(e) => set({...s, edge: {...s.edge, kind: e.target.value as SubtitleStyle['edge']['kind']}})}>{EDGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        <Field label="Place">
          <select value={s.position.place} onChange={(e) => set({...s, position: {place: e.target.value as SubtitleStyle['position']['place'], ...(e.target.value === 'custom' ? {y: 0.75} : {})}})}>{PLACES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
      </div>
      {s.edge.kind !== 'none' && <Colour label={s.edge.kind === 'box' ? 'Box' : 'Outline'} value={s.edge.color} was={s.edge.color} set={(color) => set({...s, edge: {...s.edge, color}})} />}
      {s.position.place === 'custom' && (
        <Field label="Height" hint="It stays clear of the buttons TikTok, Reels and Shorts put over the video.">
          <input type="range" min={0} max={1} step={0.01} value={s.position.y ?? 0.75} onChange={(e) => set({...s, position: {place: 'custom', y: Number(e.target.value)}})} />
        </Field>
      )}
    </div>
  </>
);

/** The fields, with the subtitles playing beside them over the style of the video. */
export const SubtitleEditor: React.FC<{value: SubtitleStyle; set: (s: SubtitleStyle) => void; look: string; palette?: string; formats?: string[]}> = ({value, set, look, palette, formats = ['16:9', '9:16']}) => {
  const {attempt} = useApp();
  const [installed, setInstalled] = useState<string[]>([]);
  const [shape, setShape] = useState(formats[0]);
  useEffect(() => void attempt(call.installedFonts).then((f) => f && setInstalled(f)), []);
  return (
    <div className="look-editor">
      <div className="look-fields"><SubtitleFields value={value} set={set} installed={installed} /></div>
      <div className="look-live">
        <LookView name={look || 'clean'} palette={palette} subtitles={value} tall={shape === '9:16'} play />
        {formats.length > 1 && <div className="toolbar"><Segments label="Shape" options={formats} on={shape} set={setShape} /></div>}
      </div>
    </div>
  );
};

/** Urdu is always written in Jameel Noori Nastaleeq. When this PC does not have it, here is where to give it. */
export const UrduFont: React.FC = () => {
  const {attempt, say, found} = useApp();
  const [font, setFont] = useState<string | null>();
  const look = () => void attempt(call.urduFont).then(setFont);
  useEffect(look, []);
  if (font === undefined) return null;
  const pick = async () => {
    const path = await choose({title: 'The Urdu font', defaultPath: found.settings.fontsDir || undefined, filters: [{name: 'Fonts', extensions: ['ttf', 'otf']}]});
    if (path && (await attempt(() => call.setUrduFont(path).then(() => true)))) {
      say('Urdu text is written with this font now.');
      look();
    }
  };
  return font
    ? <p className="hint">Urdu text is written right to left in {font.replace(/\.[^.]+$/, '')}. <button type="button" className="link" onClick={() => void pick()}>Pick another font file</button></p>
    : <Note icon="warn">Urdu text needs the font Jameel Noori Nastaleeq Kasheeda, which is not on this PC. <button type="button" className="link" onClick={() => void pick()}>Pick font file</button></Note>;
};

/** The three choices about subtitles, where he makes and exports the video: on or off, which kind, and punctuation. */
export const SubtitleChoice: React.FC<{p: Project; set: (c: Partial<Project>) => void; disabled?: boolean}> = ({p, set, disabled}) => {
  const {look, palette} = splitLook(p);
  const theme = dressedLook(look || 'clean', palette);
  const now = p.subtitles ?? theme.subtitles ?? defaultSubtitles(theme);
  const kinds = Object.entries(CAPTIONS) as [CaptionName, (typeof CAPTIONS)[CaptionName]][];
  return (
    <Panel title="Subtitles">
      <Row label="Subtitles" help="Every spoken word on screen, in time with the voice. The SRT file comes with the export either way."><Switch label="Subtitles" on={p.captions} disabled={disabled} set={(captions) => set({captions})} /></Row>
      {p.captions && (
        <>
          <Row label="Which kind" help={CAPTIONS[now.style]?.about}>
            <select aria-label="Which kind of subtitles" value={now.style} disabled={disabled} onChange={(e) => set({subtitles: worn(now, e.target.value as CaptionName)})}>
              {kinds.map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
            </select>
          </Row>
          <Row label="Punctuation" help="Off: no full stops, commas or question marks on screen or in the SRT file. Apostrophes stay."><Switch label="Punctuation" on={p.punctuation !== false} disabled={disabled} set={(on) => set({punctuation: on})} /></Row>
        </>
      )}
    </Panel>
  );
};
