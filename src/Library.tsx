import React, {useState} from 'react';
import {ago, call, fileUrl, lookAbout, lookGroup, lookImage, lookName, looks, originalLook, savedLook, useProjects, voices} from './api';
import {useApp} from './App';
import {EngineOffer} from './Engines';
import {LookEditor, LookView} from './Looks';
import {Button, Confirm, DetailHero, MasterDetail, Note, Panel, Pill, Row} from './ui';
import {CloneDialog, usePlayer} from './Voice';

export const Looks: React.FC = () => {
  const {found, change, pick, attempt, say, reloadLibrary} = useApp();
  const [on, setOn] = useState(pick ?? found.settings.defaultLook);
  const [editing, setEditing] = useState<'edit' | 'fresh'>();
  const [removing, setRemoving] = useState(false);
  const all = looks();
  const look = all.find((l) => l.name === on) ?? all[0];
  const name = look.name;
  const isDefault = name === found.settings.defaultLook;
  const own = !originalLook(name);
  const about = (n: string) => `${lookGroup(n).replace(/^Your own looks$/, 'Your own look')}${originalLook(n) && savedLook(n) ? ', changed by you' : ''}`;
  const c = look.colors;
  const remove = async () => {
    if (!(await attempt(() => call.recycleLook(name).then(() => true)))) return;
    if (isDefault) await change({defaultLook: ''});
    await reloadLibrary();
    say('Moved to the Recycle Bin.');
  };
  return (
    <div className="page full">
      <header className="page-head"><h1>Looks</h1><Button icon="plus" onClick={() => setEditing('fresh')}>Add your own look</Button></header>
      <MasterDetail
        label="Looks"
        items={all.map((l) => ({id: l.name, tip: lookAbout(l.name), title: lookName(l.name), sub: about(l.name), art: <LookView name={l.name} play={false} />, badge: l.name === found.settings.defaultLook ? 'check' : undefined}))}
        on={name}
        choose={setOn}
      >
        <DetailHero
          art={<LookView key={name} name={name} play />}
          status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>{about(name)}</Pill>}
          title={lookName(name)}
          about={lookAbout(name)}
        >
          <p className="hint">{look.fonts.title} for titles, {look.fonts.body} for everything else</p>
          <div className="toolbar">
            <Button look="main" disabled={isDefault} onClick={() => void change({defaultLook: name}).then((ok) => ok && say(`${lookName(name)} is now the default look.`))}>Use for new videos</Button>
            <Button icon="pencil" onClick={() => setEditing('edit')}>Edit</Button>
            {isDefault && <Button look="quiet" onClick={() => void change({defaultLook: ''}).then((ok) => ok && say('You choose a look in each brief.'))}>Ask me each time</Button>}
            {own && <Button look="quiet" icon="trash" onClick={() => setRemoving(true)}>Delete</Button>}
          </div>
        </DetailHero>
        <Panel>
          {([['Primary', c.primary], ['Secondary', c.info], ['Tertiary', c.alt], ['Background', c.background], ['Text', c.text]] as const).map(([label, hex]) => (
            <Row key={label} label={<span className="colour"><i style={{background: hex}} />{label}</span>}><code>{hex.toUpperCase()}</code></Row>
          ))}
        </Panel>
      </MasterDetail>
      {editing && <LookEditor look={name} fresh={editing === 'fresh'} close={(saved) => (setEditing(undefined), saved && setOn(saved))} />}
      {removing && <Confirm title={`Delete ${lookName(name)}?`} text="It goes to the Recycle Bin. Videos that use it will ask for another look." yes="Delete" onYes={() => void remove()} close={() => setRemoving(false)} />}
    </div>
  );
};

export const Voices: React.FC = () => {
  const {found, change, attempt, say, reloadLibrary} = useApp();
  const {playing, play, stop} = usePlayer();
  const [on, setOn] = useState(found.settings.defaultVoice);
  const [cloning, setCloning] = useState(false);
  const [renaming, setRenaming] = useState<string>();
  const [removing, setRemoving] = useState(false);
  const all = voices();
  const voice = all.find((v) => v.id === on) ?? all[0];
  const isDefault = voice.id === found.settings.defaultVoice;
  const choose = (id: string) => {
    stop();
    setRenaming(undefined);
    setOn(id);
  };
  const rename = async () => {
    if (!(await attempt(() => call.renameVoice(voice.id, renaming!).then(() => true)))) return;
    setRenaming(undefined);
    await reloadLibrary();
  };
  const remove = async () => {
    stop();
    if (!(await attempt(() => call.recycleVoice(voice.id).then(() => true)))) return;
    if (isDefault) await change({defaultVoice: ''});
    await reloadLibrary();
    say('Moved to the Recycle Bin.');
  };
  return (
    <div className="page full">
      <header className="page-head"><h1>Voices</h1><Button icon="plus" onClick={() => (stop(), setCloning(true))}>Clone your voice</Button></header>
      <MasterDetail label="Voices" items={all.map((v) => ({id: v.id, title: v.label, sub: v.about, badge: v.id === found.settings.defaultVoice ? 'check' : undefined}))} on={voice.id} choose={choose}>
        <DetailHero status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>{voice.own ? 'Your voice' : 'Built in'}</Pill>} title={voice.label} about={`${voice.about}. Runs on this PC, with no limits and nothing to pay.`}>
          <div className="toolbar">
            {voice.sample && <Button look="main" icon={playing ? 'stop' : 'play'} onClick={() => play(voice.id, voice.sample)}>{playing ? 'Stop' : 'Hear it'}</Button>}
            <Button look="quiet" icon="check" disabled={isDefault} onClick={() => void change({defaultVoice: voice.id}).then((ok) => ok && say(`${voice.label} is now the default voice.`))}>Use for new videos</Button>
            {isDefault && <Button look="quiet" onClick={() => void change({defaultVoice: ''}).then((ok) => ok && say('You choose a voice in each brief.'))}>Ask me each time</Button>}
            {voice.own && <Button look="quiet" icon="pencil" onClick={() => setRenaming(voice.label)}>Rename</Button>}
            {voice.own && <Button look="quiet" icon="trash" onClick={() => setRemoving(true)}>Delete</Button>}
          </div>
          {renaming !== undefined && (
            <form className="rename" onSubmit={(e) => (e.preventDefault(), void rename())}>
              <input autoFocus aria-label="New name" value={renaming} maxLength={60} onChange={(e) => setRenaming(e.target.value)} />
              <Button type="submit" disabled={!renaming.trim()}>Save</Button>
              <Button look="quiet" onClick={() => setRenaming(undefined)}>Cancel</Button>
            </form>
          )}
        </DetailHero>
        <EngineOffer id="kokoro-cpu" />
        {voice.own && <section className="notes"><Note icon="info">Say when a voice is made by a computer where the platform asks for it. YouTube, TikTok and Meta have a setting for that when you upload.</Note></section>}
      </MasterDetail>
      {cloning && <CloneDialog close={(id) => (setCloning(false), id && setOn(id))} />}
      {removing && <Confirm title={`Delete ${voice.label}?`} text="The voice and its recordings go to the Recycle Bin. Videos that use it will ask for another voice." yes="Delete" onYes={() => void remove()} close={() => setRemoving(false)} />}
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
