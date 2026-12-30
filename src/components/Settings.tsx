import { useState } from 'react';
import { Settings as Icon } from 'lucide-react';
import PlanetCard from './PlanetCard';
import PlanetInput from './PlanetInput';
import PlanetButton from './PlanetButton';
import { usePlanet } from '@/contexts/PlanetContext';
import { toast } from 'sonner';

export default function Settings() {
  const { settings, updateSettings, saving } = usePlanet();
  const [draft, setDraft] = useState(settings);
  const [baseline, setBaseline] = useState(settings);
  const selectClass =
    'block mt-1 w-full rounded-md bg-planet-dark border border-planet-cyan/40 p-2 text-white';
  return (
    <PlanetCard
      title={
        <span className="flex items-center gap-2">
          <Icon size={20} /> Settings
        </span>
      }
    >
      <form
        className="grid sm:grid-cols-2 gap-5 text-planet-cyan"
        onSubmit={async (e) => {
          e.preventDefault();
          const changed = Object.fromEntries(
            Object.entries(draft).filter(([k, v]) => baseline[k] !== v),
          );
          if (await updateSettings(changed)) {
            setBaseline(draft);
            toast.success('Settings saved');
          }
        }}
      >
        <PlanetInput
          label="Focus duration (minutes)"
          type="number"
          min={1}
          max={60}
          required
          value={draft.defaultPomodoroDuration || ''}
          onChange={(e) => setDraft({ ...draft, defaultPomodoroDuration: Number(e.target.value) })}
        />
        <label>
          First day of the week
          <select
            className={selectClass}
            value={draft.firstDayOfWeek}
            onChange={(e) => setDraft({ ...draft, firstDayOfWeek: e.target.value })}
          >
            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
              (day) => (
                <option key={day}>{day}</option>
              ),
            )}
          </select>
        </label>
        <PlanetInput
          label="Weekly study goal (hours)"
          type="number"
          min={1}
          max={168}
          required
          value={draft.weeklyHours || ''}
          onChange={(e) => setDraft({ ...draft, weeklyHours: Number(e.target.value) })}
        />
        <PlanetInput
          label="Task completion goal (%)"
          type="number"
          min={0}
          max={100}
          required
          defaultValue={draft.completionTarget}
          onChange={(e) => setDraft({ ...draft, completionTarget: Number(e.target.value) })}
        />
        <label>
          In-app reminders
          <select
            className={selectClass}
            value={draft.reminderMinutes}
            onChange={(e) => setDraft({ ...draft, reminderMinutes: Number(e.target.value) })}
          >
            {[
              [0, 'Off'],
              [10, '10 minutes before'],
              [30, '30 minutes before'],
              [60, '1 hour before'],
              [1440, '1 day before'],
            ].map(([n, label]) => (
              <option value={n} key={n}>
                {label}
              </option>
            ))}
          </select>
          <span className="text-xs text-gray-300">
            While PLANet is open, in local time. Dates without a time use 9 AM for events and 11:59 PM
            for tasks.
          </span>
        </label>
        <PlanetButton type="submit" loading={saving} className="self-center">
          Save settings
        </PlanetButton>
      </form>
    </PlanetCard>
  );
}
