import { useCallback, useEffect, useState } from 'react';
import LoginForm from '@/components/LoginForm';
import Dashboard from '@/pages/Dashboard';
import { PlanetProvider, Planner } from '@/contexts/PlanetContext';
import { api, ApiError } from '@/lib/api';
import PlanetButton from '@/components/PlanetButton';

export default function Index() {
  const [state, setState] = useState<Planner | null>();
  const exit = useCallback(() => setState(null), []);
  const [failed, setFailed] = useState(false);
  async function load() {
    setFailed(false);
    setState(undefined);
    try {
      setState(await api<Planner>('planner'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState(null);
      else setFailed(true);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <div className="min-h-screen bg-space text-white">
      {failed ? (
        <div className="min-h-screen grid place-content-center gap-4">
          Couldn’t reach your planner.<PlanetButton onClick={load}>Try again</PlanetButton>
        </div>
      ) : state === undefined ? (
        <div role="status" className="min-h-screen grid place-content-center text-planet-cyan">
          Opening PLANet…
        </div>
      ) : state ? (
        <PlanetProvider initial={state} onExit={exit}>
          <Dashboard />
        </PlanetProvider>
      ) : (
        <LoginForm onLogin={load} />
      )}
    </div>
  );
}
