import {open as choose, save as saveAs} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {LIST_STYLES} from '../engine/src/look';
import {cleanParts, PARTS, type PartName} from '../engine/src/styles';
import {ago, call, fileUrl, kindOf, lookAbout, lookGroups, lookImage, lookName, lookOf, namesOf, originalLook, hasEngine, savedLook, splitLook, styleOf, useProjects, voices, type Kind} from './api';
import {useApp} from './App';
import {EngineOffer, UrduRule} from './Engines';
import {LookEditor, LookView, tagsOf, useFilter} from './Looks';
import {Bar, Button, Confirm, DetailHero, Field, Icon, MasterDetail, Note, Panel, Pill, Row, Segments} from './ui';
import {WayPick} from './Ways';
import {CloneCard, CloneDialog, usePlayer, type How} from './Voice';

const KINDS: Record<string, Kind> = {Styles: 'style', 'Colours and fonts': 'set'};

/** Styles are how things are drawn and move. Colours and fonts are kept apart, and go on any of them. */
export const Looks: React.FC = () => {
  const {found, change, pick, attempt, say, reloadLibrary} = useApp();
  const standard = splitLook({look: found.settings.defaultLook, palette: found.settings.defaultPalette});
  const [kind, setKind] = useState<Kind>(pick ? kindOf(pick) : 'style');
  const [on, setOn] = useState(pick ?? standard.look);
  const [editing, setEditing] = useState<'edit' | 'fresh'>();
  const [removing, setRemoving] = useState(false);
  // Two doors first: make his own style, or look through the ones that come with the app. Coming here for one style skips them.
  const [browsing, setBrowsing] = useState(!!pick);
  const styleFilter = useFilter('style');
  const setFilter = useFilter('set');
  const {fits, bar} = kind === 'style' ? styleFilter : setFilter;
  const all = namesOf(kind);
  const shown = all.filter(fits);
  const name = all.includes(on) ? on : all[0];
  const look = lookOf(name);
  const isDefault = name === (kind === 'style' ? standard.look : standard.palette);
  const own = !originalLook(name);
  const group = (n: string) => `${lookGroups(kind).find(([, l]) => l.includes(n))?.[0].replace(/^Your own (style|set)s$/, 'Your own $1') ?? ''}${originalLook(n) && savedLook(n) ? ', changed by you' : ''}`;
  const c = look.colors;
  const parts = look.parts ?? cleanParts;
  const credit = styleOf(name)?.credit, note = styleOf(name)?.note;
  const setDefault = (n: string) => change(kind === 'style' ? {defaultLook: n, defaultPalette: standard.palette} : {defaultLook: standard.look, defaultPalette: n});
  const remove = async () => {
    if (!(await attempt(() => call.recycleLook(name).then(() => true)))) return;
    if (isDefault) await setDefault('');
    await reloadLibrary();
    say('Moved to the Recycle Bin.');
  };
  if (!browsing) {
    const mine = namesOf('style').filter((n) => !originalLook(n)).length;
    return (
      <div className="page">
        <header className="page-head"><div><h1>Styles</h1><p className="soft">How the animations are drawn and move. One style for each video.</p></div></header>
        <div className="doors">
          <button type="button" className="door" onClick={() => (setKind('style'), setBrowsing(true), setEditing('fresh'))}>
            <span className="door-art"><Icon name="spark" size={30} /></span>
            <b>Make your own style</b>
            <span className="soft">From pictures, videos or links you like, or in your own words. Only the look is learnt, never their footage.</span>
          </button>
          <button type="button" className="door" onClick={() => setBrowsing(true)}>
            <span className="door-art"><LookView name={standard.look || namesOf('style')[0]} play={false} /></span>
            <b>Use built-in styles</b>
            <span className="soft">{namesOf('style').length - mine} styles that come with VEditor{mine ? `, and ${mine} of your own` : ''}. Each plays when you choose it.</span>
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="page full">
      <header className="page-head">
        <div><button type="button" className="link" onClick={() => setBrowsing(false)}>Styles</button><h1>{kind === 'style' ? 'All styles' : 'Colours and fonts'}</h1><p className="soft">{kind === 'style' ? 'How the animations are drawn and move. Any colours and fonts go on any style.' : 'Put one of these on any style.'}</p></div>
        <div className="toolbar">
          <Segments label="Show" options={Object.keys(KINDS)} on={kind === 'style' ? 'Styles' : 'Colours and fonts'} set={(k) => setKind(KINDS[k])} />
          <Button icon="plus" onClick={() => setEditing('fresh')}>{kind === 'style' ? 'Make your own style' : 'Add your own set'}</Button>
        </div>
      </header>
      {bar}
      {!shown.length && <p className="soft">Nothing fits. Try other words.</p>}
      <MasterDetail
        label={kind === 'style' ? 'Styles' : 'Colours and fonts'}
        items={shown.map((n) => ({id: n, tip: lookAbout(n), title: lookName(n), sub: kind === 'style' && originalLook(n) && !savedLook(n) ? tagsOf(n).slice(0, 2).join(', ') : group(n), art: <LookView name={n} play={false} />, badge: n === (kind === 'style' ? standard.look : standard.palette) ? 'check' : undefined}))}
        on={name}
        choose={setOn}
      >
        <DetailHero art={<LookView key={name} name={name} play />} status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>{group(name)}</Pill>} title={lookName(name)} about={lookAbout(name)}>
          <p className="hint">{look.fonts.title} for titles, {look.fonts.body} for everything else</p>
          <div className="toolbar">
            <Button look="main" disabled={isDefault} onClick={() => void setDefault(name).then((ok) => ok && say(`${lookName(name)} is used for new videos now.`))}>Use for new videos</Button>
            <Button icon="pencil" onClick={() => setEditing('edit')}>Edit</Button>
            {isDefault && <Button look="quiet" onClick={() => void setDefault('').then((ok) => ok && say(kind === 'style' ? 'You choose a style in each brief.' : 'New videos use the colours of their style.'))}>{kind === 'style' ? 'Ask me each time' : 'Use the style’s own'}</Button>}
            {own && <Button look="quiet" icon="trash" onClick={() => setRemoving(true)}>Delete</Button>}
          </div>
        </DetailHero>
        {kind === 'style' && (
          <Panel title="How it moves">
            {(Object.keys(PARTS) as PartName[]).map((k) => <Row key={k} label={PARTS[k].label}><span className="soft">{(PARTS[k].options as Record<string, string>)[parts[k]]}</span></Row>)}
            <Row label="List points"><span className="soft">{LIST_STYLES[look.listStyle ?? 'numbers']}</span></Row>
          </Panel>
        )}
        <Panel title="Colours">
          {([['Primary', c.primary], ['Secondary', c.info], ['Tertiary', c.alt], ['Background', c.background], ['Text', c.text]] as const).map(([label, hex]) => (
            <Row key={label} label={<span className="colour"><i style={{background: hex}} />{label}</span>}><code>{hex.toUpperCase()}</code></Row>
          ))}
        </Panel>
        {note && <p className="hint">{note}</p>}
        {credit && <p className="hint">The idea for this style comes from <button type="button" className="link" title={credit.from} onClick={() => void attempt(() => call.openLink(credit.url))}>{credit.by}</button>, {credit.licence}. It is drawn anew for VEditor.</p>}
      </MasterDetail>
      {editing && <LookEditor look={name} fresh={editing === 'fresh'} kind={kind} close={(saved) => (setEditing(undefined), saved && setOn(saved))} />}
      {removing && <Confirm title={`Delete ${lookName(name)}?`} text={`It goes to the Recycle Bin. Videos that use it will ask for another ${kind === 'style' ? 'style' : 'set'}.`} yes="Delete" onYes={() => void remove()} close={() => setRemoving(false)} />}
    </div>
  );
};

