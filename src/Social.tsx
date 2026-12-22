// Social posts for an exported video: options per platform and field, each with a live counter against the platform's limit.
// Written by the `social` step next to the export. Nothing is posted and nothing signs in.
import React, {useEffect, useState} from 'react';
import {fileUrl} from './api';
import {useApp} from './App';
import type {CutName, Exported, Story} from './story';
import {Button} from './ui';

type Field = {id: string; label: string; limit: number; items?: number; options: string[]};
type Posts = {made: number; platforms: {id: string; name: string; fields: Field[]}[]};

/** Characters as the platform counts them. YouTube counts a tag with a space as if it had quotes, and the commas. */
export const counted = (field: string, text: string) => {
  if (field !== 'tags') return [...text].length;
  const tags = text.split(',').map((t) => t.trim()).filter(Boolean);
  return tags.reduce((n, t) => n + t.length + (t.includes(' ') ? 2 : 0), 0) + Math.max(0, tags.length - 1);
};
const itemsIn = (field: string, text: string) => (field === 'hashtags' ? (text.match(/#[^\s#,]+/g) ?? []).length : text.split(',').filter((t) => t.trim()).length);

const PostField: React.FC<{f: Field; busy: boolean; again: () => void}> = ({f, busy, again}) => {
  const {attempt, say} = useApp();
  const [pick, setPick] = useState(0);
  const [text, setText] = useState(f.options[0] ?? '');
  useEffect(() => (setPick(0), setText(f.options[0] ?? '')), [f.options.join('\u0000')]);
  const n = counted(f.id, text);
  const items = f.items ? itemsIn(f.id, text) : 0;
  const over = n > f.limit || (!!f.items && items > f.items);
  const choose = (i: number) => (setPick(i), setText(f.options[i]));
  return (
    <div className="post-field">
      <div className="post-head">
        <span className="field-label">{f.label}</span>
        <span className={`hint post-count ${over ? 'over' : ''}`} aria-live="polite">{n.toLocaleString()} / {f.limit.toLocaleString()}{f.items ? `, ${items} of ${f.items} at most` : ''}</span>
      </div>
      {f.options.length > 1 && (
        <ul className="social-options" aria-label={`${f.label} options`}>
          {f.options.map((_, i) => <li key={i}><button type="button" className={`pill ${pick === i ? 'on' : ''}`} aria-pressed={pick === i} onClick={() => choose(i)}>Option {i + 1}</button></li>)}
        </ul>
      )}
      <textarea dir="auto" aria-label={f.label} rows={f.id === 'description' || f.id === 'chapters' || f.id === 'pinned' ? 5 : 2} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="toolbar">
        <Button icon="copy" disabled={!text.trim()} onClick={() => void attempt(() => navigator.clipboard.writeText(text)).then(() => say('Copied.'))}>Copy</Button>
        {f.id !== 'chapters' && <Button look="quiet" icon="refresh" disabled={busy} onClick={again}>Regenerate</Button>}
      </div>
    </div>
  );
};

export const SocialPosts: React.FC<{e: Exported; cut: CutName; story: Story}> = ({e, cut, story}) => {
  const {jobs} = useApp();
  const [posts, setPosts] = useState<Posts | null>();
  const [tab, setTab] = useState('youtube');
  const busy = !!story.live;
  // A new stamp after each finished `social` step, so the saved file is read again.
  const stamp = Math.max(e.at, ...jobs.filter((j) => j.kind === 'story-social' && j.status === 'done').map((j) => j.finished ?? 0));
  useEffect(() => {
    let on = true;
    fetch(fileUrl(`${e.folder}\\social-posts.json`, stamp)).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((x: Posts | null) => on && setPosts(x?.platforms ? x : null));
    return () => void (on = false);
  }, [e.folder, stamp]);
  const write = (ask: Record<string, unknown> = {}) => void story.run('social', cut, {folder: e.folder, ...ask});
  if (posts === undefined) return null;
  const platform = posts?.platforms.find((p) => p.id === tab) ?? posts?.platforms[0];
  const shown = platform?.fields.filter((f) => f.options.length) ?? [];
  return (
    <section className="block social">
      <header>
        <div><h2>Social posts</h2><p className="hint">{posts ? `For version ${e.version}. Saved next to the video as social-posts.md. Nothing is posted.` : 'Titles, captions, hashtags, tags, chapters and a pinned comment for each platform, from your script. Nothing is posted.'}</p></div>
        <Button icon={posts ? 'refresh' : 'spark'} disabled={busy} onClick={() => write()}>{posts ? 'Write them all again' : 'Write the posts'}</Button>
      </header>
      {posts && platform && (
        <>
          <div className="pills" role="tablist" aria-label="Platform">
            {posts.platforms.map((p) => <button key={p.id} type="button" role="tab" aria-selected={p.id === platform.id} className={`pill ${p.id === platform.id ? 'on' : ''}`} onClick={() => setTab(p.id)}>{p.name}</button>)}
          </div>
          <div key={platform.id} role="tabpanel" aria-label={platform.name} className="tab-panel social-panel">
            {shown.map((f) => <PostField key={f.id} f={f} busy={busy} again={() => write({platform: platform.id, field: f.id})} />)}
            {!shown.length && <p className="hint">Nothing was written for {platform.name}. Write them again.</p>}
          </div>
        </>
      )}
    </section>
  );
};
