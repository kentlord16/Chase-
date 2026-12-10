import { useCallback, useEffect, useState } from 'react';
import { Face } from './components/Mascots';
import { Icon } from './components/ui';
import type { Run } from './core/types';
import { getChoice } from './lib/chase';
import { getData, saveChallenge, saveRun, useData } from './lib/db';
import { useLive } from './lib/runner';
import { useSettings } from './lib/settings';
import { useFlash } from './lib/toast';
import { Activity } from './screens/Activity';
import { ChallengeOpen } from './screens/ChallengeOpen';
import { ChaseTab } from './screens/ChaseTab';
import { Home } from './screens/Home';
import { Live } from './screens/Live';
import { Onboarding } from './screens/Onboarding';
import { RunDetail } from './screens/RunDetail';
import { You } from './screens/You';

export type Tab = 'run' | 'chase' | 'activity' | 'you';
type View = { name: 'tabs' } | { name: 'run'; id: string; fresh?: boolean } | { name: 'challenge'; code: string };

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'run', label: 'Run', icon: 'run' },
  { id: 'chase', label: 'Chase', icon: 'chase' },
  { id: 'activity', label: 'Activity', icon: 'activity' },
  { id: 'you', label: 'You', icon: 'you' },
];

function challengeFromHash(): string | null {
  const m = location.hash.match(/^#\/c\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

export function App() {
  const settings = useSettings();
  const live = useLive();
  const { ready } = useData();
  const fl = useFlash();
  const [tab, setTab] = useState<Tab>('run');
  const [view, setView] = useState<View>(() => {
    const code = challengeFromHash();
    return code ? { name: 'challenge', code } : { name: 'tabs' };
  });

  useEffect(() => {
    const on = () => { const code = challengeFromHash(); if (code) setView({ name: 'challenge', code }); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [tab, view.name]);

  const goTab = useCallback((t: Tab) => { setView({ name: 'tabs' }); setTab(t); }, []);
  const clearHash = () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); };

  /** A run just ended: save it, log any challenge attempt, and show the summary. */
  const onFinished = useCallback((run: Run) => {
    void saveRun(run);
    const c = getChoice();
    if (c.kind === 'friend') {
      const rec = getData().challenges.find((x) => x.id === c.challengeId);
      const res = run.chase?.rivals.find((r) => r.kind === 'friend');
      if (rec && res && res.finish != null && run.distance >= res.finish) {
        void saveChallenge({ ...rec, attempts: [...rec.attempts, { runId: run.id, sec: rec.c.sec - res.margin, beat: res.beat, margin: res.margin, at: run.startedAt }] });
      }
    }
    setView({ name: 'run', id: run.id, fresh: true });
  }, []);

  if (!settings.onboarded && view.name !== 'challenge') return <div className="app"><Onboarding /></div>;
  if (live.active) return <div className="app live-wrap"><Live onFinished={onFinished} /></div>;

  let body;
  if (view.name === 'run') {
    body = <RunDetail id={view.id} fresh={view.fresh} onBack={() => goTab(view.fresh ? 'run' : 'activity')} onChase={() => goTab('run')} />;
  } else if (view.name === 'challenge') {
    body = <ChallengeOpen code={view.code} onDone={(go) => { clearHash(); goTab(go ? 'run' : 'chase'); }} />;
  } else {
    body = tab === 'run' ? <Home goTab={goTab} />
      : tab === 'chase' ? <ChaseTab goTab={goTab} openRun={(id) => setView({ name: 'run', id })} />
      : tab === 'activity' ? <Activity openRun={(id) => setView({ name: 'run', id })} />
      : <You openRun={(id) => setView({ name: 'run', id })} />;
  }

  return (
    <div className="app">
      {ready ? body : null}
      {fl && <div key={fl.at} className="flash" role="status">{fl.face && <Face face={fl.face} size={26} />}{fl.text}</div>}
      {view.name === 'tabs' && (
        <nav className="tabs">
          <div className="tabs-in">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
                <Icon name={t.icon} size={23} />{t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
