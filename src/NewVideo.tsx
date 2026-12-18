import React, {useState} from 'react';
import {call, formats, lookAbout, modes, toggled} from './api';
import {useApp} from './App';
import {LookSelect, VoiceSelect} from './ProjectView';
import {Button, Dialog, Field, Pills} from './ui';

import topic from './assets/veditor/topic.svg';
import script from './assets/veditor/script.svg';
import footage from './assets/veditor/footage.svg';

const modeArt = new Map([['topic', topic], ['script', script], ['footage', footage]]);

export const NewVideo: React.FC<{close: () => void}> = ({close}) => {
  const {found, openProject, attempt} = useApp();
  const [name, setName] = useState('');
  const [mode, setMode] = useState('topic');
  const [shape, setShape] = useState(['16:9']);
  // Only asked for when Settings says so.
  const {defaultLook, defaultVoice} = found.settings;
  const [look, setLook] = useState(defaultLook);
  const [voice, setVoice] = useState(defaultVoice);
  const spoken = mode !== 'footage';
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    const e = await attempt(() => call.create({name, mode, formats: shape, look, voice, minutes: null}));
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
        <div className="field" role="group" aria-label="Start from">
          <span className="field-label">Start from</span>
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
        <Pills label="Format" options={formats} on={shape} toggle={(id) => setShape(toggled(shape, id))} />
        {!defaultLook && <Field label="Look" hint={lookAbout(look) || 'Colours, fonts and how things move.'}><LookSelect ask="Choose a look" value={look} set={setLook} /></Field>}
        {!defaultVoice && spoken && <Field label="Voice"><VoiceSelect ask="Choose a voice" value={voice} set={setVoice} /></Field>}
        <div className="actions">
          <Button look="quiet" onClick={close}>Cancel</Button>
          <Button look="main" type="submit" disabled={busy || !name.trim() || !shape.length || !look || (spoken && !voice)}>Create project</Button>
        </div>
      </form>
    </Dialog>
  );
};
