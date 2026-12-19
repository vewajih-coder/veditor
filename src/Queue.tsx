import React, {useState} from 'react';
import {call, type Job} from './api';
import {useApp} from './App';
import {JobProblem} from './Engines';
import {Bar, Button, Dialog} from './ui';

const WORD: Record<Job['status'], string> = {queued: 'Waiting', running: 'Running', done: 'Done', failed: 'Failed', cancelled: 'Cancelled'};

export const Queue: React.FC<{setJobs: (j: Job[]) => void; close: () => void}> = ({setJobs, close}) => {
  const {jobs, attempt, openProject} = useApp();
  const [log, setLog] = useState<{id: number; text: string}>();
  const toggleLog = async (id: number) => {
    if (log?.id === id) return setLog(undefined);
    const text = await attempt(() => call.log(id));
    if (text !== undefined) setLog({id, text});
  };
  return (
    <Dialog title="Tasks" close={close} size="wide">
      <p className="soft">One task uses the graphics card at a time. You can close the window while it works; it carries on from the tray.</p>
      <ul className="jobs">
        {[...jobs].reverse().map((j) => {
          const live = j.status === 'queued' || j.status === 'running';
          return (
            <li key={j.id}>
              <div className="job-top">
                <b>{j.title}</b>
                <span className={`job-state ${j.status}`}>{WORD[j.status]}</span>
              </div>
              {j.status === 'running' && <Bar value={j.progress} label={j.title} />}
              {j.missing ? <JobProblem job={j} /> : <span className="hint">{j.error ?? (j.finished && j.started ? `Took ${Math.round((j.finished - j.started) / 1000)} seconds` : j.stage)}</span>}
              {j.notice && <span className="hint">{j.notice}</span>}
              <div className="actions left">
                {live && <Button onClick={() => void attempt(() => call.cancel(j.id))}>Cancel</Button>}
                {j.status === 'done' && j.project && <Button onClick={() => (close(), void openProject(j.project!))}>Open project</Button>}
                {j.status === 'done' && j.result && <Button onClick={() => void attempt(() => call.reveal(j.result!))}>Show the file</Button>}
                <Button look="quiet" aria-expanded={log?.id === j.id} onClick={() => void toggleLog(j.id)}>{log?.id === j.id ? 'Hide log' : 'Log'}</Button>
              </div>
              {log?.id === j.id && <pre tabIndex={0}>{log.text}</pre>}
            </li>
          );
        })}
      </ul>
      {!jobs.length && <p>No tasks yet.</p>}
      <div className="actions">
        {jobs.some((j) => j.finished) && <Button look="quiet" onClick={() => void attempt(call.clear).then((j) => j && setJobs(j))}>Clear finished</Button>}
        <Button onClick={close}>Close</Button>
      </div>
    </Dialog>
  );
};
