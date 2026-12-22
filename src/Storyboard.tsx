import {getCurrentWebview} from '@tauri-apps/api/webview';
import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {TYPES} from './types';
import {slots, withSlot, type Slot} from '../engine/src/story/slots';
import {call, fileUrl, splitLook, type FoundMedia, type LibraryFile} from './api';
import {useApp} from './App';
import {useAi} from './Providers';
import {StepAi, StoryTask, type StageProps} from './Research';
import {ChangeBox, OutOfDate, StepDirection} from './Script';
import {changedSince, clock, cutsOf, fileOf, type Board, type CutName, type LibraryPick, type Scene, type Suggestion} from './story';
import {Titles} from './Titles';
import {CollectMedia, LibraryPicker} from './MediaLibrary';
import {Button, Confirm, Dialog, Field, Icon, Note, Pill, Segments, Switch} from './ui';

const PICTURES = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const VIDEOS = ['mp4', 'mov', 'webm', 'm4v', 'mkv'];
const usable = (f: string) => [...PICTURES, ...VIDEOS].includes(f.split('.').pop()!.toLowerCase());
const nameOf = (f: string) => f.split(/[\\/]/).pop()!;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** One picture of one scene: "c12", or "c12/pictures.1" when the scene has several. */
type Asked = {place: string; files: string[]; from?: Suggestion};
const sceneOf = (place: string) => place.split('/')[0];
const keyOf = (place: string) => place.split('/')[1] ?? '';
const placeOf = (scene: string, key: string) => (key ? `${scene}/${key}` : scene);
const isVideo = (f: string) => VIDEOS.includes(f.split('.').pop()!.toLowerCase());
/** Where a linked file is: in the project, or a file of his library used where it is. */
// A network path (\\server or //server) is never shown: opening one can send his Windows sign-in to that machine.
const onDisk = (path: string, file: string) => (/^\s*[\\/][\\/]/.test(file) ? '' : /^[a-zA-Z]:[\\/]/.test(file) ? file : `${path}\\${file.replaceAll('/', '\\')}`);

/** Width and height of a picture or a clip, read by the window itself. */
const sizeOf = (url: string, video: boolean) => new Promise<[number, number] | undefined>((ok) => {
  const e = video ? document.createElement('video') : new Image();
  const done = () => { const [w, h] = e instanceof HTMLVideoElement ? [e.videoWidth, e.videoHeight] : [e.naturalWidth, e.naturalHeight]; ok(w && h ? [w, h] : undefined); };
  if (e instanceof HTMLVideoElement) { e.preload = 'metadata'; e.onloadedmetadata = done; } else e.onload = done;
  e.onerror = () => ok(undefined);
  e.src = url;
});
/** Below this the picture is stretched to fill the frame and looks soft. */
const small = (size?: [number, number]) => !!size && Math.min(size[0] / 1920, size[1] / 1080) < 0.7;

/** Copying files into the project, after saying so. Moving takes the original away, so it is asked separately. */
const LinkFiles: React.FC<{asked: Asked; path: string; close: () => void; done: (place: string, file: string, from?: Suggestion) => void}> = ({asked, path, close, done}) => {
  const {attempt, say} = useApp();
  const [move, setMove] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const n = asked.files.length;
  const go = async () => {
    setBusy(true);
    const r = await attempt(() => call.addMedia(path, asked.files, move, asked.from?.url ?? '', asked.from?.licence ?? '', sceneOf(asked.place)));
    setBusy(false);
    if (!r) return;
    if (r.kept.length) say(`${r.kept.length} original${r.kept.length === 1 ? '' : 's'} could not be moved and stayed where ${r.kept.length === 1 ? 'it was' : 'they were'}.`);
    const first = r.media.find((m) => m.from === asked.files[0]);
    if (first) done(asked.place, first.file, asked.from);
    close();
  };
  return (
    <Dialog title={n === 1 ? 'Link this file' : `Link ${n} files`} close={() => !busy && close()}>
      <p className="path-text">{asked.files.map(nameOf).join(', ')}</p>
      <p>These files will be copied into this project’s folder.</p>
      <label className="check-line"><Switch label="Move instead of copy" on={move} set={(v) => (v ? setSure(true) : setMove(false))} />Move instead of copy</label>
      <p className="hint">{move ? 'After each copy is checked, the original goes to the Recycle Bin.' : 'Your originals stay where they are.'}</p>
      <div className="actions">
        <Button look="quiet" disabled={busy} onClick={close}>Cancel</Button>
        <Button look="main" disabled={busy} onClick={() => void go()}>{busy ? 'Copying' : move ? 'Move and link' : 'Copy and link'}</Button>
      </div>
      {sure && <Confirm title="Take the originals away?" text="Each file is copied and compared first. Then the original goes to the Recycle Bin, where you can get it back." yes="Move them" no="Keep the originals" onYes={() => setMove(true)} close={() => setSure(false)} />}
    </Dialog>
  );
};

