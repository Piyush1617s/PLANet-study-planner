import { api, ApiError } from '@/lib/api';
import { toast } from 'sonner';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

// Types
export type TabType =
  'dashboard' | 'tasks' | 'pomodoro' | 'calendar' | 'events' | 'subjects' | 'profile';
export type PriorityType = 'low' | 'medium' | 'high';
export type UrgencyType = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  name: string;
  completed: boolean;
  dueDate: string;
  time: string;
  category: string;
  priority: PriorityType;
  urgency: UrgencyType;
}

export interface SubjectTask {
  id: string;
  name: string;
  completed: boolean;
}

export interface Category {
  id: string;
  name: string;
}

export interface Event {
  id: string;
  name: string;
  date: string;
  time: string;
}

export interface Subject {
  id: string;
  name: string;
  tasks: SubjectTask[];
  completion: number;
  priority: PriorityType;
}

export interface StudySession {
  id: string;
  subject: string;
  date: string;
  duration: number; // minutes
}

export interface Planner {
  user: { id: string; name: string; email: string; major: string; joinedDate: string };
  revision: string;
  tasks: Task[];
  events: Event[];
  categories: Category[];
  subjects: Subject[];
  notes: Record<string, string>;
  studySessions: StudySession[];
  settings: {
    defaultPomodoroDuration: number;
    firstDayOfWeek: string;
    weeklyHours: number;
    completionTarget: number;
    reminderMinutes: number;
  };
}
function usePlanner(initial: Planner, onExit: () => void) {
  const [state, setState] = useState(initial);
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [saving, setSaving] = useState(false);
  const [offline, setOffline] = useState(false);
  const pending = useRef(false);
  const current = useRef(initial);
  const owner = initial.user.id;
  const accept = useCallback(
    (data: Planner) => {
      if (data.user.id !== owner) {
        onExit();
        return;
      }
      if (BigInt(data.revision) > BigInt(current.current.revision)) {
        current.current = data;
        setState(data);
      }
      setOffline(false);
    },
    [owner, onExit],
  );

  const refresh = useCallback(async () => {
    try {
      accept(await api<Planner>('planner', 'GET', undefined, owner));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExit();
      else setOffline(true);
    }
  }, [accept, owner, onExit]);
  useEffect(() => {
    const timer = setInterval(refresh, 45000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  async function save(path: string, method: string, body?: unknown) {
    if (pending.current) {
      toast.info('Please wait for the previous change to finish.');
      return false;
    }
    pending.current = true;
    setSaving(true);
    try {
      accept(await api<Planner>(path, method, body, owner, state.revision));
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExit();
      else {
        toast.error(
          e instanceof ApiError
            ? e.message
            : 'Could not confirm the save. Check the planner before retrying.',
        );
        await refresh();
      }
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  async function logout() {
    if (pending.current) return;
    try {
      await api('auth/logout', 'POST', undefined, owner);
      onExit();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExit();
      else toast.error('Sign out failed. Please retry.');
    }
  }
  function editList(id: string, change: (items: SubjectTask[]) => SubjectTask[]) {
    const subject = state.subjects.find((s) => s.id === id);
    return subject
      ? save('subjects/' + id, 'PATCH', { tasks: change(subject.tasks) })
      : Promise.resolve(false);
  }
  return {
    ...state,
    activeTab,
    setActiveTab,
    saving,
    offline,
    refresh,
    logout,
    addTask: (task: Omit<Task, 'id'>) => save('tasks', 'POST', task),
    toggleTaskCompletion: (id: string) =>
      save('tasks/' + id, 'PATCH', { completed: !state.tasks.find((t) => t.id === id)?.completed }),
    deleteTask: (id: string) => save('tasks/' + id, 'DELETE'),
    addCategory: (category: Omit<Category, 'id'>) => save('categories', 'POST', category),
    deleteCategory: (id: string) => save('categories/' + id, 'DELETE'),
    addEvent: (event: Omit<Event, 'id'>) => save('events', 'POST', event),
    deleteEvent: (id: string) => save('events/' + id, 'DELETE'),
    addSubject: ({ name, priority }: Pick<Subject, 'name' | 'priority'>) =>
      save('subjects', 'POST', { name, priority, tasks: [] }),
    deleteSubject: (id: string) => save('subjects/' + id, 'DELETE'),
    addSubjectTask: (id: string, task: Omit<SubjectTask, 'id'>) =>
      editList(id, (items) => [...items, { ...task, id: crypto.randomUUID() }]),
    toggleSubjectTaskCompletion: (id: string, taskId: string) =>
      editList(id, (items) =>
        items.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
      ),
    deleteSubjectTask: (id: string, taskId: string) =>
      editList(id, (items) => items.filter((t) => t.id !== taskId)),
    addStudySession: (session: Omit<StudySession, 'id'>) => save('studySessions', 'POST', session),
    updateSettings: (settings: Partial<Planner['settings']>) => save('settings', 'PATCH', settings),
    updateProfile: (data: Pick<Planner['user'], 'name' | 'major'>) => save('profile', 'PATCH', data),
    saveNote: (month: string, text: string) => save('notes/' + month, 'PUT', { text }),
  };
}
const PlanetContext = createContext<ReturnType<typeof usePlanner> | undefined>(undefined);
export function PlanetProvider({
  initial,
  onExit,
  children,
}: {
  initial: Planner;
  onExit: () => void;
  children: React.ReactNode;
}) {
  const value = usePlanner(initial, onExit);
  return <PlanetContext.Provider value={value}>{children}</PlanetContext.Provider>;
}
export function usePlanet() {
  const value = useContext(PlanetContext);
  if (!value) throw new Error('Missing PlanetProvider');
  return value;
}
