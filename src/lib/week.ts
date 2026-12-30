import { format, startOfWeek } from 'date-fns';
import type { Planner } from '@/contexts/PlanetContext';

export function thisWeek({ settings, studySessions }: Pick<Planner, 'settings' | 'studySessions'>) {
  const weekStartsOn = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ].indexOf(settings.firstDayOfWeek) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const now = new Date();
  const start = format(startOfWeek(now, { weekStartsOn }), 'yyyy-MM-dd');
  const end = format(now, 'yyyy-MM-dd');
  return studySessions.filter((s) => s.date >= start && s.date <= end);
}