/** Free pictures and clips as links to open, beside what is already on this PC. Nothing here is downloaded. */
/** The drop place for pictures of the whole video. */
const GIVEN = 'given';

const Finder: React.FC<{slot: Slot; name: string; camera?: () => void; found?: {search: string; found: Suggestion[]; library?: LibraryPick}; mine: {file: string; url: string; kind: string}[]; folder: FoundMedia[]; busy: boolean; look: () => void; link: (files: string[], from?: Suggestion) => void; use: (file: string) => void; fromLibrary: (f: LibraryFile) => void}> = ({slot, name, camera, found, mine, folder, busy, look, link, use, fromLibrary}) => {
  const {attempt} = useApp();
  const [last, setLast] = useState<Suggestion>();
  const pick = () => void choose({title: 'A picture or a video for this scene', multiple: true, filters: [{name: 'Pictures and videos', extensions: [...PICTURES, ...VIDEOS]}]}).then((f) => f && link(f, last));
  const here = folder.filter((f) => f.kind === (slot.kind === 'video' ? 'video' : 'image')).slice(0, 12);
  return (
    <div className="finder">
      <header><b>{name}{slot.src ? 'Linked' : slot.kind === 'video' ? 'Needs a clip' : 'Needs a picture'}: {slot.search}</b>{slot.src && camera && <Button look="quiet" icon="camera" disabled={busy} onClick={camera}>Camera</Button>}<Button look="quiet" icon="research" disabled={busy} onClick={look}>{found ? 'Look again' : 'Suggest free ones'}</Button></header>
      <LibraryPicker kind={slot.kind === 'video' ? 'video' : 'image'} search={slot.search ?? ''} reason={found?.library && slot.src ? found.library.reason : undefined} busy={busy} use={fromLibrary} />
      {slot.src && slot.size && <p className="hint">{slot.size[0]} x {slot.size[1]} pixels.{small(slot.size) ? ' That is small for a full frame, so it may look soft. A larger one is better.' : ''}</p>}
      {found && (
        <ul className="suggestions">
          {found.found.map((f) => (
            <li key={f.url}>
              <button type="button" title={f.title} onClick={() => (setLast(f), void attempt(() => call.openLink(f.url)))}>
                {f.thumb ? <img src={f.thumb} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} /> : <Icon name={f.kind === 'video' ? 'film' : 'imageSearch'} size={22} />}
                <b>{f.site}</b><span className="hint">{f.size ? `${f.size[0]} x ${f.size[1]}` : f.kind === 'video' ? 'Clip' : 'Size on its page'}</span><span className="hint">{f.licence}</span>
              </button>
            </li>
          ))}
          {!found.found.length && <li className="hint">Nothing that fits was found. Try other words in a note on this scene.</li>}
        </ul>
      )}
      {found && found.found.length > 0 && <p className="hint">These are links. Open one, download it there if you like it, then link the file here.</p>}
      {(mine.length > 0 || here.length > 0) && (
        <ul className="suggestions small">
          {mine.map((m) => <li key={m.file}><button type="button" aria-pressed={slot.src === m.file} className={slot.src === m.file ? 'on' : ''} title={m.file} onClick={() => use(m.file)}>{m.kind === 'image' ? <img src={m.url} alt="" loading="lazy" /> : <video src={m.url} muted preload="metadata" />}<span className="hint">In this project</span></button></li>)}
          {here.map((m) => <li key={m.path}><button type="button" title={m.path} onClick={() => link([m.path])}>{m.kind === 'image' ? <img src={fileUrl(m.path, m.modified)} alt="" loading="lazy" /> : <video src={fileUrl(m.path, m.modified)} muted preload="metadata" />}<span className="hint">From your media folder</span></button></li>)}
        </ul>
      )}
      <div className="drop"><Icon name="download" /><span>Drop pictures or clips here</span><Button look="quiet" icon="folder" onClick={pick}>Add my own pictures or clips</Button></div>
    </div>
  );
};

