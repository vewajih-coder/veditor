import {open as pick} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {call, lookAbout, type Check, type Settings} from './api';
import {useApp} from './App';
import {CleanupPanel} from './Cleanup';
import {FolderRows} from './Folders';
import {LookSelect, VoiceSelect} from './ProjectView';
import {Button, Icon, Panel, Row, Switch, type IconName} from './ui';

const PARTS: [string, IconName][] = [['General', 'gear'], ['Folders', 'folder'], ['Storage', 'trash'], ['Tools', 'list'], ['Voices', 'mic'], ['Models', 'download'], ['Claude', 'spark'], ['Rendering', 'chip'], ['Updates', 'refresh']];

/** Live answers from the same checks as System check, with their Fix button. */
const CheckRows: React.FC<{rows: [string, string][]}> = ({rows}) => {
  const {attempt, jobs, say} = useApp();
  const [found, setFound] = useState<Record<string, Check>>({});
  const repaired = jobs.filter((j) => (j.kind === 'fetch-model' || j.kind === 'install-remotion') && j.finished).length;
  useEffect(() => {
    for (const [id] of rows) void attempt(() => call.check(id)).then((c) => c && setFound((f) => ({...f, [id]: c})));
  }, [repaired]);
  return rows.map(([id, label]) => {
    const c = found[id];
    return (
      <Row key={id} label={label} help={c?.detail ?? 'Checking'}>
        {c?.ok && <span className="soft ok-mark"><Icon name="check" size={16} />Ready</span>}
        {c?.fix && !/^(Choose|Change)/.test(c.fix) && <Button onClick={() => void attempt(() => call.fix(id)).then((j) => j && say(`${j.title} has started.`))}>{c.fix}</Button>}
      </Row>
    );
  });
};

export const SettingsView: React.FC = () => {
  const {found, change, attempt, say, pick: first} = useApp();
  const [part, setPart] = useState(first ?? 'General');
  const [copying, setCopying] = useState(false);
  const s = found.settings;
  const set = (c: Partial<Settings>) => void change(c);

  /** A tool to choose. Left empty, the app finds it by itself and shows what it found. */
  const path = (label: string, key: 'engineDir' | 'python' | 'node' | 'claude', auto?: string | null) => {
    const isFile = ['python', 'node', 'claude'].includes(key);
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
                <Row label="Look" help={lookAbout(s.defaultLook) || 'You choose one for every new video.'}><LookSelect ask="Ask me each time" value={s.defaultLook} set={(defaultLook) => set({defaultLook})} /></Row>
              </Panel>
              <Panel title="If something goes wrong" about="Logs stay on this PC. Nothing is sent anywhere.">
                <Row label="Diagnostics" help="Tool versions, recent tasks and the last log lines."><Button disabled={copying} onClick={() => void copy()}>{copying ? 'Collecting' : 'Copy diagnostics'}</Button></Row>
                <Row label="App data" help={<span className="path-text">{found.home}</span>}><Button onClick={() => void attempt(() => call.reveal(found.home))}>Show folder</Button></Row>
              </Panel>
            </>
          )}
          {part === 'Folders' && <FolderRows />}
          {part === 'Storage' && <div className="storage"><CleanupPanel /></div>}
          {part === 'Tools' && (
            <Panel title="Tools" about="Found automatically. Change one only if it moved.">
              {path('Engine folder', 'engineDir', found.engine)}
              {path('Python', 'python', found.python)}
              {path('Node.js', 'node', found.node)}
            </Panel>
          )}
          {part === 'Voices' && (
            <Panel title="Voices" about="The AI voices that read your scripts.">
              <Row label="Voice for new videos" help="Listen to each one on the Voices page."><VoiceSelect ask="Ask me each time" value={s.defaultVoice} set={(defaultVoice) => set({defaultVoice})} /></Row>
            </Panel>
          )}
          {part === 'Models' && (
            <Panel title="Models" about="Downloaded once, then they run on this PC.">
              <CheckRows rows={[['whisper', 'Whisper, for transcripts'], ['whisperx', 'WhisperX, for word timings'], ['kokoro', 'Kokoro, for built-in voices'], ['qwen3', 'Qwen3-TTS, for your cloned voice']]} />
            </Panel>
          )}
          {part === 'Claude' && (
            <Panel title="Claude" about="Runs through your own Claude Code login. No API key.">
              <CheckRows rows={[['claude', 'Claude Code']]} />
              {path('Claude Code program', 'claude', found.claude)}
            </Panel>
          )}
          {part === 'Rendering' && (
            <Panel title="Rendering" about="One heavy task runs at a time, so the laptop stays usable.">
              <Row label="Use the graphics card" help="Off is much slower. Useful while Premiere needs the card."><Switch label="Use the graphics card" on={s.useGpu} set={(useGpu) => set({useGpu})} /></Row>
              <CheckRows rows={[['gpu', 'Graphics card'], ['remotion', 'Remotion'], ['ffmpeg', 'FFmpeg']]} />
            </Panel>
          )}
          {part === 'Updates' && (
            <Panel title="Updates" about="This app is built on this laptop, for this laptop.">
              <Row label={`Version ${found.version}`} help="Each finished phase replaces the app with a newer one. It never updates from the internet." />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};
