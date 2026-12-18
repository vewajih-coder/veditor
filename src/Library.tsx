import React, {useState} from 'react';
import {ago, call, fileUrl, lookImage, lookName, lookOf, looks, useProjects, voices} from './api';
import {useApp} from './App';
import {Bar, Button, DetailHero, MasterDetail, Note, Panel, Pill, Row} from './ui';

export const Looks: React.FC = () => {
  const {found, change, pick, say} = useApp();
  const [on, setOn] = useState(pick ?? found.settings.defaultLook);
  const look = lookOf(on);
  const isDefault = look.name === found.settings.defaultLook;
  const c = look.colors;
  const yours = look.name.startsWith('ae-');
  return (
    <div className="page full">
      <header className="page-head"><h1>Looks</h1></header>
      <MasterDetail
        label="Looks"
        items={looks.map((l) => ({id: l.name, tip: l.about, title: lookName(l.name), sub: l.name.startsWith('ae-') ? 'From your Premiere presets' : 'Built in', image: lookImage(l.name), badge: l.name === found.settings.defaultLook ? 'check' : undefined}))}
        on={look.name}
        choose={setOn}
      >
        <DetailHero
          image={lookImage(look.name)}
          status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>{yours ? 'From your Premiere presets' : 'Built in'}</Pill>}
          title={lookName(look.name)}
          about={look.about ?? ''}
        >
          <p className="hint">{look.fonts.title} for titles, {look.fonts.body} for everything else</p>
          <div className="toolbar">
            <Button look="main" disabled={isDefault} onClick={() => void change({defaultLook: look.name}).then((ok) => ok && say(`${lookName(look.name)} is now the default look.`))}>Use for new videos</Button>
            {isDefault && <Button look="quiet" onClick={() => void change({defaultLook: ''}).then((ok) => ok && say('New videos will ask for a look.'))}>Ask me each time</Button>}
          </div>
        </DetailHero>
        <Panel>
          {([['Primary', c.primary], ['Secondary', c.info], ['Tertiary', c.alt], ['Background', c.background], ['Text', c.text]] as const).map(([name, hex]) => (
            <Row key={name} label={<span className="colour"><i style={{background: hex}} />{name}</span>}><code>{hex.toUpperCase()}</code></Row>
          ))}
        </Panel>
        <section className="notes"><Note icon="palette">Making your own look, with pasted hex codes, your fonts and your inspiration, arrives in phase 3.</Note></section>
      </MasterDetail>
    </div>
  );
};

export const Voices: React.FC = () => {
  const {found, change, jobs, attempt, say} = useApp();
  const [on, setOn] = useState(found.settings.defaultVoice);
  const voice = voices.find((v) => v.id === on) ?? voices[0];
  const isDefault = voice.id === found.settings.defaultVoice;
  const job = [...jobs].reverse().find((j) => j.kind === `voice-${voice.id}`);
  const live = job?.status === 'running' || job?.status === 'queued';
  return (
    <div className="page full">
      <header className="page-head"><h1>Voices</h1></header>
      <MasterDetail label="Voices" items={voices.map((v) => ({id: v.id, title: v.label, sub: v.accent, badge: v.id === found.settings.defaultVoice ? 'check' : undefined}))} on={voice.id} choose={setOn}>
        <DetailHero status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>Kokoro</Pill>} title={voice.label} about={`${voice.accent}. Runs on this PC, with no limits and nothing to pay.`}>
          <div className="toolbar">
            <Button look="main" disabled={live} onClick={() => void attempt(() => call.voiceSample(voice.id))}>Hear it</Button>
            <Button look="quiet" icon="check" disabled={isDefault} onClick={() => void change({defaultVoice: voice.id}).then((ok) => ok && say(`${voice.label} is now the default voice.`))}>Use for new videos</Button>
          </div>
          {live && <><Bar value={job.progress} label={job.title} /><span className="hint">{job.stage}</span></>}
          {job?.status === 'done' && job.result && <audio controls autoPlay src={fileUrl(job.result, job.finished ?? 0)} />}
        </DetailHero>
        <section className="notes">
          {job?.status === 'failed' && <Note icon="warn">{job.error}</Note>}
          <Note icon="download">A voice you have not used before is downloaded once, under 1 MB.</Note>
          <Note icon="mic">Cloning your own voice from a short recording arrives with the wizard in phase 3.</Note>
        </section>
      </MasterDetail>
    </div>
  );
};

/** Every finished video, whichever project it belongs to. */
export const Media: React.FC = () => {
  const {openProject, attempt} = useApp();
  const [list] = useProjects();
  const [on, setOn] = useState<string>();
  const done = list?.filter((e) => e.video) ?? [];
  const shown = done.find((e) => e.path === on) ?? done[0];
  return (
    <div className="page full">
      <header className="page-head"><h1>Media</h1></header>
      {list && !shown && <div className="empty"><p>Finished videos from all your projects show up here.</p></div>}
      {shown && (
        <MasterDetail label="Finished videos" items={done.map((e) => ({id: e.path, title: e.project.name, sub: ago(e.project.modified), image: e.thumb ? fileUrl(e.thumb, e.project.modified) : lookImage(e.project.look)}))} on={shown.path} choose={setOn}>
          <video key={shown.path} className="player" controls src={fileUrl(shown.video!, shown.project.modified)} />
          <h2>{shown.project.name}</h2>
          <div className="toolbar">
            <Button onClick={() => void openProject(shown.path)}>Open project</Button>
            <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(shown.video!))}>Show the file</Button>
          </div>
        </MasterDetail>
      )}
    </div>
  );
};