export const Voices: React.FC = () => {
  const {found, change, attempt, say, reloadLibrary, jobs} = useApp();
  const {playing, play, stop} = usePlayer();
  const [on, setOn] = useState(found.settings.defaultVoice);
  const [cloning, setCloning] = useState<How>();
  const [editing, setEditing] = useState<{name: string; notes: string}>();
  const [line, setLine] = useState('');
  const [removing, setRemoving] = useState(false);
  const all = voices();
  const voice = all.find((v) => v.id === on) ?? all[0];
  const isDefault = voice.id === found.settings.defaultVoice;
  const saying = [...jobs].reverse().find((j) => j.kind === `say-${voice.id}`);
  const busy = !!saying && !saying.finished;
  const imported = [...jobs].reverse().find((j) => j.kind === 'voice-import' && j.status === 'done');
  useEffect(() => {
    const id = imported?.result?.split(/[\\/]/).pop();
    if (id) setOn(id);
  }, [imported?.id]);
  const pickVoice = (id: string) => {
    stop();
    setEditing(undefined);
    setOn(id);
  };
  const keep = async () => {
    if (!(await attempt(() => call.updateVoice(voice.id, editing!.name, editing!.notes).then(() => true)))) return;
    setEditing(undefined);
    await reloadLibrary();
  };
  const copy = async () => {
    const id = await attempt(() => call.copyVoice(voice.id));
    if (!id) return;
    await reloadLibrary();
    pickVoice(id);
    say('Copied. Change the copy as you like.');
  };
  const remove = async () => {
    stop();
    if (!(await attempt(() => call.recycleVoice(voice.id).then(() => true)))) return;
    if (isDefault) await change({defaultVoice: ''});
    await reloadLibrary();
    say('Moved to the Recycle Bin.');
  };
  const toFile = async () => {
    const to = await saveAs({title: 'Save this voice as a file', defaultPath: `${voice.label.replace(/[<>:"/\\|?*]/g, '')}.zip`, filters: [{name: 'Voice', extensions: ['zip']}]});
    if (to && (await attempt(() => call.exportVoice(voice.id, to)))) say('Saving the voice. Tasks shows when it is done.');
  };
  const fromFile = async () => {
    const file = await choose({title: 'A voice saved from VEditor', filters: [{name: 'Voice', extensions: ['zip']}]});
    if (file && (await attempt(() => call.importVoice(file)))) say('Adding the voice. It appears in the list when it is done.');
  };
  return (
    <div className="page full">
      <header className="page-head">
        <h1>Voices</h1>
        <div className="toolbar"><Button look="quiet" icon="folder" onClick={() => void fromFile()}>Add from a file</Button></div>
      </header>
      <CloneCard start={(how) => (stop(), setCloning(how))} />
      <MasterDetail label="Voices" items={all.map((v, i) => ({heading: !i && v.own ? 'Your voices' : !v.own && (!i || all[i - 1].own) ? 'Built in' : undefined, id: v.id, title: v.label, sub: v.notes || v.about, badge: v.id === found.settings.defaultVoice ? 'check' : undefined}))} on={voice.id} choose={pickVoice}>
        <DetailHero status={isDefault ? <Pill tone="on">Your default</Pill> : <Pill>{voice.own ? 'Your voice' : 'Built in'}</Pill>} title={voice.label} about={`${voice.about}. Runs on this PC, with no limits and nothing to pay.`}>
          {voice.notes && !editing && <p className="soft">{voice.notes}</p>}
          <div className="toolbar">
            {voice.sample && <Button look="main" icon={playing ? 'stop' : 'play'} onClick={() => play(voice.id, voice.sample)}>{playing ? 'Stop' : 'Hear it'}</Button>}
            <Button look="quiet" icon="check" disabled={isDefault} onClick={() => void change({defaultVoice: voice.id}).then((ok) => ok && say(`${voice.label} is now the default voice.`))}>Use for new videos</Button>
            {isDefault && <Button look="quiet" onClick={() => void change({defaultVoice: ''}).then((ok) => ok && say('You choose a voice in each brief.'))}>Ask me each time</Button>}
            {voice.own && (
              <>
                <Button look="quiet" icon="pencil" onClick={() => setEditing({name: voice.label, notes: voice.notes ?? ''})}>Name and notes</Button>
                <Button look="quiet" icon="copy" onClick={() => void copy()}>Duplicate</Button>
                <Button look="quiet" icon="exportVideo" onClick={() => void toFile()}>Save as a file</Button>
                <Button look="quiet" icon="trash" onClick={() => setRemoving(true)}>Delete</Button>
              </>
            )}
          </div>
          {editing && (
            <form className="voice-edit" onSubmit={(e) => (e.preventDefault(), void keep())}>
              <Field label="Name"><input autoFocus value={editing.name} maxLength={60} onChange={(e) => setEditing({...editing, name: e.target.value})} /></Field>
              <Field label="Notes"><textarea rows={2} value={editing.notes} maxLength={500} placeholder="Calm, for long videos" onChange={(e) => setEditing({...editing, notes: e.target.value})} /></Field>
              <div className="toolbar"><Button type="submit" disabled={!editing.name.trim()}>Save</Button><Button look="quiet" onClick={() => setEditing(undefined)}>Cancel</Button></div>
            </form>
          )}
        </DetailHero>
        {voice.own && (
          <section className="block">
            <h2>Hear it say something</h2>
            <div className="idea-add">
              <input aria-label="Test sentence" placeholder={hasEngine('omnivoice') ? 'Type a sentence, in English or Urdu' : 'Type a sentence'} dir="auto" maxLength={300} value={line} onChange={(e) => setLine(e.target.value)} />
              <Button icon="voiceSample" disabled={busy || !line.trim()} onClick={() => (stop(), void attempt(() => call.sayLine(voice.id, line)))}>Say it</Button>
            </div>
            {busy && <span className="engine-load"><Bar value={saying.progress} label="Test sentence" /><span className="hint">{saying.stage || 'Getting ready'}</span></span>}
            {saying?.status === 'failed' && <Note icon="warn">{saying.error}</Note>}
            {saying?.status === 'done' && <p className="hint">Press Hear it to listen. It stays as the sample of this voice.</p>}
          </section>
        )}
        <section className="block">
          <h2>Ways of speaking</h2>
          <p className="soft">{voice.own ? 'Hear each one in this voice. For the closest result, record yourself speaking that way once with the microphone button.' : 'Hear each one in this voice. You choose one for a video in its Brief.'}</p>
          <WayPick key={voice.id} voice={voice.id} record />
        </section>
        {voice.own && (hasEngine('omnivoice') ? <UrduRule /> : <EngineOffer id="omnivoice" />)}
        <EngineOffer id="kokoro-cpu" />
        {voice.own && <section className="notes"><Note icon="info">Say when a voice is made by a computer where the platform asks for it. YouTube, TikTok and Meta have a setting for that when you upload.</Note><Note>Speed, pitch and trimming are in a project, on the Animate page, under Voice.</Note></section>}
      </MasterDetail>
      {cloning && <CloneDialog how={cloning} close={(id) => (setCloning(undefined), id && setOn(id))} />}
      {removing && <Confirm title={`Delete ${voice.label}?`} text="The voice and its recordings go to the Recycle Bin. Videos that use it will ask for another voice." yes="Delete" onYes={() => void remove()} close={() => setRemoving(false)} />}
    </div>
  );
};

