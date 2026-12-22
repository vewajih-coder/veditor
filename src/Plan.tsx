// The Animation plan: "Analyze everything" reads all the project has and lays out one plan on a timeline, track by track.
// Nothing is made until he approves it, the whole plan or one track at a time.
import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {useMemo, useState} from 'react';
import {call, designedVoices, fileUrl, suggestVoices, voices, type MadeAnimation} from './api';
import {useApp} from './App';
import {useAi} from './Providers';
import {StepAi, StoryTask, type StageProps} from './Research';
import {ChangeBox, OutOfDate, StepDirection} from './Script';
import {changedSince, clock, cutsOf, fileOf, type CutName, type Moment, type MomentKind, type Plan, type PlanTrack, type TrackId} from './story';
import {Button, Dialog, Field, Note, Pill, Segments, Switch} from './ui';

export const KIND: Record<MomentKind, string> = {act: 'Act it out', style: 'From this style', borrowed: 'Borrowed and redrawn', new: 'New animation'};
const ORDER: TrackId[] = ['intro', 'story', 'lists', 'titles', 'images', 'captions', 'sfx'];
const SKILL: Record<string, string> = {
  direction: 'Art direction', principles: 'Animation principles', remotion: 'Remotion code', selfcheck: 'Frame self-check', style: 'Style drawing rules', references: 'Reference cards',
  vocabulary: 'Motion vocabulary', acting: 'Acting it out', charts: 'Charts', maps: 'Maps', names: 'Name tags', lipsync: 'Lip sync', lottie: 'Lottie', drawings: 'Moving a drawing',
  sound: 'Sound effects', listening: 'Listening check', captions: 'Captions',
};
/** Urdu or Arabic text reads right to left, even with English words in it. */
const dirOf = (t: string) => (/[\u0600-\u06FF]/.test(t) ? 'rtl' : 'auto');
const PICTURES = ['jpg', 'jpeg', 'png', 'webp'];
const CONFIRM = 'approve-plan';

/** Asks before anything is made. Ticking "Do not show this again" keeps it away until Settings brings it back. */
export const MakeConfirm: React.FC<{plan: Plan; tracks?: TrackId[]; close: () => void; yes: () => void}> = ({plan, tracks, close, yes}) => {
  const {change, found} = useApp();
  const [skip, setSkip] = useState(false);
  const which = (tracks ?? ORDER.filter((t) => plan.tracks[t]?.on !== false && plan.tracks[t])).filter((t) => plan.tracks[t]);
  const items = which.flatMap((t) => plan.tracks[t]!.items);
  const downloads = items.flatMap((i) => i.needs.filter((n) => n.do === 'download'));
  const go = async () => {
    if (skip) await change({skipConfirm: [...new Set([...(found.settings.skipConfirm ?? []), CONFIRM])]});
    close();
    yes();
  };
  return (
    <Dialog title={tracks ? `Approve ${which.length === 1 ? 'this track' : 'these tracks'}?` : 'Approve everything and start making?'} close={close}>
      <p className="soft">Double-check the plan first. Want changes? Go back and write them in the box.</p>
      <ul className="plan-sum">
        <li><b>{which.length}</b> track{which.length === 1 ? '' : 's'}: {which.map((t) => plan.tracks[t]!.label).join(', ')}</li>
        <li><b>{items.length}</b> moment{items.length === 1 ? '' : 's'}, <b>{items.filter((i) => i.kind === 'new').length}</b> new animation{items.filter((i) => i.kind === 'new').length === 1 ? '' : 's'} designed in code</li>
        {downloads.length > 0 && <li><b>{downloads.length}</b> picture{downloads.length === 1 ? '' : 's'} or clip{downloads.length === 1 ? '' : 's'} to download, as links you approve: {downloads.map((d) => d.size ? `${d.what} (${d.size})` : d.what).join(', ')}</li>}
        {plan.minutes ? <li>About <b>{Math.round(plan.minutes)}</b> minute{Math.round(plan.minutes) === 1 ? '' : 's'} to make</li> : null}
      </ul>
      {!tracks || which.length === Object.values(plan.tracks).filter((t) => t?.on !== false && !t?.approved).length
        ? <p className="hint">When every track is approved, the storyboard is made from the plan and each new animation is designed.</p>
        : <p className="hint">Nothing is made until every track is approved.</p>}
      <label className="check-line"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />Do not show this again</label>
      <div className="actions">
        <Button look="quiet" onClick={close} autoFocus>Go back</Button>
        <Button look="main" onClick={() => void go()}>Yes, make it</Button>
      </div>
    </Dialog>
  );
};

