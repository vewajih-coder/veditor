// The last step: what to make from which approved version, and everything that was made before.
import React, {useState} from 'react';
import {ago, call, fileUrl} from './api';
import {useApp} from './App';
import {isUrdu} from '../engine/src/story/words';
import {UrduRule} from './Engines';
import {mb} from './Cleanup';
import {StoryTask, type StageProps} from './Research';
import {SubtitleChoice} from './Subtitles';
import {SocialPosts} from './Social';
import {clock, cutsOf, fileOf, type CutName, type Exported} from './story';
import {CollectMedia} from './MediaLibrary';
import {Button, Field, Icon, Note, Panel, Pills, Row, Segments, Switch} from './ui';

export const TRACKS: Record<string, string> = {t4b: 'Images', t1: 'Animations', t2: 'Lists', t3: 'Titles', names: 'Name titles', captions: 'Subtitles'};
const BACKGROUND = {prores: 'Transparent, ProRes', webm: 'Transparent, WebM', style: 'The style’s own'} as const;
type Background = keyof typeof BACKGROUND;
const ABOUT: Record<Background, string> = {
  prores: 'ProRes 4444 for Premiere, After Effects and DaVinci Resolve. Best quality, large files.',
  webm: 'WebM for the web and for CapCut. Small files. Premiere does not open it without a plug-in.',
  style: 'An MP4 of only that track, with the background of your style behind it.',
};
const NAMES: Record<string, string> = {video: 'Video', premiere: 'Premiere timeline', words: 'Subtitles and transcript', credits: 'Credits', ...TRACKS};

const Made: React.FC<{e: Exported; first: boolean}> = ({e, first}) => {
  const {attempt, say} = useApp();
  const at = (f: string) => `${e.folder}\\${f.replaceAll('/', '\\')}`;
  const videos = e.files.filter((f) => f.what === 'video');
  const [shape, setShape] = useState(videos[0]?.shape);
  const [open, setOpen] = useState(first);
  const shown = videos.find((v) => v.shape === shape) ?? videos[0];
  const credits = e.files.find((f) => f.what === 'credits');
  const copy = async (f: string) => {
    const t = await attempt(() => fetch(fileUrl(at(f), e.at)).then((r) => r.text()));
    if (t && (await attempt(() => navigator.clipboard.writeText(t).then(() => true)))) say('Copied.');
  };
  return (
    <section className="block export">
      <header>
        <div><h2>Version {e.version}{e.cut === 'vertical' ? ', 9:16' : ''}</h2><p className="hint">{e.why}, exported {ago(e.at)}, {mb(e.files.reduce((n, f) => n + f.bytes, 0))}</p></div>
        <div className="toolbar">
          <Button look="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Show the files'}</Button>
          <Button icon="folder" onClick={() => void attempt(() => call.reveal(e.folder))}>Show folder</Button>
        </div>
      </header>
      {e.flashes.map((f, i) => <Note key={i} icon="warn">This flashes more than three times a second, which can cause seizures in some people: {f.shape}, {clock(f.start)} to {clock(f.end)}. Leave a note there on the preview page and export it again before you publish it.</Note>)}
      {open && shown && (
        <>
          {videos.length > 1 && <div><Segments label="Shape" options={videos.map((v) => v.shape)} on={shown.shape} set={setShape} /></div>}
          <video key={shown.file} className={`player ${shown.shape === '9:16' ? 'tall' : ''}`} controls preload="metadata" src={fileUrl(at(shown.file), e.at)} />
          {!e.flashes.length && <p className="hint">Measured again after it was made. No fast flashing was found.</p>}
        </>
      )}
      {open && (
        <ul className="made">
          {e.files.map((f) => (
            <li key={f.file}>
              <button type="button" className="link" title="Show this file in its folder" onClick={() => void attempt(() => call.reveal(at(f.file)))}>{f.file}</button>
              <span className="hint">{NAMES[f.what]}{f.shape ? `, ${f.shape}` : ''}, {mb(f.bytes)}</span>
            </li>
          ))}
        </ul>
      )}
      {open && credits && <Note icon="credits">{e.credits ? 'Some pictures may only be used when you name their maker.' : 'Pictures and sources are listed in Credits.txt.'} <button type="button" className="link" onClick={() => void copy(credits.file)}>Copy the credits for the description</button></Note>}
    </section>
  );
};

