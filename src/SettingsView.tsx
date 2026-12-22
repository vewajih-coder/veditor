import {open as pick} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {defaultSubtitles} from '../engine/src/look';
import {call, dressedLook, lookAbout, lookName, splitLook, voiceOf, type AppMotion, type Check, type Settings} from './api';
import {useApp} from './App';
import {CleanupPanel} from './Cleanup';
import {Engines, ModelSizes} from './Engines';
import {SFX} from './Sounds';
import {FolderRows} from './Folders';
import {LookCards} from './Looks';
import {ProviderSettings} from './Providers';
import {installsEnded} from './SystemCheck';
import {SubtitleEditor, UrduFont} from './Subtitles';
import {VoiceList} from './Voice';
import {Button, Dialog, Icon, Panel, Row, Segments, Switch, type IconName} from './ui';

const MOTION: [AppMotion, string][] = [['system', 'Follow Windows'], ['full', 'Full'], ['reduced', 'Reduced (fades only)'], ['off', 'Off']];
const PARTS: [string, IconName][] = [['General', 'generalPanel'], ['Appearance', 'palette'], ['Folders', 'folderPaths'], ['Storage', 'storage'], ['Tools', 'tools'], ['Voices', 'voiceDefault'], ['Models', 'models'], ['Optional engines', 'engines'], ['AI provider', 'aiProvider'], ['Rendering', 'rendering'], ['Updates', 'updates']];

/** Live answers from the same checks as System check, with the way there when something is missing. */
const CheckRows: React.FC<{rows: [string, string][]}> = ({rows}) => {
  const {attempt, jobs, go} = useApp();
  const [found, setFound] = useState<Record<string, Check>>({});
  const repaired = installsEnded(jobs);
  useEffect(() => {
    for (const [id] of rows) void attempt(() => call.check(id)).then((c) => c && setFound((f) => ({...f, [id]: c})));
  }, [repaired]);
  return rows.map(([id, label]) => {
    const c = found[id];
    return (
      <Row key={id} label={label} help={c?.detail ?? 'Checking'}>
        {c?.ok && <span className="soft ok-mark"><Icon name="check" size={16} />Ready</span>}
        {c?.fix && <Button onClick={() => go('check')}>Open System check</Button>}
      </Row>
    );
  });
};

