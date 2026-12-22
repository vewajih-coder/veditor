import React, {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {TYPES} from './types';
import type {PlayerRef} from '../engine/src/FilmPlayer';
import {defaultSubtitles} from '../engine/src/look';
import type {PreviewNote} from '../engine/src/project-file';
import {mapSrc} from '../engine/src/story/slots';
import {beatsOn, heard} from '../engine/src/story/sound';
import type {NameTitle, StoryProject} from '../engine/src/story/types';
import {isUrdu} from '../engine/src/story/words';
import {ago, call, dressedLook, fileUrl, splitLook, voiceOf, withFontFile, withFontFiles, type Project, type Way} from './api';
import {useApp} from './App';
import {useAi} from './Providers';
import {StepAi, StoryTask, type StageProps} from './Research';
import {clock, cutsOf, fileOf, type CutName, type Film, type FilmLine, type FilmScene, type Say, type Word} from './story';
import {SoundsTab} from './Sounds';
import {TextLine} from './Transcribe';
import {SubtitleChoice} from './Subtitles';
import {sameWay, WayPick} from './Ways';
import {Button, Confirm, Dialog, Field, Icon, Note, Segments, type IconName} from './ui';

const FilmPlayer = lazy(() => import('../engine/src/FilmPlayer'));
const FPS = 30;
const id = () => `n${Math.random().toString(36).slice(2, 8)}`;
const fine = (t: number) => `${clock(t)}.${Math.floor((t % 1) * 10)}`;

/** Every track that can be looked at and approved on its own. */
type Tab = {id: string; label: string; icon: IconName};
const GRAPHICS: Tab[] = [
  {id: 't1', label: 'Animations', icon: 'animate'}, {id: 't2', label: 'Lists', icon: 'list'}, {id: 't3', label: 'Titles', icon: 'titles'}, {id: 't4b', label: 'Images', icon: 'imageMotion'},
];
const OTHERS: Tab[] = [{id: 'names', label: 'Name titles', icon: 'talkingHead'}, {id: 'captions', label: 'Subtitles', icon: 'captions'}, {id: 't5', label: 'Voice', icon: 'mic'}, {id: 'sounds', label: 'Music and sounds', icon: 'pulse'}];

/** The film as the player reads it. The export gets the same from props_of() in studio/film.py. */
const projectOf = (film: Film, p: Project, path: string, small: boolean, urdu: string | null, stamps: Map<string, number>, only: string | null): StoryProject => {
  const {look, palette} = splitLook(p);
  const theme = dressedLook(look || 'clean', palette);
  const here = (f: string, at = 0) => fileUrl(`${path}\\${f.replaceAll('/', '\\')}`, at);
  return {
    mode: 'story', fps: FPS, duration: film.duration, theme: withFontFiles(theme), palette: null, words: film.words, names: film.names, only: only ? [only] : null,
    scenes: film.scenes.map((s) => (s.track === 't4b' ? {...s, props: mapSrc(s.props, (f) => here(f, stamps.get(f)))} : s)),
    layers: (film.layers ?? []).map((s) => (s.track === 't4b' ? {...s, props: mapSrc(s.props, (f) => here(f, stamps.get(f)))} : s)),
    subtitles: p.captions ? withFontFile(p.subtitles ?? theme.subtitles ?? defaultSubtitles(theme)) : null, punctuation: p.punctuation !== false,
    voice: film.sound ? here(film.sound) : null,
    bed: film.music ? {...film.music, file: here(film.music.file)} : null, effects: heard(film.effects ?? [], film.scenes, p.sfx || 'track').map((e) => ({...e, file: here(e.file)})),
    footage: film.footage ? {src: here(small ? '.cache/film/footage.mp4' : film.footage.file, film.made), face: film.footage.face} : null,
    urdu: urdu ? fileUrl(urdu, 0) : null,
    titles: p.titles ?? null,
  };
};

/** Where TikTok, Reels and Shorts put their own buttons and captions, as shares of the frame. Roughly: they move with every update. */
const APPS: Record<string, {top: number; bottom: number; side: [number, number]}> = {
  TikTok: {top: 0.075, bottom: 0.19, side: [0.4, 0.78]}, Reels: {top: 0.08, bottom: 0.19, side: [0.47, 0.8]}, Shorts: {top: 0.07, bottom: 0.17, side: [0.42, 0.81]},
};
const AppButtons: React.FC<{app: string}> = ({app}) => {
  const a = APPS[app];
  if (!a) return null;
  return (
    <div className="app-over" aria-hidden>
      <i style={{top: 0, left: 0, right: 0, height: `${a.top * 100}%`}}><b>{app}</b></i>
      <i style={{bottom: 0, left: 0, right: 0, height: `${a.bottom * 100}%`}}><b>@name</b><span>Caption and sound</span></i>
      <em style={{top: `${a.side[0] * 100}%`, height: `${(a.side[1] - a.side[0]) * 100}%`}}>{[0, 1, 2, 3].map((n) => <u key={n} />)}</em>
    </div>
  );
};

/** The frame now, for small parts that follow the playback without drawing the whole page again. */
const useFrame = (player: PlayerRef | null) => {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!player) return;
    const on = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    player.addEventListener('frameupdate', on);
    setFrame(player.getCurrentFrame());
    return () => player.removeEventListener('frameupdate', on);
  }, [player]);
  return frame;
};

