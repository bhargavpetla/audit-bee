'use client';

import { FormEvent, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Dialog from './Dialog';
import { api } from '@/lib/client/api';

export default function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/api/auth/password', { method: 'POST', json: { current, next } });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Change password"
      subtitle={done ? undefined : 'Other devices will be signed out.'}
      onClose={onClose}
    >
      {done ? (
        <div className="grid gap-4">
          <div className="flex items-center gap-3 text-ink">
            <CheckCircle2 className="w-6 h-6 text-primary" />
            <p className="text-[15px]">Your password has been changed.</p>
          </div>
          <button className="btn btn-primary btn-block" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <label className="field">
            <span className="field-label">Current password</span>
            <input
              type="password"
              className="field-input"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">New password</span>
            <input
              type="password"
              className="field-input"
              autoComplete="new-password"
              minLength={10}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
            />
            <span className="field-hint">At least 10 characters.</span>
          </label>
          {error && <p className="form-notice form-error">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Saving' : 'Change password'}
          </button>
        </form>
      )}
    </Dialog>
  );
}
