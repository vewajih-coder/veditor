import React, {useEffect, useState} from 'react';
import {call, type Junk} from './api';
import {useApp} from './App';
import {Button, Confirm, Dialog} from './ui';

export const mb = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e5 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

/** Tick what to remove, see the total, confirm. `project` shows only what belongs to that project. */
export const Cleanup: React.FC<{project?: string; done?: () => void}> = ({project, done}) => {
  const {attempt, say, jobs, reloadJobs} = useApp();
  const [all, setAll] = useState<Junk[]>();
  const [on, setOn] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = jobs.some((j) => j.status === 'running' || j.status === 'queued');
  const look = () => attempt(call.junk).then((l) => {
    const mine = (l ?? []).filter((i) => !project || i.project === project);
    setAll(mine);
    setOn((was) => was.filter((p) => mine.some((i) => i.path === p)));
  });
  useEffect(() => void look(), [running]);

  const chosen = all?.filter((i) => on.includes(i.path)) ?? [];
  const total = chosen.reduce((n, i) => n + i.bytes, 0);
  const groups = [...new Set(all?.map((i) => i.group))];
  const set = (paths: string[], v: boolean) => setOn((was) => [...was.filter((p) => !paths.includes(p)), ...(v ? paths : [])]);
  const clean = async () => {
    setBusy(true);
    const r = await attempt(() => call.clean(on));
    setBusy(false);
    await reloadJobs();
    if (r) say(r.failed.length ? `${mb(r.bytes)} moved. Could not move: ${r.failed.join(', ')}. Something may be using them.` : `${mb(r.bytes)} moved to the Recycle Bin.`);
    await look();
    if (r) done?.();
  };
  return (
    <div className="cleanup">
      {running && <p className="soft">A task is running, so what it uses is not listed.</p>}
      {!all && <p className="soft">Adding up the sizes</p>}
      {all?.length === 0 && <p>Nothing to clean up.</p>}
      {groups.map((g) => {
        const items = all!.filter((i) => i.group === g);
        const paths = items.map((i) => i.path);
        return (
          <section key={g} className="panel">
            <label className="tick head">
              <input type="checkbox" checked={paths.every((p) => on.includes(p))} onChange={(e) => set(paths, e.target.checked)} />
              <b>{g}</b><span>{mb(items.reduce((n, i) => n + i.bytes, 0))}</span>
            </label>
            {items.map((i) => (
              <label key={i.path} className="tick" title={i.path}>
                <input type="checkbox" checked={on.includes(i.path)} onChange={(e) => set([i.path], e.target.checked)} />
                <span>{i.name}</span><span className="hint">{mb(i.bytes)}</span>
              </label>
            ))}
          </section>
        );
      })}
      {!!all?.length && (
        <div className="actions left">
          <Button look="main" icon="trash" disabled={!chosen.length || busy} onClick={() => setAsking(true)}>{busy ? 'Moving' : chosen.length ? `Clean up ${mb(total)}` : 'Clean up'}</Button>
          <Button look="quiet" disabled={busy} onClick={() => set(all.map((i) => i.path), chosen.length < all.length)}>{chosen.length < all.length ? 'Tick everything' : 'Untick everything'}</Button>
        </div>
      )}
      {asking && (
        <Confirm
          title={`Move ${mb(total)} to the Recycle Bin?`}
          text={`${chosen.map((i) => i.name).join(', ')}. You can restore them from the Recycle Bin. The space is free once you empty it.`}
          yes="Move to Recycle Bin"
          onYes={() => void clean()}
          close={() => setAsking(false)}
        />
      )}
    </div>
  );
};

export const CleanupPanel: React.FC = () => (
  <>
    <h2>Clean up test files</h2>
    <p className="soft">Test projects, caches and leftovers. Your footage, finished videos, voices and looks are never on this list.</p>
    <Cleanup />
  </>
);

export const CleanupDialog: React.FC<{name: string; project: string; close: () => void; done: () => void}> = ({name, project, close, done}) => (
  <Dialog title={`Clean up ${name}`} close={close}>
    <Cleanup project={project} done={done} />
    <div className="actions"><Button onClick={close}>Close</Button></div>
  </Dialog>
);
