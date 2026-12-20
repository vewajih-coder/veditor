// The music and the sound effects of a video: chosen, placed and made louder or softer here, heard in the preview at once.
import React, {useEffect, useRef, useState} from 'react';
import {open} from '@tauri-apps/plugin-dialog';
import {beatsOn, type Effect, type Music, type Sfx} from '../engine/src/story/sound';
import {call, fileUrl, hasEngine, type FoundSound} from './api';
import {useApp} from './App';
import {EngineOffer} from './Engines';
import {clock, type Film} from './story';
import {Button, Dialog, Icon, Note, Segments} from './ui';

const MADE = [['whoosh', 'Whoosh', 'For a change of scene'], ['hit', 'Soft hit', 'For a number or a title that lands'], ['click', 'Click', 'For a button or a page'], ['pop', 'Pop', 'For something small that appears'], ['riser', 'Riser', 'Builds up to the last title']];
export type SoundAsk = {music?: string | null; add?: {what?: string; words?: string; at: number}; again?: string; suggest?: boolean; folder?: string; snap?: boolean};

export const SFX: Record<Sfx, {label: string; help: string}> = {
  track: {label: 'On their own track', help: 'In the video, and as one sound file of their own on the Premiere timeline, so you can change or mute them there.'},
  baked: {label: 'In the animations', help: 'In the video, and every graphic brings its own sounds along into Premiere.'},
  off: {label: 'Off', help: 'No sound effects anywhere. The ones you have are kept for when you turn this on again.'},
};
const names = (Object.keys(SFX) as Sfx[]).map((k) => SFX[k].label);

export const SfxPick: React.FC<{value: Sfx; set: (v: Sfx) => void}> = ({value, set}) => (
  <div className="field"><div><Segments label="Sound effects" options={names} on={SFX[value].label} set={(l) => set((Object.keys(SFX) as Sfx[]).find((k) => SFX[k].label === l)!)} /></div><span className="hint">{SFX[value].help}</span></div>
);

/** Where a sound is from and whether it can be used freely. */
const origin = (e: Effect) => (e.sound ? 'Made on this PC with earshot, free to use' : /^audio\/sounds\/(whoosh|hit|click|pop|riser)\.wav$/.test(e.file) ? 'Made by VEditor, free to use' : 'Your own file, check its licence');

