import React, {useEffect, useState} from 'react';
import partsFile from '../shared/parts.json';
import enginesFile from '../shared/engines.json';
import {call, fileUrl, type Check, type Job, type Newest} from './api';
import {useApp} from './App';
import {UrduDialog} from './Engines';
import {Bar, Button, Confirm, Icon} from './ui';

type Part = {id: string; name: string; group: string; needed: boolean; what: string; installs?: string; from?: string; licence?: string; sizeGb?: number};
export const PARTS = new Map((partsFile.parts as Part[]).map((p) => {
  const e = enginesFile.engines.find((x) => x.id === p.id);
  return [p.id, e ? {...p, sizeGb: e.sizeGb, licence: e.licence, from: e.sources.map((s) => s.url.replace('https://', '').split('/')[0]).filter((s, i, a) => a.indexOf(s) === i).join(', ')} : p];
}));
const size = (n?: number) => (!n ? '' : n < 1 ? `${Math.round(n * 1000)} MB` : `${n} GB`);
/** From here on it asks once more before it downloads. */
const LARGE = 1;
const KINDS = /^(tool-|engine-|fetch-model)/;

/** The last or running installation of one part. */
export const jobOf = (jobs: Job[], id: string) => [...jobs].reverse().find((j) => j.kind === `tool-${id}` || j.kind === `engine-${id}` || (j.kind === 'fetch-model' && j.title === `Install ${enginesFile.engines.find((e) => e.id === id)?.name}`));
export const installsEnded = (jobs: Job[]) => jobs.filter((j) => KINDS.test(j.kind) && j.finished).length;

// Kept while the app is open, so coming back to the page does not ask the makers again.
let remembered: Record<string, Newest | 'asking' | 'failed'> = {};