export const SettingsView: React.FC = () => {
  const {found, change, attempt, say, pick: first} = useApp();
  const [part, setPart] = useState(first ?? 'General');
  const [copying, setCopying] = useState(false);
  const [choosing, setChoosing] = useState<'look' | 'colours' | 'subtitles' | 'voice'>();
  const s = found.settings;
  const set = (c: Partial<Settings>) => void change(c);
  const standard = splitLook({look: s.defaultLook, palette: s.defaultPalette});

  /** A tool to choose. Left empty, the app finds it by itself and shows what it found. */
  const path = (label: string, key: 'engineDir' | 'python' | 'node' | 'claude' | 'codex', auto?: string | null) => {
    const isFile = key !== 'engineDir';
    const choose = async () => {
      const v = await pick(isFile ? {title: label, filters: [{name: label, extensions: ['exe']}]} : {title: label, directory: true});
      if (v) set({[key]: v});
    };
    return (
      <Row label={label} help={<span className="path-text">{s[key] || auto || 'Not found'}</span>}>
        {s[key] && <Button look="quiet" onClick={() => set({[key]: ''})}>Use default</Button>}
        <Button aria-label={`Change ${label}`} onClick={() => void choose()}>Change</Button>
      </Row>
    );
  };
  const copy = async () => {
    setCopying(true);
    await attempt(async () => {
      await navigator.clipboard.writeText(await call.diagnostics());
      say('Copied. Paste it into a message.');
    });
    setCopying(false);
  };

  return (
    <div className="page">
      <header className="page-head"><h1>Settings</h1></header>
      <div className="settings">
        <nav aria-label="Settings" className="subnav">
          {PARTS.map(([name, icon]) => (
            <button key={name} type="button" className={`nav ${part === name ? 'on' : ''}`} aria-current={part === name ? 'true' : undefined} onClick={() => setPart(name)}><Icon name={icon} />{name}</button>
          ))}
        </nav>
        <div key={part} className="settings-part">
          {part === 'General' && (
            <>
              <Panel title="General" about="What a new video starts with.">
                <Row label={`Style: ${standard.look ? lookName(standard.look) : 'ask me each time'}`} help={lookAbout(standard.look) || 'You choose one in each brief.'}><Button aria-label="Change the default style" onClick={() => setChoosing('look')}>Change</Button></Row>
                <Row label={`Colours and fonts: ${standard.palette ? lookName(standard.palette) : 'as the style has them'}`} help={lookAbout(standard.palette) || 'You can put others on it in each brief.'}><Button aria-label="Change the default colours and fonts" onClick={() => setChoosing('colours')}>Change</Button></Row>
                <Row label={`Subtitles: ${s.defaultSubtitles ? 'your own' : 'as the style has them'}`} help="You can change them in each brief."><Button aria-label="Change the default subtitles" onClick={() => setChoosing('subtitles')}>Change</Button></Row>
                <Row label={`Voice: ${s.defaultVoice ? voiceOf(s.defaultVoice)?.label ?? 'gone, choose another' : 'ask me each time'}`} help={voiceOf(s.defaultVoice)?.about ?? 'You choose one in each brief.'}><Button aria-label="Change the default voice" onClick={() => setChoosing('voice')}>Change</Button></Row>
                <Row label="Confirmation dialogs" help={(s.skipConfirm ?? []).length ? 'Some were turned off with "Do not show this again". Reset brings them back.' : 'All are shown before anything is made.'}><Button disabled={!(s.skipConfirm ?? []).length} onClick={() => (set({skipConfirm: []}), say('Confirmation dialogs are back.'))}>Reset confirmation dialogs</Button></Row>
                <Row label="Sound effects" help={SFX[s.defaultSfx].help}><Segments label="Sound effects in new videos" options={Object.values(SFX).map((x) => x.label)} on={SFX[s.defaultSfx].label} set={(l) => set({defaultSfx: (Object.keys(SFX) as (keyof typeof SFX)[]).find((k) => SFX[k].label === l)!})} /></Row>
              </Panel>
              <UrduFont />
              <Panel title="If something goes wrong" about="Logs stay on this PC. Nothing is sent anywhere.">
                <Row label="Diagnostics" help="Tool versions, recent tasks and the last log lines."><Button disabled={copying} onClick={() => void copy()}>{copying ? 'Collecting' : 'Copy diagnostics'}</Button></Row>
                <Row label="App data" help={<span className="path-text">{found.home}</span>}><Button onClick={() => void attempt(() => call.reveal(found.home))}>Show folder</Button></Row>
              </Panel>
            </>
          )}
          {part === 'Appearance' && (
            <Panel title="Appearance">
              <Row label="App animations" help="Reduces animations in the app's own screens (menus, pages, buttons). It does not change the animations in your videos.">
                <Segments label="App animations" options={MOTION.map(([, l]) => l)} on={MOTION.find(([id]) => id === (s.appMotion || 'system'))![1]} set={(l) => set({appMotion: MOTION.find(([, x]) => x === l)![0]})} />
              </Row>
            </Panel>
          )}
          {part === 'Folders' && <FolderRows />}
          {part === 'Storage' && <div className="storage"><ModelSizes /><CleanupPanel /></div>}
          {part === 'Tools' && (
            <Panel title="Tools" about="Found automatically. Change one only if it moved.">
              {path('Engine folder', 'engineDir', found.engine)}
              {path('Python', 'python', found.python)}
              {path('Node.js', 'node', found.node)}
            </Panel>
          )}
          {part === 'Voices' && (
            <section className="panel-group">
              <h2>Voice for new videos</h2>
              <p className="soft">Press play to hear each one.</p>
              <VoiceList ask="Ask me each time" value={s.defaultVoice} set={(defaultVoice) => set({defaultVoice})} />
            </section>
          )}
          {part === 'Models' && (
            <section className="panel-group">
              <h2>Models</h2>
              <p className="soft">Downloaded once, then they run on this PC.</p>
              <Row
                label="Offline mode"
                help={<>
                  <b>On:</b> voices and transcripts load only from this PC, and no model is ever downloaded on the way. They work without internet and send nothing. If one is missing, VEditor says so and shows its Install button.<br />
                  <b>Off:</b> VEditor may download a model by itself when a step needs one that is missing.<br />
                  {s.offline === null && 'It switches itself on once every model is here. '}Claude and ChatGPT need the internet either way.
                </>}
              ><Switch label="Offline mode" on={found.offline} set={(offline) => set({offline})} /></Row>
              <Engines optional={false} />
            </section>
          )}
          {part === 'Optional engines' && (
            <section className="panel-group">
              <h2>Optional engines</h2>
              <p className="soft">Extras you can add and remove. Each one gets its own folder inside your models folder, so it can not break what already works.</p>
              <Engines optional />
            </section>
          )}
          {part === 'AI provider' && (
            <ProviderSettings>
              {path('Claude Code program', 'claude', found.claude)}
              {path('Codex program', 'codex', found.codex)}
            </ProviderSettings>
          )}
          {part === 'Rendering' && (
            <Panel title="Rendering" about="One heavy task runs at a time, so the laptop stays usable.">
              <Row label="Keep the computer awake while making videos" help="While a task runs, Windows does not go to sleep. The screen can still turn off, and the computer sleeps as usual once nothing runs. A closed lid, an empty battery or a Windows restart still stop it."><Switch label="Keep the computer awake while making videos" on={s.keepAwake !== false} set={(keepAwake) => set({keepAwake})} /></Row>
              <Row label="Check and fix every animation" help="After an animation is made, the AI looks at its frames: does it show the line, fit the style, stay calm and clear? It fixes what is wrong and looks once more, then it is yours. What is still off is written on its card."><Switch label="Check and fix every animation" on={s.checkAnimations !== false} set={(checkAnimations) => set({checkAnimations})} /></Row>
              <Row label="Check and fix rounds" help="How many times it looks at an animation at most. 2 is: check, fix what it found, check again."><Segments label="Check and fix rounds" options={['1', '2', '3', '4', '5']} on={String(s.checkRounds ?? 2)} set={(v) => set({checkRounds: Number(v)})} /></Row>
              <Row label="New animations made at the same time" help="More is faster. Each one waits on the AI most of the time, but they all count toward your AI usage, and drawing their frames uses the graphics card."><Segments label="New animations made at the same time" options={['1', '2', '3', '4']} on={String(s.makeAtOnce ?? 3)} set={(n) => set({makeAtOnce: Number(n)})} /></Row>
              <Row label="Use the graphics card" help="Off is much slower. Useful while Premiere needs the card."><Switch label="Use the graphics card" on={s.useGpu} set={(useGpu) => set({useGpu})} /></Row>
              <CheckRows rows={[['gpu', 'Graphics card'], ['remotion', 'Remotion'], ['ffmpeg', 'FFmpeg']]} />
            </Panel>
          )}
          {part === 'Updates' && (
            <Panel title="Updates" about="VEditor never updates by itself.">
              <Row label={`Version ${found.version}`} help="Download the newer setup file and run it. Your projects, voices, models and settings stay as they are." />
            </Panel>
          )}
        </div>
      </div>
      {choosing && (
        <Dialog title={{look: 'Style for new videos', colours: 'Colours and fonts for new videos', subtitles: 'Subtitles for new videos', voice: 'Voice for new videos'}[choosing]} close={() => setChoosing(undefined)} size={choosing === 'voice' ? 'wide' : 'huge'}>
          {choosing === 'look' ? <LookCards ask="Ask me each time" value={standard.look} set={(defaultLook) => set({defaultLook, defaultPalette: standard.palette})} />
            : choosing === 'colours' ? <LookCards kind="set" ask="As the style has them" value={standard.palette} set={(defaultPalette) => set({defaultLook: standard.look, defaultPalette})} />
            : choosing === 'subtitles' ? <SubtitleEditor value={s.defaultSubtitles ?? defaultSubtitles(dressedLook(standard.look || 'clean', standard.palette))} set={(defaultSubtitles) => set({defaultSubtitles})} look={standard.look} palette={standard.palette} />
            : <VoiceList ask="Ask me each time" value={s.defaultVoice} set={(defaultVoice) => set({defaultVoice})} />}
          <div className="actions">{choosing === 'subtitles' && s.defaultSubtitles && <Button look="quiet" className="first" onClick={() => (set({defaultSubtitles: null}), setChoosing(undefined))}>As the style has them</Button>}<Button look="main" onClick={() => setChoosing(undefined)}>Done</Button></div>
        </Dialog>
      )}
    </div>
  );
};