export const Export: React.FC<StageProps & {talking: string | null}> = ({p, set, story, path, go, talking}) => {
  const {attempt} = useApp();
  const cuts = cutsOf(p);
  const [cut, setCut] = useState<CutName>('main');
  const on = cuts.includes(cut) ? cut : 'main';
  const formats = cuts.length > 1 ? [on === 'main' ? '16:9' : '9:16'] : p.formats;
  const [shapes, setShapes] = useState<string[]>(p.formats);
  const [whole, setWhole] = useState(true);
  const [captions, setCaptions] = useState(p.captions);
  const [alone, setAlone] = useState<string[]>([]);
  const [background, setBackground] = useState<Background>('prores');
  const [premiere, setPremiere] = useState(false);
  const [version, setVersion] = useState<number>();
  if (!story.data) return null;

  const film = story.data[fileOf('film', on)];
  const busy = !!story.live;
  const exportsMade = story.data.exports;
  // What has to be approved follows the version, so each one knows it itself.
  const list = film ? story.data.versions[on].map((v) => (v.version === film.version ? {...v, approved: Object.keys(film.approved), tracks: undefined} : v)) : [];
  const usedOf = (v: (typeof list)[number]) => (v.version === film!.version ? [...new Set([...film!.scenes, ...(film!.layers ?? [])].map((s) => s.track)), ...(film!.names.length ? ['names'] : []), ...(film!.words.length ? ['captions'] : []), ...(film!.voice ? ['t5'] : []), ...(film!.music || (p.sfx !== 'off' && film!.effects?.length) ? ['sounds'] : [])] : v.tracks ?? []);
  const ready = list.filter((v) => usedOf(v).every((t) => v.approved.includes(t) || (t === 'captions' && !p.captions)));
  const chosen = ready.find((v) => v.version === version) ?? ready.find((v) => v.version === film?.version) ?? ready[0];
  const used = chosen ? Object.keys(TRACKS).filter((t) => usedOf(chosen).includes(t)) : [];
  const want = formats.filter((f) => shapes.includes(f));
  const separate = alone.filter((t) => used.includes(t));
  const nothing = !want.length || !(whole || separate.length || premiere);
  const urdu = !!film?.voice && film.lines.some((l) => isUrdu(l.text));
  const toggle = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);

  return (
    <div className="story">
      <StoryTask story={story} />
      {cuts.length > 1 && <Segments label="Version" options={['16:9', '9:16']} on={on === 'main' ? '16:9' : '9:16'} set={(x) => setCut(x === '16:9' ? 'main' : 'vertical')} />}
      {!film || !chosen ? (
        <section className="start">
          <h2>{film ? 'Nothing is approved yet' : 'Nothing to export yet'}</h2>
          <p>{film ? 'Watch the tracks and approve them. Then they can be exported.' : 'Make the moving tracks first, then approve them.'}</p>
          <Button look="main" onClick={() => go('animate')}>Go to the preview</Button>
        </section>
      ) : (
        <section className="block">
          <header><h2>What to make</h2></header>
          {ready.length > 1 && (
            <Field label="Version" hint="Only approved versions are here."><select value={chosen.version} disabled={busy} onChange={(e) => setVersion(Number(e.target.value))}>{ready.map((v) => <option key={v.version} value={v.version}>{`${v.version}. ${v.why.slice(0, 70)}, ${ago(v.made)}`}</option>)}</select></Field>
          )}
          {film.version !== chosen.version && <Note icon="info">The newest version is not approved yet, so this is version {chosen.version}.</Note>}
          {formats.length > 1 && <Pills label="Shapes" options={formats.map((f) => ({id: f, label: f}))} on={shapes} toggle={(f) => setShapes(toggle(shapes, f))} />}
          {urdu && <UrduRule />}
          <SubtitleChoice p={p} set={set} disabled={busy} />
          <Panel>
            <Row label="The whole video" help="An MP4 in full quality, ready to upload."><Switch label="The whole video" on={whole} set={setWhole} /></Row>
            {whole && p.captions && <Row label="Subtitles in the picture" help="Off when you upload the SRT file instead."><Switch label="Subtitles in the picture" on={captions} set={setCaptions} /></Row>}
            <Row label={<span className="subtitle-label"><Icon name="timeline" size={16} />Premiere timeline</span>} help="Every track on its own layer and every graphic its own clip, so you can move or leave out any of them. The voice, the music and the sound effects are tracks of their own. Import the XML file. Scene changes that cover the whole picture are only in the whole video."><Switch label="Premiere timeline" on={premiere} set={setPremiere} /></Row>
          </Panel>
          <Pills label="Tracks as files of their own" options={used.map((t) => ({id: t, label: TRACKS[t]}))} on={separate} toggle={(t) => setAlone(toggle(alone, t))} />
          {!!separate.length && (
            <div className="field"><span className="field-label">Behind those tracks</span><div><Segments label="Behind those tracks" options={Object.values(BACKGROUND)} on={BACKGROUND[background]} set={(s) => setBackground((Object.keys(BACKGROUND) as Background[]).find((k) => BACKGROUND[k] === s)!)} /></div><span className="hint">{ABOUT[background]}</span></div>
          )}
          <p className="hint with-icon"><Icon name="captions" size={14} /> SRT and VTT subtitles, a transcript and the credits always come with it. Earlier exports are never replaced.</p>
        </section>
      )}
      {(() => {
        const newest = exportsMade.find((e) => e.cut === on);
        return newest && <SocialPosts key={newest.folder} e={newest} cut={on} story={story} />;
      })()}
      {exportsMade.map((e, i) => <Made key={e.at} e={e} first={i === 0} />)}
      {story.data.media.length > 0 && <CollectMedia path={path} busy={busy} />}
      {!exportsMade.length && talking && (
        <section className="block">
          <header><h2>{p.mode === 'footage' ? 'Your cut recording, without graphics' : 'The video so far'}</h2><Button icon="folder" onClick={() => void attempt(() => call.reveal(talking))}>Show the file</Button></header>
          <video className="player" controls preload="metadata" src={fileUrl(talking, p.modified)} />
        </section>
      )}
      {chosen && (
        <footer className="gate">
          <p>{busy ? 'You can close the window. It carries on in the background.' : nothing ? 'Choose a shape and at least one thing to make.' : 'It is measured for fast flashing again when it is done.'}</p>
          <Button look="main" icon="exportVideo" disabled={busy || nothing} onClick={() => void story.run('export', on, {version: chosen.version, formats: want, video: whole, captions, tracks: separate, background, premiere})}>Export</Button>
        </footer>
      )}
    </div>
  );
};
