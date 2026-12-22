// The Titles tab of the storyboard: one look and one way in for every title of the video, and each title on its own.
import React, {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {
  TITLE_ANIMS, TITLE_COLOURS, TITLE_FONTS, TITLE_LOOKS, TITLE_SIZES, TITLE_SPOTS, LEAST, cleanTitle, titleProps,
  type MyTitleStyle, type TitleEdit, type TitleLook, type TitleSet,
} from '../engine/src/story/titleset';
import {call, dressedLook, splitLook, withFontFiles, type Project} from './api';
import {useApp} from './App';
import {clock, type Scene} from './story';
import {Button, Dialog, Field} from './ui';

const TitlePlayer = lazy(() => import('../engine/src/TitlePlayer'));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOOKS = Object.keys(TITLE_LOOKS) as TitleLook[];

/** A title drawn live in the project's style. Moves while `play` is on, unless he asked for less motion. */
const Preview: React.FC<{theme: ReturnType<typeof withFontFiles>; props: Record<string, any>; tall: boolean; play: boolean; seconds?: number}> = ({theme, props, tall, play, seconds}) => (
  <span className={`title-view ${tall ? 'tall' : ''}`} aria-hidden>
    <Suspense fallback={null}><TitlePlayer theme={theme} props={props} tall={tall} play={play && !calm()} seconds={seconds} /></Suspense>
  </span>
);

const LookCard: React.FC<{look: TitleLook; on: boolean; theme: any; props: Record<string, any>; tall: boolean; choose: () => void}> = ({look, on, theme, props, tall, choose}) => {
  const [over, setOver] = useState(false);
  return (
    <li className={`look-card title-card ${on ? 'on' : ''}`} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}>
      <button type="button" aria-pressed={on} onClick={choose} onFocus={() => setOver(true)} onBlur={() => setOver(false)}>
        <Preview theme={theme} props={props} tall={tall} play={over} />
        <b>{TITLE_LOOKS[look]}</b>
      </button>
    </li>
  );
};

/** Plain choices in a row. The chosen one is outlined, so the page keeps one orange action. */
const Chips = <K extends string>({label, all, on, set, none}: {label: string; all: Record<K, string>; on?: K; set: (k?: K) => void; none?: string}) => (
  <div className="chips" role="group" aria-label={label}>
    {none && <button type="button" aria-pressed={!on} className={!on ? 'on' : ''} onClick={() => set(undefined)}>{none}</button>}
    {(Object.keys(all) as K[]).map((k) => <button key={k} type="button" aria-pressed={on === k} className={on === k ? 'on' : ''} onClick={() => set(k)}>{all[k]}</button>)}
  </div>
);

const Pick = <K extends string>({label, all, value, set, none = 'As chosen above', disabled}: {label: string; all: Record<K, string>; value?: K; set: (k?: K) => void; none?: string; disabled?: boolean}) => (
  <Field label={label}>
    <select value={value ?? ''} disabled={disabled} onChange={(e) => set((e.target.value || undefined) as K | undefined)}>
      <option value="">{none}</option>
      {(Object.keys(all) as K[]).map((k) => <option key={k} value={k}>{all[k]}</option>)}
    </select>
  </Field>
);

const seconds = (v: string) => (v.trim() === '' ? undefined : Math.max(0, Math.round(Number(v) * 10) / 10));