/** His own files from the folder in Settings, or from anywhere. */
const Choose: React.FC<{what: 'music' | 'sounds'; close: () => void; take: (what: string) => void; make?: (words: string) => void}> = ({what, close, take, make}) => {
  const {attempt, found} = useApp();
  const [files, setFiles] = useState<FoundSound[]>([]);
  const [find, setFind] = useState('');
  const [on, setOn] = useState('');
  const [words, setWords] = useState('');
  const sound = useRef<HTMLAudioElement>(null);
  const folder = what === 'music' ? found.settings.musicDir : found.settings.soundsDir;
  useEffect(() => void attempt(() => call.soundFolder(what)).then((f) => f && setFiles(f)), [what]);
  const play = (f: FoundSound) => {
    const a = sound.current;
    if (!a) return;
    if (on === f.path) return a.pause(), setOn('');
    a.src = fileUrl(f.path, f.modified);
    setOn(f.path);
    void a.play().catch(() => setOn(''));
  };
  const browse = () => void open({multiple: false, defaultPath: folder || undefined, filters: [{name: 'Sound', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg']}]}).then((f) => typeof f === 'string' && take(f));
  const shown = files.filter((f) => f.path.toLowerCase().includes(find.toLowerCase())).slice(0, 80);
  return (
    <Dialog title={what === 'music' ? 'Choose the music' : 'Add a sound'} close={close}>
      <audio ref={sound} onEnded={() => setOn('')} />
      {what === 'sounds' && make && (hasEngine('sound-effects') ? (
        <form className="field" onSubmit={(e) => (e.preventDefault(), words.trim() && make(words.trim()))}>
          <label className="field-label" htmlFor="sound-words">Make one from words</label>
          <div className="toolbar"><input id="sound-words" value={words} maxLength={160} placeholder="a soft short paper swish" onChange={(e) => setWords(e.target.value)} /><Button look="main" type="submit" disabled={!words.trim()}>Make it</Button></div>
          <span className="hint">Say what makes the sound and what it is made of, in English.</span>
        </form>
      ) : <EngineOffer id="sound-effects" />)}
      {what === 'sounds' && (
        <div className="field"><span className="field-label">Made by VEditor</span>
          <ul className="film-lines plain">{MADE.map(([id, name, help]) => <li key={id}><Icon name="pulse" size={16} /><span><b>{name}</b> {help}</span><button type="button" className="link" onClick={() => take(id)}>Add</button></li>)}</ul>
        </div>
      )}
      <div className="field"><span className="field-label">{what === 'music' ? 'Your music' : 'Your sounds'}</span>
        {files.length > 8 && <input aria-label="Find a file" placeholder="Find a file" value={find} onChange={(e) => setFind(e.target.value)} />}
        {shown.length ? (
          <ul className="film-lines plain sound-files">{shown.map((f) => <li key={f.path}><button type="button" className="icon-btn" aria-label={`${on === f.path ? 'Stop' : 'Play'} ${f.name}`} onClick={() => play(f)}><Icon name={on === f.path ? 'pause' : 'play'} size={16} /></button><span title={f.path}>{f.name}</span><button type="button" className="link" onClick={() => take(f.path)}>{what === 'music' ? 'Use' : 'Add'}</button></li>)}</ul>
        ) : <p className="hint">{folder ? 'Nothing here with that name.' : `Choose your ${what === 'music' ? 'music' : 'sounds'} folder in Settings, Folders, and its files are listed here.`}</p>}
      </div>
      <p className="hint">The file you choose is copied into this project's folder. Yours stays as it is.</p>
      <div className="actions"><Button icon="folder" className="first" onClick={browse}>Choose another file</Button><Button look="quiet" onClick={close}>Cancel</Button></div>
    </Dialog>
  );
};

const Range: React.FC<{label: string; shown: string; help?: string; value: number; min: number; max: number; step: number; disabled: boolean; set: (v: number) => void}> = ({label, shown, help, set, ...input}) => (
  <div className="slider"><label><span><b>{label}</b><output>{shown}</output></span><input type="range" {...input} onChange={(e) => set(Number(e.target.value))} /></label>{help && <p className="hint">{help}</p>}</div>
);

export const SoundsTab: React.FC<{film: Film; sfx: Sfx; setSfx: (v: Sfx) => void; locked: boolean; at: () => number; seek: (t: number) => void; set: (c: {music?: Music | null; effects?: Effect[]}) => void; run: (ask: SoundAsk) => void}> = ({film, sfx, setSfx, locked, at, seek, set, run}) => {
  const {found} = useApp();
  const [choosing, setChoosing] = useState<{what: 'music' | 'sounds'; at: number}>();
  const m = film.music, effects = [...(film.effects ?? [])].sort((a, b) => a.at - b.at);
  const change = (e: Effect, c: Partial<Effect>) => set({effects: effects.map((x) => (x.id === e.id ? {...x, ...c, suggested: false} : x))});
  const on = m ? beatsOn(m, film.duration) : [];
  const cuts = film.scenes.slice(1).filter((s) => on.length && !on.some((b) => Math.abs(b - s.start) < 0.03)).length;
  return (
    <>
      <h3>Music</h3>
      {!m ? <><p className="soft">Music under the whole video. It goes down by itself while somebody speaks.</p><Button icon="plus" disabled={locked} onClick={() => setChoosing({what: 'music', at: 0})}>Choose music</Button></> : (
        <>
          <p className="with-icon"><Icon name="pulse" size={16} /><span><b>{m.name}</b>, {clock(m.seconds)}{m.bpm ? `, ${Math.round(m.bpm)} beats a minute` : ', no steady beat'}{m.seconds - m.from < film.duration ? '. It is shorter than the video, so it starts again' : ''}</span></p>
          <Range label="How loud" shown={`${m.volume} dB`} value={m.volume} min={-30} max={0} step={1} disabled={locked} set={(volume) => set({music: {...m, volume}})} />
          <Range label="Lower under the voice" shown={m.duck ? `${m.duck} dB` : 'Off'} help="How much it goes down while somebody speaks." value={m.duck} min={0} max={24} step={1} disabled={locked} set={(duck) => set({music: {...m, duck}})} />
          <Range label="Start of the music" shown={`${m.from.toFixed(1)} s`} help="Skips a long beginning." value={m.from} min={0} max={Math.max(0, Math.floor(Math.min(120, m.seconds - 5)))} step={0.1} disabled={locked} set={(from) => set({music: {...m, from}})} />
          {!!on.length && <Note icon="info">{cuts ? <>{cuts} cut{cuts === 1 ? ' is' : 's are'} off the beat. <button type="button" className="link" disabled={locked} onClick={() => run({snap: true})}>Put the cuts on the beat</button>. Each moves a third of a second at most, so the words still fit.</> : 'Every cut is on the beat.'}</Note>}
          <div className="toolbar"><Button disabled={locked} onClick={() => setChoosing({what: 'music', at: 0})}>Other music</Button><Button look="quiet" icon="trash" disabled={locked} onClick={() => set({music: null})}>Remove</Button></div>
        </>
      )}
      <h3>Sound effects</h3>
      <SfxPick value={sfx} set={setSfx} />
      {sfx !== 'off' && <>
      <p className="soft">A few go a long way. Suggested ones are made for the moment something lands or moves, never close together, and go down while somebody speaks.</p>
      {!hasEngine('sound-effects') && <EngineOffer id="sound-effects" />}
      <div className="toolbar"><Button icon="spark" disabled={locked} onClick={() => run({suggest: true, folder: found.settings.soundsDir})}>{effects.some((e) => e.suggested) ? 'Suggest again' : 'Suggest sounds'}</Button><Button icon="plus" disabled={locked} onClick={() => setChoosing({what: 'sounds', at: at()})}>Add one at this moment</Button></div>
      <ul className="film-lines sound-effects">
        {effects.map((e) => (
          <li key={e.id}>
            <button type="button" className="line-time" aria-label={`Play ${e.name} at ${clock(e.at)}`} onClick={() => seek(Math.max(0, e.at - 1))}>{clock(e.at)}</button>
            <div>
              <b>{e.name}</b>
              {e.why && <span className="soft">{e.why}</span>}
              <span className="hint">{origin(e)}</span>
              <label>At <input type="number" min={0} max={film.duration} step={0.05} disabled={locked} value={e.at} onChange={(x) => Number.isFinite(x.target.valueAsNumber) && change(e, {at: Math.min(film.duration, Math.max(0, x.target.valueAsNumber))})} /> s</label>
              <label>Loud <input type="range" aria-label={`How loud: ${e.name}`} min={-30} max={0} step={1} disabled={locked} value={e.volume} onChange={(x) => change(e, {volume: Number(x.target.value)})} /></label>
              {e.words && hasEngine('sound-effects') && <button type="button" className="link" disabled={locked} onClick={() => run({again: e.id})}>Another take</button>}
            </div>
            <button type="button" className="icon-btn" aria-label={`Remove ${e.name}`} disabled={locked} onClick={() => set({effects: effects.filter((x) => x.id !== e.id)})}><Icon name="trash" size={16} /></button>
          </li>
        ))}
      </ul>
      </>}
      {choosing && <Choose what={choosing.what} close={() => setChoosing(undefined)} make={choosing.what === 'sounds' ? (words) => (setChoosing(undefined), run({add: {words, at: choosing.at}})) : undefined} take={(what) => (setChoosing(undefined), run(choosing.what === 'music' ? {music: what} : {add: {what, at: choosing.at}}))} />}
    </>
  );
};