export const SystemCheck: React.FC = () => {
  const {found, change, jobs, go, attempt, say} = useApp();
  const [rows, setRows] = useState<Record<string, Check>>({});
  const [news, setNews] = useState(remembered);
  const [open, setOpen] = useState<string>();
  const [urdu, setUrdu] = useState(false);
  const [sure, setSure] = useState<{id: string; how: string}>();
  const note = (id: string, n: Newest | 'asking' | 'failed') => setNews((remembered = {...remembered, [id]: n}));

  const look = async (ids: string[]) => {
    setRows((r) => Object.fromEntries(Object.entries(r).filter(([id]) => !ids.includes(id))));
    await Promise.all(ids.map((id) => attempt(() => call.check(id)).then((c) => c && setRows((r) => ({...r, [id]: c})))));
  };
  const ended = installsEnded(jobs);
  useEffect(() => void look(found.checks), [ended]);
  // What was asked before an installation is no longer true for that part.
  useEffect(() => {
    const done = jobs.filter((j) => KINDS.test(j.kind) && j.status === 'done');
    const old = Object.keys(remembered).filter((id) => done.includes(jobOf(jobs, id) as Job));
    if (old.length) setNews((remembered = Object.fromEntries(Object.entries(remembered).filter(([id]) => !old.includes(id)))));
  }, [ended]);

  const all = Object.keys(rows).length === found.checks.length;
  const ai = rows.claude?.ok || rows.codex?.ok;
  const needed = (id: string) => (id === 'claude' || id === 'codex' ? !ai : PARTS.get(id)?.needed);
  const bad = Object.values(rows).filter((r) => !r.ok && needed(r.id) && r.id !== 'codex').length;
  useEffect(() => {
    if (all && !found.settings.checkedOnce) void change({checkedOnce: true});
  }, [all]);

  const version = (c?: Check) => (c?.installed ? /(\d+(?:\.\d+)+)/.exec(c.detail)?.[1] ?? c.detail : '');
  const ask = async (ids: string[]) => {
    for (const id of ids) note(id, 'asking');
    // winget answers one question at a time.
    const one = async (id: string) => note(id, await call.newest(id, version(rows[id])).catch((e): Newest => ({id, current: '', latest: '', newer: false, can: false, note: String(e)})));
    const winget = ids.filter((id) => ['node', 'ffmpeg', 'git'].includes(id));
    await Promise.all([...ids.filter((id) => !winget.includes(id)).map(one), (async () => { for (const id of winget) await one(id); })()]);
  };
  const asking = Object.values(news).includes('asking');
  const updates = Object.values(news).filter((n) => typeof n === 'object' && n.can).length;

  const start = async (id: string, how: string) => {
    const job = await attempt(() => call.setUp(id, how));
    if (job) say(`${job.title} has started.`);
  };
  const press = (id: string, how: string) => id === 'omnivoice' ? setUrdu(true) : ((PARTS.get(id)?.sizeGb ?? 0) >= LARGE ? setSure({id, how}) : void start(id, how));
  const repair = (c: Check) => {
    if (c.fix === 'Sign in') return go('settings', 'AI provider');
    if (c.fix === 'Set up Python') return press('python', 'install');
    if (c.fix?.startsWith('Change')) return go('settings', 'Folders');
    if (c.fix === 'Choose folder') return go('settings', 'Tools');
    press(c.id, (c.fix ?? 'Install').toLowerCase().replace('get driver', 'install'));
  };

  const test = [...jobs].reverse().find((j) => j.kind === 'test-video');
  const testing = test && (test.status === 'running' || test.status === 'queued');
  const groups = found.checks.map((id) => PARTS.get(id)?.group ?? '').filter((g, i, a) => a.indexOf(g) === i);
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>System check</h1>
          <p className="soft" role="status">
            {!all ? 'Looking at this PC' : bad === 0 ? 'Everything VEditor needs is here' : `${bad} to look at`}
            {asking ? '. Asking for updates' : updates > 0 ? `. ${updates} ${updates === 1 ? 'update' : 'updates'} ready` : ''}
          </p>
        </div>
        <div className="actions">
          <Button icon="refresh" onClick={() => void look(found.checks)} disabled={!all}>Check again</Button>
          <Button icon="download" onClick={() => void ask(found.checks.filter((id) => id !== 'disk' && id !== 'fonts'))} disabled={!all || asking}>Check for updates</Button>
        </div>
      </header>
      {groups.map((g) => (
        <section key={g} className="check-group">
          <h2>{g}</h2>
          <ul className="checks panel">
            {found.checks.filter((id) => PARTS.get(id)?.group === g).map((id) => {
              const c = rows[id], p = PARTS.get(id)!, n = news[id], job = jobOf(jobs, id);
              const busy = job && !job.finished;
              const must = needed(id);
              const update = typeof n === 'object' && n.can;
              const state = !c ? ['wait', ''] : c.ok ? ['ok', id === 'gpu' || id === 'disk' ? 'OK' : 'Installed'] : c.installed ? ['fix', 'Needs you'] : [must ? 'fix' : 'off', id === 'disk' || id === 'gpu' ? 'Look' : 'Not installed'];
              return (
                <li key={id}>
                  <div className="check-row">
                    <span className={`state ${state[0]}`}>{state[1]}</span>
                    <span className="check-name"><b>{p.name}</b><span className="hint">{p.what}</span></span>
                    <span className="check-detail">
                      {c?.detail ?? 'Checking'}
                      {c?.fit && !c.ok && <span className={`fit ${c.fit.level}`}>{c.fit.title}. <span className="hint">{c.fit.why}</span></span>}
                      {c?.fit && c.ok && <span className={`fit ${c.fit.level}`}>{c.fit.title}</span>}
                      {n === 'asking' ? <span className="hint">Asking for the newest version</span> : typeof n === 'object' && (n.newer ? <span className="newer">New: {n.latest}</span> : <span className="hint">{n.note}</span>)}
                    </span>
                    <span className="check-do">
                      {busy ? (
                        <><span className="engine-load"><Bar value={job.progress} label={job.title} /><span className="hint">{job.stage || 'Waiting for its turn'}</span></span>
                          <Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Cancel</Button></>
                      ) : (
                        <>{c?.fix ? <Button icon={c.fix === 'Install' ? 'download' : undefined} look={must ? 'main' : 'plain'} disabled={c.fit?.level === 'no' && c.fix === 'Install'} onClick={() => repair(c)}>{job?.status === 'failed' ? 'Retry' : c.fix}</Button>
                          : update && <Button icon="download" onClick={() => press(id, 'update')}>Update</Button>}
                          <button type="button" className={`icon-btn turn ${open === id ? 'open' : ''}`} aria-expanded={open === id} aria-label={`More about ${p.name}`} title="More" onClick={() => setOpen(open === id ? undefined : id)}><Icon name="down" /></button></>
                      )}
                    </span>
                  </div>
                  {job?.status === 'failed' && <p className="install-problem" role="alert">{job.error}</p>}
                  {job?.notice && <p className="hint">{job.notice}</p>}
                  {open === id && (
                    <div className="check-more">
                      <dl>
                        {c?.path && <><dt>Place</dt><dd className="path-text">{c.path}</dd></>}
                        {p.installs && <><dt>{c?.installed || id === 'gpu' || id === 'fonts' ? 'What it is' : 'Install adds'}</dt><dd>{p.installs}</dd></>}
                        {p.sizeGb && <><dt>Download</dt><dd>About {size(p.sizeGb)}</dd></>}
                        {p.from && <><dt>Comes from</dt><dd>{p.from}</dd></>}
                        {p.licence && <><dt>Licence</dt><dd>{p.licence}</dd></>}
                        {typeof n === 'object' && n.latest && <><dt>Newest</dt><dd>{n.latest}. {n.note}</dd></>}
                      </dl>
                      <div className="actions left">
                        {c?.path && <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(c.path!))}>Show in folder</Button>}
                        {id !== 'disk' && id !== 'fonts' && <Button look="quiet" icon="refresh" disabled={n === 'asking'} onClick={() => void ask([id])}>Check for an update</Button>}
                        {id === 'gpu' && <Button look="quiet" onClick={() => void start('gpu', 'install')}>Open NVIDIA's page</Button>}
                        {c?.ok && p.installs && !['gpu', 'fonts', 'whisperx', 'kokoro-cpu', 'whisper-small', 'omnivoice', 'sound-effects', 'clap', 'ast', 'rhubarb'].includes(id) && <Button look="quiet" onClick={() => setSure({id, how: 'repair'})}>Repair</Button>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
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
      {urdu && <UrduDialog done={() => (setUrdu(false), void look(['omnivoice']))} close={() => setUrdu(false)} />}
      {sure && <Confirm safe title={`${sure.how === 'repair' ? 'Repair' : sure.how === 'update' ? 'Update' : 'Install'} ${PARTS.get(sure.id)?.name}?`}
        text={`${PARTS.get(sure.id)?.installs} ${sure.how === 'repair' ? 'It is installed again over the one you have' : 'It downloads'}${PARTS.get(sure.id)?.sizeGb ? `, about ${size(PARTS.get(sure.id)?.sizeGb)}` : ''}. Your projects, voices and styles are not touched.`}
        yes={sure.how === 'repair' ? 'Repair' : 'Download and install'} no="Not now" onYes={() => void start(sure.id, sure.how)} close={() => setSure(undefined)} />}
    </div>
  );
};
