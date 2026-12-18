import {open as pick} from '@tauri-apps/plugin-dialog';
import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {autoThreshold, defaults, gaps, HOP, pieces as findPieces, total, type CutSettings, type Edit, type Range, type Sentence} from '../engine/src/cuts';
import {call, fileUrl, type HeadStep} from './api';
import {useApp} from './App';
import {EngineOffer, JobProblem} from './Engines';
import {Bar, Button, Confirm, Note, Panel} from './ui';

type Footage = {file: string; fps: [number, number]; frames: number; width: number; height: number; notes: string[]};
type Cut = {settings: CutSettings; edits: Edit[]; removed: number[]; takes: number; pieces: Range[]};
export type HeadData = {
  footage: Footage | null;
  levels: number[] | null;
  preview: string | null;
  sentences: Sentence[] | null;
  takes: {made: number; marks: {n: number; why: string}[]} | null;
  cut: Cut | null;
  video: string | null;
  premiere: string | null;
  rendered: Cut | null;
};
type Work = Pick<Cut, 'settings' | 'edits' | 'removed' | 'takes'>;
const fresh: Work = {settings: defaults, edits: [], removed: [], takes: 0};
const VIDEO = ['mp4', 'mov', 'mkv', 'm4v', 'webm', 'avi', 'mts', 'm2ts', 'mxf'];