const CAMERA: Record<string, string> = {in: 'Closer, slowly', out: 'Further away, slowly', right: 'To the right', left: 'To the left', up: 'Up', down: 'Down', closer: 'Zoom to the spot'};
const MARKED: Record<string, string> = {circle: 'Circle', box: 'Box', arrow: 'Arrow', underline: 'Underline', spot: 'Spotlight'};
/** How a linked picture moves, and the spot in it that matters. */
const Camera: React.FC<{slot: Slot; url: string; close: () => void; save: (c: Partial<Slot>) => void}> = ({slot, url, close, save}) => {
  const [c, setC] = useState({move: slot.move ?? '', mark: slot.mark ?? '', focus: slot.focus});
  const video = isVideo(slot.src ?? '');
  return (
    <Dialog title="Camera" close={close}>
      <p className="hint">Click the spot that matters. The camera keeps it in the picture, also in 9:16.</p>
      <div className="focus" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setC({...c, focus: [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000) as [number, number]}); }}>
        {video ? <video src={url} muted preload="metadata" /> : <img src={url} alt="The linked picture" />}
        {c.focus && <i className="spot" style={{left: `${c.focus[0] * 100}%`, top: `${c.focus[1] * 100}%`}} />}
      </div>
      <div className="two">
        <Field label="Movement"><select value={c.move} onChange={(e) => setC({...c, move: e.target.value})}><option value="">Choose for me</option>{Object.entries(CAMERA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Mark on the spot"><select value={c.mark} disabled={!c.focus} onChange={(e) => setC({...c, mark: e.target.value})}><option value="">None</option>{Object.entries(MARKED).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <div className="actions">
        {c.focus && <Button look="quiet" className="first" onClick={() => setC({...c, focus: undefined, mark: ''})}>No spot</Button>}
        <Button look="quiet" onClick={close}>Cancel</Button>
        <Button look="main" onClick={() => (save({move: c.move || undefined, mark: c.mark || undefined, focus: c.focus}), close())}>Use this</Button>
      </div>
    </Dialog>
  );
};

/** A web page as a scene: its address and the words to mark. The picture is taken when he asks for it. */
const PagePicker: React.FC<{slot: Slot; busy: boolean; take: (url: string, find: string) => void; pick: () => void}> = ({slot, busy, take, pick}) => {
  const [url, setUrl] = useState(slot.url ?? ''), [find, setFind] = useState(slot.find ?? '');
  return (
    <div className="finder">
      <header><b>{slot.src ? 'Picture of the page' : 'Needs a picture of the page'}</b></header>
      <Field label="Address"><input value={url} spellCheck={false} onChange={(e) => setUrl(e.target.value)} /></Field>
      <Field label="Words to mark" hint={slot.src && slot.find && !slot.found?.length ? 'These words were not found on the page. Copy them from the page itself.' : 'Exactly as they are on the page. The camera goes to them.'}><input value={find} maxLength={300} onChange={(e) => setFind(e.target.value)} /></Field>
      <div className="toolbar"><Button icon="webCapture" disabled={busy || !/^https?:\/\/\S+\.\S+/.test(url)} onClick={() => take(url, find)}>{slot.src ? 'Take it again' : 'Take the picture'}</Button><Button look="quiet" icon="folder" disabled={busy} onClick={pick}>Use my own screenshot</Button></div>
      <p className="hint">Opens the page on this PC, without signing in anywhere. Check that you may show it.</p>
    </div>
  );
};

