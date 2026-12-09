'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, UserPlus } from 'lucide-react';
import Dialog from '@/components/app/Dialog';
import { useUser } from '@/components/app/UserContext';
import { api, initials, timeAgo } from '@/lib/client/api';
import { Role, TeamMember } from '@/lib/types';

interface Credentials {
  name: string;
  email: string;
  password: string;
  reset?: boolean;
}

export default function TeamManager() {
  const me = useUser();
  const [people, setPeople] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState('');
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ users: TeamMember[] }>('/api/users');
      setPeople(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the team.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (person: TeamMember, change: Record<string, unknown>) => {
    setError('');
    try {
      const res = await api<{ password?: string }>(`/api/users/${person.id}`, {
        method: 'PATCH',
        json: change,
      });
      if (res.password) {
        setCredentials({ name: person.name, email: person.email, password: res.password, reset: true });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That change did not save.');
    }
  };

  return (
    <div className="container-hive py-8 sm:py-10">
      <div className="mb-8">
        <p className="eyebrow mb-2">Admin</p>
        <h1 className="page-title">Team</h1>
        <p className="mt-2 text-[15.5px] text-muted max-w-[70ch]">
          Add the people who gather evidence. Team members only see the sections you assign them, and
          cannot change the program guide.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
        <AddPerson onAdded={(c) => { setCredentials(c); load(); }} />

        <section className="card overflow-hidden min-w-0">
          <div className="px-6 pt-5 pb-4 flex items-center justify-between">
            <h2 className="section-title">People</h2>
            {people && <span className="text-[13px] text-muted tabular">{people.length} on the team</span>}
          </div>
          {error && <p className="form-notice form-error mx-6 mb-4">{error}</p>}
          {people === null ? (
            <div className="px-6 pb-6 grid gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-14" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[14px]">
                <thead>
                  <tr className="text-left text-[12.5px] text-muted border-y border-[rgba(20,20,60,0.09)]">
                    <th className="font-semibold px-6 py-2.5">Person</th>
                    <th className="font-semibold px-3 py-2.5">Role</th>
                    <th className="font-semibold px-3 py-2.5 hidden md:table-cell">Sections</th>
                    <th className="font-semibold px-3 py-2.5 hidden lg:table-cell">Last seen</th>
                    <th className="font-semibold px-6 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((p) => {
                    const self = p.id === me.id;
                    return (
                      <tr key={p.id} className={`border-b border-[rgba(20,20,60,0.06)] last:border-0 ${p.active ? '' : 'opacity-55'}`}>
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="avatar w-9 h-9 text-[12.5px]">{initials(p.name)}</span>
                            <div className="min-w-0">
                              <p className="font-semibold text-ink truncate">
                                {p.name} {self && <span className="text-muted font-normal">(you)</span>}
                              </p>
                              <p className="text-[13px] text-muted truncate">{p.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <select
                            className="field-input is-sm !w-[150px]"
                            value={p.role}
                            disabled={self}
                            onChange={(e) => update(p, { role: e.target.value as Role })}
                            aria-label={`Role for ${p.name}`}
                          >
                            <option value="employee">Team member</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-3 py-3 hidden md:table-cell tabular text-ink">{p.assignmentCount}</td>
                        <td className="px-3 py-3 hidden lg:table-cell text-muted">{timeAgo(p.lastSeenAt)}</td>
                        <td className="px-6 py-3">
                          <div className="flex justify-end gap-2">
                            {!self && (
                              <>
                                <button
                                  className="pill-btn"
                                  onClick={() => update(p, { resetPassword: true })}
                                  title="Make a new temporary password and sign them out everywhere"
                                >
                                  <KeyRound className="w-4 h-4" />
                                  <span className="hidden sm:inline">Reset password</span>
                                </button>
                                <button
                                  className={`pill-btn ${p.active ? 'is-danger' : ''}`}
                                  onClick={() => update(p, { active: !p.active })}
                                >
                                  {p.active ? 'Switch off' : 'Switch on'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {credentials && <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />}
    </div>
  );
}

function AddPerson({ onAdded }: { onAdded: (c: Credentials) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ password: string }>('/api/users', {
        method: 'POST',
        json: { name, email, role },
      });
      onAdded({ name, email: email.trim().toLowerCase(), password: res.password });
      setName('');
      setEmail('');
      setRole('employee');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add them.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 grid gap-4">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-primary-50 text-primary grid place-items-center">
          <UserPlus className="w-5 h-5" />
        </span>
        <h2 className="section-title">Add a person</h2>
      </div>
      <label className="field">
        <span className="field-label">Name</span>
        <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label className="field">
        <span className="field-label">Work email</span>
        <input
          type="email"
          className="field-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span className="field-label">Role</span>
        <select className="field-input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="employee">Team member</option>
          <option value="admin">Admin</option>
        </select>
        <span className="field-hint">
          {role === 'admin'
            ? 'Sees everything, uploads guides and assigns work.'
            : 'Sees only the sections assigned to them, and cannot change the guide.'}
        </span>
      </label>
      {error && <p className="form-notice form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy || !name || !email}>
        {busy ? 'Adding' : 'Add to team'}
      </button>
      <p className="field-hint">You get a temporary password to pass on. They can change it after signing in.</p>
    </form>
  );
}

function CredentialsDialog({ credentials, onClose }: { credentials: Credentials; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Audit Bee sign-in\n${typeof window !== 'undefined' ? window.location.origin : ''}/login\nEmail: ${credentials.email}\nTemporary password: ${credentials.password}`;

  return (
    <Dialog
      title={credentials.reset ? 'New temporary password' : `${credentials.name} is on the team`}
      subtitle="Share these sign-in details with them. The password is only shown this once."
      onClose={onClose}
    >
      <div className="grid gap-4">
        <dl className="rounded-2xl bg-lavender-50 p-4 grid gap-2 text-[14px]">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Email</dt>
            <dd className="font-semibold text-ink break-all text-right">{credentials.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Password</dt>
            <dd className="font-mono font-semibold text-ink tracking-wide">{credentials.password}</dd>
          </div>
        </dl>
        <button
          className="btn btn-primary btn-block"
          onClick={async () => {
            await navigator.clipboard.writeText(text).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied' : 'Copy sign-in details'}
        </button>
      </div>
    </Dialog>
  );
}