const clock = (s: number, tenths = false) => {
  const t = Math.max(0, tenths ? Math.round(s * 10) / 10 : Math.round(s));
  const [h, m, sec] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
  const ss = (tenths ? sec.toFixed(1) : String(sec)).padStart(tenths ? 4 : 2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
/** The stretch of `list` that holds x, if any. The list is in order. */
const holding = (list: Range[], x: number) => {
  let [lo, hi] = [0, list.length - 1];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (x < list[mid][0]) hi = mid - 1;
    else if (x >= list[mid][1]) lo = mid + 1;
    else return list[mid];
  }
};

const Slider: React.FC<{label: string; help: string; shown: string; value: number; min: number; max: number; step: number; set: (v: number) => void; children?: React.ReactNode}> = ({label, help, shown, value, min, max, step, set, children}) => (
  <div className="slider">
    <label>
      <span><b>{label}</b><output>{shown}</output></span>
      <input type="range" value={value} min={min} max={max} step={step} onChange={(e) => set(Number(e.target.value))} />
    </label>
    <p className="hint">{help}</p>
    {children}
  </div>
);

/** The sound of the recording. Orange stays, grey goes. Click to jump there, drag to choose a part. */
const Wave: React.FC<{
  levels: number[];
  kept: Range[];
  seconds: number;
  threshold: number;
  video: React.RefObject<HTMLVideoElement | null>;
  chosen: Range | null;
  choose: (r: Range | null) => void;
}> = ({levels, kept, seconds, threshold, video, chosen, choose}) => {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [wide, setWide] = useState(800);
  const down = useRef<number | null>(null);
  const most = Math.max(1, Math.ceil((seconds * 120) / wide)); // 120 px for a second at the closest
  const z = Math.min(zoom, most);
  const perSecond = (wide * z) / seconds;

  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWide(Math.max(200, e.contentRect.width)));
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);

  // Drawn only when something moved: the playhead, the view or the cuts.
  useEffect(() => {
    let frame = 0;
    let last = '';
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const [b, c, v] = [box.current, canvas.current, video.current];
      if (!b || !c) return;
      const now = v?.currentTime ?? 0;
      if (v && !v.paused && z > 1) {
        const x = now * perSecond;
        if (x < b.scrollLeft || x > b.scrollLeft + wide - 40) b.scrollLeft = x - 80;
      }
      const key = `${now} ${b.scrollLeft}`;
      if (key === last) return;
      last = key;
      const dpr = window.devicePixelRatio || 1;
      const [w, h] = [wide, 140];
      if (c.width !== Math.round(w * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const at = (px: number) => (b.scrollLeft + px) / perSecond;
      let k = 0;
      for (let px = 0; px < w; px += 2) {
        const [t0, t1] = [at(px), at(px + 2)];
        let loud = -90;
        for (let i = Math.floor(t0 / HOP), end = Math.max(i + 1, Math.ceil(t1 / HOP)); i < end && i < levels.length; i++) loud = Math.max(loud, levels[i]);
        while (k < kept.length && kept[k][1] <= t0) k++;
        const stays = k < kept.length && kept[k][0] <= (t0 + t1) / 2;
        if (stays) {
          g.fillStyle = 'rgb(255 122 0 / 0.1)';
          g.fillRect(px, 0, 2, h);
        }
        const tall = Math.max(2, ((loud + 72) / 72) * (h - 16));
        g.fillStyle = stays ? '#ff7a00' : 'rgb(247 243 237 / 0.28)';
        g.fillRect(px, (h - tall) / 2, 1.4, tall);
      }
      const line = ((threshold + 72) / 72) * (h - 16);
      g.strokeStyle = 'rgb(247 243 237 / 0.35)';
      g.setLineDash([4, 5]);
      for (const y of [(h - line) / 2, (h + line) / 2]) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.setLineDash([]);
      if (chosen) {
        const [x0, x1] = chosen.map((t) => t * perSecond - b.scrollLeft);
        g.fillStyle = 'rgb(247 243 237 / 0.2)';
        g.fillRect(x0, 0, Math.max(1, x1 - x0), h);
      }
      g.fillStyle = '#f7f3ed';
      g.fillRect(now * perSecond - b.scrollLeft - 1, 0, 2, h);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [levels, kept, threshold, chosen, perSecond, wide, z]);

  const time = (e: React.PointerEvent) => Math.min(seconds, Math.max(0, (e.clientX - box.current!.getBoundingClientRect().left + box.current!.scrollLeft) / perSecond));
  return (
    <div className="wave-box">
      <div
        ref={box}
        className="wave"
        role="img"
        aria-label="The sound of your recording. Orange parts stay, grey parts are cut."
        onPointerDown={(e) => {
          if (e.button || e.nativeEvent.offsetY > 140) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          down.current = time(e);
          choose(null);
        }}
        onPointerMove={(e) => {
          if (down.current === null) return;
          const t = time(e);
          if (Math.abs(t - down.current) * perSecond > 4) choose([Math.min(t, down.current), Math.max(t, down.current)]);
        }}
        onPointerUp={(e) => {
          if (down.current !== null && Math.abs(time(e) - down.current) * perSecond <= 4 && video.current) video.current.currentTime = down.current;
          down.current = null;
        }}
      >
        <div style={{width: wide * z}}><canvas ref={canvas} style={{width: wide, height: 140}} /></div>
      </div>
      <label className="zoom"><span className="hint">Zoom</span><input type="range" min={0} max={100} value={most > 1 ? (Math.log(z) / Math.log(most)) * 100 : 0} disabled={most <= 1} onChange={(e) => {
        const [b, middle] = [box.current!, (box.current!.scrollLeft + wide / 2) / perSecond];
        const next = most ** (Number(e.target.value) / 100);
        setZoom(next);
        requestAnimationFrame(() => (b.scrollLeft = (middle * wide * next) / seconds - wide / 2));
      }} /></label>
    </div>
  );
};

const Line = memo<{n: number; s: Sentence; off: boolean; why?: string; toggle: (n: number, off: boolean) => void; jump: (t: number) => void}>(({n, s, off, why, toggle, jump}) => (
  <li className={off ? 'off' : ''}>
    <button type="button" className="line-time" onClick={() => jump(s.start)} aria-label={`Play from ${clock(s.start)}`}>{clock(s.start)}</button>
    <p dir="auto">{s.text}{why && <span className="why" dir="ltr">{why}</span>}</p>
    <Button look="quiet" onClick={() => toggle(n, off)}>{off ? 'Put back' : 'Cut'}</Button>
  </li>
));

export const Head: React.FC<{project: string; started: () => void}> = ({project, started}) => {
  const {attempt, jobs, say} = useApp();
  const [data, setData] = useState<HeadData>();
  const [work, setWork] = useState<Work>(fresh);
  const [past, setPast] = useState<Work[]>([]);
  const [chosen, setChosen] = useState<Range | null>(null);
  const [skip, setSkip] = useState(true);
  const [replacing, setReplacing] = useState(false);
  const [problem, setProblem] = useState('');
  const video = useRef<HTMLVideoElement>(null);

  const mine = jobs.filter((j) => j.project === project && j.kind.startsWith('head-'));
  const live = mine.find((j) => j.status === 'queued' || j.status === 'running');
  const last = mine[mine.length - 1];
  const ended = mine.filter((j) => j.finished).length;

  // Read again whenever a step has finished. His settings come from the file only when the recording changed.
  const recording = useRef('');
  useEffect(() => {
    void attempt(() => call.head(project)).then((d) => {
      if (!d) return;
      setData(d);
      const id = `${d.footage?.file}`;
      const changed = id !== recording.current;
      recording.current = id;
      setWork((now) => {
        let next = changed ? {...fresh, ...d.cut, settings: {...defaults, ...d.cut?.settings}} : now;
        // Claude's marks are cut once, when they arrive. After that each line is his to put back.
        if (d.takes && d.takes.made !== next.takes) next = {...next, takes: d.takes.made, removed: [...new Set([...next.removed, ...d.takes.marks.map((m) => m.n)])]};
        return next;
      });
      if (changed) setPast([]);
    });
  }, [project, ended]);

  const f = data?.footage;
  const fps = f ? f.fps[0] / f.fps[1] : 30;
  const seconds = f ? f.frames / fps : 0;
  const {levels, sentences} = data ?? {};
  const kept = useMemo(
    () => (f && levels ? findPieces({levels, sentences: sentences ?? [], removed: work.removed, edits: work.edits, settings: work.settings, fps, frames: f.frames}) : []),
    [f, levels, sentences, work.removed, work.edits, work.settings.threshold, work.settings.pause, work.settings.pad],
  );
  const keptTime = useMemo(() => kept.map(([a, b]): Range => [a / fps, b / fps]), [kept, fps]);
  const cutTime = useMemo(() => gaps(kept, f?.frames ?? 0).map(([a, b]): Range => [a / fps, b / fps]), [kept, f, fps]);
  const auto = useMemo(() => autoThreshold(levels ?? []), [levels]);

  // Saved shortly after every change, and at once when he leaves or renders.
  const unsaved = useRef<Cut | null>(null);
  const save = useCallback(async () => {
    const now = unsaved.current;
    if (!now) return true;
    unsaved.current = null;
    try {
      await call.saveHead(project, now);
      setProblem('');
      return true;
    } catch (e) {
      unsaved.current ??= now;
      setProblem(String(e));
      return false;
    }
  }, [project]);
  useEffect(() => {
    if (!levels || !f) return;
    unsaved.current = {...work, pieces: kept};
    const t = setTimeout(() => void save(), 400);
    return () => clearTimeout(t);
  }, [work, kept]);
  useEffect(() => () => void save(), [save]);

  const change = useCallback((to: (w: Work) => Work) => {
    setWork((now) => {
      setPast((p) => [...p.slice(-99), now]);
      return to(now);
    });
  }, []);
  const set = (s: Partial<CutSettings>) => setWork((w) => ({...w, settings: {...w.settings, ...s}}));
  const undo = () => {
    const before = past[past.length - 1];
    if (!before) return;
    setPast(past.slice(0, -1));
    setWork((w) => ({...before, settings: w.settings, takes: w.takes}));
  };
  const mark = (keep: boolean) => {
    if (!chosen) return;
    const [a, b] = chosen;
    change((w) => ({...w, edits: [...w.edits, {a, b, keep}]}));
    setChosen(null);
  };
  const jump = useCallback((t: number) => {
    if (!video.current) return;
    video.current.currentTime = t;
    void video.current.play().catch(() => {});
  }, []);
  const toggle = useCallback((n: number, off: boolean) => change((w) => {
    if (!off) return {...w, removed: [...w.removed, n]};
    if (w.removed.includes(n)) return {...w, removed: w.removed.filter((x) => x !== n)};
    const s = sentences![n]; // gone for another reason, such as a part he cut: bring back just this line
    return {...w, edits: [...w.edits, {a: s.start, b: s.end, keep: true}]};
  }), [sentences, change]);

  // While it plays, jump over what is cut.
  useEffect(() => {
    let frame = 0;
    const watch = () => {
      frame = requestAnimationFrame(watch);
      const v = video.current;
      if (!v || v.paused || v.seeking || !skip) return;
      const gap = holding(cutTime, v.currentTime);
      if (!gap) return;
      if (gap[1] >= seconds - 0.05) v.pause();
      else v.currentTime = gap[1] + 0.001;
    };
    watch();
    return () => cancelAnimationFrame(frame);
  }, [cutTime, skip, seconds]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const v = video.current;
      const on = e.target as HTMLElement;
      if (!v || document.querySelector('dialog[open]') || on.matches('input:not([type=range]), textarea, select')) return;
      const k = e.key.toLowerCase();
      if (k === ' ' && !on.matches('button, video')) void (v.paused ? v.play() : v.pause());
      else if (k === 'i') setChosen((c) => [v.currentTime, Math.max(c?.[1] ?? seconds, v.currentTime)]);
      else if (k === 'o') setChosen((c) => [Math.min(c?.[0] ?? 0, v.currentTime), v.currentTime]);
      else if (k === 'x' && chosen) mark(false);
      else if (k === 'k' && chosen) mark(true);
      else if (k === 'z' && e.ctrlKey) undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const run = async (step: HeadStep, file?: string) => {
    if (!(await save())) return;
    await attempt(() => call.runHead(project, step, file));
  };
  const choose = async () => {
    const file = await pick({title: 'Your recording', filters: [{name: 'Video', extensions: VIDEO}]});
    if (typeof file !== 'string') return;
    started();
    await run('add', file);
  };

  if (!data) return null;
  const busy = !!live;
  const status = live ? (
    <section className="head-task" aria-live="polite">
      <div><b>{live.title.split(',')[0]}</b><span className="hint">{live.status === 'queued' ? 'Waiting for another task to finish' : live.stage}</span></div>
      <Bar value={live.progress} label={live.title} />
      <Button look="quiet" onClick={() => void attempt(() => call.cancel(live.id))}>Cancel</Button>
    </section>
  ) : last?.status === 'failed' ? <JobProblem job={last} /> : null;

  if (!f) return (
    <>
      {status}
      <section className="start">
        <h2>Add your recording</h2>
        <p className="soft">One video file of you talking. VEditor works on a checked copy inside the project, so your own file is never changed.</p>
        <Button look="main" disabled={busy} onClick={() => void choose()}>Choose a video</Button>
      </section>
    </>
  );
  if (!levels || !data.preview) return (
    <>
      {status}
      {!busy && <section className="start">
        <h2>The preview is missing</h2>
        <p className="soft">It was cleaned up or never finished. Your recording and your cuts are safe.</p>
        <Button look="main" onClick={() => void run('prepare')}>Make the preview</Button>
      </section>}
    </>
  );

  const length = total(kept) / fps;
  const why = new Map(data.takes?.marks.map((m) => [m.n, m.why]));
  const current = data.rendered && JSON.stringify([data.rendered.pieces, data.rendered.settings.fade]) === JSON.stringify([kept, work.settings.fade]);
  return (
    <div className="head">
      {problem && <p className="problem" role="alert">Your cuts are not saved. {problem}</p>}
      {status}
      <div className="head-top">
        <div>
          <video ref={video} className="player" controls preload="auto" src={fileUrl(data.preview, f.frames)} />
          <label className="check-line"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />Play it with the cuts</label>
        </div>
        <Panel>
          <div className="lengths">
            <div><span className="hint">Recording</span><b>{clock(seconds)}</b></div>
            <div><span className="hint">After the cuts</span><b className="now">{clock(length)}</b></div>
            <div><span className="hint">Cuts</span><b>{Math.max(0, kept.length - 1)}</b></div>
          </div>
          <Slider label="Silence level" shown={`${work.settings.threshold ?? auto} dB${work.settings.threshold === null ? ', automatic' : ''}`} value={work.settings.threshold ?? auto} min={-70} max={-15} step={1} set={(threshold) => set({threshold})}
            help="Anything quieter counts as silence. It is the dashed line below.">
            {work.settings.threshold !== null && <Button look="quiet" onClick={() => set({threshold: null})}>Back to automatic</Button>}
          </Slider>
          <Slider label="Shortest pause to cut" shown={`${(work.settings.pause / 1000).toFixed(2)} s`} value={work.settings.pause} min={100} max={2000} step={50} set={(pause) => set({pause})} help="Shorter pauses stay, so you still breathe." />
          <Slider label="Room around speech" shown={`${(work.settings.pad / 1000).toFixed(2)} s`} value={work.settings.pad} min={0} max={500} step={10} set={(pad) => set({pad})} help="Kept before and after every part you speak." />
          <Slider label="Audio crossfade" shown={`${work.settings.fade} frame${work.settings.fade === 1 ? '' : 's'}, ${Math.round((work.settings.fade / fps) * 1000)} ms`} value={work.settings.fade} min={1} max={30} step={1} set={(fade) => set({fade})} help="Constant Power, on the sound only. The picture is a hard cut. You hear it in the finished video, not in this preview." />
        </Panel>
      </div>

      <Wave levels={levels} kept={keptTime} seconds={seconds} threshold={work.settings.threshold ?? auto} video={video} chosen={chosen} choose={setChosen} />
      <div className="toolbar">
        <Button disabled={!chosen} title="X" onClick={() => mark(false)}>Cut this part</Button>
        <Button disabled={!chosen} title="K" onClick={() => mark(true)}>Keep this part</Button>
        <Button look="quiet" disabled={!past.length} title="Ctrl+Z" onClick={undo}>Undo</Button>
        <span className="hint">{chosen ? `${clock(chosen[0], true)} to ${clock(chosen[1], true)}` : 'Drag over the sound to choose a part, or press I and O at its start and end.'}</span>
      </div>

      <section className="words">
        <header>
          <div><h2>What you said</h2><p className="soft">{sentences ? 'Press a time to hear a line. Cut any line, or put it back.' : 'Turn the speech into text, then cut by line.'}</p></div>
          <div className="actions">
            {sentences && <Button icon="spark" disabled={busy} onClick={() => void run('takes')}>{data.takes ? 'Check again' : 'Find mistakes with Claude'}</Button>}
            {!sentences && <Button look="main" disabled={busy} onClick={() => void run('transcript')}>Make the transcript</Button>}
          </div>
        </header>
        {/* Only worth offering when the main one can not use a graphics card here. */}
        {!sentences && <EngineOffer id="whisper-small" show={({pc}) => !pc.gpu || !pc.useGpu} />}
        {sentences && <p className="hint">{data.takes ? (data.takes.marks.length ? `Claude marked ${data.takes.marks.length} line${data.takes.marks.length === 1 ? '' : 's'} as a retake or a mistake and cut them. Put back any you want.` : 'Claude found no retakes or mistakes.') : 'Claude reads only the text, on your own login. The video and sound stay on this PC.'}</p>}
        {sentences && (
          <ol className="lines">
            {sentences.map((s, n) => <Line key={n} n={n} s={s} off={!holding(keptTime, (s.start + s.end) / 2) && (work.removed.includes(n) || !keptTime.some(([a, b]) => a < s.end && b > s.start))} why={work.removed.includes(n) ? why.get(n) : undefined} toggle={toggle} jump={jump} />)}
          </ol>
        )}
      </section>

      <section className="result">
        <header>
          <div>
            <h2>Cut video</h2>
            <p className="soft">{!data.video ? 'Full quality, with a Premiere timeline and subtitles beside it.' : current ? 'Up to date with your cuts.' : 'Made before your last changes. Cutting again keeps this one in versions.'}</p>
          </div>
          <Button look="main" disabled={busy || !kept.length || !!(data.video && current)} onClick={() => void run('render')}>{data.video ? 'Cut it again' : 'Cut the video'}</Button>
        </header>
        {data.video && (
          <>
            <video className="player" controls preload="metadata" src={fileUrl(data.video, ended)} />
            <div className="actions left">
              <Button icon="folder" onClick={() => void attempt(() => call.reveal(data.video!))}>Show the video</Button>
              {data.premiere && <Button icon="folder" onClick={() => void attempt(() => call.reveal(data.premiere!)).then(() => say('In Premiere: File, Import, then choose this file.'))}>Show the Premiere file</Button>}
            </div>
          </>
        )}
      </section>

      <section className="notes">
        {f.notes.map((n) => <Note key={n} icon="warn">{n}</Note>)}
        <Note icon="film">{f.file}, {f.width} x {f.height}, {Number(fps.toFixed(2))} frames a second</Note>
      </section>
      <div className="actions left"><Button look="quiet" disabled={busy} onClick={() => setReplacing(true)}>Use another recording</Button></div>
      {replacing && <Confirm title="Use another recording?" text="The cuts and transcript start afresh for the new one. The old ones move to the project's versions folder, and the old recording stays in sources." yes="Choose a video" onYes={() => void choose()} close={() => setReplacing(false)} />}
    </div>
  );
};
