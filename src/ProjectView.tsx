import React, {useEffect, useRef, useState} from 'react';
import {defaultSubtitles} from '../engine/src/look';
import {call, dressedLook, formats, hasEngine, videoKind, kinds, lookAbout, lookName, modeOf, splitLook, stageOf, stagesFor, toggled, tracks, type Entry, type Project} from './api';
import {useApp} from './App';
import {Animate} from './Animate';
import {EngineOffer, useUrdu} from './Engines';
import {SfxPick} from './Sounds';
import {Export} from './Export';
import {Head} from './Head';
import {Lengths} from './Lengths';
import {LookCards} from './Looks';
import {AiPick, useAi} from './Providers';
import {Research} from './Research';
import {ChangeBox, Script} from './Script';
import {useStory, type Story} from './story';
import {PlanPage} from './Plan';
import {Storyboard} from './Storyboard';
import {SubtitleEditor, UrduFont} from './Subtitles';
import {Button, Field, Icon, Panel, Pills, Row, Segments, Switch} from './ui';
import {VoiceList} from './Voice';
import {WayPick} from './Ways';

const Brief: React.FC<{p: Project; set: (change: Partial<Project>) => void; next: () => void; story: Story}> = ({p, set, next, story}) => {
  // A change written in the box comes back as new fields of the brief. Each is put in once.
  const asked = story.data?.changed;
  useEffect(() => {
    if (asked?.tab === 'brief' && asked.set && asked.at > (p.changedAt ?? 0)) set({...asked.set, changedAt: asked.at});
  }, [asked?.at]);
  const {both, name} = useAi(p);
  const {look, palette} = splitLook(p);
  const [needUrdu, urduDialog] = useUrdu();
  const [colours, setColours] = useState(!!palette);
  const theme = dressedLook(look || 'clean', palette);
  const after = stageOf(stagesFor(p)[1]).label;
  return (
    <div className="brief">
      <ChangeBox tab="brief" story={story} hint="Changes the brief for you: name, direction, kind of video, length or language. The script and the storyboard then say they are out of date." />
      <div className="form">
        <Field label="Name"><input value={p.name} maxLength={120} onChange={(e) => set({name: e.target.value})} /></Field>
        <Field label="Direction" hint="Tone, audience, what it must and must not have. Every step reads it first, before its own rules.">
          <textarea rows={4} value={p.direction} onChange={(e) => set({direction: e.target.value})} />
        </Field>
        {p.mode !== 'footage' && (
          <div className="field">
            <span className="field-label">Kind of video</span>
            <div className="pills" role="radiogroup" aria-label="Kind of video">
              {kinds.map((k) => <button key={k.id} type="button" role="radio" aria-checked={videoKind(p) === k.id} className={`pill ${videoKind(p) === k.id ? 'on' : ''}`} title={k.about} onClick={() => set({kind: k.id})}>{k.label}</button>)}
            </div>
            <span className="hint">{kinds.find((k) => k.id === videoKind(p))?.about}.</span>
          </div>
        )}
        {p.mode === 'footage' && (
          <div className="field"><span className="field-label">How the graphics sit with you</span><div><Segments label="How the graphics sit with you" options={['Full screen', 'Beside you']} on={p.broll === 'beside' ? 'Beside you' : 'Full screen'} set={(s) => set({broll: s === 'Beside you' ? 'beside' : 'full'})} /></div>
            <span className="hint">{p.broll === 'beside' ? 'Small cards in the free space next to you, over your recording.' : 'Like B-roll: each graphic fills the screen for a moment, one idea at a time, big and centred, cut on your words.'}</span></div>
        )}
        <div className="field"><span className="field-label">How busy</span><div><Segments label="How busy" options={['Calm', 'Normal', 'Busy']} on={p.busy === 'busy' ? 'Busy' : p.busy === 'normal' ? 'Normal' : 'Calm'} set={(s) => set({busy: s.toLowerCase() as Project['busy']})} /></div>
          <span className="hint">{p.busy === 'busy' ? 'Up to five things on screen at once, quicker changes.' : p.busy === 'normal' ? 'Up to three things on screen at once.' : 'One or two things on screen at once, with room around them.'}</span></div>
        <Panel><Row label="No text on screen" help="A purely animated video: no captions, titles, labels or words anywhere. The story is told by acting and voices."><Switch label="No text on screen" on={!!p.noText} set={(noText) => set({noText})} /></Row></Panel>
        {p.mode === 'topic' && videoKind(p) === 'story' && (
          <Panel><Row label="Research this story" help="Off: the story is made from your idea and what you add as sources, never from facts found on the web."><Switch label="Research this story" on={!!p.researchStory} set={(researchStory) => set({researchStory})} /></Row></Panel>
        )}
        <Pills label="Format" options={formats} on={p.formats} toggle={(id) => set({formats: toggled(p.formats, id)})} />
        {p.mode === 'topic' && <Lengths p={p} set={set} />}
        {p.mode !== 'topic' && <Field label="Names and special words" hint="With commas between them. They are spelled this way in the transcript and the subtitles."><input value={p.names ?? ''} maxLength={400} onChange={(e) => set({names: e.target.value})} /></Field>}
        {p.mode !== 'footage' && <div className="field"><span className="field-label">Language</span><div><Segments label="Language" options={['English', 'Urdu']} on={p.language || 'English'} set={(l) => (l === 'Urdu' ? needUrdu(() => set({language: 'Urdu'}), {label: 'Choose another language', pick: () => set({language: ''})}) : set({language: ''}))} /></div><span className="hint">What the script is written and read in.</span></div>}
        {urduDialog}
        {(both || p.ai) && <Field label="AI for this video"><AiPick label="AI for this video" value={p.ai ?? ''} set={(ai) => set({ai})} otherwise={`As in Settings (${name})`} /></Field>}
      </div>
      <section className="brief-part">
        <h2>Style</h2>
        <p className="soft">{look ? lookAbout(look) || lookName(look) : 'Choose how this video is drawn and moves. Point at one to see it.'}</p>
        <LookCards value={look} set={(n) => set({look: n, palette})} />
        {p.mode !== 'footage' && (
          <Panel>
            <Row label="Its own style for the opening" help="The first 30 seconds or so get their own style, on an Intro track of their own. The rest stays in the style above.">
              <Switch label="Its own style for the opening" on={!!p.hookLook} set={(on) => set({hookLook: on ? 'hook-1' : ''})} />
            </Row>
          </Panel>
        )}
        {p.hookLook && <><p className="soft">Opening: {lookAbout(p.hookLook) || lookName(p.hookLook)}</p><LookCards value={p.hookLook} set={(n) => set({hookLook: n})} /></>}
      </section>
      <section className="brief-part">
        <h2>Colours and fonts</h2>
        <p className="soft">{palette ? `${lookName(palette)}, on the ${lookName(look || 'clean')} style.` : 'As the style has them.'}</p>
        <div><Segments label="Colours and fonts" options={['From the style', 'Others']} on={colours ? 'Others' : 'From the style'} set={(s) => (setColours(s === 'Others'), s !== 'Others' && palette && set({look, palette: ''}))} /></div>
        {colours && <LookCards kind="set" value={palette} set={(n) => set({look, palette: n})} />}
      </section>
      {p.mode !== 'footage' && (
        <section className="brief-part">
          <h2>Voice</h2>
          <p className="soft">{p.voice ? 'Reads the script of this video.' : 'Choose who reads the script. Press play to hear each one. You can leave it empty when you only want the animations.'}</p>
          <VoiceList urdu={p.language === 'Urdu'} value={p.voice} set={(voice) => set({voice})} />
          {p.voice && <><h3 className="voice-head">Way of speaking</h3><WayPick voice={p.voice} value={p.way} set={(way) => set({way: way ?? null})} urdu={p.language === 'Urdu'} /></>}
        </section>
      )}
      <section className="brief-part">
        <h2>Sound effects</h2>
        <p className="soft">Small sounds for things that land, turn or get drawn. No music: you add that yourself in the Animate step.</p>
        <SfxPick value={p.sfx || 'track'} set={(sfx) => set({sfx})} />
        {p.sfx !== 'off' && !hasEngine('sound-effects') && <EngineOffer id="sound-effects" />}
      </section>
      <div className="form">
        <Pills label="Tracks" options={tracks.filter((t) => modeOf(p.mode).tracks.includes(t.id))} on={p.tracks} toggle={(id) => set({tracks: toggled(p.tracks, id)})} />
        <Panel>
          <Row label={<span className="subtitle-label"><Icon name="captions" size={16} />Subtitles</span>} help="Every spoken word on screen, in time with the voice."><Switch label="Subtitles" on={p.captions} set={(captions) => set({captions})} /></Row>
          {p.captions && <Row label="How they look"><Segments label="How subtitles look" options={['From the style', 'Own for this video']} on={p.subtitles ? 'Own for this video' : 'From the style'} set={(s) => set({subtitles: s === 'From the style' ? null : p.subtitles ?? theme.subtitles ?? defaultSubtitles(theme)})} /></Row>}
        </Panel>
      </div>
      {p.captions && p.subtitles && <section className="brief-part"><h2>Subtitles for this video</h2><SubtitleEditor value={p.subtitles} set={(subtitles) => set({subtitles})} look={look} palette={palette} formats={p.formats.length ? p.formats : undefined} /></section>}
      {p.captions && <UrduFont />}
      <footer className="gate"><p>{p.formats.length ? look ? 'You can come back and change any of this later.' : 'Choose a style first.' : 'Choose a format first.'}</p><Button look="main" disabled={!look || !p.formats.length} onClick={next}>Go to {after}</Button></footer>
    </div>
  );
};

