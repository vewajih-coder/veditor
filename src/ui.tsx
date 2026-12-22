import React, {useEffect, useId, useRef} from 'react';

/** Line icons on a 20 px grid. */
const ICONS = {
  homePanel: 'M2.5 9.5 10 3l7.5 6.5M4.5 8v9H8v-5h4v5h3.5V8',
  newVideo: 'M4.5 4.5h11a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-11a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2ZM7 10h6M10 7v6',
  projectShelf: 'M3 6V4h5l2 2h7v2M2.5 8.5h15l-1.5 8H4Z',
  transcribe: 'M3 6v2M6 4v6M9 2.5v9M12 5v4M15 6v2M3 14h14M3 17h9',
  stylesPanel: 'M3 7 13.5 3l3.5 10-10.5 4zM5 12l5-1.8M6 8.5l6-2M13 13l.1-.1',
  voiceLibrary: 'M4 8.5V7a6 6 0 0 1 12 0v1.5M3 9h3v6H3zM14 9h3v6h-3zM15 15q0 2-3 2h-2',
  mediaLibrary: 'M4.0 6.5h12.0a1.5 1.5 0 0 1 1.5 1.5v7.0a1.5 1.5 0 0 1 -1.5 1.5h-12.0a1.5 1.5 0 0 1 -1.5 -1.5v-7.0a1.5 1.5 0 0 1 1.5 -1.5ZM5 3.5h10M8.5 9.5l4 2-4 2z',
  systemCheck: 'M10 2.5l6.5 2.7V10q0 4.6-6.5 7.5Q3.5 14.6 3.5 10V5.2Z M7 9.8l2 2 4-4',
  preferences: 'M3 5h2m4 0h8M3 10h8m4 0h2M3 15h2m4 0h8M5.3 5a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0ZM11.3 10a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0ZM5.3 15a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0Z',
  taskQueue: 'M4.5 4h11.0a1.5 1.5 0 0 1 1.5 1.5v9.0a1.5 1.5 0 0 1 -1.5 1.5h-11.0a1.5 1.5 0 0 1 -1.5 -1.5v-9.0a1.5 1.5 0 0 1 1.5 -1.5ZM6 8l1 1 2-2M12 8h2M6 12h2M12 12h2',
  generalPanel: 'M4.0 3.5h12.0a1.5 1.5 0 0 1 1.5 1.5v10.0a1.5 1.5 0 0 1 -1.5 1.5h-12.0a1.5 1.5 0 0 1 -1.5 -1.5v-10.0a1.5 1.5 0 0 1 1.5 -1.5ZM3 8h14M8 8v8.5',
  folderPaths: 'M2.5 5h5l2 2h8v9h-15zM7 11.5h6M11 9.5l2 2-2 2',
  storage: 'M3 12l2.5-8h9l2.5 8M3 12h14v4H3zM14 14h.01M6 14h2',
  tools: 'M11 4a4 4 0 0 0-1.5 5L3 15.5 4.5 17l6.5-6.5A4 4 0 0 0 16.5 6l-3 2-2.2-2 2-3z',
  voiceDefault: 'M2.5 8v4M6 5v10M9.5 3v14M13 7v6M16.5 9v2',
  models: 'M10 2.5 17 6.5v7L10 17.5 3 13.5v-7zM3 6.5l7 4 7-4M10 10.5v7',
  engines: 'M4 4h5a2 2 0 1 1 4 0h3v5a2 2 0 1 0 0 4v3h-5a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z',
  aiProvider: 'M9 2.5Q9.8 8.3 15.5 9Q9.8 9.7 9 15.5Q8.2 9.7 2.5 9Q8.2 8.3 9 2.5ZM15.5 13v4.5M13.25 15.25h4.5',
  rendering: 'M6.0 4.5h8.0a1.5 1.5 0 0 1 1.5 1.5v8.0a1.5 1.5 0 0 1 -1.5 1.5h-8.0a1.5 1.5 0 0 1 -1.5 -1.5v-8.0a1.5 1.5 0 0 1 1.5 -1.5ZM8 2v2.5M12 2v2.5M8 15.5V18M12 15.5V18M2 8h2.5M2 12h2.5M15.5 8H18M15.5 12H18M9 8l3 2-3 2z',
  updates: 'M16.5 7a7 7 0 1 0 .3 5M13 7h3.5V3.5M10 13V7m-2 2 2-2 2 2',
  cloneVoice: 'M3 6V3h3M14 3h3v3M3 14v3h3M17 14v3h-3M6 9v2M10 6v8M14 8v4',
  trimTakes: 'M2.5 5.5a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0ZM2.5 14.5a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0ZM7 7l10 9M7 13l10-9',
  sceneNotes: 'M3 4h14v10H9l-5 3v-3H3zM6.5 7.5h7M6.5 10.5H11',
  sceneReview: 'M2 10q8-12 16 0-8 12-16 0ZM7.2 10a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0Z',
  sources: 'M10 6Q6 3 2.5 4v11q4-1 7.5 1 3.5-2 7.5-1V4Q14 3 10 6Zv10',
  compare: 'M10 2.5v15M7 5H3v10h4M13 5h4v10h-4M5 10h2m6 0h2',
  camera: 'M2.5 6H6l1.5-2.5h5L14 6h3.5v10h-15ZM6.8 10.5a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z',
  webCapture: 'M4.0 3.5h12.0a1.5 1.5 0 0 1 1.5 1.5v10.0a1.5 1.5 0 0 1 -1.5 1.5h-12.0a1.5 1.5 0 0 1 -1.5 -1.5v-10.0a1.5 1.5 0 0 1 1.5 -1.5ZM3 8h14M5.5 5.8h.01M8 5.8h.01M6 11h8M6 13.7h5',
  timeline: 'M9 2.5h4L11 5zM11 5v12M2.5 7h6v3h-6zM13.5 7h4v3h-4zM5 13h3.5v3H5zM13.5 13h2.5v3h-2.5z',
  layers: 'M2 6.5 10 2.5l8 4-8 4zM2.5 10.2 10 14l7.5-3.8M2.5 14l7.5 3.8 7.5-3.8',
  pause: 'M6 4h2v12H6zM12 4h2v12h-2z',
  credits: 'M4.0 4h12.0a1.5 1.5 0 0 1 1.5 1.5v9.0a1.5 1.5 0 0 1 -1.5 1.5h-12.0a1.5 1.5 0 0 1 -1.5 -1.5v-9.0a1.5 1.5 0 0 1 1.5 -1.5ZM5.5 9a1.5 1.5 0 1 0 3.0 0a1.5 1.5 0 1 0 -3.0 0ZM4.8 13q2.2-3 4.4 0M12 8h3M12 11.5h2',
  brief: 'M7.5 4H4.5v13h11V4h-3M7.5 2.5h5V6h-5zM7.5 10l2 2 3-3.5',
  research: 'M3 8.5a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M12.5 12.5 17 17',
  script: 'M4.5 2.5H12l3.5 3.6v11.4h-11zM11.5 3v4h4M7.5 10h5m-5 3.5h3',
  talkingHead: 'M5 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM2.5 16c0-6 11-6 11 0M14 5.5q2 2 0 4M16 3.5q4 4 0 8',
  storyboard: 'M4.0 4h12.0q1.5 0 1.5 1.5v9.0q0 1.5 -1.5 1.5h-12.0q-1.5 0 -1.5 -1.5v-9.0q0 -1.5 1.5 -1.5ZM8.5 4.5v11M9 10h8',
  animate: 'M8 4 14 10 8 16 2 10zM12.5 4l5.5 6-5.5 6',
  exportVideo: 'M3.5 11v5.5h13V11M10 12V3M6 7l4-4 4 4',
  titles: 'M3.5 7V4h13v3M10 4v12M7 16h6',
  imageSearch: 'M8 14.5H2.5V4h13v4M3 12l4-4 2.5 2.5M11.5 7h.01M10 13a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM15.3 15.3l2.2 2.2',
  imageMotion: 'M2.5 7h2m-3 3h3m-2 3h2M8 4.5h8.5q1 0 1 1v9q0 1 -1 1h-8.5q-1 0 -1 -1v-9q0 -1 1 -1ZM7 14l4-4 2.5 2.5 1.5-1.5 2.5 2.5M14 8h.01',
  captions: 'M4.0 4h12.0q1.5 0 1.5 1.5v9.0q0 1.5 -1.5 1.5h-12.0q-1.5 0 -1.5 -1.5v-9.0q0 -1.5 1.5 -1.5ZM5.5 9.5h2m3 0h4M5.5 12.5h5m2.5 0h1.5',
  voiceSample: 'M3 8.5v3M6.5 5v10M10 2.5v15M13.5 6v8M17 8.5v3',
  landscape: 'M3.8 5.5h12.4q1.3 0 1.3 1.3v6.4q0 1.3 -1.3 1.3h-12.4q-1.3 0 -1.3 -1.3v-6.4q0 -1.3 1.3 -1.3Z',
  vertical: 'M6.8 2.5h6.4q1.3 0 1.3 1.3v12.4q0 1.3 -1.3 1.3h-6.4q-1.3 0 -1.3 -1.3v-12.4q0 -1.3 1.3 -1.3Z',
  home: 'M3 9.2 10 3.5l7 5.7M5 8v8.5h10V8M8.2 16.5v-5h3.6v5',
  plus: 'M10 4v12M4 10h12',
  folder: 'M3 5.5h5l1.6 2H17v8.5H3z',
  palette: 'M10 3a7 7 0 1 0 0 14c1.4 0 1.7-.9 1.2-1.8-.6-1.1.1-2.2 1.4-2.2H15a2 2 0 0 0 2-2C17 6.200 13.900 3 10 3ZM6.800 9.500h.01M9 6.500h.01M12.500 6.800h.01',
  mic: 'M10 3a2.300 2.300 0 0 0-2.300 2.300v4a2.300 2.300 0 0 0 4.600 0v-4A2.300 2.300 0 0 0 10 3ZM5 9.500a5 5 0 0 0 10 0M10 14.500V17M7.500 17h5',
  film: 'M3 4.500h14v11H3zM3 8h14M3 12h14M6.500 4.500V8M13.500 4.500V8M6.500 12v3.500M13.500 12v3.500',
  pulse: 'M2.500 10.500h3.300l2-5.500 3.800 10 2-4.500h3.900',
  gear: 'M10 7.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400ZM10 2.800v2M10 15.200v2M2.800 10h2M15.200 10h2M4.900 4.900l1.400 1.400M13.700 13.700l1.400 1.400M4.900 15.100l1.400-1.400M13.700 6.300l1.400-1.400',
  down: 'm5.500 8 4.500 4.500L14.500 8',
  menu: 'M3 5.500h14M3 10h14M3 14.500h14',
  power: 'M10 3v7M6 5.500a6 6 0 1 0 8 0',
  copy: 'M7 7h9v9H7zM13 7V4H4v9h3',
  stop: 'M6 6h8v8H6z',
  play: 'M6.500 4.200v11.600L15.800 10z',
  trash: 'M4 6h12M8 6V4h4v2M5.500 6l.7 10.500h7.600L14.500 6',
  info: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM10 9.300v4M10 6.700h.01',
  warn: 'M10 3.500 17.500 16h-15zM10 8.500v3.500M10 14h.01',
  check: 'm4.500 10.500 3.700 3.700L15.500 6.500',
  clock: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM10 6v4.200l2.800 1.800',
  download: 'M10 3.500v9M6.200 9 10 12.800 13.800 9M4 16.500h12',
  chip: 'M6 6h8v8H6zM8 3.500V6M12 3.500V6M8 14v2.500M12 14v2.500M3.500 8H6M3.500 12H6M14 8h2.500M14 12h2.500',
  spark: 'M10 3c.5 4 2.500 6.500 7 7-4.500.5-6.500 3-7 7-.5-4-2.500-6.500-7-7 4.500-.5 6.500-3 7-7Z',
  refresh: 'M16 10a6 6 0 1 1-1.800-4.300M16 3.500v3h-3',
  list: 'M7.500 5.500H17M7.500 10H17M7.500 14.500H17M3.500 5.500h.01M3.500 10h.01M3.500 14.500h.01',
  pencil: 'M4 16l.8-3.500L13.500 3.800l2.700 2.700-8.700 8.700zM11.800 5.500l2.700 2.700',
} as const;
export type IconName = keyof typeof ICONS;
export const Icon: React.FC<{name: IconName; size?: number}> = ({name, size = 18}) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICONS[name]} />
  </svg>
);

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & {look?: 'main' | 'plain' | 'quiet' | 'danger'; icon?: IconName}> = ({look = 'plain', className = '', icon, children, ...p}) => (
  <button type="button" {...p} className={`btn ${look} ${className}`}>
    {icon && <Icon name={icon} size={16} />}
    {children}
  </button>
);