const SceneCard: React.FC<{s: Scene; n: number; path: string; formats: string[]; locked: boolean; set: (s: Scene) => void; children?: React.ReactNode}> = ({s, n, path, formats, locked, set, children}) => {
  const [shape, setShape] = useState(formats[0]);
  const [noting, setNoting] = useState(!!s.note);
  const on = formats.includes(shape) ? shape : formats[0];
  const picture = s.stills?.[on];
  const approved = s.state === 'approved' && !s.note;
  return (
    <li className={`scene ${approved ? 'ok' : ''}`} data-scene={s.id}>
      <div className={`scene-view ${on === '9:16' ? 'tall' : ''}`}>
        {picture ? <img src={fileUrl(`${path}\\storyboard\\${picture}`, 0)} alt={`${TYPES.get(s.type)}: ${s.idea}`} loading="lazy" /> : <Icon name={s.type === 'wipe' ? 'compare' : 'storyboard'} size={28} />}
        {formats.length > 1 && <Segments label="Shape" options={formats} on={on} set={setShape} />}
      </div>
      <div className="scene-words">
        <header><b>{n}. {TYPES.get(s.type) ?? s.type}</b><span className="hint">{clock(s.start)}, {(s.end - s.start).toFixed(1)} sec</span></header>
        <p dir="auto">{s.text}</p>
        {s.idea && <p className="hint">{s.idea}</p>}
        {s.warn && <Note icon="warn">{s.warn}</Note>}
        {s.asked && !s.note && <p className="hint">Changed as you asked: {s.asked} {s.before && <button type="button" className="link" disabled={locked} onClick={() => set({...s, ...s.before!, before: {type: s.type, props: s.props, idea: s.idea, track: s.track}, asked: 'the earlier one is back', state: 'open', stills: {}})}>Take it back</button>}</p>}
        {children}
        {noting && !locked && <textarea rows={2} autoFocus={!s.note} aria-label={`Note for scene ${n}`} placeholder="What should change here?" value={s.note} onChange={(e) => set({...s, note: e.target.value, state: 'open'})} />}
        <footer>
          <Button look={approved ? 'plain' : 'quiet'} icon="check" aria-pressed={approved} disabled={locked} onClick={() => (set({...s, state: approved ? 'open' : 'approved', note: ''}), setNoting(false))}>{approved ? 'Approved' : 'Approve'}</Button>
          <Button look="quiet" icon="pencil" aria-pressed={noting} disabled={locked} onClick={() => (noting && set({...s, note: ''}), setNoting(!noting))}>{noting ? 'Remove the note' : 'Change it'}</Button>
        </footer>
      </div>
    </li>
  );
};

