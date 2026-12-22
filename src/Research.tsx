import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useState} from 'react';
import type {Source} from '../engine/src/project-file';
import {call, type Project} from './api';
import {useApp} from './App';
import {JobProblem} from './Engines';
import {AiPick, useAi} from './Providers';
import type {Fact, ResearchData, Story} from './story';
import {researchNow} from './start';
import {Bar, Button, Confirm, Icon, Note, Switch} from './ui';

export type StageProps = {p: Project; set: (change: Partial<Project>) => void; story: Story; path: string; go: (stage: string) => void};

/** The step that runs now, why the last one failed, or that the other AI had to take over. */
export const StoryTask: React.FC<{story: Story}> = ({story: {live, last, problem}}) => {
  const {attempt} = useApp();
  return (
    <>
      {problem && <p className="problem" role="alert">Not saved. {problem}</p>}
      {live ? (
        <section className="head-task" role="status">
          <div><b>{live.title}</b><span className="hint">{live.stage || 'Waiting for its turn'}</span></div>
          <Button look="quiet" onClick={() => void attempt(() => call.cancel(live.id))}>Cancel</Button>
          <Bar value={live.progress} label={live.title} />
        </section>
      ) : last?.status === 'failed' ? <JobProblem job={last} /> : null}
      {last?.notice && !live && <div className="notes"><Note icon="spark">{last.notice}</Note></div>}
    </>
  );
};

/** Which AI does the next step, when there is a choice. */
export const StepAi: React.FC<{p: Project; story: Story}> = ({p, story}) => {
  const {name} = useAi(p);
  return <AiPick label="Who does the next step" value={story.ai} set={story.setAi} otherwise={`With ${name}`} />;
};

/** The numbers behind a line: which facts it stands on, with their source one click away. */
export const Marks: React.FC<{ids: string[]; facts: Fact[]}> = ({ids, facts}) => {
  const {attempt} = useApp();
  return ids.map((id) => {
    const i = facts.findIndex((f) => f.id === id);
    if (i < 0) return null;
    const f = facts[i];
    const from = [f.publisher || f.source, f.date].filter(Boolean).join(', ');
    return (
      <button key={id} type="button" className="mark" disabled={!f.url} title={`${f.claim}${from ? `\n${from}` : ''}`} aria-label={`Fact ${i + 1}: ${f.claim}`} onClick={() => void attempt(() => call.openLink(f.url))}>{i + 1}</button>
    );
  });
};

const READABLE = ['pdf', 'docx', 'txt', 'md', 'srt', 'vtt', 'csv', 'html', 'rtf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'mkv', 'webm', 'mp3', 'wav', 'm4a'];
const KIND = (at: string): Source['kind'] => (/\.(jpe?g|png|webp|gif)$/i.test(at) ? 'image' : /\.(mp4|mov|mkv|webm|mp3|wav|m4a)$/i.test(at) ? 'video' : 'file');
const ICON = {link: 'webCapture', file: 'sources', image: 'imageSearch', video: 'film', folder: 'folder', note: 'pencil'} as const;

/** What to read first. Files stay where they are. */
export const Sources: React.FC<{list: Source[]; set: (l: Source[]) => void; read?: ResearchData['read']}> = ({list, set, read}) => {
  const {found} = useApp();
  const [text, setText] = useState('');
  const add = (more: Source[]) => set([...list, ...more.filter((m) => !list.some((l) => l.at === m.at))]);
  const typed = text.trim();
  const isLink = /^https?:\/\/\S+\.\S+$/i.test(typed);
  const addTyped = () => {
    if (!typed) return;
    add([{kind: isLink ? 'link' : 'note', at: typed}]);
    setText('');
  };
  const defaultPath = found.settings.mediaDir || undefined;
  return (
    <section className="block">
      <h2>Your sources</h2>
      <p className="soft">Read before anything on the web. Links, YouTube videos, PDFs, documents, pictures, recordings, whole folders, or just what you know. All of it is optional.</p>
      {list.map((s, i) => {
        const gone = read?.find((r) => r.at === s.at && !r.ok);
        return (
          <div key={s.at} className="idea">
            <Icon name={ICON[s.kind]} size={16} />
            <span title={s.at}>{s.kind === 'link' ? s.at.replace(/^https?:\/\/(www\.)?/, '') : s.kind === 'note' ? s.at : s.at.split(/[\\/]/).pop()}{gone && <span className="hint">{gone.why}</span>}</span>
            {s.kind === 'note' ? <span /> : <input aria-label={`What matters in ${s.at}`} placeholder="What matters in it?" value={s.note ?? ''} onChange={(e) => set(list.map((x, n) => (n === i ? {...x, note: e.target.value} : x)))} />}
            <button type="button" className="icon-btn" aria-label="Remove this source" onClick={() => set(list.filter((_, n) => n !== i))}><Icon name="trash" size={16} /></button>
          </div>
        );
      })}
      <div className="idea-add">
        <Button icon="sources" onClick={() => void choose({title: 'Files to read', multiple: true, defaultPath, filters: [{name: 'Documents, pictures and recordings', extensions: READABLE}]}).then((l) => l && add(l.map((at) => ({kind: KIND(at), at}))))}>Files</Button>
        <Button icon="folder" onClick={() => void choose({title: 'A folder to read', directory: true, defaultPath}).then((at) => at && add([{kind: 'folder', at}]))}>Folder</Button>
        <input aria-label="Paste a link or type a note" placeholder="Paste a link, or type what you know" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTyped()} />
        <Button disabled={!typed} onClick={addTyped}>{isLink ? 'Add link' : 'Add note'}</Button>
      </div>
    </section>
  );
};