export const Field: React.FC<{label: string; hint?: string; children: React.ReactNode}> = ({label, hint, children}) => (
  <label className="field">
    <span className="field-label">{label}</span>
    {children}
    {hint && <span className="hint">{hint}</span>}
  </label>
);

const optionIcons = new Map<string, IconName>([
  ['16:9', 'landscape'], ['9:16', 'vertical'], ['t1', 'animate'], ['t2', 'list'],
  ['t3', 'titles'], ['t4a', 'imageSearch'], ['t4b', 'imageMotion'], ['t5', 'voiceSample'], ['head', 'talkingHead'],
]);

/** A row of pills where one or several can be on. */
export const Pills: React.FC<{label: string; options: {id: string; label: string}[]; on: string[]; toggle: (id: string) => void}> = ({label, options, on, toggle}) => (
  <div className="field" role="group" aria-label={label}>
    <span className="field-label">{label}</span>
    <div className="pills">
      {options.map((o) => {
        const icon = optionIcons.get(o.id);
        return (
          <button key={o.id} type="button" aria-pressed={on.includes(o.id)} className={on.includes(o.id) ? 'pill on' : 'pill'} onClick={() => toggle(o.id)}>
            {icon && <Icon name={icon} size={16} />}{o.label}
          </button>
        );
      })}
    </div>
  </div>
);

