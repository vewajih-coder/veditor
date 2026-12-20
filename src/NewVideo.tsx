import React, {useState} from 'react';
import {call, formats, modes, toggled, type Project} from './api';
import {useApp} from './App';
import {Lengths} from './Lengths';
import {useUrdu} from './Engines';
import {Button, Dialog, Field, Pills, Segments} from './ui';

import topic from './assets/veditor/topic.svg';
import script from './assets/veditor/script.svg';
import footage from './assets/veditor/footage.svg';

const modeArt = new Map([['topic', topic], ['script', script], ['footage', footage]]);

export const NewVideo: React.FC<{close: () => void}> = ({close}) => {
  const {found, openProject, attempt, go} = useApp();
  const [name, setName] = useState('');
  const [mode, setMode] = useState('topic');
  const [direction, setDirection] = useState('');
  const [shape, setShape] = useState<Pick<Project, 'formats' | 'minutes' | 'vertical'>>({formats: ['16:9'], minutes: null, vertical: null});
  const [language, setLanguage] = useState('English');
  const [needUrdu, urduDialog] = useUrdu();
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    // The style and the voice are chosen in the brief, unless Settings has a default.
    const {defaultLook: look, defaultVoice: voice} = found.settings;
    const timed = mode === 'topic';
    const e = await attempt(() => call.create({
      name, mode, direction, look, voice, formats: shape.formats,
      minutes: timed && shape.formats.includes('16:9') ? shape.minutes : null,
      language: language === 'Urdu' ? 'Urdu' : '',
      vertical: timed && shape.formats.includes('9:16') ? shape.vertical : null,
    }));
    setBusy(false);
    if (e) {
      close();
      await openProject(e.path);
    }
  };
  return (
    <Dialog title="New video" close={close}>
      <form onSubmit={(e) => (e.preventDefault(), void make())}>
        <Field label="Name">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Why the kettle goes quiet" />
        </Field>
        <div className="field" role="group" aria-label="Source">
          <span className="field-label">Source</span>
          <div className="choices">
            {modes.map((m) => (
              <button key={m.id} type="button" aria-pressed={mode === m.id} className={`choice ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)}>
                {modeArt.has(m.id) && <img src={modeArt.get(m.id)} alt="" />}
                <b>{m.label}</b>
                <span>{m.about}</span>
              </button>
            ))}
          </div>
        </div>
        <Field label="Direction" hint="Tone, audience, anything the AI should know. You can leave it empty.">
          <textarea rows={2} value={direction} onChange={(e) => setDirection(e.target.value)} />
        </Field>
        {mode !== 'footage' && <div className="field"><span className="field-label">Language</span><div><Segments label="Language" options={['English', 'Urdu']} on={language} set={(l) => (l === 'Urdu' ? needUrdu(() => setLanguage('Urdu'), {label: 'Choose another language', pick: () => setLanguage('English')}) : setLanguage(l))} /></div>{language === 'Urdu' && <span className="hint">The script is written in Urdu, and a cloned voice reads it.</span>}</div>}
        <Pills label="Format" options={formats} on={shape.formats} toggle={(id) => setShape({...shape, formats: toggled(shape.formats, id)})} />
        {mode === 'topic' ? <Lengths p={shape} set={(change) => setShape((s) => ({...s, ...change}))} /> : <p className="hint">{mode === 'script' ? <>The length follows your words. You bring them in the next step. No transcript yet? <button type="button" className="link" onClick={() => (close(), go('transcribe'))}>Make one from a video or sound file</button></> : 'The length follows your recording.'}</p>}
        <div className="actions">
          <Button look="quiet" onClick={close}>Cancel</Button>
          <Button look="main" type="submit" disabled={busy || !name.trim() || !shape.formats.length}>Create project</Button>
        </div>
      </form>
      {urduDialog}
    </Dialog>
  );
};