const Transport: React.FC<{player: PlayerRef | null; long: number}> = ({player, long}) => {
  const frame = useFrame(player);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!player) return;
    const on = () => setPlaying(true), off = () => setPlaying(false);
    player.addEventListener('play', on);
    player.addEventListener('pause', off);
    player.addEventListener('ended', off);
    return () => (player.removeEventListener('play', on), player.removeEventListener('pause', off), player.removeEventListener('ended', off));
  }, [player]);
  return (
    <div className="transport">
      <button type="button" className="icon-btn big" aria-label={playing ? 'Pause' : 'Play'} onClick={(e) => player?.toggle(e)}><Icon name={playing ? 'pause' : 'play'} size={20} /></button>
      <input type="range" aria-label="Time" min={0} max={Math.max(1, Math.ceil(long * FPS) - 1)} value={frame} onChange={(e) => player?.seekTo(Number(e.target.value))} />
      <output>{fine(frame / FPS)} of {clock(long)}</output>
    </div>
  );
};

const Cursor: React.FC<{player: PlayerRef | null; long: number}> = ({player, long}) => <i className="cursor" style={{left: `${(useFrame(player) / FPS / long) * 100}%`}} />;

/** Every track as a row of blocks over the whole length. */
const Timeline: React.FC<{film: Film; rows: Tab[]; on: string; player: PlayerRef | null; choose: (tab: string) => void; seek: (t: number) => void}> = ({film, rows, on, player, choose, seek}) => {
  const blocks = (tab: string): {id: string; start: number; end: number; about: string}[] =>
    tab === 't5' ? film.lines.map((l) => ({...l, about: l.text})) : tab === 'names' ? film.names.map((n) => ({...n, about: n.name})) : tab === 'sounds' ? (film.effects ?? []).map((e) => ({id: e.id, start: e.at, end: e.at + Math.max(0.3, film.duration / 160), about: e.name})) : tab === 'captions' ? [] : [...film.scenes, ...(film.layers ?? [])].filter((s) => s.track === tab).map((s) => ({...s, about: `${TYPES.get(s.type)}: ${s.idea || s.text}`}));
  const full = rows.map((r) => ({...r, list: blocks(r.id)})).filter((r) => r.list.length);
  const notes = film.notes.filter((n) => n.state === 'open');
  const beats = useMemo(() => (film.music ? beatsOn(film.music, film.duration) : []), [film.music, film.duration]);
  const every = beats.length > 260 ? 4 : 1;
  return (
    <div className="tl">
      {full.map((r) => (
        <React.Fragment key={r.id}>
          <button type="button" className={on === r.id ? 'on' : ''} onClick={() => choose(r.id)}>{r.label}</button>
          <div className={on === 'all' || on === r.id ? '' : 'dim'}>{r.list.map((b) => <button type="button" tabIndex={-1} key={b.id} title={`${clock(b.start)}  ${b.about}`} aria-label={`${r.label} at ${clock(b.start)}`} style={{left: `${(b.start / film.duration) * 100}%`, width: `${(Math.min(b.end, film.duration) - b.start) / film.duration * 100}%`}} onClick={() => seek(b.start + Math.min(0.7, (b.end - b.start) / 2))} />)}</div>
        </React.Fragment>
      ))}
      {!!beats.length && <><button type="button" className={on === 'sounds' ? 'on' : ''} onClick={() => choose('sounds')}>Beat</button><div className="beats" aria-hidden>{beats.map((b, i) => i % every === 0 && <i key={i} className={i % (every * 4) === 0 ? 'strong' : ''} style={{left: `${(b / film.duration) * 100}%`}} />)}</div></>}
      <div className="tl-over">{notes.map((n) => <b key={n.id} title={n.text} style={{left: `${(n.at / film.duration) * 100}%`}} />)}<Cursor player={player} long={film.duration} /></div>
    </div>
  );
};

const Slider: React.FC<{label: string; help: string; shown: string; value: number; min: number; max: number; step: number; disabled: boolean; set: (v: number) => void}> = ({label, help, shown, set, ...input}) => (
  <div className="slider"><label><span><b>{label}</b><output>{shown}</output></span><input type="range" {...input} onChange={(e) => set(Number(e.target.value))} /></label><p className="hint">{help}</p></div>
);

