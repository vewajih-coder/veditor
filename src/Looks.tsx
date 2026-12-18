import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {GOOGLE_FONTS} from '../engine/src/fonts';
import {contrast, lookFromTheme, parseHex, parseHexList, themeFromLook, type ColorName, type Inspiration, type Look, type LookFont} from '../engine/src/look';
import type {Theme, TitleStyle} from '../engine/src/theme';
import {call, lookAbout, lookGroup, lookGroups, lookImage, lookName, lookOf, looks, originalLook, savedLook, withFontFiles} from './api';
import {useApp} from './App';
import {Button, Confirm, Dialog, Field, Icon, Note, Segments} from './ui';

const LookPlayer = lazy(() => import('../engine/src/LookPlayer'));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A look as a picture, moving while `play` is on. */
export const LookView: React.FC<{name?: string; theme?: Theme; title?: string; play: boolean}> = ({name = '', theme, title, play}) => {
  const still = theme ? undefined : lookImage(name);
  const picture = still && <img src={still} alt="" loading="lazy" />;
  const moving = play && !calm();
  const shown = useMemo(() => withFontFiles(theme ?? lookOf(name)), [theme, name, theme ?? lookOf(name)]);
  return (
    <span className="look-view" aria-hidden>
      {still && !moving ? picture : <Suspense fallback={picture}><LookPlayer theme={shown} title={title} play={moving} /></Suspense>}
    </span>
  );
};

const Card: React.FC<{name: string; on: boolean; choose: () => void; edit: () => void}> = ({name, on, choose, edit}) => {
  const [over, setOver] = useState(false);
  return (
    <li className={`look-card ${on ? 'on' : ''}`} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} onFocus={() => setOver(true)} onBlur={() => setOver(false)}>
      <button type="button" aria-pressed={on} title={lookAbout(name)} onClick={choose}>
        <LookView name={name} play={over || on} />
        <b>{lookName(name)}</b>
      </button>
      <button type="button" className="icon-btn" aria-label={`Edit ${lookName(name)}`} title="Edit" onClick={edit}><Icon name="pencil" size={16} /></button>
      {on && <i className="item-badge"><Icon name="check" size={12} /></i>}
    </li>
  );
};

/** Every look as a card that plays when you point at it. `ask` adds a card for choosing none. */
export const LookCards: React.FC<{value: string; set: (name: string) => void; ask?: string}> = ({value, set, ask}) => {
  const [editing, setEditing] = useState<{look: string; fresh: boolean}>();
  return (
    <div className="look-groups" role="group" aria-label="Look">
      {lookGroups.map((g, i) => {
        const names = looks().map((l) => l.name).filter((n) => lookGroup(n) === g);
        if (!names.length && i) return null;
        return (
          <section key={g}>
            <h3>{g}</h3>
            <ul className="look-cards">
              {i === 0 && ask && <li className={`look-card add ${value ? '' : 'on'}`}><button type="button" aria-pressed={!value} onClick={() => set('')}><span className="look-view"><Icon name="list" size={26} /></span><b>{ask}</b></button></li>}
              {names.map((n) => <Card key={n} name={n} on={n === value} choose={() => set(n)} edit={() => setEditing({look: n, fresh: false})} />)}
              {i === 0 && <li className="look-card add"><button type="button" onClick={() => setEditing({look: value || looks()[0].name, fresh: true})}><span className="look-view"><Icon name="plus" size={26} /></span><b>Add your own look</b></button></li>}
            </ul>
          </section>
        );
      })}
      {editing && <LookEditor {...editing} close={(saved) => (setEditing(undefined), saved && set(saved))} />}
    </div>
  );
};

