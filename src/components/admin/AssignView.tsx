'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, UserPlus, X } from 'lucide-react';
import { StatusPill } from '@/components/app/Progress';
import { api, initials } from '@/lib/client/api';
import { collectItems, findSection, flattenSections, pathTo } from '@/lib/sections';
import { Assignment, ProgramSection, TeamMember } from '@/lib/types';

export default function AssignView({
  auditId,
  sections,
  assignments,
  people,
  onChanged,
}: {
  auditId: string;
  sections: ProgramSection[];
  assignments: Assignment[];
  people: TeamMember[];
  onChanged: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const rows = useMemo(() => flattenSections(sections), [sections]);
  const itemCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const { section } of rows) m.set(section.id, collectItems([section]).length);
    return m;
  }, [rows]);
  const paths = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const { section } of rows) m.set(section.id, pathTo(sections, section.id));
    return m;
  }, [rows, sections]);

  const byRoot = useMemo(() => new Map(assignments.map((a) => [a.sectionId, a])), [assignments]);

  /** The assignment that covers this section (itself or an ancestor) */
  const ownerOf = (id: string) => {
    for (const p of paths.get(id) || []) {
      const a = byRoot.get(p);
      if (a) return a;
    }
    return undefined;
  };
  /** Assignments sitting inside this section */
  const assignedInside = (id: string) =>
    assignments.filter((a) => a.sectionId !== id && (paths.get(a.sectionId) || []).includes(id));

  const selectedSet = new Set(selected);
  const includedBySelection = (id: string) =>
    (paths.get(id) || []).slice(0, -1).some((p) => selectedSet.has(p));

  const q = filter.trim().toLowerCase();
  const matches = (s: ProgramSection) =>
    !q || s.id.toLowerCase().includes(q) || s.title.toLowerCase().includes(q);
  const visibleIds = useMemo(() => {
    if (!q) return null;
    const ids = new Set<string>();
    for (const { section } of rows) {
      if (matches(section)) for (const p of paths.get(section.id) || []) ids.add(p);
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, rows, paths]);

  const isShown = (id: string) => {
    if (visibleIds) return visibleIds.has(id);
    const path = paths.get(id) || [];
    return path.slice(0, -1).every((p) => expanded.has(p));
  };

  const toggle = (id: string) => {
    setNotice('');
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      // Picking a parent makes its picked children redundant
      return [...prev.filter((x) => !(paths.get(x) || []).includes(id)), id];
    });
  };

  const selectedItems = selected.reduce((n, id) => n + (itemCount.get(id) || 0), 0);
  const assignee = people.find((p) => p.id === assigneeId);

  const assign = async () => {
    setBusy(true);
    setError('');
    try {
      await api(`/api/audits/${auditId}/assignments`, {
        method: 'POST',
        json: { sectionIds: selected, assigneeId, dueDate: dueDate || null, instructions },
      });
      setNotice(
        `${selected.length} section${selected.length === 1 ? '' : 's'} assigned to ${assignee?.name}. They will see ${selected.length === 1 ? 'it' : 'them'} next time they open My work.`
      );
      setSelected([]);
      setInstructions('');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign those sections.');
    } finally {
      setBusy(false);
    }
  };

  const patch = async (a: Assignment, change: Record<string, unknown>) => {
    setError('');
    try {
      await api(`/api/assignments/${a.id}`, { method: 'PATCH', json: change });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That change did not save.');
    }
  };

  const remove = async (a: Assignment) => {
    setError('');
    try {
      await api(`/api/assignments/${a.id}`, { method: 'DELETE' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove that assignment.');
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] items-start">
      {/* --- Section tree --- */}
      <section className="card overflow-hidden min-w-0">
        <header className="px-6 pt-5 pb-4 grid gap-3">
          <div>
            <h2 className="section-title">Pick sections</h2>
            <p className="text-[13.5px] text-muted mt-1">
              A section brings its sub-sections with it. Each part of the guide has one owner.
            </p>
          </div>
          <label className="relative block">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="field-input is-sm !pl-10"
              placeholder="Find a section by number or title"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <div className="flex gap-3 text-[13px]">
            <button className="text-btn" onClick={() => setExpanded(new Set(rows.filter((r) => r.section.children?.length).map((r) => r.section.id)))}>
              Expand all
            </button>
            <button className="text-btn" onClick={() => setExpanded(new Set())}>
              Collapse all
            </button>
          </div>
        </header>
        <ul className="border-t border-[rgba(20,20,60,0.09)] max-h-[70vh] overflow-y-auto">
          {rows.map(({ section, depth }) => {
            if (!isShown(section.id)) return null;
            const owner = ownerOf(section.id);
            const inside = owner ? [] : assignedInside(section.id);
            const included = includedBySelection(section.id);
            const checked = selectedSet.has(section.id) || included;
            const disabled = !!owner || inside.length > 0 || included;
            const hasKids = !!section.children?.length;
            const open = visibleIds ? true : expanded.has(section.id);
            return (
              <li
                key={section.id}
                className={`flex items-center gap-2 pr-4 py-2 border-b border-[rgba(20,20,60,0.05)] last:border-0 ${checked && !included ? 'bg-primary-50/60' : ''}`}
                style={{ paddingLeft: 12 + depth * 20 }}
              >
                <button
                  className={`w-7 h-7 grid place-items-center rounded-full text-muted hover:bg-[rgba(20,20,60,0.06)] shrink-0 ${hasKids ? '' : 'invisible'}`}
                  onClick={() =>
                    setExpanded((prev) => {
                      const next = new Set(prev);
                      if (next.has(section.id)) next.delete(section.id);
                      else next.add(section.id);
                      return next;
                    })
                  }
                  aria-label={open ? `Collapse ${section.id}` : `Expand ${section.id}`}
                  aria-expanded={open}
                  tabIndex={hasKids ? 0 : -1}
                >
                  {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <label className={`flex items-center gap-3 min-w-0 flex-1 ${disabled ? 'cursor-default' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    className="w-[18px] h-[18px] accent-[#2424FF] shrink-0"
                    checked={checked || !!owner}
                    disabled={disabled}
                    onChange={() => toggle(section.id)}
                  />
                  <span className="text-[13px] font-semibold text-muted tabular shrink-0">{section.id}</span>
                  <span className={`text-[14px] truncate ${depth === 0 ? 'font-semibold text-ink' : 'text-body'}`}>
                    {section.title}
                  </span>
                </label>
                <span className="text-[12px] text-muted tabular shrink-0 hidden sm:inline">
                  {itemCount.get(section.id)} items
                </span>
                {owner ? (
                  <span
                    className="inline-flex items-center gap-1.5 h-6 pl-0.5 pr-2.5 rounded-full bg-[rgba(20,20,60,0.06)] text-[12px] font-semibold text-ink shrink-0 max-w-[160px]"
                    title={owner.sectionId === section.id ? `Assigned to ${owner.assigneeName}` : `Part of ${owner.sectionId}, assigned to ${owner.assigneeName}`}
                  >
                    <span className="avatar w-5 h-5 text-[9px]">{initials(owner.assigneeName)}</span>
                    <span className="truncate">{owner.assigneeName}</span>
                  </span>
                ) : inside.length > 0 ? (
                  <span className="text-[12px] text-muted shrink-0 hidden md:inline" title={inside.map((a) => `${a.sectionId}: ${a.assigneeName}`).join('\n')}>
                    {inside.length} part{inside.length === 1 ? '' : 's'} assigned
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {/* --- Assign panel and current assignments --- */}
      <div className="grid gap-6 xl:sticky xl:top-24">
        <section className="card p-6 grid gap-4">
          <h2 className="section-title">
            {selected.length === 0 ? 'Assign sections' : `Assign ${selected.length} section${selected.length === 1 ? '' : 's'}`}
          </h2>
          {selected.length === 0 ? (
            <p className="text-[14px] text-muted">Tick the sections on the left that one person should gather evidence for.</p>
          ) : (
            <div>
              <div className="flex flex-wrap gap-1.5">
                {selected.map((id) => (
                  <span key={id} className="chip">
                    {id}
                    <button onClick={() => toggle(id)} aria-label={`Remove ${id}`} className="-mr-1 w-4 h-4 grid place-items-center rounded-full hover:bg-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <p className="text-[13px] text-muted mt-2 tabular">{selectedItems} evidence items in total</p>
            </div>
          )}

          <label className="field">
            <span className="field-label">Assign to</span>
            <select className="field-input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Choose a person</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.role === 'admin' ? ' (admin)' : ''}
                </option>
              ))}
            </select>
            <Link href="/admin/team" className="text-btn text-[13px] mt-1">
              <UserPlus className="w-3.5 h-3.5" /> Add someone to the team
            </Link>
          </label>
          <label className="field">
            <span className="field-label">Due date</span>
            <input type="date" className="field-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Brief for them</span>
            <textarea
              className="field-input"
              rows={3}
              placeholder="e.g. Pull the latest SLA, the on-call rota and two incident reports from Q3."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </label>
          {error && <p className="form-notice form-error">{error}</p>}
          {notice && <p className="form-notice form-info">{notice}</p>}
          <button className="btn btn-primary btn-block" disabled={busy || selected.length === 0 || !assigneeId} onClick={assign}>
            {busy ? 'Assigning' : assignee ? `Assign to ${assignee.name.split(' ')[0]}` : 'Assign'}
          </button>
        </section>

        <section className="card overflow-hidden">
          <header className="px-6 pt-5 pb-3">
            <h2 className="section-title">Current assignments</h2>
          </header>
          {assignments.length === 0 ? (
            <p className="px-6 pb-6 text-[14px] text-muted">None yet.</p>
          ) : (
            <ul className="border-t border-[rgba(20,20,60,0.09)] max-h-[480px] overflow-y-auto">
              {assignments.map((a) => (
                <li key={a.id} className="px-6 py-3.5 border-b border-[rgba(20,20,60,0.06)] last:border-0 grid gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink truncate">
                        <span className="text-muted tabular mr-1.5">{a.sectionId}</span>
                        {findSection(sections, a.sectionId)?.title || a.sectionTitle}
                      </p>
                    </div>
                    <StatusPill status={a.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="field-input is-sm flex-1 !min-w-[180px]"
                      value={a.assigneeId}
                      onChange={(e) => patch(a, { assigneeId: e.target.value })}
                      aria-label={`Owner of ${a.sectionId}`}
                    >
                      {!people.some((p) => p.id === a.assigneeId) && <option value={a.assigneeId}>{a.assigneeName}</option>}
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="date"
                      className="field-input is-sm !w-[150px]"
                      value={a.dueDate || ''}
                      onChange={(e) => patch(a, { dueDate: e.target.value || null })}
                      aria-label={`Due date for ${a.sectionId}`}
                    />
                    <button
                      className="w-9 h-9 grid place-items-center rounded-full text-muted hover:text-[#C4284F] hover:bg-[#FFF1F4] shrink-0"
                      onClick={() => remove(a)}
                      title="Take this section off them. Their uploads and verdicts stay."
                      aria-label={`Remove assignment ${a.sectionId}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