type Ask = {speed?: number; pitch?: number; gap?: number; again?: string[]; lines?: Record<string, {take?: string; trim?: [number, number] | null; say?: Say | null}>};
const VoiceTab: React.FC<{film: Film; p: Project; locked: boolean; here: (f: string) => string; seek: (t: number) => void; run: (ask: Ask) => void; brief: () => void}> = ({film, p, locked, here, seek, run, brief}) => {
  const v = film.voice;
  const [draft, setDraft] = useState(v);
  const [editing, setEditing] = useState<FilmLine>();
  useEffect(() => setDraft(film.voice), [film.version]);
  if (!v || !draft) return <p className="soft">{film.footage || film.sound ? 'This video uses your own recording, so nothing reads the script.' : 'No voice reads this video. The times are estimates from the length of each line.'}{!film.footage && !film.sound && <> <button type="button" className="link" onClick={brief}>Choose a voice in the Brief</button>, then make the tracks again.</>}</p>;
  const now = voiceOf(v.name), chosen = voiceOf(p.voice);
  const changed = draft.speed !== v.speed || draft.pitch !== v.pitch || draft.gap !== v.gap;
  return (
    <>
      {p.voice && p.voice !== v.name && <Note icon="warn">The Brief now says {chosen?.label ?? 'another voice'}. <button type="button" className="link" disabled={locked} onClick={() => run({})}>Record it again with {chosen?.label ?? 'that voice'}</button></Note>}
      {p.voice === v.name && !sameWay(p.way, v.way) && <Note icon="warn">The Brief now asks for another way of speaking: {p.way?.label ?? 'as it is'}. <button type="button" className="link" disabled={locked} onClick={() => run({})}>Record it that way</button></Note>}
      <p className="soft">Read by {now?.label ?? v.name}{v.way && `, ${v.way.label}`}. Every change moves the graphics along with the words. <button type="button" className="link" onClick={brief}>Choose another voice, or clone yours</button></p>
      <Slider label="Speed" shown={`${draft.speed.toFixed(2)}x`} help="How fast the voice talks. 1.00 is how it was recorded." value={draft.speed} min={0.7} max={1.4} step={0.05} disabled={locked} set={(speed) => setDraft({...draft, speed})} />
      <Slider label="Pitch" shown={draft.pitch ? `${draft.pitch > 0 ? '+' : ''}${draft.pitch}` : 'As it is'} help="Higher or lower, in half tones, without changing the speed." value={draft.pitch} min={-5} max={5} step={0.5} disabled={locked} set={(pitch) => setDraft({...draft, pitch})} />
      <Slider label="Pause between lines" shown={`${draft.gap.toFixed(2)} s`} help="A new section gets a little more." value={draft.gap} min={0.05} max={1.2} step={0.05} disabled={locked} set={(gap) => setDraft({...draft, gap})} />
      <div className="toolbar"><Button look={changed ? 'main' : 'plain'} disabled={!changed || locked} onClick={() => run({speed: draft.speed, pitch: draft.pitch, gap: draft.gap})}>Use these</Button>{changed && <Button look="quiet" onClick={() => setDraft(v)}>Put back</Button>}</div>
      <ul className="film-lines">
        {film.lines.map((l) => (
          <li key={l.id}>
            <button type="button" className="line-time" aria-label={`Play from ${clock(l.start)}`} onClick={() => seek(l.start)}>{clock(l.start)}</button>
            <span dir="auto">{l.text}{said(l) && <em className="hint"> {said(l)}</em>}</span>
            <button type="button" className="icon-btn" aria-label={`How this line is said: ${l.text}`} title="How this line is said" disabled={locked} onClick={() => setEditing(l)}><Icon name="trimTakes" size={16} /></button>
          </li>
        ))}
      </ul>
      {editing && <TakeDialog l={editing} speed={v.speed} voice={v.name} own={!!now?.own} here={here} close={() => setEditing(undefined)} run={(ask) => (setEditing(undefined), run(ask))} />}
    </>
  );
};

/** What is special about a line, in a few words. */
const said = (l: FilmLine) => {
  const s = l.say ?? {};
  return [s.way?.label, l.trim && 'trimmed', s.speed && `${s.speed.toFixed(2)}x`, s.pitch && `pitch ${s.pitch > 0 ? '+' : ''}${s.pitch}`, (s.before || s.after) && 'longer pause', s.strong?.length && 'stressed'].filter(Boolean).join(', ');
};
const USUAL = {speed: 1, pitch: 0, before: 0, after: 0, strong: [] as number[]};

