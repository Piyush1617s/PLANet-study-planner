import React, { useState } from 'react';
import { User, Lock, AtSign } from 'lucide-react';
import PlanetCard from './PlanetCard';
import PlanetInput from './PlanetInput';
import PlanetButton from './PlanetButton';
import { api } from '@/lib/api';
interface LoginFormProps {
  onLogin: () => void;
}
const LoginForm: React.FC<LoginFormProps> = ({ onLogin }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function toggleMode() {
    setIsSignUp(!isSignUp);
    setError('');
  }
  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  }
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { name, email, password } = formData;
      await api(
        isSignUp ? 'auth/register' : 'auth/login',
        'POST',
        isSignUp ? { name, email, password } : { email, password },
      );
      onLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-full max-w-md p-4">
        <div className="mb-8 text-center">
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-500 to-cyan-300 opacity-90 flex items-center justify-center relative">
              <div className="h-8 w-8 rounded-full bg-planet-dark opacity-70 absolute z-10"></div>
              <div className="h-4 w-4 rounded-full bg-planet-cyan absolute z-20 translate-x-1 -translate-y-1"></div>
            </div>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-planet-cyan via-blue-400 to-planet-purple bg-clip-text animate-glow text-zinc-300">
            PLANet
          </h1>
        </div>

        <PlanetCard className="shadow-lg shadow-planet-cyan/10">
          <h2 className="text-2xl text-planet-cyan mb-6">
            {isSignUp ? 'Create a PLANet account' : 'Welcome Back'}
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-red-900/30 border border-red-500/50 text-red-300 rounded-md text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <PlanetInput
                  label="Name"
                  name="name"
                  maxLength={100}
                  placeholder="Your name"
                  icon={<User className="h-4 w-4" />}
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            )}

            <div>
              <PlanetInput
                label="Email"
                name="email"
                type="email"
                placeholder="Your email"
                icon={<AtSign className="h-4 w-4" />}
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <PlanetInput
                label="Password"
                name="password"
                type="password"
                placeholder="10–128 characters"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                minLength={10}
                maxLength={128}
                icon={<Lock className="h-4 w-4" />}
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <PlanetButton loading={busy} type="submit" className="w-full mt-6">
              {isSignUp ? 'Create Account' : 'Sign In'}
            </PlanetButton>

            <div className="text-center text-gray-400 text-sm pt-4">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              <button
                type="button"
                className="ml-1 text-planet-cyan hover:underline"
                disabled={busy}
                onClick={toggleMode}
              >
                {isSignUp ? 'Sign In' : 'Create Account'}
              </button>
            </div>
          </form>
        </PlanetCard>
      </div>
    </div>
  );
};
export default LoginForm;