/** Every finished video, whichever project it belongs to. */
export const Media: React.FC = () => {
  const {openProject, attempt} = useApp();
  const [list] = useProjects();
  const [on, setOn] = useState<string>();
  const done = list?.filter((e) => e.video || e.vertical) ?? [];
  const shown = done.find((e) => e.path === on) ?? done[0];
  return (
    <div className="page full">
      <header className="page-head"><h1>Media</h1></header>
      {list && !shown && <div className="empty"><p>Finished videos from all your projects show up here.</p></div>}
      {shown && (
        <MasterDetail label="Finished videos" items={done.map((e) => ({id: e.path, title: e.project.name, sub: ago(e.project.modified), image: e.thumb ? fileUrl(e.thumb, e.project.modified) : lookImage(e.project.look)}))} on={shown.path} choose={setOn}>
          <video key={shown.path} className={`player ${shown.video ? '' : 'tall'}`} controls src={fileUrl((shown.video ?? shown.vertical)!, shown.project.modified)} />
          <h2>{shown.project.name}</h2>
          <div className="toolbar">
            <Button onClick={() => void openProject(shown.path)}>Open project</Button>
            <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal((shown.video ?? shown.vertical)!))}>Show the file</Button>
          </div>
        </MasterDetail>
      )}
    </div>
  );
};
