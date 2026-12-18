import React, {useState} from 'react';
import {call, formats, modes, toggled} from './api';
import {useApp} from './App';
import {Button, Dialog, Field, Pills} from './ui';

export const NewVideo: React.FC<{close: () => void}> = ({close}) => {
  const {found, openProject, attempt} = useApp();
  const [name, setName] = useState('');
  const [mode, setMode] = useState('topic');
  const [shape, setShape] = useState(['16:9']);
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    const {defaultLook: look, defaultVoice: voice} = found.settings;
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
                <b>{m.label}</b>
                <span>{m.about}</span>
              </button>
            ))}
          </div>
        </div>
        <Pills label="Format" options={formats} on={shape} toggle={(id) => setShape(toggled(shape, id))} />
        <div className="actions">
          <Button look="quiet" onClick={close}>Cancel</Button>
          <Button look="main" type="submit" disabled={busy || !name.trim() || !shape.length}>Create project</Button>
        </div>
      </form>
    </Dialog>
  );
};