const COLOURS: [ColorName, string][] = [['primary', 'Primary'], ['secondary', 'Secondary'], ['tertiary', 'Tertiary'], ['background', 'Background'], ['text', 'Text']];
const TITLES: [TitleStyle, string][] = [['tape', 'Paper tape'], ['bar', 'Colour bar'], ['underline', 'Underline'], ['plain', 'Plain'], ['frame', 'Frame']];
const FONT_USES: Record<number, [string, string][]> = {
  1: [['heading', 'Everything']],
  2: [['heading', 'Headings'], ['body', 'Everything else']],
  3: [['heading', 'Headings'], ['subheading', 'Sub-headings'], ['body', 'Body text']],
};
const fontOf = (l: Look, use: string) => (l.fonts as unknown as Record<string, LookFont | undefined>)[use];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const Restore: React.FC<{what: string; show: boolean; go: () => void}> = ({what, show, go}) =>
  show ? <button type="button" className="icon-btn" aria-label={`Restore ${what}`} title="Restore" onClick={go}><Icon name="refresh" size={16} /></button> : <span className="icon-gap" />;

const Colour: React.FC<{label: string; value: string; was: string; set: (hex: string) => void}> = ({label, value, was, set}) => {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="colour-row">
      <input type="color" aria-label={`Pick the ${label.toLowerCase()} colour`} value={value.toLowerCase()} onChange={(e) => set(e.target.value.toUpperCase())} />
      <label>
        <span>{label}</span>
        <input aria-label={`${label} hex code`} aria-invalid={!parseHex(text)} value={text} spellCheck={false} onBlur={() => setText(value)}
          onChange={(e) => {
            setText(e.target.value);
            const hex = parseHex(e.target.value);
            // A short code such as #F70 is also the start of a long one, so it counts when you leave the field.
            if (hex && e.target.value.trim().replace('#', '').length === 6) set(hex);
          }}
          onKeyDown={(e) => e.key === 'Enter' && parseHex(text) && set(parseHex(text)!)} />
      </label>
      <Restore what={label} show={value !== was} go={() => set(was)} />
    </div>
  );
};

const FontPick: React.FC<{label: string; font: LookFont; was?: LookFont; set: (f: LookFont) => void; installed: string[]}> = ({label, font, was, set, installed}) => {
  const {attempt} = useApp();
  const file = async () => {
    const path = await choose({title: 'Choose a font file', filters: [{name: 'Fonts', extensions: ['ttf', 'otf', 'woff', 'woff2']}]});
    const name = path && (await attempt(() => call.addFont(path)));
    if (name) set({family: name.replace(/\.[^.]+$/, ''), source: 'file', file: name});
  };
  const known = GOOGLE_FONTS.includes(font.family);
  const value = `${font.source === 'file' ? 'file' : known ? 'google' : 'installed'}:${font.family}`;
  return (
    <div className="font-row">
      <label>
        <span>{label}</span>
        <select value={value} onChange={(e) => {
          const [source, ...family] = e.target.value.split(':');
          if (source !== 'file') set({family: family.join(':'), source: source as 'google' | 'installed'});
        }}>
          {font.source === 'file' && <option value={value}>{font.family}, your file</option>}
          {font.source !== 'file' && !known && !installed.includes(font.family) && <option value={value}>{font.family}, not found on this PC</option>}
          <optgroup label="Ready to use">{GOOGLE_FONTS.map((f) => <option key={f} value={`google:${f}`}>{f}</option>)}</optgroup>
          <optgroup label="Installed in Windows">{installed.filter((f) => !GOOGLE_FONTS.includes(f)).map((f) => <option key={f} value={`installed:${f}`}>{f}</option>)}</optgroup>
        </select>
      </label>
      <Button look="quiet" icon="folder" onClick={() => void file()}>Font file</Button>
      <Restore what={`the font for ${label.toLowerCase()}`} show={!!was && was.family !== font.family} go={() => set(was!)} />
    </div>
  );
};