export const Storyboard: React.FC<StageProps> = ({p, set, story, path, go}) => {
  const {name, ready} = useAi(p);
  const {attempt, say, found} = useApp();
  const cuts = cutsOf(p);
  const [cut, setCut] = useState<CutName>('main');
  const [asked, setAsked] = useState<Asked>();
  const [again, setAgain] = useState(false);
  const [titling, setTitling] = useState(false);
  const [folder, setFolder] = useState<FoundMedia[]>([]);
  const [filming, setFilming] = useState('');
  const [over, setOver] = useState('');
  const on = cuts.includes(cut) ? cut : 'main';
  const board = story.data?.[fileOf('board', on)];
  const pictures = !!board?.scenes.some((s) => s.track === 't4b');
  useEffect(() => void (pictures && attempt(call.mediaFolder).then((f) => f && setFolder(f))), [pictures]);

  // Windows hands dropped files to the app, not to the page, so the card under the mouse is looked up.
  const busy = !!story.live;
  const open = useRef(false);
  const give = useRef<(files: string[]) => void>(() => {});
  open.current = !busy && !asked;
  useEffect(() => {
    const at = (x: number, y: number) => document.elementFromPoint(x / devicePixelRatio, y / devicePixelRatio)?.closest<HTMLElement>('[data-place], [data-scene]');
    const place = (e?: HTMLElement | null) => e?.dataset.place ?? e?.querySelector<HTMLElement>('[data-place]')?.dataset.place ?? '';
    const stop = getCurrentWebview().onDragDropEvent(({payload: e}) => {
      if (e.type === 'leave') return setOver('');
      const to = place(at(e.position.x, e.position.y));
      setOver(e.type === 'drop' ? '' : to);
      if (e.type !== 'drop' || !open.current) return;
      const files = e.paths.filter(usable);
      if (!files.length) say('Only pictures and videos can be linked here.');
      else if (!to) say('Drop them on a scene that asks for a picture, or on "Add pictures for this video".');
      else if (to === GIVEN) give.current(files);
      else setAsked({place: to, files});
    });
    return () => void stop.then((off) => off());
  }, [say]);

  const formats = useMemo(() => (cuts.length > 1 ? [on === 'main' ? '16:9' : '9:16'] : p.formats), [cuts.length, on, p.formats.join()]);
  if (!story.data) return null;
  const s = p.mode === 'footage' ? undefined : story.data[fileOf('script', on)];
  const canStart = p.mode === 'footage' || !!s?.locked;
  const make = () => void story.run('board', on).then((ok) => ok && set({stage: 'storyboard'}));
  const shapes = cuts.length > 1 && <Segments label="Version" options={['16:9', '9:16']} on={on === 'main' ? '16:9' : '9:16'} set={(x) => setCut(x === '16:9' ? 'main' : 'vertical')} />;

  if (!board) {
    return (
      <div className="story">
        <StoryTask story={story} />
        {shapes}
        <StepDirection label="Animation direction" hint="What is seen and how it moves: act it out, no charts, keep it calm. Read after the direction of the whole video." value={p.animDirection} set={(animDirection) => set({animDirection})} disabled={busy} />
        {!busy && (
          <section className="start">
            <h2>No storyboard yet</h2>
            <p>{canStart ? `${name} plans one graphic for every line, in the style you chose. You see a picture of each before anything is animated.` : 'Approve the script first. Each scene is planned from its lines.'}</p>
            {canStart ? <div className="toolbar"><Button look="main" disabled={!ready} onClick={make}>Make the storyboard</Button><StepAi p={p} story={story} /></div> : <Button look="main" onClick={() => go('script')}>Go to the script</Button>}
          </section>
        )}
      </div>
    );
  }

  const change = (scenes: Scene[], c: Partial<Board> = {}) => story.edit(fileOf('board', on), {...board, scenes, approved: null, ...c});
  // The plan's titles, lists and pictures, each on its own track over the scenes. They are changed like scenes.
  const layers = board.layers ?? [];
  const every = [...board.scenes, ...layers];
  const setScene = (x: Scene) => change(board.scenes.map((y) => (y.id === x.id ? x : y)), {layers: layers.map((y) => (y.id === x.id ? x : y))});
  const setSlot = (place: string, c: Partial<Slot>) => {
    const now = story.data![fileOf('board', on)]!;
    const put = (y: Scene) => (y.id === sceneOf(place) ? {...y, state: 'open' as const, props: withSlot(y.props, keyOf(place), c)} : y);
    story.edit(fileOf('board', on), {...now, approved: null, scenes: now.scenes.map(put), layers: (now.layers ?? []).map(put)});
    void story.run('pictures', on);
  };
  const link = async (place: string, file: string, from?: Suggestion) => {
    const credit = from?.licence.startsWith('CC BY') ? from.licence.replace(/^.*\((.*)\)$/, '$1') : undefined;
    const size = await sizeOf(fileUrl(onDisk(path, file), Date.now()), isVideo(file));
    setSlot(place, {src: file, kind: isVideo(file) ? 'video' : 'image', size, focus: undefined, mark: undefined, found: undefined, ...(credit ? {caption: credit} : {})});
  };
  /** A file of his library: copied into the project, or used where it is, as he chose in Settings. Never changed. */
  const fromLibrary = async (place: string, f: LibraryFile) => {
    const copy = found.settings.copyPicked !== false;
    const r = await attempt(async () => (copy ? (await call.addMedia(path, [f.path], false, '', 'Your own library', sceneOf(place))).media.find((m) => m.from === f.path)?.file : (await call.useInPlace(path, f.path, sceneOf(place), ''), f.path)));
    if (r) await link(place, r);
  };
  const noted = board.scenes.filter((x) => x.note.trim()).length;
  const approved = every.filter((x) => x.state === 'approved' && !x.note).length;
  const now = splitLook(p), then = board.drawn && splitLook({look: board.drawn.look ?? '', palette: board.drawn.palette ?? ''});
  const old = !!board.drawn && (!same(now, then) || board.drawn.captions !== p.captions || (p.captions && !same(board.drawn.subtitles, p.subtitles)) || p.formats.some((f) => !board.drawn!.formats.includes(f)));
  const missing = every.some((x) => formats.some((f) => !x.stills?.[f]));
  const lines = s ? new Set(s.sections.flatMap((x) => x.lines.map((l) => l.id))) : undefined;
  const moved = s && (s.made > board.made || board.scenes.some((x) => x.lines.some((id) => !lines!.has(id))) || board.scenes.some((x) => x.text !== x.lines.map((id) => s.sections.flatMap((y) => y.lines).find((l) => l.id === id)?.text).join(' ')));
  const locked = busy || !!board.approved;
  const open2 = cuts.filter((c) => c !== on && !story.data![fileOf('board', c)]?.approved);
  const approve = async () => {
    change(board.scenes.map((x) => ({...x, state: 'approved' as const})), {approved: Date.now(), layers: layers.map((x) => ({...x, state: 'approved' as const}))});
    if (!(await story.save())) return;
    if (open2.length) return setCut(open2[0]);
    set({stage: 'animate'});
    say('The storyboard is approved.');
  };
  // Pictures and clips he gives for the whole video: each is looked at and put in the empty place it shows.
  give.current = (files: string[]) => void story.run('match', on, {files});
  const empty = (() => {
    const out: string[] = [];
    for (const x of every) if (x.track === 't4b' && x.type !== 'page') for (const {slot} of slots(x.props)) if (!slot.src) out.push(slot.search || x.text);
    return out;
  })();
  const placesAll = every.filter((x) => x.track === 't4b' && x.type !== 'page').reduce((n, x) => n + slots(x.props).length, 0);
  const mine = story.data.media.map((m) => ({file: m.file, kind: m.kind, url: fileUrl(onDisk(path, m.file), m.at)}));
  return (
    <div className="story">
      <StoryTask story={story} />
      <div className="toolbar spread">
        <div className="toolbar">{shapes}<Pill tone={board.approved ? 'on' : 'idle'}>{board.approved ? 'Approved' : `${approved} of ${every.length} approved`}</Pill></div>
        <div className="toolbar">
          <Button look="quiet" icon="titles" aria-pressed={titling} onClick={() => setTitling(!titling)}>{titling ? 'Back to the scenes' : 'Titles'}</Button>
          <StepAi p={p} story={story} />
          {pictures && <Button look="quiet" icon="research" disabled={busy} onClick={() => void story.run('suggest', on)}>Suggest free pictures and clips</Button>}
          <Button look="quiet" icon="refresh" disabled={busy || !ready || !canStart} onClick={() => setAgain(true)}>Make it again</Button>
        </div>
      </div>
      {!board.approved && <ChangeBox tab="storyboard" story={story} cut={on} disabled={!ready || !canStart} hint="Plans the storyboard again with your change. Scenes you did not mention stay as they are; changed ones get new pictures. For one scene, use the note on its card." />}
      <StepDirection folded label="Animation direction" hint="What is seen and how it moves. Change it, then make the storyboard again." value={p.animDirection} set={(animDirection) => set({animDirection})} disabled={locked} />
      {!board.approved && <OutOfDate what={changedSince(board.from, p, ['direction', 'animDirection'])} step="storyboard" busy={busy || !ready || !canStart} again={() => setAgain(true)} />}
      <div className="notes">
        {moved && <Note icon="warn">The script changed after this was made. Make the storyboard again so it fits.</Note>}
        {!busy && (old || missing) && <Note icon="palette">{old ? 'The style, subtitles or format changed since these pictures were drawn.' : 'Some pictures are not drawn yet.'} <button type="button" className="link" onClick={() => void story.run('pictures', on)}>Draw them again</button></Note>}
      </div>
      {!board.approved && placesAll > 0 && (
        <section className={`give ${over === GIVEN ? 'over' : ''}`} data-place={GIVEN}>
          <div>
            <h2>Add pictures for this video</h2>
            <p className="hint">Drop as many pictures and clips as you have, or choose them. Each is looked at and put in the empty place it shows, before your media library and free suggestions. {empty.length ? `${empty.length} of ${placesAll} picture places ${empty.length === 1 ? 'is' : 'are'} still empty: ${empty.slice(0, 6).join(', ')}${empty.length > 6 ? ' and more' : ''}.` : 'Every picture place is filled.'}</p>
          </div>
          <Button look="quiet" icon="folder" disabled={busy} onClick={() => void choose({title: 'Pictures and clips for this video', multiple: true, filters: [{name: 'Pictures and videos', extensions: [...PICTURES, ...VIDEOS]}]}).then((f) => f && give.current(Array.isArray(f) ? f : [f]))}>Add pictures or clips</Button>
        </section>
      )}
      {titling ? <Titles p={p} set={set} scenes={board.scenes} tall={formats[0] === '9:16'} locked={busy} /> : <ul className={`scenes ${formats[0] === '9:16' ? 'tall' : ''}`}>
        {every.map((x, i) => (<React.Fragment key={x.id}>
          {i === board.scenes.length && <li className="scenes-split"><h2>On their own tracks</h2><p className="hint">Titles, lists and pictures from the plan. Each is its own track in the export, and over the scenes for its time.</p></li>}
          <SceneCard key={`${x.id}${x.asked ?? ''}`} s={{...x, note: x.note ?? ''}} n={i + 1} path={path} formats={formats} locked={locked} set={setScene}>
            {x.track === 't4b' && !board.approved && slots(x.props).map(({key, slot}, k, all) => {
              const place = placeOf(x.id, key);
              return (
                <div key={key} data-place={place} className={over === place ? 'over' : ''}>
                  {x.type === 'page' ? (
                    <PagePicker key={`${slot.url}${slot.find}`} slot={slot} busy={busy} take={(url, find) => void story.run('page', on, {id: x.id, url, find})}
                      pick={() => void choose({title: 'A screenshot of the page', filters: [{name: 'Pictures', extensions: PICTURES}]}).then((f) => f && setAsked({place, files: [f]}))} />
                  ) : (
                    <Finder
                      slot={slot} name={all.length > 1 ? `${x.type === 'wipe' ? ['Before', 'After'][k] : k + 1}. ` : ''} camera={x.type === 'wipe' ? undefined : () => setFilming(place)} found={story.data!.suggestions?.[place]} mine={mine} folder={folder} busy={busy}
                      look={() => void story.run('suggest', on, {ids: [place]})} link={(files, from) => setAsked({place, files, from})} use={(file) => void link(place, file)} fromLibrary={(f) => void fromLibrary(place, f)}
                    />
                  )}
                </div>
              );
            })}
          </SceneCard>
        </React.Fragment>))}
      </ul>}
      {pictures && story.data.media.length > 0 && <CollectMedia path={path} busy={busy} />}
      <footer className="gate">
        <p>{board.approved ? 'Next, watch it move.' : noted ? `${noted} scene${noted === 1 ? '' : 's'} with a note. Only ${noted === 1 ? 'that one is' : 'those are'} made again.` : 'Nothing is animated before you approve this.'}</p>
        {board.approved ? <><Button look="quiet" icon="pencil" disabled={busy} onClick={() => change(board.scenes)}>Change it again</Button><Button look="main" onClick={() => go('animate')}>Animate and preview</Button></>
          : noted ? <Button look="main" disabled={busy || !ready} onClick={() => void story.run('redo', on)}>Change {noted === 1 ? 'it' : 'them'} with {name}</Button>
          : <Button look="main" disabled={busy} onClick={() => void approve()}>Approve all</Button>}
      </footer>
      {asked && <LinkFiles asked={asked} path={path} close={() => setAsked(undefined)} done={(place, file, from) => void link(place, file, from)} />}
      {filming && (() => {
        const slot = slots(every.find((x) => x.id === sceneOf(filming))?.props ?? {}).find((s) => s.key === keyOf(filming))?.slot;
        return slot?.src && <Camera slot={slot} url={fileUrl(onDisk(path, slot.src), 0)} close={() => setFilming('')} save={(c) => setSlot(filming, c)} />;
      })()}
      {again && <Confirm title="Make it again?" text="Every scene on this page is planned afresh, and your notes and approvals go. Linked files stay in the project." yes="Make it again" no="Keep this one" onYes={make} close={() => setAgain(false)} />}
    </div>
  );
};
