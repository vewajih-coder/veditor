// Claude Code and ChatGPT. The app only starts their own programs and asks them whether he is signed in.
import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {call, type Project, type Provider, type ProviderId} from './api';
import {useApp} from './App';
import {Button, Panel, Pill, Row, Switch} from './ui';

const ABOUT: Record<ProviderId, {title: string; short: string; uses: string; install: string}> = {
  claude: {title: 'Claude Code', short: 'Claude', uses: 'Uses your own Claude subscription, and counts towards its limits.', install: 'Installs Anthropic’s own program with its own installer. Then sign in.'},
  codex: {title: 'ChatGPT', short: 'ChatGPT', uses: 'Uses your own ChatGPT subscription through Codex, and counts towards its limits.', install: 'Installs Codex, OpenAI’s own program, with its own installer. Then sign in.'},
};
export const aiLabel = (id: string) => ABOUT[(id || 'claude') as ProviderId].short;

type Ctx = {list?: Provider[]; look: () => Promise<void>};
const ProvidersCtx = createContext<Ctx>({look: async () => {}});
export const ProvidersHere: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [list, setList] = useState<Provider[]>();
  const look = useCallback(async () => {
    const l = await call.providers().catch(() => undefined);
    if (l) setList(l);
  }, []);
  useEffect(() => void look(), [look]);
  return <ProvidersCtx value={{list, look}}>{children}</ProvidersCtx>;
};
export const useProviders = () => useContext(ProvidersCtx);

/** The AI that will do the work: the one for this project, else the one from Settings, else whichever is signed in. */
export const useAi = (project?: Project) => {
  const {found} = useApp();
  const {list} = useProviders();
  const asked = project?.ai || found.settings.ai || 'claude';
  const on = (id: string) => !list || !!list.find((p) => p.id === id)?.signedIn;
  const other = asked === 'claude' ? 'codex' : 'claude';
  const id = on(asked) || !found.settings.aiFallback || !on(other) ? asked : other;
  return {id: id as ProviderId, name: aiLabel(id), ready: on(id), both: !!list && list.filter((p) => p.signedIn).length === 2};
};

/** A card for each: what it is, whether it is connected, and the one button it needs. */
export const ProviderCards: React.FC = () => {
  const {found, change, attempt, say} = useApp();
  const {list, look} = useProviders();
  const [waiting, setWaiting] = useState<ProviderId>();
  const s = found.settings;
  const current = s.ai || 'claude';
  // He signs in in another window, so it is asked again when he comes back to this one, and now and then.
  useEffect(() => {
    const back = () => void look();
    window.addEventListener('focus', back);
    const t = waiting ? setInterval(back, 4000) : undefined;
    return () => {
      window.removeEventListener('focus', back);
      clearInterval(t);
    };
  }, [look, waiting]);
  const connected = list?.filter((p) => p.signedIn) ?? [];
  useEffect(() => {
    if (waiting && list?.find((p) => p.id === waiting)?.signedIn) {
      setWaiting(undefined);
      say(`${ABOUT[waiting].title} is connected.`);
    }
  }, [list, waiting, say]);
  // The only one that is connected is the one to use, until he chooses himself.
  useEffect(() => {
    if (!s.ai && connected.length === 1) void change({ai: connected[0].id});
  }, [connected.length, s.ai]);
  const connect = async (id: ProviderId, install: boolean) => {
    if (await attempt(() => call.connect(id, install).then(() => true))) setWaiting(id);
  };
  return (
    <div className="providers" role="group" aria-label="AI provider">
      {(Object.keys(ABOUT) as ProviderId[]).map((id) => {
        const p = list?.find((x) => x.id === id);
        const a = ABOUT[id];
        return (
          <article key={id} className={`provider ${p?.signedIn && current === id ? 'on' : ''}`}>
            <header><h3>{a.title}</h3><Pill tone={p?.signedIn ? 'on' : 'idle'}>{!p ? 'Looking' : p.signedIn ? 'Connected' : p.installed ? 'Not signed in' : 'Not installed'}</Pill></header>
            <p className="soft">{a.uses}</p>
            <p className="hint">{!p ? '' : p.signedIn ? p.detail : waiting === id ? 'Follow the steps in the window that opened. This card changes by itself when you are done.' : p.installed ? 'Opens its own sign-in. VEditor never sees your password or login.' : a.install}</p>
            <footer>
              {p?.signedIn && (current === id ? <span className="soft">Used for everything</span> : <Button onClick={() => void change({ai: id})}>Use this one</Button>)}
              {p?.installed && !p.signedIn && <Button look="main" onClick={() => void connect(id, false)}>Sign in</Button>}
              {p && !p.installed && <Button icon="download" onClick={() => void connect(id, true)}>Install</Button>}
            </footer>
          </article>
        );
      })}
    </div>
  );
};

/** Settings, AI provider. */
export const ProviderSettings: React.FC<{children?: React.ReactNode}> = ({children}) => {
  const {found, change} = useApp();
  const {look} = useProviders();
  return (
    <section className="panel-group">
      <h2>AI provider</h2>
      <p className="soft">Does the research, the scripts, the storyboards and the style changes. Connect one or both. It works through their own programs on this PC, with your own login. No API key is needed.</p>
      <ProviderCards />
      <Panel>
        <Row label="Let the other one take over" help="When the one you use is at its limit or signed out, the other one finishes the task, and VEditor tells you."><Switch label="Let the other one take over" on={found.settings.aiFallback} set={(aiFallback) => void change({aiFallback})} /></Row>
        <Row label="Connected just now?" help="It is also checked each time you come back to this window."><Button icon="refresh" onClick={() => void look()}>Check again</Button></Row>
        {children}
      </Panel>
    </section>
  );
};

/** Another AI for one project or one step. Only there when there is a choice. */
export const AiPick: React.FC<{label: string; value: '' | ProviderId; set: (a: '' | ProviderId) => void; otherwise: string}> = ({label, value, set, otherwise}) => {
  const {both} = useAi();
  if (!both && !value) return null;
  return (
    <select className="ai-pick" aria-label={label} title={label} value={value} onChange={(e) => set(e.target.value as '' | ProviderId)}>
      <option value="">{otherwise}</option>
      <option value="claude">Claude</option>
      <option value="codex">ChatGPT</option>
    </select>
  );
};
