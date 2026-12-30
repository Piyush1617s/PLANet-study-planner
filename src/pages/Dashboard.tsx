import React, { useState } from 'react';
import {
  ListChecks,
  Clock,
  Calendar,
  Star,
  BookOpen,
  Home,
  Settings as SettingsIcon,
  User,
  LogOut,
} from 'lucide-react';
import Reminders from '@/components/Reminders';
import Logo from '@/components/Logo';
import NavigationButton from '@/components/NavigationButton';
import TaskManagement from '@/components/TaskManagement';
import PomodoroTimer from '@/components/PomodoroTimer';
import CalendarView from '@/components/CalendarView';
import EventsManagement from '@/components/EventsManagement';
import SubjectsManagement from '@/components/SubjectsManagement';
import Settings from '@/components/Settings';
const DashboardOverview = React.lazy(() => import('@/components/DashboardOverview'));
import FloatingPlanets from '@/components/FloatingPlanets';
import Profile from '@/components/Profile';
import { usePlanet, TabType } from '@/contexts/PlanetContext';

const Dashboard: React.FC = () => {
  const {
    user: currentUser,
    logout: handleLogout,
    activeTab,
    setActiveTab,
    saving,
    offline,
    refresh,
  } = usePlanet();
  const [showSettings, setShowSettings] = useState(false);
  const tabs = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <Home className="h-5 w-5 mr-2" />,
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: <ListChecks className="h-5 w-5 mr-2" />,
    },
    {
      id: 'pomodoro',
      label: 'Pomodoro',
      icon: <Clock className="h-5 w-5 mr-2" />,
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: <Calendar className="h-5 w-5 mr-2" />,
    },
    {
      id: 'events',
      label: 'Events',
      icon: <Star className="h-5 w-5 mr-2" />,
    },
    {
      id: 'subjects',
      label: 'Subjects',
      icon: <BookOpen className="h-5 w-5 mr-2" />,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <User className="h-5 w-5 mr-2" />,
    },
  ];

  return (
    <div className="min-h-screen bg-space text-white relative">
      <FloatingPlanets />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8 flex flex-wrap gap-4 justify-between items-center">
          <Logo />
          <div className="flex items-center gap-4">
            <span className="text-planet-cyan">
              {saving ? 'Saving…' : 'Welcome, ' + currentUser.name}
            </span>
            <button
              disabled={saving}
              onClick={handleLogout}
              className="px-4 py-1 rounded-md border border-planet-cyan text-planet-cyan hover:bg-planet-cyan/10 transition flex items-center gap-1"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center mb-8">
          {tabs.map((tab) => (
            <NavigationButton
              key={tab.id}
              icon={tab.icon}
              label={tab.label}
              active={activeTab === (tab.id as TabType)}
              onClick={() => setActiveTab(tab.id as TabType)}
            />
          ))}
        </div>

        <div className="max-w-6xl mx-auto">
          {offline && (
            <button className="text-amber-300 mb-4" onClick={refresh}>
              Offline · Retry sync
            </button>
          )}
          <Reminders />
          {activeTab === 'dashboard' && (
            <React.Suspense fallback={<p>Loading dashboard…</p>}>
              <DashboardOverview />
            </React.Suspense>
          )}
          {activeTab === 'tasks' && <TaskManagement />}
          <div hidden={activeTab !== 'pomodoro'}>
            <PomodoroTimer />
          </div>
          {activeTab === 'calendar' && <CalendarView />}
          {activeTab === 'events' && <EventsManagement />}
          {activeTab === 'subjects' && <SubjectsManagement />}
          {activeTab === 'profile' && <Profile />}

          {showSettings && (
            <div className="mt-8">
              <Settings />
            </div>
          )}
        </div>

        <div className="mt-8 flex justify-center">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 text-planet-cyan bg-planet-dark/40 px-4 py-2 rounded-full border border-planet-cyan/30 hover:bg-planet-dark/60 transition-colors"
          >
            <SettingsIcon className="h-4 w-4" />
            {showSettings ? 'Hide Settings' : 'Show Settings'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
