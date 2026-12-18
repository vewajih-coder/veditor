import React, {useState} from 'react';
import file from '../shared/platforms.json';
import {length, type Project} from './api';
import {Field, Note, Pills} from './ui';

type Values = Pick<Project, 'formats' | 'minutes' | 'vertical'>;
const SHORTEST = 0.25;
const LONGEST = file.longest;
const platform = (id?: string) => file.platforms.find((p) => p.id === id);

/** A number of minutes. Anything outside the limits stays in the field with a hint, and is not saved. */
const Minutes: React.FC<{label: string; value: number | null; set: (m: number | null) => void}> = ({label, value, set}) => {
  const [text, setText] = useState(String(value ?? ''));
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    if (Number(text) !== (value ?? 0)) setText(String(value ?? ''));
  }
  const ok = (n: number) => n >= SHORTEST && n <= LONGEST;
  const bad = text !== '' && !ok(Number(text));
  return (
    <Field label={label} hint={bad ? `Between ${SHORTEST} and ${LONGEST} minutes.` : undefined}>
      <input
        type="number" min={SHORTEST} max={LONGEST} step={SHORTEST} aria-invalid={bad} value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (!e.target.value) set(null);
          else if (ok(Number(e.target.value))) set(Number(e.target.value));
        }}
      />
    </Field>
  );
};

/** How long the video should be, for each shape it is made in. */
export const Lengths: React.FC<{p: Values; set: (change: Partial<Values>) => void}> = ({p, set}) => {
  const on = platform(p.vertical?.platform);
  const minutes = p.vertical?.minutes ?? null;
  const choose = (id: string, m: number | null) => set({vertical: {platform: id, minutes: m}});
  return (
    <>
      {p.formats.includes('16:9') && <Minutes label="Landscape length, in minutes" value={p.minutes} set={(m) => set({minutes: m})} />}
      {p.formats.includes('9:16') && <Pills label="Vertical video for" options={file.platforms} on={on ? [on.id] : []} toggle={(id) => choose(id, platform(id)!.presets[1])} />}
      {p.formats.includes('9:16') && on && (
        <>
          <Pills label="Vertical length" options={on.presets.map((m) => ({id: String(m), label: length(m)}))} on={[String(minutes)]} toggle={(m) => choose(on.id, Number(m))} />
          <Minutes label="Or your own, in minutes" value={minutes} set={(m) => choose(on.id, m)} />
          {on.limit !== null && minutes !== null && minutes > on.limit && <Note icon="warn">{on.warn}</Note>}
        </>
      )}
    </>
  );
};