/** "Make a new animation", and "Remake this animation" on a moment. From a description, a script line or a reference picture. */
export const NewAnimation: React.FC<{start?: {about?: string; line?: string; seconds?: number; id?: string}; tall?: boolean; close: () => void; make: (ask: {about: string; line: string; seconds: number; tall: boolean; reference?: string; note?: string; id?: string}) => void; again?: boolean}> = ({start, tall = false, close, make, again}) => {
  const [about, setAbout] = useState(start?.about ?? '');
  const [line, setLine] = useState(start?.line ?? '');
  const [seconds, setSeconds] = useState(Math.round((start?.seconds ?? 5) * 10) / 10);
  const [shape, setShape] = useState(tall ? '9:16' : '16:9');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const pick = () => void choose({title: 'A reference picture', filters: [{name: 'Pictures', extensions: PICTURES}]}).then((f) => typeof f === 'string' && setReference(f));
  return (
    <Dialog title={again ? 'Remake this animation' : 'Make a new animation'} close={close} size="wide">
      <p className="hint">The AI designs it in code for this moment, in the video's style, checks its own frames, and shows you a preview. It is kept in My animations.</p>
      <Field label="What should it show?" hint="Plain words are enough: what is seen, and how it moves."><textarea rows={3} dir="auto" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="For example: an oil pump jack slowly turns into a phone, as the words say attention is the new oil" /></Field>
      <Field label="The words spoken over it" hint="Optional. A line of the script or the transcript."><textarea rows={2} dir="auto" value={line} onChange={(e) => setLine(e.target.value)} /></Field>
      {start?.id && <Field label="What to change" hint="Your notes stay with the animation, so the next version keeps them."><textarea rows={2} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
      <details className="more">
        <summary>More options</summary>
        <div className="two">
          <Field label="Seconds"><input type="number" min={1.5} max={30} step={0.5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} /></Field>
          <Field label="Shape"><Segments label="Shape" options={['16:9', '9:16']} on={shape} set={setShape} /></Field>
        </div>
        <div className="toolbar"><Button look="quiet" icon="imageSearch" onClick={pick}>{reference ? 'Another reference picture' : 'Add a reference picture'}</Button>{reference && <span className="hint path-text">{reference.split(/[\\/]/).pop()}</span>}</div>
        <p className="hint">A reference is only looked at for its feel and idea. Nothing of it is copied.</p>
      </details>
      <div className="actions">
        <Button look="quiet" onClick={close}>Cancel</Button>
        <Button look="main" disabled={!about.trim()} onClick={() => (close(), make({about: about.trim(), line: line.trim(), seconds, tall: shape === '9:16', reference: reference || undefined, note: note.trim() || undefined, id: start?.id}))}>{again ? 'Make it again' : 'Make it'}</Button>
      </div>
    </Dialog>
  );
};

/** Every track on one timeline. A block is a moment; clicking one shows it. */
const Timeline: React.FC<{plan: Plan; end: number; pick: (id: string) => void; on?: string}> = ({plan, end, pick, on}) => (
  <div className="plan-timeline" role="group" aria-label="The plan on a timeline">
    {ORDER.filter((t) => plan.tracks[t]).map((t, row) => {
      const track = plan.tracks[t]!;
      return (
        <div key={t} className={`lane ${track.on === false ? 'off' : ''}`} style={{animationDelay: `${row * 40}ms`}}>
          <span className="lane-name">{track.label}</span>
          <div className="lane-bar">
            {track.items.map((m) => (
              <button key={m.id} type="button" title={`${clock(m.start)} ${KIND[m.kind]}: ${m.what}`} className={`block ${m.kind} ${on === m.id ? 'on' : ''}`}
                style={{left: `${(m.start / end) * 100}%`, width: `${Math.max(0.6, ((m.end - m.start) / end) * 100)}%`}} onClick={() => pick(m.id)} />
            ))}
          </div>
        </div>
      );
    })}
    <div className="lane ticks"><span className="lane-name" /><div className="lane-bar"><span>0:00</span><span>{clock(end / 2)}</span><span>{clock(end)}</span></div></div>
  </div>
);

/** What Check and fix found: passed, passed after a fix, or what is still off. "Check again" runs it once more. */
export const CheckVerdict: React.FC<{a: MadeAnimation; again?: () => void; change?: (note: string) => void; busy?: boolean}> = ({a, again, change, busy}) => {
  const c = a.check;
  const [note, setNote] = useState('');
  const said = !c ? 'Not checked yet' : c.verdict === 'pass' ? 'Checked: good' : c.verdict === 'fixed' ? 'Checked and fixed' : 'Checked: still something off';
  return (
    <div className={`check-verdict ${c?.verdict ?? 'none'}`}>
      <span className="check-head"><Pill tone={c && c.verdict !== 'left' ? 'on' : undefined}>{said}</Pill>{again && <Button look="quiet" icon="refresh" disabled={busy} onClick={again}>Check again</Button>}</span>
      {c && c.why.length > 0 && <ul className="hint">{c.why.map((w) => <li key={w}>{c.verdict === 'fixed' ? `Fixed: ${w}` : w}</li>)}</ul>}
      {change && (
        <div className="check-change">
          <textarea rows={2} dir="auto" aria-label="Tell it what to change" placeholder="Tell it what to change" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button icon="spark" disabled={busy || !note.trim()} onClick={() => { change(note.trim()); setNote(''); }}>Remake with this note</Button>
        </div>
      )}
      {a.notes.length > 0 && change && <p className="hint">Your notes so far: {a.notes.join(' · ')}</p>}
    </div>
  );
};

const MomentRow: React.FC<{m: Moment; i: number; open: boolean; locked: boolean; remake: () => void; check: () => void; change: (note: string) => void; made?: MadeAnimation}> = ({m, i, open, locked, remake, check, change, made}) => (
  <li id={`moment-${m.id}`} className={`moment ${open ? 'on' : ''}`} style={{animationDelay: `${Math.min(i, 12) * 30}ms`}}>
    <span className="line-time">{clock(m.start)}</span>
    <div>
      <div className="moment-head"><span className={`kind ${m.kind}`}>{KIND[m.kind]}</span>{m.uses && <span className="hint">{m.uses}</span>}</div>
      <p dir={dirOf(m.what)}>{m.what}</p>
      <p className="hint" dir={dirOf(m.reason)}>{m.reason}</p>
      {m.reuse.length > 0 && <p className="hint" dir={dirOf(m.reuse.join(''))}>Uses: {m.reuse.join(', ')}</p>}
      {m.needs.length > 0 && <p className="hint" dir={dirOf(m.needs.map((n) => n.what).join(''))}>Needs: {m.needs.map((n) => `${n.do === 'download' ? 'download' : n.do === 'research' ? 'research' : 'build'} ${n.what}${n.size ? ` (${n.size})` : ''}`).join('; ')}</p>}
      {m.skills.length > 0 && <ul className="skills" aria-label="Skills it uses">{m.skills.map((s) => <li key={s}>{SKILL[s] ?? s}</li>)}</ul>}
      {m.failed && <Note icon="warn">This animation could not be made: {m.failed}</Note>}
      {made?.preview && <video className="moment-preview" src={fileUrl(made.preview, made.made)} muted loop autoPlay playsInline />}
      {made && <CheckVerdict a={made} again={locked ? undefined : check} change={locked ? undefined : change} busy={locked} />}
    </div>
    {!locked && <Button look="quiet" icon="spark" className="remake" onClick={remake}>{m.animation ? 'Remake' : 'Make new'}</Button>}
  </li>
);

export const PlanPage: React.FC<StageProps> = ({p, set, story, go}) => {
  const {found} = useApp();
  const {ready} = useAi(p);
  const cuts = cutsOf(p);
  const [on, setCut] = useState<CutName>('main');
  const [asking, setAsking] = useState<TrackId[] | 'all'>();
  const [picked, setPicked] = useState('');
  const [remaking, setRemaking] = useState<Moment>();
  const [making, setMaking] = useState(false);
  const [fix, setFix] = useState('');
  const [mine, setMine] = useState<MadeAnimation[]>([]);
  const busy = !!story.live;
  const plan = story.data?.[fileOf('plan', on)] ?? null;
  const tall = !p.formats.includes('16:9');
  React.useEffect(() => { void call.listAnimations().then(setMine).catch(() => setMine([])); }, [story.data]);
  const end = useMemo(() => Math.max(1, ...Object.values(plan?.tracks ?? {}).flatMap((t) => t?.items.map((m) => m.end) ?? [])), [plan]);
  if (!story.data) return null;
  const s = p.mode === 'footage' ? undefined : story.data[fileOf('script', on)];
  const shared = Object.entries(Object.entries(p.castVoices ?? {}).filter(([, v]) => v).reduce<Record<string, string[]>>((m, [who, v]) => ({...m, [v]: [...(m[v] ?? []), who]}), {})).filter(([, who]) => who.length > 1).map(([, who]) => who.join(', '));
  const canStart = p.mode === 'footage' || !!s?.locked;
  const shapes = cuts.length > 1 && <Segments label="Version" options={['16:9', '9:16']} on={on === 'main' ? '16:9' : '9:16'} set={(x) => setCut(x === '16:9' ? 'main' : 'vertical')} />;
  const analyze = () => void story.run('analyze', on);
  const newOne = (ask: Parameters<React.ComponentProps<typeof NewAnimation>['make']>[0], moment?: Moment) => void story.run('newanim', on, {...ask, moment: moment?.id, look: p.look});

  if (!plan) {
    return (
      <div className="story">
        <StoryTask story={story} />
        {shapes}
        <StepDirection label="Animation direction" hint="What is seen and how it moves: act it out, no charts, keep it calm. Read after the direction of the whole video." value={p.animDirection} set={(animDirection) => set({animDirection})} disabled={busy} />
        {!busy && (
          <section className="start">
            <h2>Analyze everything</h2>
            <p>{canStart ? 'Reads the brief, the directions, the script, the research, your pictures, the style and what you taught it before. Then it lays out one plan of B-roll for every track: what is seen when, what it reuses and what it must make. Nothing is made until you approve it.' : 'Approve the script first. The plan is made from its lines.'}</p>
            {canStart ? <div className="toolbar"><Button look="main" disabled={!ready} onClick={analyze}>Analyze everything</Button><StepAi p={p} story={story} /></div> : <Button look="main" onClick={() => go('script')}>Go to the script</Button>}
          </section>
        )}
      </div>
    );
  }

  const tracks = ORDER.filter((t) => plan.tracks[t]) as TrackId[];
  const edit = (c: Partial<Plan>) => story.edit(fileOf('plan', on), {...plan, ...c});
  const setTrack = (t: TrackId, c: Partial<PlanTrack>) => edit({tracks: {...plan.tracks, [t]: {...plan.tracks[t]!, ...c}}, approved: null});
  const open = tracks.filter((t) => plan.tracks[t]!.on !== false && !plan.tracks[t]!.approved);
  const ask = (which: TrackId[] | 'all') => ((found.settings.skipConfirm ?? []).includes(CONFIRM) ? approve(which) : setAsking(which));
  const approve = async (which: TrackId[] | 'all') => {
    if (!(await story.save())) return;
    if (await story.run('approve', on, {tracks: which}) && (which === 'all' || open.every((t) => which.includes(t)))) set({stage: 'storyboard'});
  };
  const madeOf = (m: Moment) => mine.find((a) => a.id === m.animation);
  const correct = () => {
    if (!fix.trim()) return;
    edit({corrections: [...plan.corrections, fix.trim()]});
    setFix('');
  };

  return (
    <div className="story plan">
      <StoryTask story={story} />
      <div className="toolbar spread">
        <div className="toolbar">{shapes}<Pill tone={plan.approved ? 'on' : 'idle'}>{plan.approved ? 'Approved' : 'Waiting for your OK'}</Pill></div>
        <div className="toolbar">
          <StepAi p={p} story={story} />
          <Button look="quiet" icon="spark" disabled={busy} onClick={() => setMaking(true)}>Make a new animation</Button>
          <Button look="quiet" icon="refresh" disabled={busy || !ready || !canStart} onClick={analyze}>Analyze again</Button>
        </div>
      </div>
      <OutOfDate what={changedSince(plan.from, p, ['direction', 'scriptDirection', 'animDirection'])} step="plan" busy={busy || !ready || !canStart} again={analyze} />

      <section className="understood">
        <h2>What I understood</h2>
        <ul>{plan.understood.map((u, i) => <li key={i} dir={dirOf(u)}>{u}</li>)}</ul>
        {!!plan.learned?.count && <p className="hint">It used {plan.learned.count === 1 ? 'one thing' : `${plan.learned.count} things`} you taught it on earlier {plan.learned.kind} videos. They stay on this PC.</p>}
        {plan.corrections.length > 0 && <p className="hint">Your corrections: {plan.corrections.join(' · ')}</p>}
        <div className="toolbar">
          <input type="text" dir="auto" aria-label="Correct what it understood" placeholder="Something wrong? Correct it here" value={fix} disabled={busy} onChange={(e) => setFix(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && correct()} />
          <Button look="quiet" disabled={busy || !fix.trim()} onClick={correct}>Keep this</Button>
        </div>
        {plan.corrections.length > 0 && <p className="hint">Your corrections are used when you analyze again.</p>}
      </section>

      {s?.cast && s.cast.filter((c) => c.name.toLowerCase() !== 'narrator').length > 0 && (
        <section className="cast">
          <h2>Cast</h2>
          <p className="hint">Each one is drawn the same way in every scene, and their mouths follow their lines. Give each one a voice of their own. Change how they look in the script's cast list.</p>
          <ul>{[{name: 'Narrator', look: ''}, ...s.cast.filter((c) => c.name.toLowerCase() !== 'narrator')].map((c) => (
            <li key={c.name}><b>{c.name}</b>{c.look && <span className="hint" dir={dirOf(c.look)}>{c.look}</span>}
              <select className="ai-pick" aria-label={`Voice of ${c.name}`} disabled={busy} value={p.castVoices?.[c.name] ?? ''} onChange={(e) => set({castVoices: {...p.castVoices, [c.name]: e.target.value}})}>
                <option value="">The video's voice</option>
                <optgroup label="Your voices">{voices().filter((v) => v.own).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>
                <optgroup label="Made voices (Urdu and English, non-commercial)">{designedVoices.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>
                <optgroup label="Built-in (English only)">{voices().filter((v) => !v.own).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>
              </select>
            </li>))}</ul>
          {shared.length > 0 && <p className="note warn">{shared.join(' and ')} share a voice, so the listener cannot tell them apart.</p>}
          <Button look="quiet" disabled={busy} onClick={() => set({castVoices: suggestVoices(s.cast!.filter((c) => c.name.toLowerCase() !== 'narrator'), p.castVoices)})}>Suggest a voice for each</Button>
        </section>
      )}

      {plan.missing.length > 0 && <div className="notes">{plan.missing.map((m, i) => <Note key={i} icon="warn"><span dir={dirOf(m.what + m.why)}><b>{m.what}</b> {m.why} {m.fix}</span></Note>)}</div>}

      <Timeline plan={plan} end={end} on={picked} pick={(id) => (setPicked(id), document.getElementById(`moment-${id}`)?.scrollIntoView({behavior: 'smooth', block: 'center'}))} />
      <p className="hint legend">{(Object.keys(KIND) as MomentKind[]).map((k) => <span key={k}><i className={`swatch ${k}`} />{KIND[k]}</span>)}</p>

      {tracks.map((t, n) => {
        const track = plan.tracks[t]!;
        return (
          <details key={t} className="plan-track" open={n < 2 || track.items.some((m) => m.id === picked)}>
            <summary>
              <b>{track.label}</b>
              <span className="hint">{track.items.length} moment{track.items.length === 1 ? '' : 's'} · {track.layer === 'alpha' ? 'transparent B-roll' : 'full frame'}</span>
              {track.approved ? <Pill tone="on">Approved</Pill> : null}
            </summary>
            <div className="toolbar spread">
              <label className="check-line"><Switch label={`Use the ${track.label}`} on={track.on !== false} set={(v) => setTrack(t, {on: v, approved: null})} />Use this track</label>
              {!track.approved && track.on !== false && <Button look="quiet" icon="check" disabled={busy} onClick={() => ask([t])}>Approve this track</Button>}
            </div>
            <ul className="moments">{track.items.map((m, i) => <MomentRow key={m.id} m={m} i={i} open={picked === m.id} locked={busy} remake={() => setRemaking(m)} check={() => void story.run('newanim', on, {id: m.animation, check: true, moment: m.id, look: p.look})} change={(note) => void story.run('newanim', on, {id: m.animation, note, about: m.what, line: m.line, seconds: m.end - m.start, moment: m.id, look: p.look})} made={madeOf(m)} />)}</ul>
          </details>
        );
      })}

      {!plan.approved && <ChangeBox tab="plan" step="analyze" story={story} cut={on} disabled={!ready || !canStart} hint="Makes the plan again with your change. Moments you did not mention stay as they are." />}

      <footer className="gate">
        <p>{plan.approved ? 'Next, look at the storyboard.' : open.length < tracks.length ? `${tracks.length - open.length} of ${tracks.length} tracks approved. Nothing is made until all are.` : 'Nothing is made before you approve this.'}</p>
        <label className="check-line quiet" title="Each new plan is approved and made without asking"><Switch label="Auto-approve" on={plan.autoApprove} set={(autoApprove) => edit({autoApprove})} />Auto-approve</label>
        {plan.approved ? <Button look="main" onClick={() => go('storyboard')}>Go to the storyboard</Button>
          : <Button look="main" disabled={busy || !open.length} onClick={() => ask('all')}>Approve plan and make it</Button>}
      </footer>

      {asking && <MakeConfirm plan={plan} tracks={asking === 'all' ? undefined : asking} close={() => setAsking(undefined)} yes={() => void approve(asking)} />}
      {making && <NewAnimation tall={tall} close={() => setMaking(false)} make={(a) => newOne(a)} />}
      {remaking && <NewAnimation tall={tall} again={!!remaking.animation} start={{about: remaking.what, line: remaking.line, seconds: remaking.end - remaking.start, id: remaking.animation}} close={() => setRemaking(undefined)} make={(a) => newOne(a, remaking)} />}
    </div>
  );
};