/** One title of the storyboard and what he changed on it. */
const TitleRow: React.FC<{s: Scene; n: number; set: TitleSet; edit: TitleEdit; change: (e: TitleEdit) => void; theme: any; tall: boolean; locked: boolean}> = ({s, n, set, edit, change, theme, tall, locked}) => {
  const [open, setOpen] = useState(false);
  const props = useMemo(() => titleProps(s.props, set, edit), [s.props, set, edit]);
  const start = edit.start ?? s.start, end = edit.end ?? s.end;
  const put = (c: Partial<TitleEdit>) => {
    const next: TitleEdit = {...edit, ...c};
    for (const k of Object.keys(next) as (keyof TitleEdit)[]) if (next[k] === undefined) delete next[k];
    change(next);
  };
  const short = end - start < LEAST;
  return (
    <li className={`title-row ${open ? 'open' : ''}`}>
      <button type="button" className="title-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="hint">{n}. {clock(start)} to {clock(end)}</span>
        <b>{props.text.replace(/\n/g, ' / ')}</b>
        {Object.keys(edit).length > 0 && <span className="hint">Changed</span>}
      </button>
      {open && (
        <div className="title-edit">
          <Preview theme={theme} props={props} tall={tall} play seconds={Math.max(LEAST, Math.min(5, end - start))} />
          <div className="title-fields">
            <Field label="Text" hint="Press Enter for a new line. A full stop at the end is left out.">
              <textarea rows={2} disabled={locked} value={edit.text ?? s.props.text ?? ''} onChange={(e) => put({text: e.target.value})} onBlur={(e) => put({text: cleanTitle(e.target.value) === cleanTitle(String(s.props.text ?? '')) ? undefined : e.target.value})} />
            </Field>
            <div className="two">
              <Field label="Highlight word"><input type="text" disabled={locked} value={edit.accent ?? s.props.accent ?? ''} onChange={(e) => put({accent: e.target.value})} /></Field>
              <Pick label="Colour" all={TITLE_COLOURS} value={edit.colour} set={(colour) => put({colour})} none="The style's own" disabled={locked} />
            </div>
            <div className="two">
              <Pick label="Size" all={TITLE_SIZES} value={edit.size} set={(size) => put({size})} none="Medium" disabled={locked} />
              <Pick label="Position" all={TITLE_SPOTS} value={tall ? undefined : edit.spot} set={(spot) => put({spot})} none="Centre" disabled={locked || tall} />
            </div>
            {tall && <p className="hint">In 9:16 titles stay centred in the safe zone.</p>}
            <details className="more">
              <summary>Font, timing and look</summary>
              <div className="two">
                <Pick label="Font" all={TITLE_FONTS} value={edit.font} set={(font) => put({font})} none="Title font" disabled={locked} />
                <Pick label="Look" all={TITLE_LOOKS} value={edit.look} set={(look) => put({look})} disabled={locked} />
              </div>
              <div className="two">
                <Pick label="Animation" all={TITLE_ANIMS} value={edit.anim} set={(anim) => put({anim})} disabled={locked} />
                <div className="two">
                  <Field label="Starts at (s)"><input type="number" min={0} step={0.1} disabled={locked} value={start} onChange={(e) => put({start: seconds(e.target.value)})} /></Field>
                  <Field label="Ends at (s)"><input type="number" min={0} step={0.1} disabled={locked} value={end} onChange={(e) => put({end: seconds(e.target.value)})} /></Field>
                </div>
              </div>
              {short && <p className="hint">A title stays at least {LEAST} second. It will end a little later.</p>}
              <p className="hint">A title that would cover another waits until that one has gone.</p>
            </details>
            {Object.keys(edit).length > 0 && <div><Button look="quiet" icon="refresh" disabled={locked} onClick={() => change({})}>Back to the storyboard's</Button></div>}
          </div>
        </div>
      )}
    </li>
  );
};

/** Asks for a name and keeps the chosen look and animation as one of his own title styles. */
const SaveStyle: React.FC<{set: TitleSet; close: () => void; saved: (s: MyTitleStyle) => void}> = ({set, close, saved}) => {
  const {attempt, say} = useApp();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const style = {name: name.trim(), look: set.look ?? 'style', anim: set.anim ?? 'rise'};
    const id = await attempt(() => call.saveTitleStyle(style));
    setBusy(false);
    if (!id) return;
    saved({id, ...style});
    say(`${style.name} is in your title styles.`);
    close();
  };
  return (
    <Dialog title="Save as my title style" close={() => !busy && close()}>
      <Field label="Name"><input type="text" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && void go()} /></Field>
      <p className="hint">Kept beside your styles, for every project.</p>
      <div className="actions">
        <Button look="quiet" disabled={busy} onClick={close}>Cancel</Button>
        <Button look="main" disabled={busy || !name.trim()} onClick={() => void go()}>{busy ? 'Saving' : 'Save'}</Button>
      </div>
    </Dialog>
  );
};