const isVideo = /\.(mp4|mov|mkv|webm)$/i;
const Inspirations: React.FC<{list: Inspiration[]; set: (l: Inspiration[]) => void}> = ({list, set}) => {
  const [link, setLink] = useState('');
  const add = (more: Inspiration[]) => set([...list, ...more.filter((m) => !list.some((l) => l.at === m.at))]);
  const files = async () => {
    const paths = await choose({title: 'Photos and videos you like', multiple: true, filters: [{name: 'Photos and videos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'mkv', 'webm']}]});
    if (paths) add(paths.map((at) => ({kind: isVideo.test(at) ? 'video' : 'image', at})));
  };
  const folder = async () => {
    const at = await choose({title: 'A folder with examples', directory: true});
    if (at) add([{kind: 'folder', at}]);
  };
  const good = /^https?:\/\/\S+\.\S+$/i.test(link.trim());
  const addLink = () => {
    add([{kind: 'link', at: link.trim()}]);
    setLink('');
  };
  return (
    <div className="field">
      <span className="field-label">Inspiration</span>
      <span className="hint">Examples of what you like, and why. They are kept with the look for planning its videos. Files stay where they are.</span>
      {list.map((x, i) => (
        <div key={x.at} className="idea">
          <Icon name={x.kind === 'folder' ? 'folder' : x.kind === 'link' ? 'research' : 'film'} size={16} />
          <span title={x.at}>{x.kind === 'link' ? x.at.replace(/^https?:\/\//, '') : x.at.split(/[\\/]/).pop()}</span>
          <input aria-label={`What you like about ${x.at}`} placeholder="What do you like about it?" value={x.note ?? ''} onChange={(e) => set(list.map((y, n) => (n === i ? {...y, note: e.target.value} : y)))} />
          <button type="button" className="icon-btn" aria-label="Remove this example" onClick={() => set(list.filter((_, n) => n !== i))}><Icon name="trash" size={16} /></button>
        </div>
      ))}
      <div className="idea-add">
        <Button icon="film" onClick={() => void files()}>Photos or videos</Button>
        <Button icon="folder" onClick={() => void folder()}>Folder</Button>
        <input aria-label="Paste a link" placeholder="Paste a link" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && good && addLink()} />
        <Button disabled={!good} onClick={addLink}>Add link</Button>
      </div>
    </div>
  );
};

/** Change a look, or make one. `fresh` starts a new one from the colours of `look`. */
export const LookEditor: React.FC<{look: string; fresh: boolean; close: (saved?: string) => void}> = ({look: id, fresh, close}) => {
  const {attempt, say, reloadLibrary} = useApp();
  const builtIn = originalLook(id);
  const [start] = useState((): Look => {
    const was = savedLook(id);
    const {theme: _, ...look} = {theme: undefined, ...(was ?? lookFromTheme(builtIn ?? looks()[0], id, lookName(id)))};
    return fresh ? {...look, id: '', name: '', inspiration: []} : look;
  });
  // What Restore goes back to: the original of a built-in look, or your own look as it was when this window opened.
  const [original] = useState(() => (builtIn && !fresh ? lookFromTheme(builtIn, id, lookName(id)) : start));
  const [look, setLook] = useState(start);
  const [several, setSeveral] = useState('');
  const [installed, setInstalled] = useState<string[]>([]);
  const [asking, setAsking] = useState<'restore' | 'leave'>();
  const [busy, setBusy] = useState(false);
  useEffect(() => void attempt(call.installedFonts).then((f) => f && setInstalled(f)), []);

  const set = (change: Partial<Look>) => setLook((l) => ({...l, ...change}));
  const base = originalLook(look.base) ?? looks()[0];
  const theme = useMemo(() => themeFromLook(look, base), [look, base]);
  const readable = contrast(look.colors.text, look.colors.background);
  const edited = !same(look, start);
  const changed = !fresh && !!builtIn && (!!savedLook(id) || !same(look, original));

  const fontCount = (n: number) => {
    const heading = fontOf(look, 'heading')!;
    const body = fontOf(look, 'body') ?? heading;
    const subheading = fontOf(look, 'subheading') ?? body;
    set({fonts: n === 1 ? {count: 1, heading} : n === 2 ? {count: 2, heading, body} : {count: 3, heading, subheading, body}});
  };
  const paste = (text: string) => {
    setSeveral(text);
    const found = parseHexList(text);
    if (found.length) set({colors: {...look.colors, ...Object.fromEntries(COLOURS.slice(0, found.length).map(([k], i) => [k, found[i]]))}});
  };
  const save = async (own: boolean) => {
    setBusy(true);
    const saved = await attempt(() => call.saveLook({...look, id: own ? '' : look.id, theme}));
    if (!saved) return setBusy(false);
    await reloadLibrary();
    say(`${look.name.trim()} is saved.`);
    close(saved);
  };
  const restoreAll = async () => {
    if (savedLook(id)) {
      const gone = await attempt(() => call.recycleLook(id).then(() => true));
      if (!gone) return;
      await reloadLibrary();
    }
    say('The original look is back.');
    close();
  };
  const leave = () => (edited ? setAsking('leave') : close());
  const sameName = look.name.trim().toLowerCase() === start.name.toLowerCase();
  return (
    <Dialog title={fresh ? 'Your own look' : `Edit ${start.name}`} close={leave} size="huge">
      <div className="look-editor">
        <div className="look-fields">
          <Field label="Name"><input autoFocus={fresh} value={look.name} maxLength={60} placeholder="Name this look" onChange={(e) => set({name: e.target.value})} /></Field>
          <div className="field" role="group" aria-label="Colours">
            <span className="field-label">Colours</span>
            <input aria-label="Paste several hex codes" placeholder="Paste hex codes, primary first: #FF7A00 #F7F3ED" value={several} onChange={(e) => paste(e.target.value)} />
            {COLOURS.map(([k, label]) => <Colour key={k} label={label} value={look.colors[k]} was={original.colors[k]} set={(hex) => set({colors: {...look.colors, [k]: hex}})} />)}
            {readable < 4.5 && <Note icon="warn">The text is hard to read on this background: {readable.toFixed(1)} to 1. Aim for 4.5 or more.</Note>}
          </div>
          <div className="field" role="group" aria-label="Fonts">
            <span className="field-label">Fonts</span>
            <div><Segments label="How many fonts" options={['1', '2', '3']} on={String(look.fonts.count)} set={(n) => fontCount(Number(n))} /></div>
            {FONT_USES[look.fonts.count].map(([use, label]) => (
              <FontPick key={use} label={label} font={fontOf(look, use)!} was={fontOf(original, use)} installed={installed} set={(f) => set({fonts: {...look.fonts, [use]: f} as Look['fonts']})} />
            ))}
          </div>
          <div className="two">
            <Field label="Titles"><select value={look.titleStyle ?? base.titleStyle} onChange={(e) => set({titleStyle: e.target.value as TitleStyle})}>{TITLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Moves like"><select value={look.base} onChange={(e) => set({base: e.target.value})}>{looks().map((l) => l.name).filter(originalLook).map((n) => <option key={n} value={n}>{lookName(n)}</option>)}</select></Field>
          </div>
          <Inspirations list={look.inspiration} set={(inspiration) => set({inspiration})} />
        </div>
        <div className="look-live">
          <LookView theme={theme} title={look.name.trim() || 'Your own look'} play />
          <p className="hint">This is how titles and numbers will look and move.</p>
        </div>
      </div>
      <div className="actions">
        {changed && <Button look="quiet" icon="refresh" className="first" onClick={() => setAsking('restore')}>Restore the original</Button>}
        <Button look="quiet" onClick={leave}>Cancel</Button>
        {!fresh && <Button disabled={busy || !look.name.trim() || sameName} title={sameName ? 'Give it a new name first' : undefined} onClick={() => void save(true)}>Save as my own look</Button>}
        <Button look="main" disabled={busy || !look.name.trim() || (!fresh && !edited)} onClick={() => void save(fresh)}>{fresh ? 'Save look' : 'Save changes'}</Button>
      </div>
      {asking === 'restore' && <Confirm title="Restore the original?" text="Your changes to this look go to the Recycle Bin. Looks you saved as your own stay." yes="Restore" no="Keep my changes" onYes={() => void restoreAll()} close={() => setAsking(undefined)} />}
      {asking === 'leave' && <Confirm title="Leave without saving?" text="Your changes to this look are not saved yet." yes="Leave" no="Keep editing" onYes={() => close()} close={() => setAsking(undefined)} />}
    </Dialog>
  );
};
