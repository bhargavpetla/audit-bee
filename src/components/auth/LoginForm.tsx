'use client';

import { FormEvent, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '@/lib/client/api';
import { SessionUser } from '@/lib/types';

export default function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user } = await api<{ user: SessionUser }>('/api/auth/login', {
        method: 'POST',
        json: { email, password },
      });
      window.location.href = next || (user.role === 'admin' ? '/admin' : '/work');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 mt-6" noValidate>
      <label className="field">
        <span className="field-label">Work email</span>
        <input
          type="email"
          className="field-input"
          autoComplete="username"
          inputMode="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span className="field-label">Password</span>
        <span className="relative block">
          <input
            type={show ? 'text' : 'password'}
            className="field-input !pr-12"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-1 top-1 w-10 h-10 grid place-items-center rounded-[10px] text-muted hover:text-ink"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
          </button>
        </span>
      </label>
      {error && (
        <p className="form-notice form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-block" disabled={busy || !email || !password}>
        {busy ? 'Signing in' : 'Sign in'}
      </button>
    </form>
  );
}
