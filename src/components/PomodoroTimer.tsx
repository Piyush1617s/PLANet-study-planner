import { format } from 'date-fns';
import { toast } from 'sonner';

import React, { useState, useEffect } from 'react';
import { Timer, RotateCcw } from 'lucide-react';
import PlanetCard from './PlanetCard';
import PlanetButton from './PlanetButton';
import { usePlanet } from '@/contexts/PlanetContext';

const PomodoroTimer: React.FC = () => {
  const { settings, subjects, addStudySession } = usePlanet();
  const [subject, setSubject] = useState('');
  const [mode, setMode] = useState<'work' | 'shortBreak' | 'longBreak'>('work');
  const duration = mode === 'work' ? settings.defaultPomodoroDuration : mode === 'shortBreak' ? 5 : 15;
  const [remaining, setRemaining] = useState(duration * 60);
  const [deadline, setDeadline] = useState<number | null>(null);
  const isActive = deadline !== null;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const resetTimer = () => {
    setDeadline(null);
    setRemaining(duration * 60);
  };
  useEffect(() => {
    setDeadline(null);
    setRemaining(duration * 60);
  }, [mode, duration]);
  const logSession = React.useRef(addStudySession);
  logSession.current = addStudySession;
  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left > 0) return;
      clearInterval(timer);
      setDeadline(null);
      if (mode === 'work') {
        void logSession
          .current({
            date: format(new Date(deadline), 'yyyy-MM-dd'),
            duration,
            subject: subject || 'General study',
          })
          .then((saved) => {
            if (saved) toast.success('Focus session recorded');
            else toast.error('Session could not be confirmed. Check your study total.');
          });
      } else toast.success('Break finished');
      setMode(mode === 'work' ? 'shortBreak' : 'work');
    }, 250);
    return () => clearInterval(timer);
  }, [deadline, mode, duration, subject]);
  const toggleTimer = () => setDeadline(isActive ? null : Date.now() + remaining * 1000);
  const formatTime = (mins: number, secs: number): string => {
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <PlanetCard
      title={
        <div className="flex items-center gap-2">
          <Timer className="h-5 w-5" /> Pomodoro Timer
        </div>
      }
    >
      <div className="flex flex-col items-center">
        {mode === 'work' && (
          <select
            aria-label="Study subject"
            disabled={isActive}
            className="mb-5 bg-planet-dark border border-planet-cyan/50 rounded-md p-2"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option value="">General study</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        <div className="text-6xl sm:text-8xl font-mono text-planet-cyan text-glow mb-8">
          {formatTime(minutes, seconds)}
        </div>

        <div className="flex gap-4 mb-6">
          <PlanetButton onClick={toggleTimer} size="lg">
            {isActive ? 'Pause' : 'Start'}
          </PlanetButton>

          <PlanetButton onClick={resetTimer} variant="outline" size="lg">
            <RotateCcw className="mr-1 h-4 w-4" />
            Reset
          </PlanetButton>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setMode('work')}
            className={`px-4 py-2 rounded-md ${mode === 'work' ? 'bg-planet-cyan text-planet-dark' : 'bg-planet-dark/40 text-white'}`}
          >
            Work
          </button>
          <button
            onClick={() => setMode('shortBreak')}
            className={`px-4 py-2 rounded-md ${mode === 'shortBreak' ? 'bg-planet-cyan text-planet-dark' : 'bg-planet-dark/40 text-white'}`}
          >
            Short Break
          </button>
          <button
            onClick={() => setMode('longBreak')}
            className={`px-4 py-2 rounded-md ${mode === 'longBreak' ? 'bg-planet-cyan text-planet-dark' : 'bg-planet-dark/40 text-white'}`}
          >
            Long Break
          </button>
        </div>
      </div>
    </PlanetCard>
  );
};

export default PomodoroTimer;