/** One line on what this step is for, and one on what changing it changes. */
const Purpose: React.FC<{does: string; changes: string}> = ({does, changes}) => (
  <dl className="purpose">
    <dt>What this does</dt><dd>{does}</dd>
    <dt>If you change it</dt><dd>{changes}</dd>
  </dl>
);

export const ProjectView: React.FC<{entry: Entry; setEntry: (e: Entry) => void; stage: string; go: (stage: string) => void; leave: React.RefObject<() => Promise<boolean>>}> = ({entry, setEntry, stage, go, leave}) => {
  const {attempt, jobs} = useApp();
  const [p, setP] = useState(entry.project);
  const [state, setState] = useState<'saved' | 'unsaved' | 'problem'>('saved');
  const [problem, setProblem] = useState('');
  const draft = useRef<Project | null>(null);
  const latest = useRef(p);
  latest.current = p;
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));

  // Saves run one after the other, so an older one can never land on top of a newer one.
  const save = () => (saving.current = saving.current.then(async () => {
    const now = draft.current;
    if (!now) return true;
    try {
      const e = await call.save(entry.path, now);
      if (draft.current === now) {
        draft.current = null;
        setState('saved');
      }
      setEntry(e);
      return true;
    } catch (e) {
      setState('problem');
      setProblem(String(e));
      return false;
    }
  }));
  const set = (change: Partial<Project>) => {
    const next = {...(draft.current ?? latest.current), ...change};
    draft.current = next;
    setP(next);
    setState('unsaved');
  };
  useEffect(() => {
    if (state !== 'unsaved') return;
    const t = setTimeout(() => void save(), 500);
    return () => clearTimeout(t);
  });
  const story = useStory(entry.path, save);
  useEffect(() => {
    leave.current = async () => (await story.save()) && save();
    return () => {
      leave.current = async () => true;
    };
  });

  // A task for this project has finished: pick up the new video and thumbnail.
  const done = jobs.filter((j) => j.project === entry.path && j.finished).length;
  useEffect(() => {
    if (done) void attempt(() => call.open(entry.path)).then((e) => e && setEntry(e));
  }, [done]);

  const s = stageOf(stage);
  const part = {p, set, story, path: entry.path, go};
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{s.label}</h1>
          <p className="soft">{p.name}{state === 'saved' ? '' : state === 'unsaved' ? ', saving' : ''}</p>
        </div>
        <Button icon="folder" onClick={() => void attempt(() => call.reveal(entry.path))}>Show folder</Button>
      </header>
      {state === 'problem' && <p className="problem" role="alert">Not saved. {problem}</p>}
      {stage === 'brief' && <Purpose does={s.does} changes={s.changes} />}
      {stage === 'brief' ? (
        <Brief p={p} set={set} story={story} next={() => go(stagesFor(p)[1])} />
      ) : (
        <>
          <Purpose does={s.does} changes={s.changes} />
          {stage === 'cleanup' ? (
            <Head key={entry.path} project={entry.path} started={() => p.stage === 'brief' && set({stage: 'cleanup'})} />
          ) : stage === 'research' ? <Research {...part} />
          : stage === 'script' ? <Script {...part} />
          : stage === 'plan' ? <PlanPage {...part} />
          : stage === 'storyboard' ? <Storyboard {...part} />
          : stage === 'animate' ? <Animate {...part} />
          : <Export {...part} talking={entry.video ?? entry.vertical} />}
        </>
      )}
    </div>
  );
};
