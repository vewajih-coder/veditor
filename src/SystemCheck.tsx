import React, {useEffect, useState} from 'react';
import {call, fileUrl, type Check} from './api';
import {useApp} from './App';
import {Bar, Button} from './ui';

const ROWS: Record<string, [string, string]> = {
  gpu: ['Graphics card', 'Runs Whisper and the voices fast'],
  disk: ['Disk space', 'Room for renders and downloads'],
  ffmpeg: ['FFmpeg', 'Cuts and joins video and audio'],
  node: ['Node.js', 'Runs the animation engine'],
  python: ['Python environment', 'Runs the voice and transcript tools'],
  remotion: ['Remotion', 'Draws and renders the animations'],
  whisper: ['Whisper', 'Turns speech into timed words'],
  whisperx: ['WhisperX', 'Tightens the word timings'],
  kokoro: ['Kokoro', 'The quick built-in voices'],
  qwen3: ['Qwen3-TTS', 'Clones your own voice'],
  ai: ['AI provider', 'Claude Code or ChatGPT, on your own login'],
};

export const SystemCheck: React.FC = () => {
  const {found, change, jobs, go, attempt, say} = useApp();
  const [rows, setRows] = useState<Record<string, Check>>({});
  const look = async (ids: string[]) => {
    setRows((r) => Object.fromEntries(Object.entries(r).filter(([id]) => !ids.includes(id))));
    await Promise.all(ids.map((id) => attempt(() => call.check(id)).then((c) => c && setRows((r) => ({...r, [id]: c})))));
  };
  const repaired = jobs.filter((j) => (j.kind === 'install-remotion' || j.kind === 'fetch-model') && j.finished).length;
  useEffect(() => void look(found.checks), [repaired]);

  const all = Object.keys(rows).length === found.checks.length;
  const bad = Object.values(rows).filter((r) => !r.ok).length;
  useEffect(() => {
    if (all && !found.settings.checkedOnce) void change({checkedOnce: true});
  }, [all]);

  const repair = async (c: Check) => {
    if (c.id === 'ai') return go('settings', 'AI provider');
    if (c.fix?.startsWith('Choose') || c.fix?.startsWith('Change')) return go('settings', c.id === 'disk' ? 'Folders' : 'Tools');
    const job = await attempt(() => call.fix(c.id));
    if (job) say(`${job.title} has started.`);
  };
  const test = [...jobs].reverse().find((j) => j.kind === 'test-video');
  const testing = test && (test.status === 'running' || test.status === 'queued');
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>System check</h1>
          <p className="soft" role="status">{!all ? 'Looking at this PC' : bad === 0 ? 'Everything is ready' : `${bad} to look at`}</p>
        </div>
        <Button icon="refresh" onClick={() => void look(found.checks)} disabled={!all}>Check again</Button>
      </header>
      <ul className="checks panel">
        {found.checks.map((id) => {
          const c = rows[id];
          return (
            <li key={id}>
              <span className={`state ${!c ? 'wait' : c.ok ? 'ok' : 'fix'}`}>{!c ? '' : c.ok ? 'OK' : 'Fix'}</span>
              <span className="check-name"><b>{ROWS[id]?.[0] ?? id}</b><span className="hint">{ROWS[id]?.[1]}</span></span>
              <span className="check-detail">{c?.detail ?? 'Checking'}{c?.fit && <span className={`fit ${c.fit.level}`}>{c.fit.title}. <span className="hint">{c.fit.why}</span></span>}</span>
              <span>{c?.fix && <Button disabled={c.fit?.level === 'no' && c.fix.startsWith('Install model')} onClick={() => void repair(c)}>{c.fix}</Button>}</span>
            </li>
          );
        })}
      </ul>
      <section className="test">
        <div>
          <h2>Try it for real</h2>
          <p className="soft">Speaks, draws and renders a 10-second video on this PC, in your default style. No AI is used.</p>
          <div className="actions left">
            <Button look="main" disabled={!!testing} onClick={() => void attempt(call.testVideo)}>Make a 10-second test video</Button>
            {testing && <Button look="quiet" onClick={() => void attempt(() => call.cancel(test.id))}>Cancel</Button>}
          </div>
          {testing && <div className="test-progress"><Bar value={test.progress} label="Test video" /><span className="hint">{test.stage}</span></div>}
          {test?.status === 'failed' && <p className="problem" role="alert">{test.error}</p>}
        </div>
        {test?.status === 'done' && test.result && <video className="player" controls src={fileUrl(test.result, test.finished ?? 0)} />}
      </section>
    </div>
  );
};