/** One of a few, side by side in one capsule. */
export const Segments: React.FC<{label: string; options: string[]; on: string; set: (id: string) => void}> = ({label, options, on, set}) => (
  <div className="segments" role="group" aria-label={label}>
    {options.map((o) => <button key={o} type="button" aria-pressed={o === on} className={o === on ? 'on' : ''} onClick={() => set(o)}>{o}</button>)}
  </div>
);

export const Switch: React.FC<{label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean}> = ({label, on, set, disabled}) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} disabled={disabled} onClick={() => set(!on)}><i /></button>
);

/** A rounded group of setting rows. */
export const Panel: React.FC<{title?: string; about?: string; children: React.ReactNode}> = ({title, about, children}) => (
  <section className="panel-group">
    {title && <h2>{title}</h2>}
    {about && <p className="soft">{about}</p>}
    <div className="panel">{children}</div>
  </section>
);
export const Row: React.FC<{label: React.ReactNode; help?: React.ReactNode; children?: React.ReactNode}> = ({label, help, children}) => (
  <div className="row">
    <div className="row-text"><span className="field-label">{label}</span>{help && <span className="hint">{help}</span>}</div>
    {children && <div className="row-end">{children}</div>}
  </div>
);

export const Pill: React.FC<{tone?: 'on' | 'bad' | 'idle'; children: React.ReactNode}> = ({tone = 'idle', children}) => <span className={`status ${tone}`}>{children}</span>;

