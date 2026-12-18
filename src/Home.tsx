import React, {useEffect, useState} from 'react';
import hero from './assets/veditor/home-hero.svg';
import {ago, call, lookAbout, lookName, lookOf, looks, useProjects, type Check} from './api';
import {useApp} from './App';
import {Bar, Button, Icon, type IconName} from './ui';

const NEXT: [IconName, string][] = [
  ['research', 'Research a topic, with a source for every fact.'],
  ['script', 'A script from the facts you approve.'],
  ['storyboard', 'A storyboard to approve before anything renders.'],
];

export const Home: React.FC = () => {
  const {jobs, go, newVideo, showTasks, openProject, attempt} = useApp();
  const [list] = useProjects();
  const [system, setSystem] = useState<Check[]>([]);
  useEffect(() => {
    void attempt(() => Promise.all(['gpu', 'disk'].map(call.check))).then((c) => c && setSystem(c));
  }, []);
  const tasks = [...jobs].sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || b.id - a.id).slice(0, 3);
  return (
    <div className="home">
      <div className="home-main">
        <section className="hero">
          <img src={hero} alt="" />
          <div className="hero-words">
            <h1>Quick start</h1>
            <p>Bring a topic, a script or your own footage. Nothing renders until you approve it.</p>
            <Button look="main" className="big" onClick={newVideo}>New video</Button>
          </div>
        </section>
        <h2>Pick up where you left off</h2>
        <section className="chips-panel">
          <div>
            <b>Projects</b>
            <span className="chips">
              {list?.slice(0, 6).map((e) => <button key={e.path} type="button" className="chip" onClick={() => void openProject(e.path)}>{e.project.name}</button>)}
              {list?.length === 0 && <button type="button" className="chip" onClick={() => void attempt(call.sample).then((j) => j && showTasks())}>Make the 30-second sample</button>}
            </span>
          </div>
          <div>
            <b>Looks</b>
            <span className="chips">
              {looks().slice(0, 6).map((l) => (
                <button key={l.name} type="button" className="chip" title={lookAbout(l.name)} onClick={() => go('looks', l.name)}><i style={{background: lookOf(l.name).colors.primary}} />{lookName(l.name)}</button>
              ))}
            </span>
          </div>
        </section>
      </div>
      <div className="home-side">
        <section className="side-card grow">
          <header><h2>Recent renders</h2><Button look="quiet" onClick={showTasks}>All tasks</Button></header>
          {tasks.map((j) => (
            <div key={j.id} className="side-task">
              <span><b>{j.title}</b><span className="hint">{j.status === 'running' ? `${Math.round(j.progress * 100)}%` : j.finished ? ago(j.finished) : 'Waiting'}</span></span>
              {j.status === 'running' ? <Bar value={j.progress} label={j.title} /> : <span className="hint">{j.status === 'failed' ? j.error : j.stage}</span>}
            </div>
          ))}
          {!tasks.length && <p className="soft">Nothing rendered since you opened the app.</p>}
        </section>
        <section className="side-card">
          <header><h2>This PC</h2><Button look="quiet" onClick={() => go('check')}>System check</Button></header>
          {system.map((c) => <div key={c.id} className="side-line"><Icon name={!c.ok ? 'warn' : c.id === 'gpu' ? 'chip' : 'folder'} /><span>{c.detail}</span></div>)}
          {!system.length && <p className="soft">Looking</p>}
        </section>
        <section className="side-card">
          <header><h2>What's next</h2></header>
          {NEXT.map(([icon, text]) => <div key={icon} className="side-line boxed"><i><Icon name={icon} /></i><span>{text}</span></div>)}
        </section>
      </div>
    </div>
  );
};