export const Titles: React.FC<{p: Project; set: (c: Partial<Project>) => void; scenes: Scene[]; tall: boolean; locked: boolean}> = ({p, set: setProject, scenes, tall, locked}) => {
  const {attempt} = useApp();
  const chosen: TitleSet = p.titles ?? {};
  const [mine, setMine] = useState<MyTitleStyle[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => void attempt(call.titleStyles).then((x) => x && setMine(x)), []);
  const theme = useMemo(() => {
    const {look, palette} = splitLook(p);
    return withFontFiles(dressedLook(look || 'clean', palette));
  }, [p.look, p.palette]);
  const titles = scenes.filter((s) => s.type === 'title');
  const sample = titles[0]?.props ?? {text: 'One idea at a time', accent: 'idea'};
  const put = (c: Partial<TitleSet>) => setProject({titles: {...chosen, ...c}});
  const putEach = (id: string, e: TitleEdit) => {
    const each = {...(chosen.each ?? {})};
    if (Object.keys(e).length) each[id] = e;
    else delete each[id];
    put({each});
  };
  const looks = useMemo(() => LOOKS.map((look) => ({look, props: titleProps(sample, {look, anim: chosen.anim})})), [JSON.stringify(sample), chosen.anim]);

  return (
    <div className="titles-tab">
      <section>
        <header className="titles-head"><h3>Look</h3><span className="hint">Every title of the video. Point at one to see it move.</span></header>
        <ul className="look-cards title-cards">
          {looks.map(({look, props}) => <LookCard key={look} look={look} on={(chosen.look ?? 'style') === look} theme={theme} props={props} tall={tall} choose={() => !locked && put({look: look === 'style' ? undefined : look})} />)}
        </ul>
      </section>
      <section>
        <header className="titles-head"><h3>Animation</h3><span className="hint">How they come in. They always leave smoothly.</span></header>
        <Chips label="Animation" all={TITLE_ANIMS} on={chosen.anim} none="As the style moves" set={(anim) => !locked && put({anim})} />
      </section>
      <section>
        <header className="titles-head"><h3>My title styles</h3></header>
        <div className="chips" role="group" aria-label="My title styles">
          {mine.map((m) => <button key={m.id} type="button" disabled={locked} aria-pressed={chosen.look === m.look && chosen.anim === m.anim} className={(chosen.look ?? 'style') === m.look && chosen.anim === m.anim ? 'on' : ''} title={`${TITLE_LOOKS[m.look] ?? m.look}, ${TITLE_ANIMS[m.anim] ?? m.anim}`} onClick={() => put({look: m.look === 'style' ? undefined : m.look, anim: m.anim})}>{m.name}</button>)}
          <Button look="quiet" icon="plus" disabled={locked || (!chosen.look && !chosen.anim)} onClick={() => setSaving(true)}>Save as my title style</Button>
        </div>
        {!mine.length && <p className="hint">Choose a look and an animation, then keep them here for other videos.</p>}
      </section>
      <section>
        <header className="titles-head"><h3>Titles in this video</h3><span className="hint">{titles.length ? `${titles.length} on the Titles track` : 'This storyboard has no titles.'}</span></header>
        <ul className="title-rows">
          {titles.map((s, i) => <TitleRow key={s.id} s={s} n={i + 1} set={chosen} edit={chosen.each?.[s.id] ?? {}} change={(e) => putEach(s.id, e)} theme={theme} tall={tall} locked={locked} />)}
        </ul>
      </section>
      {saving && <SaveStyle set={chosen} close={() => setSaving(false)} saved={(s) => setMine([...mine.filter((m) => m.id !== s.id), s])} />}
    </div>
  );
};
