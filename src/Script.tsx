import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {isHindi, retime} from '../engine/src/story/words';
import type {Sentence} from '../engine/src/cuts';
import {call, type Transcript} from './api';
import {useApp} from './App';
import {useAi} from './Providers';
import {Marks, StepAi, StoryTask, type StageProps} from './Research';
import {clock, cutsOf, fileOf, type Checked, type CutName, type Fact, type Line, type ScriptData, type Section, type Story} from './story';
import {Button, Confirm, Icon, Note, Pill, Segments} from './ui';

const WPM = 150;
const CODE = /\d{1,2}:\d{2}[:;]\d{2}[:;]\d{2}/;
const fresh = (kind: string) => `${kind}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const FPS = ['23.976', '24', '25', '29.97', '30', '50', '59.94', '60'];

/** His own words: a script, or a transcript whose time codes are kept. */
export const TakeScript: React.FC<{story: Story; done?: () => void}> = ({story, done}) => {
  const {attempt, go} = useApp();
  const [how, setHow] = useState('Paste');
  const [text, setText] = useState('');
  const [file, setFile] = useState('');
  const [media, setMedia] = useState('');
  const [fps, setFps] = useState('30');
  const [made, setMade] = useState<Transcript[]>();
  const [id, setId] = useState('');
  useEffect(() => void attempt(call.transcripts).then(setMade), []);
  const busy = !!story.live;
  const timedFile = /\.(srt|vtt)$/i.test(file);
  const stamped = how === 'Paste' ? (text.match(/(^|\n)\s*[\[(]?\d{1,2}:\d{2}/g)?.length ?? 0) > 1 : how === 'File' && (timedFile || /\.(txt|md|docx)$/i.test(file));
  const frames = how === 'File' ? !!file && !timedFile : CODE.test(text);
  const ready = how === 'Paste' ? text.trim() : how === 'File' ? file : id;
  const take = () => void story.run('take', 'main', how === 'Saved transcript' ? {transcript: id} : {...(how === 'File' ? {file} : {text}), fps: Number(fps), media: stamped ? media : ''}).then((ok) => ok && done?.());
  return (
    <section className="start take">
      <h2>Bring your words</h2>
      <p>A plain script, or a transcript with time codes. VEditor sees by itself which one it is. With time codes, every animation follows them exactly, so the tracks line up with your edit in Premiere.</p>
      <div><Segments label="Where the words are" options={['Paste', 'File', 'Saved transcript']} on={how} set={setHow} /></div>
      {how === 'Paste' && <textarea rows={10} aria-label="Your script or transcript" placeholder={'Type or paste the script here.\n\nOr a transcript with times:\n[00:01:23] This is what is said.'} value={text} onChange={(e) => setText(e.target.value)} />}
      {how === 'File' && (
        <div className="toolbar">
          <Button icon="folder" onClick={() => void choose({title: 'Your script or transcript', filters: [{name: 'Scripts and transcripts', extensions: ['txt', 'md', 'docx', 'srt', 'vtt', 'json']}]}).then((f) => f && setFile(f))}>{file ? 'Choose another' : 'Choose a file'}</Button>
          <span className="hint">{file ? file.split(/[\\/]/).pop() : 'Text, Word, Markdown, SRT, VTT, or a JSON with word times.'}</span>
        </div>
      )}
      {how === 'Saved transcript' && (made?.length ? (
        <select aria-label="Saved transcript" value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose one</option>{made.map((t) => <option key={t.id} value={t.id}>{t.name}, {clock(t.long)}</option>)}</select>
      ) : <p className="hint">None yet. <button type="button" className="link" onClick={() => go('transcribe')}>Make one from a video or sound file</button></p>)}
      {stamped && how !== 'Saved transcript' && (
        <div className="toolbar">
          <Button icon="film" onClick={() => void choose({title: 'The recording it belongs to', filters: [{name: 'Video and sound', extensions: ['mp4', 'mov', 'mkv', 'webm', 'm4v', 'mp3', 'wav', 'm4a', 'flac']}]}).then((f) => f && setMedia(f))}>{media ? 'Another recording' : 'Attach the recording'}</Button>
          <span className="hint">{media ? media.split(/[\\/]/).pop() : 'Optional. If the times are per block and not per word, the recording gives every word its exact time.'}</span>
          {media && <Button look="quiet" onClick={() => setMedia('')}>Remove</Button>}
        </div>
      )}
      {stamped && frames && <label className="check-line">Time codes that end in frames, such as 00:01:23:12, are at <select className="ai-pick" aria-label="Frames per second" value={fps} onChange={(e) => setFps(e.target.value)}>{FPS.map((f) => <option key={f}>{f}</option>)}</select> frames a second</label>}
      <Button look="main" disabled={busy || !ready} onClick={take}>Use these words</Button>
    </section>
  );
};

const VERDICT = {ok: 'Right', wrong: 'Wrong', unsure: 'Not confirmed'} as const;

const ScriptLine: React.FC<{line: Line; set: (text: string) => void; remove: () => void; after: () => void; locked: boolean; facts: Fact[]; checked?: Checked}> = ({line, set, remove, after, locked, facts, checked}) => {
  const {attempt} = useApp();
  const fits = checked && checked.text === line.text ? checked : undefined;
  return (
    <li>
      {line.start !== undefined && <span className="line-time">{clock(line.start)}</span>}
      <div>
        <textarea rows={1} aria-label="Line" dir="auto" disabled={locked} value={line.text} onChange={(e) => set(e.target.value.replace(/\n/g, ' '))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), line.start === undefined && after())} />
        {fits && fits.verdict !== 'ok' && (
          <p className={`verdict ${fits.verdict}`}>
            <b>{VERDICT[fits.verdict]}.</b> {fits.why}{' '}
            {fits.url && <button type="button" className="link" onClick={() => void attempt(() => call.openLink(fits.url))}>{fits.publisher || fits.source || 'Source'}</button>}
            {fits.better && <><br />{fits.better} <button type="button" className="link" disabled={locked} onClick={() => set(fits.better)}>Use this</button></>}
          </p>
        )}
      </div>
      <span className="marks"><Marks ids={line.facts} facts={facts} />{fits?.verdict === 'ok' && <span title={fits.why}><Icon name="check" size={16} /></span>}</span>
      <button type="button" className="icon-btn" aria-label="Remove this line" disabled={locked} onClick={remove}><Icon name="trash" size={16} /></button>
    </li>
  );
};

const SectionCard: React.FC<{s: Section; timed: boolean; set: (s: Section) => void; remove: () => void; rewrite: (note: string) => void; locked: boolean; facts: Fact[]; check: Checked[]; ai: string}> = ({s, timed, set, remove, rewrite, locked, facts, check, ai}) => {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const line = (i: number, text: string): Line => {
    const was = s.lines[i];
    return was.words ? {...was, text, words: retime(was.words, text)} : {...was, text};
  };
  const add = (i: number) => set({...s, lines: [...s.lines.slice(0, i + 1), {id: fresh('l'), text: '', facts: []}, ...s.lines.slice(i + 1)]});
  return (
    <section className="block">
      {!timed && (
        <header>
          <input className="section-name" aria-label="Section name" placeholder="Section" disabled={locked} value={s.name} onChange={(e) => set({...s, name: e.target.value})} />
          <div className="toolbar">
            {s.before && <Button look="quiet" icon="refresh" disabled={locked} onClick={() => set({...s, lines: s.before!, before: s.lines})}>Swap with the earlier one</Button>}
            <Button look="quiet" icon="spark" disabled={locked} onClick={() => setAsking(!asking)}>Rewrite</Button>
            <button type="button" className="icon-btn" aria-label={`Remove section ${s.name}`} disabled={locked} onClick={remove}><Icon name="trash" size={16} /></button>
          </div>
        </header>
      )}
      {asking && !locked && (
        <div className="idea-add">
          <input autoFocus aria-label="What to change" placeholder="Shorter, and start with the surprising part" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && rewrite(note)} />
          <Button icon="spark" onClick={() => rewrite(note)}>Rewrite with {ai}</Button>
        </div>
      )}
      <ul className={`script-lines ${timed ? 'timed' : ''}`}>
        {s.lines.map((l, i) => <ScriptLine key={l.id} line={l} locked={locked} facts={facts} checked={check.find((c) => c.id === l.id)} set={(t) => set({...s, lines: s.lines.map((x, n) => (n === i ? line(i, t) : x))})} remove={() => set({...s, lines: s.lines.filter((_, n) => n !== i)})} after={() => add(i)} />)}
      </ul>
      {!timed && <div><Button look="quiet" icon="plus" disabled={locked} onClick={() => add(s.lines.length - 1)}>Add a line</Button></div>}
    </section>
  );
};

/** What is said in his recording, as the cuts leave it. */
const Said: React.FC<{path: string; go: (stage: string) => void}> = ({path, go}) => {
  const {attempt} = useApp();
  const [said, setSaid] = useState<{s: Sentence; off: boolean}[] | null>();
  useEffect(() => void attempt(() => call.head(path)).then((h) => setSaid(h?.sentences?.map((s, n) => ({s, off: !!h.cut?.removed.includes(n)})).filter((x) => !x.off) ?? null)), [path]);
  if (said === undefined) return null;
  if (!said) return <section className="start"><h2>No transcript yet</h2><p>Add your recording on the Talking head page and make its transcript. The graphics are planned from what you say.</p><Button look="main" onClick={() => go('cleanup')}>Go to Talking head</Button></section>;
  return (
    <section className="block">
      <header><h2>What you say</h2><Button look="quiet" onClick={() => go('cleanup')}>Change the cuts</Button></header>
      <ul className="script-lines timed">{said.map(({s}, i) => <li key={i}><span className="line-time">{clock(s.start)}</span><p dir="auto">{s.text}</p></li>)}</ul>
      <footer className="gate"><p>Lines you cut are already left out. The times are those of your recording.</p><Button look="main" onClick={() => go('storyboard')}>Go to the storyboard</Button></footer>
    </section>
  );
};

export const Script: React.FC<StageProps> = ({p, set, story, path, go}) => {
  const {name, ready} = useAi(p);
  const cuts = cutsOf(p);
  const [cut, setCut] = useState<CutName>('main');
  const [replacing, setReplacing] = useState(false);
  const [writing, setWriting] = useState(false);
  if (p.mode === 'footage') return <Said path={path} go={go} />;
  if (!story.data) return null;
  const on = cuts.includes(cut) ? cut : 'main';
  const s = story.data[fileOf('script', on)];
  const r = story.data.research;
  const busy = !!story.live;
  const topic = p.mode === 'topic';

  if (!s || replacing) {
    return (
      <div className="story">
        <StoryTask story={story} />
        {!topic ? (
          <>
            <TakeScript story={story} done={() => (setReplacing(false), p.stage === 'brief' && set({stage: 'script'}))} />
            {replacing && <div><Button look="quiet" onClick={() => setReplacing(false)}>Keep the script I have</Button></div>}
          </>
        ) : (
          <section className="start">
            <h2>No script yet</h2>
            <p>{r?.approved ? 'The research is approved. The script is written only from the facts you ticked.' : 'Approve the research first. The script is written only from the facts you tick there.'}</p>
            {r?.approved ? <Button look="main" disabled={busy || !ready} onClick={() => void story.run('script')}>Write the script</Button> : <Button look="main" onClick={() => go('research')}>Go to Research</Button>}
          </section>
        )}
      </div>
    );
  }

  const change = (c: Partial<ScriptData>) => story.edit(fileOf('script', on), {...s, ...c, locked: null});
  const lines = s.sections.flatMap((x) => x.lines);
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  const asked = on === 'vertical' ? p.vertical?.minutes : p.formats.includes('16:9') ? p.minutes : p.vertical?.minutes;
  const long = s.timed ? s.timed.end : (words / WPM) * 60;
  const locked = busy || !!s.locked;
  const check = !topic ? story.data.check?.lines ?? [] : [];
  const doubtful = check.filter((c) => c.verdict !== 'ok' && lines.some((l) => l.id === c.id && l.text === c.text)).length;
  const hindi = lines.filter((l) => isHindi(l.text)).length;
  const empty = lines.some((l) => !l.text.trim()) || !lines.length;
  const others = cuts.filter((c) => c !== on && !story.data![fileOf('script', c)]?.locked);
  const approve = async () => {
    story.edit(fileOf('script', on), {...s, locked: Date.now()});
    if (!(await story.run('board', on))) return;
    if (others.length) return setCut(others[0]);
    set({stage: 'storyboard'});
    go('storyboard');
  };
  return (
    <div className="story">
      <StoryTask story={story} />
      <div className="toolbar spread">
        <div className="toolbar">
          {cuts.length > 1 && <Segments label="Version" options={['16:9', '9:16']} on={on === 'main' ? '16:9' : '9:16'} set={(x) => setCut(x === '16:9' ? 'main' : 'vertical')} />}
          <Pill tone={s.locked ? 'on' : 'idle'}>{s.locked ? 'Approved' : 'Not approved yet'}</Pill>
          <span className="soft">{words} words, {s.timed ? `${clock(long)} long` : `about ${clock(long)}`}{!s.timed && asked ? ` of ${clock(asked * 60)}` : ''}</span>
        </div>
        <div className="toolbar">
          <StepAi p={p} story={story} />
          {s.locked ? <Button icon="pencil" disabled={busy} onClick={() => change({})}>Edit it again</Button> : (
            <>
              {!topic && <Button look="quiet" icon="research" disabled={busy || !ready} onClick={() => void story.run('check', 'main')}>{story.data.check ? 'Check the facts again' : 'Check the facts'}</Button>}
              {topic ? <Button look="quiet" icon="refresh" disabled={busy || !ready} onClick={() => setWriting(true)}>Write it again</Button> : <Button look="quiet" icon="refresh" disabled={busy} onClick={() => setReplacing(true)}>Bring other words</Button>}
            </>
          )}
        </div>
      </div>
      <div className="notes">
        {hindi > 0 && <Note icon="warn">{hindi === 1 ? 'One line is' : `${hindi} lines are`} in Hindi letters. The voice reads Urdu letters only. Write {hindi === 1 ? 'it' : 'them'} in Urdu, and English words in English letters.</Note>}
        {s.timed && <Note icon="clock">{s.timed.kind === 'words' ? `Found a transcript with a time for every word: ${s.timed.words} words. The animations follow these times exactly.` : `Found a transcript with a time for every block. Words inside a block share its time evenly. For exact words, bring it again with the recording attached.`}</Note>}
        {!s.timed && !topic && !s.locked && <Note>Found a plain script. Its times are estimated at {WPM} words a minute until the voice is recorded.</Note>}
        {topic && r && !r.approved && <Note icon="warn">You changed the research after this was written. Approve it again there to write a new script from it.</Note>}
        {story.data.check && !topic && <Note icon={doubtful ? 'warn' : 'check'}>{doubtful ? `${doubtful} line${doubtful === 1 ? '' : 's'} to look at, marked below.` : 'No line was found to be wrong.'}</Note>}
      </div>
      {s.sections.map((x) => (
        <SectionCard
          key={x.id} s={x} timed={!!s.timed} locked={locked} facts={r?.facts ?? []} check={check} ai={name}
          set={(next) => change({sections: s.sections.map((y) => (y.id === x.id ? next : y))})}
          remove={() => change({sections: s.sections.filter((y) => y.id !== x.id)})}
          rewrite={(note) => void story.run('section', on, {id: x.id, note})}
        />
      ))}
      {!s.timed && !s.locked && <div><Button look="quiet" icon="plus" disabled={busy} onClick={() => change({sections: [...s.sections, {id: fresh('s'), name: '', lines: [{id: fresh('l'), text: '', facts: []}]}]})}>Add a section</Button></div>}
      <footer className="gate">
        <p>{s.locked ? 'The storyboard is made from this script.' : 'Read it out loud once. When it sounds right, approve it.'}</p>
        {s.locked ? <Button look="main" onClick={() => go('storyboard')}>Go to the storyboard</Button> : <Button look="main" disabled={busy || empty || !ready} title={empty ? 'A line is empty' : undefined} onClick={() => void approve()}>Approve and make the storyboard</Button>}
      </footer>
      {writing && <Confirm title="Write it again?" text="The script on this page is replaced, with your changes." yes="Write it again" no="Keep this one" onYes={() => void story.run('script', on)} close={() => setWriting(false)} />}
    </div>
  );
};