/** One line of the voice: how it is said, its takes, and where it starts and ends. */
const TakeDialog: React.FC<{l: FilmLine; speed: number; voice: string; own: boolean; here: (f: string) => string; close: () => void; run: (ask: Ask) => void}> = ({l, speed, voice, own, here, close, run}) => {
  const last = Number(l.take?.split('-')[1] ?? 1), stem = l.take?.split('-')[0] ?? '';
  const [take, setTake] = useState(last);
  const [count, setCount] = useState(last);
  const long = l.seconds ?? 1;
  const [trim, setTrim] = useState<[number, number]>(l.trim ?? [0, long]);
  const [how, setHow] = useState<typeof USUAL & {way?: Way}>({...USUAL, ...l.say});
  const sound = useRef<HTMLAudioElement>(null);
  const url = (n: number) => here(`audio/takes/${stem}-${n}.wav`);
  // Later takes than the chosen one: there is no list, so the next file is asked for until one is missing.
  useEffect(() => {
    let on = true;
    const next = async (n: number): Promise<void> => {
      const there = await new Promise<boolean>((ok) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => ok(true); a.onerror = () => ok(false); a.src = url(n); });
      if (there && on) { setCount(n); await next(n + 1); }
    };
    void next(last + 1);
    return () => void (on = false);
  }, []);
  const other = take !== last;
  const listen = () => {
    const a = sound.current;
    if (!a) return;
    a.currentTime = other ? 0 : trim[0];
    a.playbackRate = speed * how.speed;
    void a.play();
  };
  const cut = !other && (trim[0] > 0.005 || trim[1] < long - 0.005);
  const sameHow = JSON.stringify(how) === JSON.stringify({...USUAL, ...l.say});
  const same = !other && sameHow && JSON.stringify(cut ? trim : null) === JSON.stringify(l.trim ?? null);
  const words = l.text.split(/\s+/).filter(Boolean);
  const flip = (i: number) => setHow({...how, strong: how.strong.includes(i) ? how.strong.filter((x) => x !== i) : [...how.strong, i].sort((a, b) => a - b)});
  return (
    <Dialog title="How this line is said" close={close}>
      <div className="field"><span className="field-label">Click the words to stress</span><div className="stress" dir="auto">{words.map((w, i) => <button key={i} type="button" aria-pressed={how.strong.includes(i)} onClick={() => flip(i)}>{w}</button>)}</div></div>
      <details className="line-way"><summary>Way of speaking: {how.way?.label ?? 'like the rest of the video'}</summary><WayPick line voice={voice} value={how.way} set={(way) => setHow({...how, way})} urdu={/[\u0600-\u06FF]/.test(l.text)} /></details>
      <div className="two">
        <Slider label="Speed" shown={`${how.speed.toFixed(2)}x`} help="On top of the speed of the whole voice." value={how.speed} min={0.6} max={1.5} step={0.05} disabled={false} set={(speed) => setHow({...how, speed})} />
        <Slider label="Pitch" shown={how.pitch ? `${how.pitch > 0 ? '+' : ''}${how.pitch}` : 'As it is'} help="You hear it after you press Use this." value={how.pitch} min={-6} max={6} step={0.5} disabled={false} set={(pitch) => setHow({...how, pitch})} />
        <Slider label="Extra pause before" shown={`${how.before.toFixed(1)} s`} help="Added to the pause between lines." value={how.before} min={0} max={3} step={0.1} disabled={false} set={(before) => setHow({...how, before})} />
        <Slider label="Extra pause after" shown={`${how.after.toFixed(1)} s`} help="Lets the line sink in." value={how.after} min={0} max={3} step={0.1} disabled={false} set={(after) => setHow({...how, after})} />
      </div>
      {count > 1 && <Segments label="Take" options={Array.from({length: count}, (_, i) => `Take ${i + 1}`)} on={`Take ${take}`} set={(s) => setTake(Number(s.slice(5)))} />}
      <audio ref={sound} src={url(take)} onTimeUpdate={(e) => !other && e.currentTarget.currentTime >= trim[1] && e.currentTarget.pause()} />
      {other ? <p className="hint">Use this take first. Then it can be trimmed.</p> : (
        <div className="two">
          <Field label={`Starts at ${trim[0].toFixed(2)} s`}><input type="range" min={0} max={long} step={0.01} value={trim[0]} onChange={(e) => setTrim([Math.min(Number(e.target.value), trim[1] - 0.2), trim[1]])} /></Field>
          <Field label={`Ends at ${trim[1].toFixed(2)} s of ${long.toFixed(2)}`}><input type="range" min={0} max={long} step={0.01} value={trim[1]} onChange={(e) => setTrim([trim[0], Math.max(Number(e.target.value), trim[0] + 0.2)])} /></Field>
        </div>
      )}
      <p className="hint">{own ? 'A cloned voice says a line a little differently every time. The earlier takes are kept.' : 'The built-in voices say the same words the same way each time. For another reading, change the words in the script.'}</p>
      <div className="actions">
        <Button icon="play" className="first" onClick={listen}>Listen</Button>
        {own && <Button icon="refresh" onClick={() => run({again: [l.id]})}>Record another take</Button>}
        <Button look="main" disabled={same} onClick={() => run({lines: {[l.id]: {say: how, ...(other ? {take: `${stem}-${take}`} : {trim: cut ? trim : null})}}})}>{other ? 'Use this take' : 'Use this'}</Button>
      </div>
    </Dialog>
  );
};

