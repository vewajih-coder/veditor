import {open as choose} from '@tauri-apps/plugin-dialog';
import React, {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {GOOGLE_FONTS} from '../engine/src/fonts';
import {contrast, defaultSubtitles, LIST_STYLES, lookFromTheme, parseHex, parseHexList, themeFromLook, type ColorName, type Inspiration, type ListStyle, type Look, type LookFont, type SavedLook, type SubtitleStyle} from '../engine/src/look';
import {proposed} from '../engine/src/proposal';
import {cleanParts, PARTS, styles, type PartName, type StyleParts} from '../engine/src/styles';
import type {Theme, TitleStyle} from '../engine/src/theme';
import {call, dressedLook, kindOf, lookAbout, lookGroups, lookImage, lookName, lookOf, namesOf, originalLook, savedLook, styleOf, withFontFile, withFontFiles, type Kind} from './api';
import {useApp} from './App';
import {useAi} from './Providers';
import {SubtitleFields} from './Subtitles';
import {Bar, Button, Confirm, Dialog, Field, Icon, Note, Row, Segments, Switch} from './ui';

const LookPlayer = lazy(() => import('../engine/src/LookPlayer'));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A style or a set of colours and fonts as a picture, moving while `play` is on. */
export const LookView: React.FC<{name?: string; palette?: string; theme?: Theme; title?: string; play: boolean; tall?: boolean; subtitles?: SubtitleStyle | null}> = ({name = '', palette, theme, title, play, tall, subtitles}) => {
  const still = !theme && !palette && !tall && !subtitles ? lookImage(name) : undefined;
  const picture = still && <img src={still} alt="" loading="lazy" />;
  const moving = play && !calm();
  // Colours on their own are shown on the plainest style.
  const own = theme ?? (name && kindOf(name) === 'set' ? dressedLook('clean', name) : dressedLook(name, palette));
  const shown = useMemo(() => withFontFiles(own), [JSON.stringify(own)]);
  const words = useMemo(() => subtitles && withFontFile(subtitles), [subtitles]);
  return (
    <span className={`look-view ${tall ? 'tall' : ''}`} aria-hidden>
      {still && !moving ? picture : <Suspense fallback={picture}><LookPlayer theme={shown} title={title} tall={tall} subtitles={words} play={moving} /></Suspense>}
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

export const tagsOf = (name: string) => styleOf(name)?.tags ?? [];
const counted = new Map<string, number>();
for (const t of Object.values(styles).flatMap((s) => s.tags)) counted.set(t, (counted.get(t) ?? 0) + 1);
const TAGS = [...counted].filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);

/** Finding one among many: by name, by what it is like, or by tag. */
export const useFilter = (kind: Kind) => {
  const [text, setText] = useState('');
  const [tag, setTag] = useState('');
  const find = text.trim().toLowerCase();
  const fits = (n: string) => (!tag || tagsOf(n).includes(tag)) && (!find || `${lookName(n)} ${lookAbout(n)} ${tagsOf(n).join(' ')}`.toLowerCase().includes(find));
  const bar = (
    <div className="filter">
      <input type="search" aria-label={kind === 'style' ? 'Find a style' : 'Find a set'} placeholder={kind === 'style' ? 'Find a style: paper, space, hand drawn' : 'Find a set'} value={text} onChange={(e) => setText(e.target.value)} />
      {kind === 'style' && (
        <div className="tags" role="group" aria-label="Kinds of style">
          {TAGS.map((t) => <button key={t} type="button" aria-pressed={t === tag} className={`tag ${t === tag ? 'on' : ''}`} onClick={() => setTag(t === tag ? '' : t)}>{t}</button>)}
        </div>
      )}
    </div>
  );
  return {fits, bar};
};

/** Every style, or every set of colours and fonts, as a card that plays when you point at it. `ask` adds a card for choosing none. */
export const LookCards: React.FC<{kind?: Kind; value: string; set: (name: string) => void; ask?: string}> = ({kind = 'style', value, set, ask}) => {
  const [editing, setEditing] = useState<{look: string; fresh: boolean}>();
  const {fits, bar} = useFilter(kind);
  return (
    <div className="look-groups" role="group" aria-label={kind === 'style' ? 'Style' : 'Colours and fonts'}>
      {bar}
      {lookGroups(kind).map(([g, names], i) => {
        const shown = names.filter(fits);
        if (!shown.length && i) return null;
        return (
          <section key={g}>
            <h3>{g}</h3>
            <ul className={`look-cards ${kind === 'set' ? 'compact' : ''}`}>
              {i === 0 && ask && <li className={`look-card add ${value ? '' : 'on'}`}><button type="button" aria-pressed={!value} onClick={() => set('')}><span className="look-view"><Icon name={kind === 'style' ? 'list' : 'palette'} size={26} /></span><b>{ask}</b></button></li>}
              {shown.map((n) => <Card key={n} name={n} on={n === value} choose={() => set(n)} edit={() => setEditing({look: n, fresh: false})} />)}
              {i === 0 && <li className="look-card add"><button type="button" onClick={() => setEditing({look: value || namesOf(kind)[0], fresh: true})}><span className="look-view"><Icon name="plus" size={26} /></span><b>{kind === 'style' ? 'Make your own style' : 'Add your own set'}</b></button></li>}
            </ul>
          </section>
        );
      })}
      {editing && <LookEditor {...editing} kind={kind} close={(saved) => (setEditing(undefined), saved && set(saved))} />}
    </div>
  );
};

const COLOURS: [ColorName, string][] = [['primary', 'Primary'], ['secondary', 'Secondary'], ['tertiary', 'Tertiary'], ['background', 'Background'], ['text', 'Text']];
const FONT_USES: Record<number, [string, string][]> = {
  1: [['heading', 'Everything']],
  2: [['heading', 'Headings'], ['body', 'Everything else']],
  3: [['heading', 'Headings'], ['subheading', 'Sub-headings'], ['body', 'Body text']],
};
const fontOf = (l: Look, use: string) => (l.fonts as unknown as Record<string, LookFont | undefined>)[use];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const Restore: React.FC<{what: string; show: boolean; go: () => void}> = ({what, show, go}) =>
  show ? <button type="button" className="icon-btn" aria-label={`Restore ${what}`} title="Restore" onClick={go}><Icon name="refresh" size={16} /></button> : <span className="icon-gap" />;

export const Colour: React.FC<{label: string; value: string; was: string; set: (hex: string) => void}> = ({label, value, was, set}) => {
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

export const FontPick: React.FC<{label: string; font: LookFont; was?: LookFont; set: (f: LookFont) => void; installed: string[]}> = ({label, font, was, set, installed}) => {
  const {attempt, found} = useApp();
  const file = async () => {
    const path = await choose({title: 'Choose a font file', defaultPath: found.settings.fontsDir || undefined, filters: [{name: 'Fonts', extensions: ['ttf', 'otf', 'woff', 'woff2']}]});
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
export const Examples: React.FC<{list: Inspiration[]; set: (l: Inspiration[]) => void}> = ({list, set}) => {
  const {found} = useApp();
  const defaultPath = found.settings.mediaDir || undefined;
  const [link, setLink] = useState('');
  const add = (more: Inspiration[]) => set([...list, ...more.filter((m) => !list.some((l) => l.at === m.at))]);
  const files = async () => {
    const paths = await choose({title: 'Photos and videos you like', defaultPath, multiple: true, filters: [{name: 'Photos and videos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'mkv', 'webm']}]});
    if (paths) add(paths.map((at) => ({kind: isVideo.test(at) ? 'video' : 'image', at})));
  };
  const folder = async () => {
    const at = await choose({title: 'A folder with examples', defaultPath, directory: true});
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
      <span className="hint">Examples of what you like, and why. They are kept with the style, and read when it is changed for you and when its videos are planned. Files stay where they are.</span>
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

const TITLES: [TitleStyle, string][] = [['tape', 'Paper tape'], ['bar', 'Colour bar'], ['underline', 'Underline'], ['plain', 'Plain'], ['frame', 'Frame']];

/** Say it in words: the AI changes the parts, colours and fonts. Nothing is saved until he does that. */
const AskAi: React.FC<{look: Look; take: (l: Look, said: string) => void}> = ({look, take}) => {
  const {attempt, jobs} = useApp();
  const {name, ready} = useAi();
  const [text, setText] = useState('');
  const [id, setId] = useState<number>();
  const job = jobs.find((j) => j.id === id);
  const busy = !!id && !job?.finished;
  useEffect(() => {
    if (job?.status !== 'done') return;
    void attempt(() => call.lookAnswer(job.id)).then((a) => {
      if (a) {
        const got = proposed(look, a, GOOGLE_FONTS);
        take(got.look, got.said || 'Done. Have a look at the preview.');
        setText('');
      }
      setId(undefined);
    });
  }, [job?.status]);
  return (
    <div className="field">
      <span className="field-label">Or say what you want</span>
      <textarea rows={2} aria-label="What you want" disabled={busy} value={text} placeholder="Like a school notebook, with doodles that draw themselves and softer colours" onChange={(e) => setText(e.target.value)} />
      {busy
        ? <span className="engine-load"><Bar value={job?.progress ?? 0} label="Designing" /><span className="hint">{job?.stage || 'Getting ready'}</span></span>
        : <div><Button icon="spark" disabled={!text.trim() || !ready} onClick={() => void attempt(() => call.askLook(look, GOOGLE_FONTS, text)).then((j) => j && setId(j.id))}>Change it with {name}</Button></div>}
      {job?.status === 'failed' && <Note icon="warn">{job.error}</Note>}
      {!ready && <span className="hint">Connect an AI in Settings first.</span>}
    </div>
  );
};

/** Change a style or a set, or make one. `fresh` starts a new one from `look`. */
export const LookEditor: React.FC<{look: string; fresh: boolean; kind: Kind; close: (saved?: string) => void}> = ({look: id, fresh, kind, close}) => {
  const {attempt, say, reloadLibrary} = useApp();
  const builtIn = originalLook(id);
  const [start] = useState((): Look => {
    const was = savedLook(id);
    const {theme: _, ...look} = {theme: undefined, ...(was ?? lookFromTheme(builtIn ?? lookOf('clean'), id, lookName(id)))};
    const full: Look = {...look, kind};
    return fresh ? {...full, id: '', name: '', about: undefined, inspiration: []} : full;
  });
  // What Restore goes back to: the original of a built-in one, or his own as it was when this window opened.
  const [original] = useState((): Look => (builtIn && !fresh ? {...lookFromTheme(builtIn, id, lookName(id)), kind} : start));
  const [look, setLook] = useState(start);
  const [tab, setTab] = useState(kind === 'style' ? 'Animation' : 'Colours');
  const [several, setSeveral] = useState('');
  const [installed, setInstalled] = useState<string[]>([]);
  const [versions, setVersions] = useState<{at: number; look: SavedLook}[]>([]);
  const [asking, setAsking] = useState<'restore' | 'leave'>();
  const [busy, setBusy] = useState(false);
  const [tall, setTall] = useState(false);
  const [said, setSaid] = useState('');
  useEffect(() => void attempt(call.installedFonts).then((f) => f && setInstalled(f)), []);
  useEffect(() => {
    if (savedLook(id) && !fresh) void attempt(() => call.lookVersions(id)).then((v) => v && setVersions(v));
  }, []);

  const set = (change: Partial<Look>) => setLook((l) => ({...l, ...change}));
  const base = originalLook(look.base) ?? lookOf('clean');
  const theme = useMemo(() => themeFromLook(look, base), [look, base]);
  const parts: StyleParts = look.parts ?? base.parts ?? cleanParts;
  const was: StyleParts = original.parts ?? base.parts ?? cleanParts;
  const shown = useMemo(() => (kind === 'set' ? {...lookOf('clean'), colors: theme.colors, fonts: theme.fonts, fontFiles: theme.fontFiles, titleStyle: theme.titleStyle} : theme), [theme, kind]);
  const readable = contrast(look.colors.text, look.colors.background);
  const edited = !same(look, start);
  const changed = !fresh && !!builtIn && (!!savedLook(id) || !same(look, original));
  const word = kind === 'style' ? 'style' : 'set';

  const setPart = (k: PartName, v: string) => set({parts: {...parts, [k]: v} as StyleParts});
  const startFrom = (id: string) => set({...lookFromTheme(originalLook(id)!, '', look.name), kind, id: '', name: look.name, inspiration: look.inspiration});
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
      if (!(await attempt(() => call.recycleLook(id).then(() => true)))) return;
      await reloadLibrary();
    }
    say('The original is back.');
    close();
  };
  const goBack = (at: string) => {
    const v = versions.find((x) => String(x.at) === at);
    if (!v) return;
    const {theme: _, ...old} = v.look;
    setLook({...old, kind, id: look.id});
    setSaid('This is the earlier version. Save to keep it.');
  };
  const leave = () => (edited ? setAsking('leave') : close());
  const sameName = look.name.trim().toLowerCase() === start.name.toLowerCase();
  return (
    <Dialog title={fresh ? (kind === 'style' ? 'Your own style' : 'Your own colours and fonts') : `Edit ${start.name}`} close={leave} size="huge">
      <div className="look-editor">
        <div className="look-fields">
          <Field label="Name"><input autoFocus={fresh} value={look.name} maxLength={60} placeholder={`Name this ${word}`} onChange={(e) => set({name: e.target.value})} /></Field>
          <div><Segments label="What to change" options={kind === 'style' ? ['Animation', 'Colours', 'Fonts', 'Subtitles', 'Examples'] : ['Colours', 'Fonts']} on={tab} set={setTab} /></div>
          {tab === 'Animation' && (
            <>
              {fresh && <Field label="Start from"><select value={look.base} onChange={(e) => startFrom(e.target.value)}>{Object.values(styles).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>}
              <div className="parts">
                {(Object.keys(PARTS) as PartName[]).map((k) => (
                  <div key={k} className="part">
                    <label>
                      <span>{PARTS[k].label}</span>
                      <select value={parts[k]} onChange={(e) => setPart(k, e.target.value)}>{Object.entries(PARTS[k].options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                    </label>
                    <Restore what={PARTS[k].label.toLowerCase()} show={parts[k] !== was[k]} go={() => setPart(k, was[k])} />
                  </div>
                ))}
                {parts.title === 'own' && (
                  <div className="part">
                    <label><span>Around the title</span><select value={look.titleStyle ?? base.titleStyle} onChange={(e) => set({titleStyle: e.target.value as TitleStyle})}>{TITLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                    <span className="icon-gap" />
                  </div>
                )}
                <div className="part">
                  <label><span>List points</span><select value={look.listStyle ?? base.listStyle ?? 'numbers'} onChange={(e) => set({listStyle: e.target.value as ListStyle})}>{Object.entries(LIST_STYLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                  <span className="icon-gap" />
                </div>
              </div>
              <AskAi look={look} take={(l, s) => (setLook(l), setSaid(s))} />
            </>
          )}
          {tab === 'Colours' && (
            <div className="field" role="group" aria-label="Colours">
              <input aria-label="Paste several hex codes" placeholder="Paste hex codes, primary first: #FF7A00 #F7F3ED" value={several} onChange={(e) => paste(e.target.value)} />
              {COLOURS.map(([k, label]) => <Colour key={k} label={label} value={look.colors[k]} was={original.colors[k]} set={(hex) => set({colors: {...look.colors, [k]: hex}})} />)}
              {readable < 4.5 && <Note icon="warn">The text is hard to read on this background: {readable.toFixed(1)} to 1. Aim for 4.5 or more.</Note>}
            </div>
          )}
          {tab === 'Fonts' && (
            <div className="field" role="group" aria-label="Fonts">
              <div><Segments label="How many fonts" options={['1', '2', '3']} on={String(look.fonts.count)} set={(n) => fontCount(Number(n))} /></div>
              {FONT_USES[look.fonts.count].map(([use, label]) => (
                <FontPick key={use} label={label} font={fontOf(look, use)!} was={fontOf(original, use)} installed={installed} set={(f) => set({fonts: {...look.fonts, [use]: f} as Look['fonts']})} />
              ))}
            </div>
          )}
          {tab === 'Subtitles' && (
            <>
              <Row label="Subtitles of its own" help="Used by every video in this style that does not choose its own."><Switch label="Subtitles of its own" on={!!look.subtitles} set={(on) => set({subtitles: on ? defaultSubtitles(theme) : undefined})} /></Row>
              {look.subtitles && <SubtitleFields value={look.subtitles} set={(subtitles) => set({subtitles})} installed={installed} />}
            </>
          )}
          {tab === 'Examples' && <Examples list={look.inspiration} set={(inspiration) => set({inspiration})} />}
        </div>
        <div className="look-live">
          <LookView theme={shown} title={look.name.trim() || 'Your own style'} tall={tall} subtitles={tab === 'Subtitles' ? look.subtitles : null} play />
          <div className="toolbar"><Segments label="Shape" options={['16:9', '9:16']} on={tall ? '9:16' : '16:9'} set={(s) => setTall(s === '9:16')} /></div>
          {said ? <Note icon="spark">{said}</Note> : <p className="hint">A title, a list, a comparison and a sentence, as they will be drawn.</p>}
          {versions.length > 0 && (
            <Field label="Earlier versions">
              <select value="" onChange={(e) => goBack(e.target.value)}>
                <option value="">Go back to one</option>
                {versions.map((v) => <option key={v.at} value={v.at}>{v.look.name}, until {new Date(v.at).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}</option>)}
              </select>
            </Field>
          )}
        </div>
      </div>
      <div className="actions">
        {changed && <Button look="quiet" icon="refresh" className="first" onClick={() => setAsking('restore')}>Restore the original</Button>}
        <Button look="quiet" onClick={leave}>Cancel</Button>
        {!fresh && <Button disabled={busy || !look.name.trim() || sameName} title={sameName ? 'Give it a new name first' : undefined} onClick={() => void save(true)}>Save as my own</Button>}
        <Button look="main" disabled={busy || !look.name.trim() || (!fresh && !edited)} onClick={() => void save(fresh)}>{fresh ? `Save ${word}` : 'Save changes'}</Button>
      </div>
      {asking === 'restore' && <Confirm title="Restore the original?" text={`Your changes to this ${word} go to the Recycle Bin. The ones you saved as your own stay.`} yes="Restore" no="Keep my changes" onYes={() => void restoreAll()} close={() => setAsking(undefined)} />}
      {asking === 'leave' && <Confirm title="Leave without saving?" text={`Your changes to this ${word} are not saved yet.`} yes="Leave" no="Keep editing" onYes={() => close()} close={() => setAsking(undefined)} />}
    </Dialog>
  );
};
