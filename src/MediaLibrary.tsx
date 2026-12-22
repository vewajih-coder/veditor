import {open as pick} from '@tauri-apps/plugin-dialog';
import React, {useEffect, useMemo, useState} from 'react';
import {ago, call, fileUrl, type Library, type LibraryFile} from './api';
import {useApp} from './App';
import {Bar, Button, Note, Panel, Row, Switch} from './ui';

export const COPY_NOTE = 'On: picked pictures and clips are copied into this project’s folder, so the project still opens if you move or tidy your library. Your library is never changed. Off: files are used from your library, which saves space, but the project breaks if those files are moved or deleted.';

const SMALL = new Set(['the', 'and', 'with', 'for', 'from', 'that', 'this', 'are', 'was', 'its', 'into', 'over', 'some']);
const words = (t: string) => (t.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 2 && !SMALL.has(w));
const blob = (f: LibraryFile) => [f.name, f.about, f.mood, f.people, (f.objects ?? []).join(' '), f.text, f.path.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '')].filter(Boolean).join(' ');

/** The files whose description shares the most words with `text`. The same rule as search() in studio/library.py. */
export const searchLibrary = (files: LibraryFile[], text: string, kind?: string, most = 12) => {
  const want = [...new Set(words(text))];
  if (!want.length) return [];
  return files
    .filter((f) => !kind || f.kind === kind)
    .map((f) => {
      const have = new Set(words(blob(f)));
      const hit = want.reduce((n, w) => n + (have.has(w) ? 1 : w.length > 4 && [...have].some((h) => h.slice(0, 5) === w.slice(0, 5)) ? 0.5 : 0), 0);
      return {f, hit};
    })
    .filter((x) => x.hit > 0)
    .sort((a, b) => b.hit - a.hit)
    .slice(0, most)
    .map((x) => x.f);
};

/** The index of his library, read once per screen. Reading it also lets the window show its small pictures. */
export const useLibrary = (on = true) => {
  const {attempt, jobs} = useApp();
  const [lib, setLib] = useState<Library>();
  const done = jobs.filter((j) => j.kind === 'library-index' && j.status === 'done').length;
  useEffect(() => void (on && attempt(call.readLibrary).then((l) => l && setLib(l))), [on, done]);
  return lib;
};

/** Settings, Folders: the folders of his media library, getting to know it, and copy or link. */
export const LibraryRows: React.FC = () => {
  const {found, change, attempt, jobs, say} = useApp();
  const s = found.settings;
  const lib = useLibrary();
  const more = s.libraryDirs ?? [];
  const running = jobs.find((j) => j.kind === 'library-index' && (j.status === 'running' || j.status === 'queued'));
  const add = async () => {
    const dir = await pick({title: 'A folder of your pictures and clips', directory: true, defaultPath: s.mediaDir || undefined});
    if (typeof dir !== 'string' || dir === s.mediaDir || more.includes(dir)) return;
    await change({libraryDirs: [...more, dir]});
  };
  const look = async () => {
    if (await attempt(call.indexLibrary)) say('VEditor is looking through your library. It carries on in the background.');
  };
  const known = lib?.count ? `${lib.count} file${lib.count === 1 ? '' : 's'} known${lib.at ? `, last looked ${ago(lib.at)}` : ''}.` : 'Not looked through yet.';
  return (
    <Panel title="Media library" about="Pictures and clips are picked from here first, before anything online. VEditor only reads these folders.">
      <Row label="Library folders" help={<>{[s.mediaDir, ...more].filter(Boolean).map((d) => <span key={d} className="path-text library-dir">{d}{d !== s.mediaDir && <button type="button" className="link" aria-label={`Remove ${d}`} onClick={() => void change({libraryDirs: more.filter((x) => x !== d)})}>Remove</button>}</span>)}{!s.mediaDir && !more.length && 'None yet. The media folder above counts as one.'}</>}>
        <Button onClick={() => void add()}>Add a folder</Button>
      </Row>
      <Row label="Get to know your library" help={running ? undefined : `${known} Only new or changed files are looked at again.`}>
        {running ? <Bar value={running.progress} label={running.stage || 'Starting'} /> : <Button disabled={!s.mediaDir && !more.length} onClick={() => void look()}>{lib?.count ? 'Look again' : 'Look through it'}</Button>}
      </Row>
      <Row label="Copy picked files into the project" help={COPY_NOTE}>
        <Switch label="Copy picked files into the project" on={s.copyPicked !== false} set={(v) => void change({copyPicked: v})} />
      </Row>
    </Panel>
  );
};

/** In a scene's Finder: what was taken from the library and why, and a search box to swap it for another one. */
export const LibraryPicker: React.FC<{kind: 'image' | 'video'; search: string; reason?: string; busy: boolean; use: (f: LibraryFile) => void}> = ({kind, search, reason, busy, use}) => {
  const lib = useLibrary();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => (lib ? searchLibrary(lib.files, q || search, kind) : []), [lib, q, search, kind]);
  if (!lib?.count) return null;
  return (
    <div className="library-pick">
      {reason && <p className="hint">From your library: {reason}</p>}
      {!open ? (
        <button type="button" className="link" onClick={() => setOpen(true)}>{reason ? 'Choose another from your library' : 'Look in your library'}</button>
      ) : (
        <>
          <input type="search" aria-label="Search your library" placeholder="Search your library" value={q} autoFocus onChange={(e) => setQ(e.target.value)} />
          <ul className="suggestions small">
            {hits.map((f) => (
              <li key={f.path}>
                <button type="button" disabled={busy} title={f.about ?? f.path} onClick={() => use(f)}>
                  {f.thumbs[0] ? <img src={fileUrl(f.thumbs[0], 0)} alt="" loading="lazy" /> : <span className="hint">{f.kind === 'video' ? 'Clip' : 'Picture'}</span>}
                  <span className="hint">{f.name ?? f.path.split(/[\\/]/).pop()}{f.seconds ? `, ${Math.round(f.seconds)} sec` : ''}</span>
                </button>
              </li>
            ))}
            {!hits.length && <li className="hint">Nothing in your library matches. Try other words.</li>}
          </ul>
        </>
      )}
    </div>
  );
};

/** "Collect images and videos into a folder": copies only, into the project's images folder. */
export const CollectMedia: React.FC<{path: string; busy?: boolean}> = ({path, busy}) => {
  const {attempt} = useApp();
  const [working, setWorking] = useState(false);
  const [saved, setSaved] = useState<{count: number; folder: string}>();
  const go = async () => {
    setWorking(true);
    const r = await attempt(() => call.collectMedia(path));
    setWorking(false);
    if (r) setSaved(r);
  };
  return (
    <div className="collect">
      <Button look="quiet" icon="folder" disabled={busy || working} onClick={() => void go()}>{working ? 'Collecting' : 'Collect images and videos into a folder'}</Button>
      {saved && (
        <Note icon="check">
          <span role="status">Saved {saved.count} file{saved.count === 1 ? '' : 's'} to <span className="path-text">{saved.folder}</span></span>{' '}
          <button type="button" className="link" onClick={() => void attempt(() => call.reveal(saved.folder))}>Open folder</button>
        </Note>
      )}
    </div>
  );
};