export const Note: React.FC<{icon?: IconName; children: React.ReactNode}> = ({icon = 'info', children}) => (
  <div className={`note ${icon === 'warn' ? 'warn' : ''}`}><Icon name={icon} /><span>{children}</span></div>
);

export type Item = {/** Starts a new group in the list. */ heading?: string; id: string; title: string; sub: string; image?: string; /** Drawn instead of an image. */ art?: React.ReactNode; badge?: IconName; tip?: string; icon?: IconName};
/** A list of cards on the left, the chosen one in full on the right. */
export const MasterDetail: React.FC<{label: string; items: Item[]; on?: string; choose: (id: string) => void; children: React.ReactNode}> = ({label, items, on, choose, children}) => (
  <div className="master">
    <ul className="list" aria-label={label}>
      {items.map((i) => (
        <li key={i.id} title={i.tip}>
          {i.heading && <h2 className="list-head">{i.heading}</h2>}
          <button type="button" className={`item ${on === i.id ? 'on' : ''}`} aria-current={on === i.id ? 'true' : undefined} onClick={() => choose(i.id)}>
            <span className="item-thumb">
              {i.art ? i.art : i.image ? <img src={i.image} alt="" loading="lazy" /> : <Icon name={i.icon ?? 'mic'} />}
              {i.badge && <i className="item-badge"><Icon name={i.badge} size={11} /></i>}
            </span>
            <span className="item-text"><b>{i.title}</b><span className="hint">{i.sub}</span></span>
          </button>
        </li>
      ))}
    </ul>
    <div className="detail">{children}</div>
  </div>
);

/** The big card at the top of a detail page: words on the left, the picture on the right. */
export const DetailHero: React.FC<{image?: string; art?: React.ReactNode; status: React.ReactNode; title: string; about: string; children: React.ReactNode}> = ({image, art, status, title, about, children}) => (
  <section className="detail-hero">
    {art ?? (image && <img src={image} alt="" />)}
    <div className="detail-words">
      <div>{status}</div>
      <h1>{title}</h1>
      <p>{about}</p>
      {children}
    </div>
  </section>
);

export const Bar: React.FC<{value: number; label: string}> = ({value, label}) => (
  <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
    <i style={{transform: `scaleX(${value})`}} />
  </div>
);

/** The browser's own dialog: it traps focus and closes on Escape by itself. */
export const Dialog: React.FC<{title: string; close: () => void; children: React.ReactNode; size?: 'wide' | 'huge'}> = ({title, close, children, size = ''}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className={size} aria-labelledby={id} onCancel={(e) => (e.preventDefault(), close())} onMouseDown={(e) => e.target === ref.current && close()}>
      <div className="dialog-in">
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
};

export const Confirm: React.FC<{title: string; text: string; yes: string; no?: string; /** Nothing is lost by saying yes. */ safe?: boolean; onYes: () => void; close: () => void}> = ({title, text, yes, no = 'Keep it', safe, onYes, close}) => (
  <Dialog title={title} close={close}>
    <p className="soft">{text}</p>
    <div className="actions">
      <Button look="quiet" onClick={close} autoFocus>{no}</Button>
      <Button look={safe ? 'main' : 'danger'} onClick={() => (close(), onYes())}>{yes}</Button>
    </div>
  </Dialog>
);