/** How close two words are written, 0 to 1. */
const alike = (a: string, b: string) => {
  const d = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) for (let j = 1, was = i - 1, keep = (d[0] = i); j <= b.length; j++, was = keep) { keep = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, was + (a[i - 1] === b[j - 1] ? 0 : 1)); }
  return 1 - d[b.length] / Math.max(a.length, b.length, 1);
};
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const CaptionsTab: React.FC<{film: Film; p: Project; locked: boolean; setWords: (line: FilmLine, words: Word[]) => void; set: (c: Partial<Project>) => void; play: (t: number) => void}> = ({film, p, locked, setWords, set, play}) => {
  const [only, setOnly] = useState(false);
  const names = (p.names ?? '').split(/[,،\n]/).map((n) => n.trim()).filter((n) => n.length > 2 && !n.includes(' '));
  // Words that look like one of his names but are spelled another way.
  const asNamed = (w: string) => names.find((n) => bare(n) !== bare(w) && bare(w).length > 2 && alike(bare(n), bare(w)) >= 0.7) ?? (names.find((n) => bare(n) === bare(w) && !w.includes(n)));
  const rows = useMemo(() => film.lines.map((l, i) => ({l, words: film.words.filter((w) => w.start + 0.001 >= (i ? l.start : -1) && w.start + 0.001 < (film.lines[i + 1]?.start ?? Infinity))})).filter((r) => r.words.length), [film.lines, film.words]);
  const odd = rows.flatMap((r) => r.words.flatMap((w) => { const right = asNamed(w.word); return right ? [{...r, w, right}] : []; }));
  const shown = only ? rows.filter((r) => odd.some((o) => o.l === r.l)) : rows;
  const fix = (o: (typeof odd)[number]) => setWords(o.l, o.words.map((w) => (w === o.w ? {...w, word: w.word.replace(/[\p{L}\p{N}'’-]+/u, o.right)} : w)));
  if (!p.captions) return <SubtitleChoice p={p} set={set} disabled={locked} />;
  return (
    <>
      <SubtitleChoice p={p} set={set} disabled={locked} />
      <p className="soft">Read them once before they go on the video. Click a line to correct it. The voice and the times stay.</p>
      <Field label="Names and special words" hint="With commas between them. Words that look like one of these are pointed out below."><input value={p.names ?? ''} maxLength={400} onChange={(e) => set({names: e.target.value})} /></Field>
      {odd.length > 0 && (
        <div className="notes">
          {odd.slice(0, 8).map((o) => <Note key={`${o.l.id}${o.w.start}`} icon="pencil"><b>{o.w.word}</b> at {clock(o.w.start)}: did you mean {o.right}? <button type="button" className="link" disabled={locked} onClick={() => fix(o)}>Correct it</button></Note>)}
          {odd.length > 8 && <button type="button" className="link" onClick={() => setOnly(!only)}>{only ? 'Show every line' : `Show all ${odd.length}`}</button>}
        </div>
      )}
      <ul className="lines" inert={locked}>{shown.map((r) => <TextLine key={`${r.l.id}${r.words.length}`} words={r.words} set={(next) => setWords(r.l, next)} play={play} />)}</ul>
    </>
  );
};

const NamesTab: React.FC<{film: Film; locked: boolean; at: () => number; set: (names: NameTitle[]) => void; seek: (t: number) => void}> = ({film, locked, at, set, seek}) => (
  <>
    <p className="soft">Says who is speaking or what is shown, low in the picture, in the colours and fonts of the style. Optional.</p>
    {film.names.map((n) => {
      const change = (c: Partial<NameTitle>) => set(film.names.map((x) => (x === n ? {...n, ...c} : x)));
      return (
        <div key={n.id} className="name-title">
          <button type="button" className="line-time" aria-label={`Go to ${clock(n.start)}`} onClick={() => seek(n.start + 1)}>{clock(n.start)}</button>
          <div>
            <input aria-label="Name" placeholder="Name" maxLength={60} disabled={locked} value={n.name} onChange={(e) => change({name: e.target.value})} />
            <input aria-label="Who that is" placeholder="Who that is, optional" maxLength={80} disabled={locked} value={n.role ?? ''} onChange={(e) => change({role: e.target.value})} />
            <div className="toolbar"><Button look="quiet" disabled={locked} onClick={() => { const start = Math.round(at() * 100) / 100; change({start, end: start + n.end - n.start}); }}>Start it here</Button><label className="seconds">Seconds <input type="number" min={1} max={20} step={0.5} disabled={locked} value={Math.round((n.end - n.start) * 10) / 10} onChange={(e) => Number(e.target.value) >= 1 && change({end: n.start + Math.min(20, Number(e.target.value))})} /></label></div>
          </div>
          <button type="button" className="icon-btn" aria-label={`Remove ${n.name || 'this name title'}`} disabled={locked} onClick={() => set(film.names.filter((x) => x !== n))}><Icon name="trash" size={16} /></button>
        </div>
      );
    })}
    <div><Button icon="plus" disabled={locked} onClick={() => { const start = Math.round(at() * 100) / 100; set([...film.names, {id: id(), start, end: start + 4, name: 'Name', role: ''}]); seek(start + 1); }}>Add one at this moment</Button></div>
  </>
);

const STATE = {open: 'Open', applied: 'Changed', undone: 'Not in this version'} as const;
const NoteRow: React.FC<{n: PreviewNote; locked: boolean; set: (n: PreviewNote | null) => void; seek: (t: number) => void}> = ({n, locked, set, seek}) => (
  <li className={n.state}>
    <button type="button" className="line-time" aria-label={`Go to ${fine(n.at)}`} onClick={() => seek(n.at)}>{fine(n.at)}</button>
    <div>
      {n.state === 'open' ? <textarea rows={2} aria-label={`Note at ${fine(n.at)}`} disabled={locked} value={n.text} onChange={(e) => set({...n, text: e.target.value, said: undefined})} /> : <p dir="auto">{n.text}</p>}
      {n.said && <p className="hint">{n.said}</p>}
      <span className="hint">{n.by === 'ai' && n.state === 'open' ? 'Found by the AI. Remove it if you disagree.' : STATE[n.state]}{n.version ? `, version ${n.version}` : ''}{n.spot ? ', with a spot' : ''}</span>
      {n.state === 'undone' && <button type="button" className="link" disabled={locked} onClick={() => set({...n, state: 'open', version: undefined, said: undefined})}>Ask again</button>}
    </div>
    {n.state === 'open' && <button type="button" className="icon-btn" aria-label="Remove this note" disabled={locked} onClick={() => set(null)}><Icon name="trash" size={16} /></button>}
  </li>
);

export const Animate: React.FC<StageProps> = ({p, set, story, path, go}) => {
  const {name: ai, ready} = useAi(p);
  const {attempt, say} = useApp();
  const cuts = cutsOf(p);
  const [cut, setCut] = useState<CutName>('main');
  const on = cuts.includes(cut) ? cut : 'main';
  const formats = cuts.length > 1 ? [on === 'main' ? '16:9' : '9:16'] : p.formats;
  const [shape, setShape] = useState(formats[0]);
  const form = formats.includes(shape) ? shape : formats[0];
  const tall = form === '9:16';
  const [tab, setTab] = useState('all');
  const [app, setApp] = useState('No app');
  const [again, setAgain] = useState(false);
  const [writing, setWriting] = useState<{at: number; spot?: [number, number]; text: string}>();
  const [urdu, setUrdu] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerRef | null>(null);
  const [scene, setScene] = useState('');
  const keep = useCallback((r: PlayerRef | null) => setPlayer(r), []);

  const file = fileOf('film', on);
  const film = story.data?.[file];
  const board = story.data?.[fileOf('board', on)];
  const stamps = useMemo(() => new Map(story.data?.media.map((m) => [m.file, m.at])), [story.data?.media]);
  const hasUrdu = useMemo(() => !!film && isUrdu(JSON.stringify([film.words, film.scenes.map((s) => s.props), film.names])), [film]);
  useEffect(() => void (hasUrdu && attempt(call.urduFont).then((f) => setUrdu(f ?? null))), [hasUrdu]);
  // Only what is drawn counts: typing a note must not load the whole player again.
  const project = useMemo(() => film && projectOf(film, p, path, !!story.data?.smallFootage, urdu, stamps, tab === 'all' || tab === 't5' || tab === 'sounds' || tab === 'notes' ? null : tab),
    [film?.scenes, film?.layers, film?.words, film?.names, film?.sound, film?.music, film?.effects, film?.duration, film?.footage, p.sfx, p.look, p.palette, p.captions, p.subtitles, path, story.data?.smallFootage, urdu, stamps, tab]);

  const time = () => (player?.getCurrentFrame() ?? 0) / FPS;
  const seek = useCallback((t: number) => (player?.pause(), player?.seekTo(Math.round(t * FPS))), [player]);
  const playFrom = useCallback((t: number) => (player?.seekTo(Math.round(t * FPS)), player?.play()), [player]);
  useEffect(() => {
    if (!player || !film) return;
    const now = () => setScene(film.scenes.find((s) => time() >= s.start && time() < s.end)?.id ?? '');
    player.addEventListener('frameupdate', now);
    now();
    return () => player.removeEventListener('frameupdate', now);
  }, [player, film?.scenes]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, button, dialog') || document.querySelector('dialog[open]')) return;
      if (e.key === ' ') player?.toggle();
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') player?.seekTo(Math.max(0, player.getCurrentFrame() + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : FPS)));
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [player]);

  if (!story.data) return null;
  const busy = !!story.live;
  const shapes = cuts.length > 1 && <Segments label="Version" options={['16:9', '9:16']} on={on === 'main' ? '16:9' : '9:16'} set={(x) => (setCut(x === '16:9' ? 'main' : 'vertical'), setWriting(undefined))} />;
  const make = () => void story.run('film', on).then((ok) => ok && set({stage: 'animate'}));

  if (!film || !project) {
    const can = !!board?.approved;
    return (
      <div className="story">
        <StoryTask story={story} />
        {shapes}
        {!busy && (
          <section className="start">
            <h2>Nothing is moving yet</h2>
            <p>{!can ? 'Approve the storyboard first.' : p.mode === 'footage' ? 'Your recording is cut as you set it on the Talking head page, and the graphics go over it.' : p.voice && p.tracks.includes('t5') ? `${voiceOf(p.voice)?.label ?? 'The voice'} reads the script, every word gets its exact time, and the graphics move with them.` : 'No voice is chosen, so the graphics move in estimated times, or in the exact times of your transcript.'}</p>
            {can ? <Button look="main" icon="animate" onClick={make}>Make the moving tracks</Button> : <Button look="main" onClick={() => go('storyboard')}>Go to the storyboard</Button>}
          </section>
        )}
      </div>
    );
  }

  const change = (c: Partial<Film>) => story.edit(file, {...film, ...c});
  const used = (t: Tab) => [...film.scenes, ...(film.layers ?? [])].some((s) => s.track === t.id);
  const tabs: Tab[] = [...GRAPHICS.filter(used), ...OTHERS.filter((t) => t.id === 'names' || t.id === 'sounds' || (t.id === 'captions' ? p.captions || film.words.length > 0 : !!film.voice || p.tracks.includes('t5')))];
  const toApprove = tabs.filter((t) => (t.id === 'names' ? film.names.length : t.id === 'captions' ? p.captions : t.id === 't5' ? film.voice : t.id === 'sounds' ? film.music || (p.sfx !== 'off' && film.effects?.length) : true));
  const left = toApprove.filter((t) => !film.approved[t.id]);
  const open = film.notes.filter((n) => n.state === 'open');
  const written = open.filter((n) => n.text.trim()).length;
  const outdated = board && board.approved !== film.board;
  const versions = story.data.versions[on];
  const goTo = (v: number) => void story.save().then(async (ok) => {
    if (!ok || !(await attempt(() => call.restoreFilm(path, on, v).then(() => true)))) return;
    await story.reload();
    say(`This is version ${v} again. Every other version is kept.`);
  });
  const addNote = () => {
    if (!writing?.text.trim()) return setWriting(undefined);
    const s = film.scenes.find((x) => writing.at >= x.start && writing.at < x.end && (tab === 'all' || tab === 'notes' || x.track === tab)) ?? film.scenes.find((x) => writing.at >= x.start && writing.at < x.end);
    change({notes: [...film.notes, {id: id(), at: Math.round(writing.at * 100) / 100, scene: s?.id ?? '', track: s?.track ?? 't1', text: writing.text.trim(), state: 'open', shape: form, ...(writing.spot ? {spot: writing.spot} : {})}]});
    setWriting(undefined);
  };
  const startNote = (spot?: [number, number]) => {
    player?.pause();
    setWriting((w) => ({at: time(), text: w?.text ?? '', spot: spot ?? w?.spot}));
  };
  const setWords = (l: FilmLine, next: Word[]) => {
    const i = film.lines.indexOf(l), from = i ? l.start : -1, until = film.lines[i + 1]?.start ?? Infinity;
    const inside = (w: Word) => w.start + 0.001 >= from && w.start + 0.001 < until;
    const at = film.words.findIndex(inside);
    change({
      words: [...film.words.slice(0, at), ...next, ...film.words.slice(at).filter((w) => !inside(w))],
      lines: film.lines.map((x) => (x === l ? {...l, shown: next.map((w) => w.word).join(' ')} : x)),
      approved: without(film.approved, 'captions'),
    });
  };
  const approve = async () => {
    change({approved: Object.fromEntries(toApprove.map((t) => [t.id, film.approved[t.id] ?? Date.now()]))});
    if (!(await story.save())) return;
    const next = cuts.find((c) => c !== on && !Object.keys(story.data![fileOf('film', c)]?.approved ?? {}).length);
    if (next) return setCut(next);
    set({stage: 'export'});
    say('The tracks are approved.');
  };
  const now = tabs.find((t) => t.id === tab);
  const listed: FilmScene[] = now && GRAPHICS.some((g) => g.id === now.id) ? [...film.scenes, ...(film.layers ?? [])].filter((s) => s.track === now.id).sort((a, b) => a.start - b.start) : film.scenes;
  const flashes = film.check?.flashes ?? [];
  const here = (f: string) => fileUrl(`${path}\\${f.replaceAll('/', '\\')}`, 0);

  return (
    <div className="story film">
      <StoryTask story={story} />
      <div className="toolbar spread">
        <div className="pills" role="tablist" aria-label="Tracks">
          {[{id: 'all', label: 'Everything', icon: 'layers' as IconName}, ...tabs, {id: 'notes', label: open.length ? `Notes (${open.length})` : 'Notes', icon: 'sceneNotes' as IconName}].map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`pill ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}><Icon name={film.approved[t.id] ? 'check' : t.icon} size={15} />{t.label}</button>
          ))}
        </div>
        <div className="toolbar">
          {shapes}
          {film.parent !== null && versions.some((v) => v.version === film.parent) && <Button look="quiet" disabled={busy} title={`Back to before: ${film.why}`} onClick={() => goTo(film.parent!)}>Undo</Button>}
          {versions.length > 1 && <select className="versions" aria-label="Versions" disabled={busy} value={film.version} onChange={(e) => goTo(Number(e.target.value))}>{versions.map((v) => <option key={v.version} value={v.version}>{`${v.version}. ${v.why.slice(0, 60)}, ${ago(v.made)}`}</option>)}</select>}
          <Button look="quiet" icon="refresh" disabled={busy || !board?.approved} onClick={() => setAgain(true)}>Make them again</Button>
        </div>
      </div>
      <div className="notes">
        {outdated && <Note icon="warn">The storyboard changed after these tracks were made. <button type="button" className="link" disabled={busy || !board?.approved} onClick={() => setAgain(true)}>Make them again</button></Note>}
        {flashes.map((f, i) => <Note key={i} icon="warn">This flashes more than three times a second, which can cause seizures in some people: <button type="button" className="link" onClick={() => seek(f.start)}>{f.shape}, {fine(f.start)} to {fine(f.end)}</button>. Leave a note there to calm it down.</Note>)}
      </div>
      <div className={`stage ${tall ? 'tall' : ''}`}>
        <div className="stage-left">
          <div className="screen" onClick={(e) => {
            if (busy) return;
            const r = e.currentTarget.getBoundingClientRect();
            startNote([Math.round(((e.clientX - r.left) / r.width) * 1000) / 1000, Math.round(((e.clientY - r.top) / r.height) * 1000) / 1000]);
          }} title={busy ? undefined : 'Click a spot to leave a note there'}>
            <Suspense fallback={null}><FilmPlayer key={`${on}${form}`} project={project} tall={tall} player={keep} /></Suspense>
            {tall && <AppButtons app={app} />}
            {writing?.spot && <i className="spot" style={{left: `${writing.spot[0] * 100}%`, top: `${writing.spot[1] * 100}%`}} />}
          </div>
          <Transport player={player} long={film.duration} />
          <Timeline film={film} rows={tabs} on={tab} player={player} choose={setTab} seek={seek} />
          <div className="toolbar">
            <Button icon="sceneNotes" disabled={busy} onClick={() => startNote()}>Note at this moment</Button>
            {formats.length > 1 && <Segments label="Shape" options={formats} on={form} set={(s) => (setShape(s), setWriting(undefined))} />}
            {tall && <Segments label="Buttons of the app over it" options={['No app', ...Object.keys(APPS)]} on={app} set={setApp} />}
          </div>
          {writing && (
            <form className="write-note" onSubmit={(e) => (e.preventDefault(), addNote())}>
              <Field label={`Your note at ${fine(writing.at)}${writing.spot ? ', about the spot you clicked' : ''}`}><textarea autoFocus rows={2} value={writing.text} placeholder="What should change here?" onChange={(e) => setWriting({...writing, text: e.target.value})} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), addNote())} /></Field>
              <div className="toolbar"><Button look="main" type="submit" disabled={!writing.text.trim()}>Add the note</Button><Button look="quiet" type="button" onClick={() => setWriting(undefined)}>Cancel</Button></div>
            </form>
          )}
        </div>
        <section className="block stage-side">
          <header><h2>{tab === 'all' ? 'Every scene' : tab === 'notes' ? 'Notes' : now?.label}</h2>{now && toApprove.includes(now) && <Button look={film.approved[now.id] ? 'plain' : 'quiet'} icon="check" aria-pressed={!!film.approved[now.id]} disabled={busy} onClick={() => change({approved: film.approved[now.id] ? without(film.approved, now.id) : {...film.approved, [now.id]: Date.now()}})}>{film.approved[now.id] ? 'Approved' : 'Approve'}</Button>}</header>
          {tab === 'notes' ? (
            film.notes.length ? <ul className="film-notes">{[...film.notes].sort((a, b) => (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || a.at - b.at).map((n) => <NoteRow key={n.id} n={n} locked={busy} seek={seek} set={(x) => change({notes: x ? film.notes.map((y) => (y.id === n.id ? x : y)) : film.notes.filter((y) => y.id !== n.id)})} />)}</ul>
              : <p className="soft">Click a spot in the picture, or press the button under it. Only the scene you mark changes.</p>
          ) : tab === 't5' ? <VoiceTab film={film} p={p} locked={busy} here={here} seek={playFrom} brief={() => go('brief')} run={(ask) => void story.run('voice', on, ask)} />
          : tab === 'sounds' ? <SoundsTab film={film} sfx={p.sfx || 'track'} setSfx={(sfx) => set({sfx})} locked={busy} at={time} seek={playFrom} set={(c) => change({...c, approved: without(film.approved, 'sounds')})} run={(ask) => void story.run('sounds', on, ask)} />
          : tab === 'captions' ? <CaptionsTab film={film} p={p} locked={busy} set={set} setWords={setWords} play={playFrom} />
          : tab === 'names' ? <NamesTab film={film} locked={busy} at={time} seek={seek} set={(names) => change({names, approved: without(film.approved, 'names'), check: null, duration: Math.max(film.duration, ...names.map((n) => n.end))})} />
          : (
            <>
              {film.footage && tab === 'all' && <div className="field"><span className="field-label">Where you are in the picture</span><div><Segments label="Where you are in the picture" options={['Left', 'Centre', 'Right']} on={{left: 'Left', centre: 'Centre', right: 'Right'}[film.footage.face]} set={(s) => !busy && change({footage: {...film.footage!, face: s.toLowerCase() as 'left'}})} /></div><span className="hint">Cards go on the other side, and 9:16 is cropped around you.</span></div>}
              <ul className="film-lines">
                {listed.map((s) => (
                  <li key={s.id} className={scene === s.id ? 'on' : ''}>
                    <button type="button" className="line-time" aria-label={`Go to ${clock(s.start)}`} onClick={() => seek(s.start + Math.min(0.7, (s.end - s.start) / 2))}>{clock(s.start)}</button>
                    <span dir="auto"><b>{TYPES.get(s.type) ?? s.type}</b> {s.idea || s.text}</span>
                    {film.footage ? <button type="button" className="link" disabled={busy || s.track === 't4b'} title="On a card beside you, or over the whole picture" onClick={() => change({scenes: film.scenes.map((x) => (x === s ? {...s, show: s.show === 'beside' ? 'full' : 'beside'} : x)), approved: without(film.approved, s.track), check: null})}>{s.show === 'beside' ? 'Beside you' : 'Full'}</button> : <span />}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      <footer className="gate">
        <p>
          {busy ? 'You can watch while this runs. Notes wait until it is done.'
            : written ? `${written} note${written === 1 ? '' : 's'}. Only the scenes you marked change, and the version you see now is kept.`
            : !left.length ? 'Every track is approved.'
            : !film.check ? 'Watch it once. Then have it checked for flashing before you approve it.'
            : flashes.length ? 'Flashing was found. See the note at the top of the page.'
            : `No fast flashing was measured${film.looked?.version === film.version ? `, and ${film.looked.by} found ${film.looked.found ? `${film.looked.found} thing${film.looked.found === 1 ? '' : 's'} to look at` : 'nothing wrong'}` : ''}. Check every number, name and quote on screen yourself.`}
        </p>
        <StepAi p={p} story={story} />
        {written ? <Button look="main" disabled={busy || !ready} onClick={() => void story.run('revise', on)}>Change {written === 1 ? 'it' : 'them'} with {ai}</Button> : (
          <>
            <Button look="quiet" icon="sceneReview" disabled={busy || !ready} title="The AI looks at one picture of every scene and leaves notes where something is wrong" onClick={() => void story.run('look', on).then((ok) => ok && setTab('notes'))}>Let {ai} look it over</Button>
            {!left.length ? <Button look="main" onClick={() => go('export')}>Go to export</Button>
              : !film.check ? <Button look="main" disabled={busy} onClick={() => void story.run('flash', on)}>Check for flashing</Button>
              : <Button look="main" disabled={busy} onClick={() => void approve()}>Approve {left.length === toApprove.length ? 'everything' : 'the rest'}</Button>}
          </>
        )}
      </footer>
      {again && <Confirm title="Make the moving tracks again?" text="They are made afresh from the storyboard. Changes you asked for in notes are not in the new ones, but this version is kept and you can go back to it. Takes of the voice, name titles and corrected subtitles stay." yes="Make them again" no="Keep these" onYes={make} close={() => setAgain(false)} />}
    </div>
  );
};

const without = <T,>(o: Record<string, T>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key)) as Record<string, T>;
