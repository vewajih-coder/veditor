import React, {useCallback, useEffect, useState} from 'react';
import {call, type Engine, type EngineReport, type Job} from './api';
import {useApp} from './App';
import {Bar, Button, Confirm, Note, Pill} from './ui';

const gb = (n: number) => (n < 1 ? `${Math.round(n * 1000)} MB` : `${n} GB`);

/** What was found on this PC for these engines, looked up again whenever an installation ends. */
const useEngines = (ids?: string[]): [EngineReport | undefined, () => Promise<void>] => {
  const {attempt, jobs} = useApp();
  const [report, setReport] = useState<EngineReport>();
  const key = ids?.join();
  const look = useCallback(async () => {
    const r = await attempt(() => call.engines(key?.split(',')));
    if (r) setReport(r);
  }, [attempt, key]);
  const ended = jobs.filter((j) => (j.kind === 'fetch-model' || j.kind.startsWith('engine-')) && j.finished).length;
  useEffect(() => void look(), [look, ended]);
  return [report, look];
};

/** The one button that does everything: Install, then progress with Cancel, then Retry with the reason when it failed. */
const InstallButton: React.FC<{e: Engine}> = ({e}) => {
  const {attempt, jobs} = useApp();
  const job = [...jobs].reverse().find((j) => j.kind === `engine-${e.id}` || (j.kind === 'fetch-model' && j.title === `Install ${e.id}`));
  if (job && !job.finished) {
    return (
      <>
        <span className="engine-load"><Bar value={job.progress} label={job.title} /><span className="hint">{job.stage || 'Waiting for its turn'}</span></span>
        <Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Cancel</Button>
      </>
    );
  }
  const can = e.state !== 'ready' && (e.optional || /isn't installed/.test(e.detail));
  if (!can) return null;
  const failed = job?.status === 'failed';
  return (
    <>
      {failed && <span className="install-problem" role="alert">{job.error}</span>}
      <Button icon="download" disabled={e.fit.level === 'no'} title={e.fit.level === 'no' ? `${e.fit.title}. ${e.fit.why}` : undefined} onClick={() => void attempt<unknown>(() => (e.optional ? call.installEngine(e.id) : call.fix(e.id)))}>
        {failed ? 'Retry' : 'Install'}
      </Button>
    </>
  );
};

/** One engine that is not installed, offered right where it would be used. Shows nothing once it is there. */
export const EngineOffer: React.FC<{id: string; show?: (r: EngineReport) => boolean; found?: (ready: boolean) => void}> = ({id, show, found}) => {
  const [report] = useEngines([id]);
  const e = report?.engines[0];
  useEffect(() => {
    if (e) found?.(e.state === 'ready');
  }, [e?.state]);
  if (!report || !e || e.state === 'ready' || (show && !show(report))) return null;
  return (
    <div className="offer">
      <div>
        <b>{e.name}</b>
        <span className="hint">{e.does} {e.when}</span>
        <span className={`fit ${e.fit.level}`}>{e.fit.title}. <span className="hint">{e.fit.why} Download about {gb(e.sizeGb)}.{e.untested ? ' Not tested on this PC yet.' : ''}</span></span>
      </div>
      <div className="offer-end"><InstallButton e={e} /></div>
    </div>
  );
};

/** Why a task failed. When a model was missing, its Install button is right below. */
export const JobProblem: React.FC<{job: Job}> = ({job}) => {
  const [there, setThere] = useState(false);
  return (
    <div className="job-problem" role="alert">
      <p className="problem">{there ? 'The model is installed now. Start it again.' : job.error}</p>
      {job.missing && <EngineOffer id={job.missing} found={setThere} />}
    </div>
  );
};

/** What each engine is for, whether it runs on this PC, and its installation. */
export const Engines: React.FC<{optional: boolean}> = ({optional}) => {
  const {attempt, jobs, reloadLibrary} = useApp();
  const [report, look] = useEngines();
  const [removing, setRemoving] = useState<string>();
  if (!report) return <p className="soft" role="status">Looking at this PC</p>;
  const {pc} = report;
  const list = report.engines.filter((e) => e.optional === optional);
  const remove = async (id: string) => {
    await attempt(() => call.removeEngine(id));
    await Promise.all([look(), reloadLibrary()]);
  };
  return (
    <div className="engines">
      <p className="hint">
        This PC has {pc.gpu ? `${pc.gpu} with ${Math.round(pc.vram)} GB${pc.useGpu ? '' : ', switched off'}` : 'no NVIDIA card'}, {Math.round(pc.ram)} GB of memory, {Math.floor(pc.disk)} GB of free disk and {pc.windows}.
      </p>
      {list.map((e) => (
        <article key={e.id} className="engine">
          <header>
            <h3>{e.name}</h3>
            <Pill tone={e.fit.level === 'good' ? 'on' : e.fit.level === 'no' ? 'bad' : 'idle'}>{e.fit.title}</Pill>
          </header>
          <p>{e.does}</p>
          <p className="soft">{e.when}</p>
          <dl>
            <dt>On this PC</dt><dd>{e.fit.why}</dd>
            <dt>Needs</dt><dd>{e.need.vram ? `${e.need.vram} GB of graphics memory, ` : ''}{e.need.ram} GB of memory, {e.need.disk} GB of free disk</dd>
            {e.sizeGb > 0 && <><dt>Download</dt><dd>About {gb(e.sizeGb)}</dd></>}
            <dt>Licence</dt><dd>{e.licence}</dd>
            <dt>Comes from</dt><dd>{e.sources.map((s) => <span key={s.url} className="source">{s.label}<code>{s.url.replace('https://', '')}</code></span>)}</dd>
          </dl>
          {e.untested && <Note>Not tested on this PC yet.</Note>}
          <footer>
            {!jobs.some((j) => j.kind === `engine-${e.id}` && !j.finished) && <span className="hint">{e.detail}</span>}
            {e.optional && e.state === 'ready' && <Button look="quiet" icon="trash" onClick={() => setRemoving(e.id)}>Remove</Button>}
            <InstallButton e={e} />
          </footer>
        </article>
      ))}
      {optional && <Note icon="mic">An Urdu voice will be offered here once one passes a listening test. Nothing downloads until you press Install.</Note>}
      {removing && <Confirm title={`Remove ${list.find((e) => e.id === removing)?.name}?`} text="Its folder is deleted. You can install it again any time, and your other voices are not touched." yes="Remove" onYes={() => void remove(removing)} close={() => setRemoving(undefined)} />}
    </div>
  );
};
