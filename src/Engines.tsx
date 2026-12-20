import React, {useCallback, useEffect, useState} from 'react';
import enginesFile from '../shared/engines.json';
import {call, hasEngine, type Engine, type EngineReport, type Job} from './api';
import {useApp} from './App';
import {Bar, Button, Confirm, Dialog, Note, Panel, Pill, Row} from './ui';

const gb = (n: number) => (n < 1 ? `${Math.round(n * 1000)} MB` : `${n} GB`);

const size = (n: number) => (n < 1e9 ? `${Math.max(1, Math.round(n / 1e6))} MB` : `${(n / 1e9).toFixed(1)} GB`);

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

const omnivoice = enginesFile.engines.find((e) => e.id === 'omnivoice')!;
/** Stands wherever the Urdu voice can be chosen, heard or exported. */
export const UrduRule: React.FC = () => <Note icon="warn">Urdu is spoken by OmniVoice. {omnivoice.short}. Credit OmniVoice when you publish.</Note>;

/** Before the Urdu voice is downloaded: what it does, whether it runs here, and the rules of its licence, which have to be ticked.
 *  It stays open until the model is there, then goes on with what he was doing. */
export const UrduDialog: React.FC<{done: () => void; close: () => void; /** Back to English, or on without a voice. */ other?: {label: string; pick: () => void}}> = ({done, close, other}) => {
  const {attempt, jobs, reloadLibrary} = useApp();
  const [report] = useEngines(['omnivoice']);
  const [agreed, setAgreed] = useState(false);
  const e = report?.engines[0];
  const job = [...jobs].reverse().find((j) => j.kind === 'engine-omnivoice');
  const loading = !!job && !job.finished;
  const ready = e?.state === 'ready';
  useEffect(() => {
    if (ready) void reloadLibrary().then(done);
  }, [ready]);
  return (
    <Dialog title="Urdu needs the OmniVoice model" close={close} size="wide">
      <p>{omnivoice.does} The download is about {gb(omnivoice.sizeGb)} and stays on this PC. Nothing downloads until you agree.</p>
      {e && <span className={`fit ${e.fit.level}`}>{e.fit.title}. <span className="hint">{e.fit.why}</span></span>}
      <div className="rules">
        <b>The rules of its licence</b>
        <ul>{omnivoice.rules!.map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      {loading ? (
        <>
          <span className="engine-load"><Bar value={job.progress} label="Downloading OmniVoice" /><span className="hint">{job.stage || 'Waiting for its turn'}. You can close this window. It carries on.</span></span>
          <div className="actions"><Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Stop the download</Button><Button onClick={close}>Close</Button></div>
        </>
      ) : (
        <>
          {job?.status === 'failed' && <Note icon="warn">{job.error}</Note>}
          <label className="check-line"><input type="checkbox" checked={agreed} onChange={(x) => setAgreed(x.target.checked)} />I understand these rules and will follow them.</label>
          <div className="actions">
            <Button look="quiet" onClick={close}>Cancel</Button>
            {other && <Button onClick={other.pick}>{other.label}</Button>}
            <Button look="main" icon="download" disabled={!agreed || !e || e.fit.level === 'no'} onClick={() => void attempt(() => call.setUp('omnivoice', 'agreed'))}>I understand, download</Button>
          </div>
        </>
      )}
    </Dialog>
  );
};

/** Runs something that needs the Urdu voice. Without the model the window about it opens first, and the rest follows when it is there. */
export const useUrdu = (): [(then: () => void, other?: {label: string; pick: () => void}) => void, React.ReactNode] => {
  const [ask, setAsk] = useState<{then: () => void; other?: {label: string; pick: () => void}}>();
  const end = (f?: () => void) => () => (setAsk(undefined), f?.());
  return [
    (then, other) => (hasEngine('omnivoice') ? then() : setAsk({then, other})),
    ask && <UrduDialog done={end(ask.then)} close={end()} other={ask.other && {...ask.other, pick: end(ask.other.pick)}} />,
  ];
};

/** The one button that does everything: Install, then progress with Cancel, then Retry with the reason when it failed. */
const InstallButton: React.FC<{e: Engine}> = ({e}) => {
  const {attempt, jobs} = useApp();
  const [rules, setRules] = useState(false);
  const job = [...jobs].reverse().find((j) => j.kind === `engine-${e.id}` || (j.kind === 'fetch-model' && j.title === `Install ${e.name}`));
  if (job && !job.finished) {
    return (
      <>
        <span className="engine-load"><Bar value={job.progress} label={job.title} /><span className="hint">{job.stage || 'Waiting for its turn'}</span></span>
        <Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Cancel</Button>
      </>
    );
  }
  const can = e.state !== 'ready' && /isn't installed|^Not installed/.test(e.detail);
  if (!can) return null;
  const failed = job?.status === 'failed';
  return (
    <>
      {failed && <span className="install-problem" role="alert">{job.error}</span>}
      <Button icon="download" disabled={e.fit.level === 'no'} title={e.fit.level === 'no' ? `${e.fit.title}. ${e.fit.why}` : undefined} onClick={() => (e.rules ? setRules(true) : void attempt(() => call.setUp(e.id, 'install')))}>
        {failed ? 'Retry' : e.rules ? 'Download' : 'Install'}
      </Button>
      {rules && <UrduDialog done={() => setRules(false)} close={() => setRules(false)} />}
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
        {e.short && <b className="rule-short">{e.short}</b>}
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

const RemoveEngine: React.FC<{e: Engine; remove: () => void; close: () => void}> = ({e, remove, close}) => (
  <Confirm title={`Remove ${e.name}?`} text={`This frees ${size(e.bytes)}. ${e.optional ? 'It has a folder of its own, so nothing else is touched.' : 'VEditor needs it for some steps, and another program on this PC that uses the same model would have to download it again too.'} You can install it again any time.`} yes="Remove" onYes={remove} close={close} />
);

/** What every downloaded model takes on this disk, the largest first, and the sum. */
export const ModelSizes: React.FC = () => {
  const {attempt, reloadLibrary} = useApp();
  const [report, look] = useEngines();
  const [removing, setRemoving] = useState<Engine>();
  const here = (report?.engines ?? []).filter((e) => e.bytes > 0).sort((a, b) => b.bytes - a.bytes);
  const remove = async (id: string) => {
    await attempt(() => call.removeEngine(id));
    await Promise.all([look(), reloadLibrary()]);
  };
  return (
    <Panel title="Models on this PC" about={!report ? 'Measuring' : here.length ? `${size(here.reduce((n, e) => n + e.bytes, 0))} in all. The app itself is small: only what you download takes space.` : 'Nothing was downloaded yet.'}>
      {here.map((e) => <Row key={e.id} label={e.name} help={e.does}><span className="hint">{size(e.bytes)}</span><Button look="quiet" icon="trash" aria-label={`Remove ${e.name}`} onClick={() => setRemoving(e)}>Remove</Button></Row>)}
      {removing && <RemoveEngine e={removing} remove={() => void remove(removing.id)} close={() => setRemoving(undefined)} />}
    </Panel>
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
  const gone = list.find((e) => e.id === removing);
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
          {e.rules && <div className="rules"><b>{e.short}</b><ul>{e.rules.map((r) => <li key={r}>{r}</li>)}</ul></div>}
          {e.untested && e.state !== 'ready' && <Note>Not tested on this PC yet.</Note>}
          <footer>
            {!jobs.some((j) => j.kind === `engine-${e.id}` && !j.finished) && <span className="hint">{e.detail}{e.bytes > 0 && `. Takes ${size(e.bytes)}`}</span>}
            {e.bytes > 0 && <Button look="quiet" icon="trash" onClick={() => setRemoving(e.id)}>Remove</Button>}
            <InstallButton e={e} />
          </footer>
        </article>
      ))}
      {optional && <Note>Nothing downloads until you press its button.</Note>}
      {gone && <RemoveEngine e={gone} remove={() => void remove(gone.id)} close={() => setRemoving(undefined)} />}
    </div>
  );
};
