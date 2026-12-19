import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import {ago, call, fileUrl, lengthOf, lookImage, lookName, modeOf, splitLook, stageOf, useProjects, type Entry} from './api';
import {useApp} from './App';
import {CleanupDialog} from './Cleanup';
import {Bar, Button, Confirm, DetailHero, MasterDetail, Note, Pill, Segments} from './ui';

const picture = (e: Entry) => (e.thumb ? fileUrl(e.thumb, e.project.modified) : lookImage(splitLook(e.project).look));

const Detail: React.FC<{e: Entry; remove: () => void; clean: () => void}> = ({e, remove, clean}) => {
  const {openProject, jobs, attempt} = useApp();
  const p = e.project;
  const [shape, setShape] = useState(p.formats[0]);
  const [watching, setWatching] = useState(false);
  const job = [...jobs].reverse().find((j) => j.project === e.path);
  const live = job?.status === 'running' || job?.status === 'queued';
  const video = shape === '16:9' ? e.video : null; // vertical renders start in phase 4
  const [log, setLog] = useState('');
  useEffect(() => {
    if (job) void attempt(() => call.log(job.id)).then((t) => setLog(t ?? ''));
  }, [job?.id, job?.status]);
  return (
    <>
      <DetailHero
        image={picture(e)}
        status={live ? <Pill tone="on">{job.status === 'running' ? `${job.stage}` : 'Waiting for its turn'}</Pill> : video ? <Pill tone="on">Rendered</Pill> : <Pill>Not rendered</Pill>}
        title={p.name}
        about={p.direction || `${modeOf(p.mode).label}. ${modeOf(p.mode).about}.`}
      >
        <p className="hint">At {stageOf(p.stage).label}, {lengthOf(p).toLowerCase()}, {p.look ? `${lookName(splitLook(p).look)} style` : 'no style yet'}, changed {ago(p.modified)}</p>
        {p.formats.length > 1 && <Segments label="Format" options={p.formats} on={shape} set={setShape} />}
        <div className="toolbar">
          <Button look="main" onClick={() => void openProject(e.path)}>Open project</Button>
          <Button look="quiet" icon="play" disabled={!video} aria-pressed={watching} onClick={() => setWatching(!watching)}>{watching ? 'Hide video' : 'Watch'}</Button>
          <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(e.path))}>Show folder</Button>
          <Button look="quiet" icon="spark" onClick={clean}>Clean up</Button>
          <Button look="quiet" icon="trash" onClick={remove}>Remove</Button>
        </div>
      </DetailHero>
      {watching && video && <video className="player" controls autoPlay src={fileUrl(video, job?.finished ?? p.modified)} />}
      <section className="notes">
        {!video && !live && <Note>Nothing renders until you approve the storyboard and the preview. The preview arrives in phase 4.</Note>}
        {job?.status === 'failed' && <Note icon="warn">{job.error}</Note>}
      </section>
      {job && (
        <section className="console" aria-label="Task output">
          <header><b>{job.title}</b>{live && <Button look="quiet" onClick={() => void attempt(() => call.cancel(job.id))}>Cancel</Button>}</header>
          {job.status === 'running' && <Bar value={job.progress} label={job.title} />}
          <pre tabIndex={0}>{log}</pre>
        </section>
      )}
    </>
  );
};

export const Projects: React.FC = () => {
  const {openProject, newVideo, showTasks, attempt, pick} = useApp();
  const [list, refresh] = useProjects();
  const [on, setOn] = useState(pick);
  const [removing, setRemoving] = useState<Entry>();
  const [cleaning, setCleaning] = useState<Entry>();
  const shown = list?.find((e) => e.path === on) ?? list?.[0];
  const openOther = async () => {
    const path = await choose({directory: true, title: 'Open a project folder'});
    if (path) await openProject(path);
  };
  return (
    <div className="page full">
      <header className="page-head">
        <h1>Projects</h1>
        <div className="actions">
          <Button icon="folder" onClick={() => void openOther()}>Open a folder</Button>
          <Button look="main" onClick={newVideo}>New video</Button>
        </div>
      </header>
      {list?.length === 0 && (
        <div className="empty">
          <p>No projects yet. Start a video, or make the 30-second sample to see a finished one.</p>
          <Button onClick={() => void attempt(call.sample).then((j) => (j && showTasks(), refresh()))}>Make the sample project</Button>
        </div>
      )}
      {shown && (
        <MasterDetail
          label="Projects"
          items={list!.map((e) => ({id: e.path, title: e.project.name, sub: `${modeOf(e.project.mode).label}, ${e.project.formats.join(' and ')}`, image: picture(e), badge: e.video ? 'check' : 'pencil'}))}
          on={shown.path}
          choose={setOn}
        >
          <Detail key={shown.path} e={shown} remove={() => setRemoving(shown)} clean={() => setCleaning(shown)} />
        </MasterDetail>
      )}
      {cleaning && <CleanupDialog name={cleaning.project.name} project={cleaning.path} close={() => setCleaning(undefined)} done={refresh} />}
      {removing && (
        <Confirm
          title={`Remove ${removing.project.name}?`}
          text={`The whole folder goes to the Windows Recycle Bin, where you can restore it: ${removing.path}`}
          yes="Move to Recycle Bin"
          onYes={() => void attempt(() => call.recycle(removing.path)).then(refresh)}
          close={() => setRemoving(undefined)}
        />
      )}
    </div>
  );
};