/** A fact to check before it is used: no link to where it was found, or the sources do not agree (as studio/story.py weak). His own facts are his call. */
const DOUBT = /disagree|contradict|says instead|conflict|not confirmed|could not confirm|unconfirmed|unsure|disputed/i;
export const isWeak = (f: Fact) => !f.his && (!f.url || DOUBT.test(f.note));

const FactRow: React.FC<{n: number; f: Fact; set: (f: Fact) => void; remove: () => void; locked: boolean}> = ({n, f, set, remove, locked}) => {
  const {attempt} = useApp();
  const from = [f.source, f.publisher, f.date].filter((x, i, l) => x && l.indexOf(x) === i).join(', ');
  return (
    <li className={f.use ? '' : 'off'}>
      <input type="checkbox" aria-label={`Use fact ${n}`} disabled={locked} checked={f.use} onChange={(e) => set({...f, use: e.target.checked})} />
      <div>
        <textarea rows={1} aria-label={`Fact ${n}`} disabled={locked} value={f.claim} onChange={(e) => set({...f, claim: e.target.value})} />
        <span className="hint">
          <b className={f.kind}>{f.kind === 'measured' ? 'Measured' : 'Claimed'}</b>
          {isWeak(f) && <b className="weak" title="No link to where it was found, or the sources do not agree">Check</b>}
          {f.url ? <button type="button" className="link" title={f.url} onClick={() => void attempt(() => call.openLink(f.url))}>{from || f.url.replace(/^https?:\/\//, '')}</button> : f.his ? `From your sources${from ? `: ${from}` : ''}` : from || 'No source. Tick it only if you know it is true.'}
          {f.note && <span>{f.note}</span>}
        </span>
      </div>
      <button type="button" className="icon-btn" aria-label={`Remove fact ${n}`} disabled={locked} onClick={remove}><Icon name="trash" size={16} /></button>
    </li>
  );
};

export const Research: React.FC<StageProps> = ({p, set, story, path, go}) => {
  const {name, ready} = useAi(p);
  const {attempt} = useApp();
  const [more, setMore] = useState('');
  const [again, setAgain] = useState(false);
  const r = story.data?.research;
  const busy = !!story.live;
  const start = () => void story.run('research', 'main').then((ok) => ok && p.stage === 'brief' && set({stage: 'research'}));
  // Started from the start box with an idea: the research begins by itself, once.
  const auto = researchNow.has(path) && !!story.data && !r && !busy && ready;
  useEffect(() => {
    if (!auto) return;
    researchNow.delete(path);
    start();
  }, [auto]);
  if (!story.data) return null;
  const weak = r?.facts.filter(isWeak).length ?? 0;
  // Anything he changes after approving needs his approval again before a script is written from it.
  const change = (c: Partial<ResearchData>) => r && story.edit('research', {...r, ...c, approved: null});
  const dig = (text: string) => void story.run('dig', 'main', {text}).then((ok) => ok && setMore(''));
  const used = r?.facts.filter((f) => f.use).length ?? 0;
  const approve = async () => {
    if (!r) return;
    story.edit('research', {...r, approved: Date.now()});
    if (!(await story.run('script'))) return;
    set({stage: 'script'});
    go('script');
  };
  return (
    <div className="story">
      <StoryTask story={story} />
      <Sources list={p.sources ?? []} set={(sources) => set({sources})} read={r?.read} />
      {!r && busy ? null : !r ? (
        <section className="start">
          <h2>Research {p.name}</h2>
          <p>{name} reads your sources first, then searches the web. Every fact comes back with where it was found, and you choose which ones the script may use. This takes a few minutes.</p>
          <div className="toolbar"><Button look="main" disabled={busy || !ready} onClick={start}>Start the research</Button><StepAi p={p} story={story} /></div>
          {!ready && <p className="hint">Connect Claude Code or ChatGPT in Settings first.</p>}
        </section>
      ) : (
        <>
          <section className="block">
            <header><h2>The answer</h2><div className="toolbar"><StepAi p={p} story={story} /><Button look="quiet" icon="refresh" disabled={busy} onClick={() => setAgain(true)}>Research again</Button></div></header>
            <textarea rows={2} aria-label="Summary" disabled={busy} value={r.summary} onChange={(e) => change({summary: e.target.value})} />
          </section>
          <section className="block">
            <header><h2>Facts</h2><span className="soft">{used} of {r.facts.length} used in the script{weak ? ` · ${weak} to check before ticking` : ''}</span></header>
            <ul className="facts">
              {r.facts.map((f, i) => <FactRow key={f.id} n={i + 1} f={f} locked={busy} set={(x) => change({facts: r.facts.map((y) => (y.id === f.id ? x : y))})} remove={() => change({facts: r.facts.filter((y) => y.id !== f.id)})} />)}
            </ul>
            <div><Button look="quiet" icon="plus" disabled={busy} onClick={() => change({facts: [...r.facts, {id: `f${Date.now().toString(36)}`, claim: '', number: '', kind: 'measured', source: '', publisher: '', url: '', date: '', note: '', his: true, use: true}]})}>Add a fact you know</Button></div>
          </section>
          {r.hooks.length > 0 && (
            <section className="block" role="group" aria-label="Opening line">
              <h2>Opening line</h2>
              <ul className="voice-list">
                {r.hooks.map((h, i) => (
                  <li key={i} className={r.hook === i ? 'on' : ''}>
                    <button type="button" className="voice-pick" aria-pressed={r.hook === i} disabled={busy} onClick={() => change({hook: r.hook === i ? null : i})}><span>{h}</span>{r.hook === i && <Icon name="check" size={16} />}</button>
                  </li>
                ))}
              </ul>
              {r.hook === null && <p className="hint">None chosen: the script starts in its own way.</p>}
            </section>
          )}
          {r.metaphor && (
            <section className="block">
              <header><h2>A comparison through the whole video</h2><Switch label="Use this comparison" on={r.useMetaphor} set={(useMetaphor) => !busy && change({useMetaphor})} /></header>
              <textarea rows={1} aria-label="Comparison" disabled={busy || !r.useMetaphor} value={r.metaphor} onChange={(e) => change({metaphor: e.target.value})} />
            </section>
          )}
          {r.outline.length > 0 && (
            <section className="block">
              <h2>Outline</h2>
              <ol className="outline">
                {r.outline.map((o, i) => (
                  <li key={i}>
                    <b>{o.name}</b><span className="hint">{o.seconds ? `${o.seconds} sec` : ''} <Marks ids={o.facts} facts={r.facts} /></span>
                    <button type="button" className="icon-btn" aria-label={`Move ${o.name} up`} disabled={busy || !i} onClick={() => change({outline: r.outline.map((x, n) => (n === i - 1 ? o : n === i ? r.outline[i - 1] : x))})}><Icon name="down" size={16} /></button>
                    <button type="button" className="icon-btn" aria-label={`Remove ${o.name}`} disabled={busy} onClick={() => change({outline: r.outline.filter((_, n) => n !== i)})}><Icon name="trash" size={16} /></button>
                    <p className="soft">{o.points.join('. ')}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="block">
            <h2>Dig deeper</h2>
            {r.dug && <p className="soft">{r.dug.found ? `${r.dug.found} new fact${r.dug.found === 1 ? '' : 's'}` : 'Nothing new'} about: {r.dug.asked}</p>}
            {r.gaps.length > 0 && <ul className="gaps">{r.gaps.map((g) => <li key={g}><span>{g}</span><Button look="quiet" disabled={busy} onClick={() => dig(g)}>Look into it</Button></li>)}</ul>}
            <div className="idea-add"><input aria-label="What else to find out" placeholder="What else should be found out?" value={more} onChange={(e) => setMore(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && more.trim() && !busy && dig(more.trim())} /><Button disabled={busy || !more.trim()} onClick={() => dig(more.trim())}>Find out</Button></div>
          </section>
          <footer className="gate">
            <p>{r.approved ? 'Approved. The script is written from these facts.' : `The script may only use the ${used} ticked fact${used === 1 ? '' : 's'}.`}</p>
            <Button look="quiet" icon="folder" onClick={() => void attempt(() => call.reveal(`${path}\\research`))}>Show the file</Button>
            {r.approved && (story.data.script || busy) ? <Button look="main" onClick={() => go('script')}>Go to the script</Button> : <Button look="main" disabled={busy || !used || !ready} onClick={() => void approve()}>{story.data.script ? 'Approve and write it again' : 'Approve and write the script'}</Button>}
          </footer>
        </>
      )}
      {again && <Confirm title="Research again?" text="The facts, ticks and changes on this page are replaced. Your sources stay." yes="Research again" no="Keep these" onYes={start} close={() => setAgain(false)} />}
    </div>
  );
};
