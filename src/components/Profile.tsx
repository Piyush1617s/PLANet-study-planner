import { useState } from 'react';
import { User } from 'lucide-react';
import { toast } from 'sonner';
import PlanetCard from './PlanetCard';
import PlanetInput from './PlanetInput';
import PlanetButton from './PlanetButton';
import { usePlanet } from '@/contexts/PlanetContext';
import { thisWeek } from '@/lib/week';

export default function Profile() {
  const planner = usePlanet();
  const { user, settings, tasks, studySessions, updateProfile, saving, logout } = planner;
  const [name, setName] = useState(user.name);
  const [major, setMajor] = useState(user.major);
  const completed = tasks.filter((t) => t.completed).length;
  const minutes = thisWeek(planner).reduce((sum, s) => sum + s.duration, 0);
  const stats = [
    ['Total study time', studySessions.reduce((sum, s) => sum + s.duration, 0) + ' min'],
    ['Completed tasks', completed + ' of ' + tasks.length],
    ['Weekly study goal', (minutes / 60).toFixed(1) + ' / ' + settings.weeklyHours + ' h'],
    [
      'Task completion',
      (tasks.length ? Math.round((100 * completed) / tasks.length) : 0) +
        '% · Goal ' +
        settings.completionTarget +
        '%',
    ],
  ];
  return (
    <PlanetCard
      title={
        <span className="flex items-center gap-2">
          <User size={20} /> Profile
        </span>
      }
    >
      <div className="grid gap-6 md:grid-cols-2">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await updateProfile({ name, major })) toast.success('Profile updated');
          }}
        >
          <p className="break-all">{user.email}</p>
          <p className="text-sm text-gray-400">
            Joined {new Date(user.joinedDate).toLocaleDateString()}
          </p>
          <PlanetInput
            label="Name"
            required
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          <PlanetInput
            label="Major"
            value={major}
            maxLength={120}
            onChange={(e) => setMajor(e.target.value)}
          />
          <div className="flex gap-3">
            <PlanetButton loading={saving}>Save profile</PlanetButton>
            <PlanetButton variant="outline" type="button" onClick={logout} disabled={saving}>
              Log out
            </PlanetButton>
          </div>
        </form>
        <div className="grid sm:grid-cols-2 gap-3">
          {stats.map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg bg-planet-dark/50 border border-planet-cyan/20 p-4 flex flex-col justify-center"
            >
              <span className="text-sm text-planet-cyan">{label}</span>
              <span className="text-xl mt-2">{value}</span>
            </div>
          ))}
          <p className="text-sm text-gray-400 sm:col-span-2">Edit your goals in Settings.</p>
        </div>
      </div>
    </PlanetCard>
  );
}
