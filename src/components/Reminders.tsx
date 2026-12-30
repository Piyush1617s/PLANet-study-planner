import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { usePlanet } from '@/contexts/PlanetContext';

export default function Reminders() {
  const { tasks, events, settings, setActiveTab } = usePlanet();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 15000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);
  if (!settings.reminderMinutes) return null;
  const candidates = [
    ...tasks
      .filter((t) => !t.completed && t.dueDate)
      .map((t) => ({ ...t, date: t.dueDate, tab: 'tasks' as const })),
    ...events.map((e) => ({ ...e, tab: 'events' as const })),
  ];
  const reminders = candidates
    .map((item) => ({
      ...item,
      when: new Date(item.date + 'T' + (item.time || (item.tab === 'tasks' ? '23:59' : '09:00'))),
    }))
    .filter(
      ({ when, tab }) =>
        when.getTime() - now <= settings.reminderMinutes * 60000 &&
        when.getTime() - now >= -(tab === 'tasks' ? 86400000 : 60000),
    )
    .sort((a, b) => a.when.getTime() - b.when.getTime());
  if (!reminders.length) return null;
  return (
    <aside aria-live="polite" className="mb-6 rounded-xl border border-amber-300/30 bg-amber-300/5 p-4">
      <h2 className="font-medium text-amber-200 flex items-center gap-2">
        <Bell size={17} /> Reminders ({reminders.length})
      </h2>
      <div className="max-h-36 overflow-auto">
        {reminders.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.tab)}
            className="w-full flex flex-wrap justify-between gap-2 text-left py-2 hover:text-planet-cyan"
          >
            <span>{item.name}</span>
            <span className="text-sm text-amber-100">
              {item.tab === 'events' ? 'Starts' : item.when.getTime() < now ? 'Overdue' : 'Due'} ·{' '}
              {item.when.toLocaleString([], {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
