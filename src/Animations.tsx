import React, {lazy, Suspense, useEffect, useState} from 'react';
import scenesFile from '../shared/scenes.json';
import skillsFile from '../shared/skills.json';
import {NEEDS_PICTURES} from '../engine/src/ElementSample';
import {ago, call, fileUrl, lookName, splitLook, type MadeAnimation} from './api';
import {useApp} from './App';
import {CheckVerdict, NewAnimation} from './Plan';
import {Button, DetailHero, Icon, MasterDetail, Note, Panel, Pill, Row, Segments} from './ui';

const ElementPlayer = lazy(() => import('../engine/src/ElementSample'));
const TRACKS: Record<string, string> = {t1: 'Story animations', t2: 'Lists', t3: 'Titles', t4b: 'Images'};
const secs = (n: number) => Math.round(n * 10) / 10;
const PARTS = ['Elements', 'My animations', 'What the AI reads'] as const;
type Part = (typeof PARTS)[number];
/** What an element is, without the notes for the AI about its fields. */
const plain = (about: string) => about.split(/ props:/)[0];

/** Every element a video can use, the animations made for him, and what the AI reads before it makes a new one. */
export const Animations: React.FC = () => {
  const [part, setPart] = useState<Part>('Elements');
  return (
    <div className="page full">
      <header className="page-head">
        <div><h1>Animations</h1><p className="soft">Everything a video can be made of. Any of them is drawn in the video's own style.</p></div>
        <div className="toolbar"><Segments label="Show" options={[...PARTS]} on={part} set={(x) => setPart(x as Part)} /></div>
      </header>
      {part === 'Elements' ? <Elements /> : part === 'My animations' ? <Mine /> : <Reads />}
    </div>
  );
};

const Elements: React.FC = () => {
  const {found} = useApp();
  const look = splitLook({look: found.settings.defaultLook, palette: found.settings.defaultPalette}).look || 'paper';
  const types = scenesFile.types;
  const [on, setOn] = useState(types[0].id);
  const t = types.find((x) => x.id === on) ?? types[0];
  const art = (id: string, play: boolean) => NEEDS_PICTURES.includes(id)
    ? <span className="element-none"><Icon name="imageSearch" size={26} /></span>
    : <Suspense fallback={<span className="element-none" />}><ElementPlayer key={`${id}-${play}`} theme={look} type={id} play={play} /></Suspense>;
  return (
    <MasterDetail label="Elements" items={types.map((x) => ({id: x.id, title: x.label, sub: TRACKS[x.track] ?? '', tip: plain(x.about), art: art(x.id, false)}))} on={on} choose={setOn}>
      <DetailHero art={<div className="element-hero">{art(t.id, true)}</div>} status={<Pill>{TRACKS[t.track] ?? 'Story animations'}</Pill>} title={t.label} about={plain(t.about)}>
        <p className="hint">Shown in {lookName(look)}, your default style, with made-up words. In a video it takes the words and numbers of its line.{NEEDS_PICTURES.includes(t.id) ? ' This one is made from pictures or pages found for the line, so it has no sample here.' : ''}</p>
      </DetailHero>
    </MasterDetail>
  );
};

const Mine: React.FC = () => {
  const {attempt, jobs} = useApp();
  const [list, setList] = useState<MadeAnimation[]>();
  const [on, setOn] = useState<string>();
  const [making, setMaking] = useState<'new' | 'again'>();
  const done = jobs.filter((j) => j.kind === 'made' && j.status === 'done').length;
  const running = jobs.some((j) => j.kind === 'made' && !j.finished);
  useEffect(() => { void call.listAnimations().then(setList).catch(() => setList([])); }, [done]);
  if (!list) return null;
  const a = list.find((x) => x.id === on) ?? list[0];
  const make = (ask: Parameters<React.ComponentProps<typeof NewAnimation>['make']>[0]) => void attempt(() => call.makeAnimation(ask));
  return (
    <>
      <div className="toolbar"><Button look="main" icon="spark" disabled={running} onClick={() => setMaking('new')}>Make a new animation</Button>{running && <span className="hint">One is being made. It shows up here when it is ready.</span>}</div>
      {!a ? <Note icon="info">None yet. The animations made for your videos are kept here, and the plan of a new video can use them again.</Note> : (
        <MasterDetail label="My animations" items={list.map((x) => ({id: x.id, title: x.name, sub: `${secs(x.seconds)} s, ${ago(x.made)}`, tip: x.about, art: x.still ? <img src={fileUrl(x.still, x.made)} alt="" /> : <span className="element-none" />}))} on={a.id} choose={setOn}>
          <DetailHero art={a.preview ? <video key={a.id} className={a.tall ? 'tall' : ''} src={fileUrl(a.preview, a.made)} autoPlay loop muted playsInline /> : undefined} status={a.ok ? <CheckVerdict a={a} again={() => void attempt(() => call.makeAnimation({id: a.id, check: true}))} change={(note) => void attempt(() => call.makeAnimation({id: a.id, note, about: a.about, line: a.line, seconds: a.seconds, tall: a.tall}))} busy={running} /> : <Pill>Did not draw</Pill>} title={a.name} about={a.about}>
            <div className="toolbar">
              <Button icon="refresh" disabled={running} onClick={() => setMaking('again')}>Make it again</Button>
              <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(a.folder))}>Show the files</Button>
            </div>
          </DetailHero>
          <Panel title="How it was made">
            {a.line && <Row label="Words over it"><span className="soft" dir="auto">{a.line}</span></Row>}
            <Row label="Made by"><span className="soft">{a.by || 'The AI'}, {a.tall ? '9:16' : '16:9'}, {secs(a.seconds)} s</span></Row>
            {a.skills.length > 0 && <p className="hint made-about"><b>It read</b> {a.skills.map((s) => skillsFile.skills.find((k) => k.id === s)?.label ?? s).join(', ')}</p>}
            {a.notes.length > 0 && <p className="hint made-about"><b>Notes</b> {a.notes.join(' · ')}</p>}
          </Panel>
        </MasterDetail>
      )}
      {making && <NewAnimation again={making === 'again'} start={making === 'again' && a ? {about: a.about, line: a.line, seconds: a.seconds, id: a.id} : undefined} tall={making === 'again' && !!a?.tall} close={() => setMaking(undefined)} make={make} />}
    </>
  );
};

const Reads: React.FC = () => {
  const {found} = useApp();
  const dirs = found.settings.referenceDirs ?? [];
  return (
    <>
      <Panel title="Your references" about="The notes, rules and pictures in these folders that fit a moment go with it. Add or remove folders in Settings, Folders.">
        {dirs.length ? dirs.map((d) => <Row key={d} label={d.split(/[\\/]/).pop() || d} help={<span className="path-text">{d}</span>} />) : <p className="hint">None yet.</p>}
      </Panel>
      <Panel title="Before a new animation is made" about="The plan picks what each moment needs, and the card of each animation shows which it read. A skill installed on this PC is read in full; otherwise its short rule is given.">
        {skillsFile.skills.map((s) => <Row key={s.id} label={s.label} help={s.rule} />)}
      </Panel>
    </>
  );
};
