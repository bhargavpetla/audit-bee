/**
 * Helpers for walking a program guide's section tree. Shared by the server
 * (permissions, progress) and the browser (pickers, checklists).
 */
import { ALL_SECTIONS_ID, EvidenceItem, ProgramSection, Tally } from './types';

export function findSection(
  sections: ProgramSection[],
  id: string
): ProgramSection | undefined {
  for (const section of sections) {
    if (section.id === id) return section;
    if (section.children) {
      const found = findSection(section.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/** Ids from the root down to (and including) the section, or [] if absent */
export function pathTo(sections: ProgramSection[], id: string): string[] {
  for (const section of sections) {
    if (section.id === id) return [section.id];
    if (section.children) {
      const rest = pathTo(section.children, id);
      if (rest.length) return [section.id, ...rest];
    }
  }
  return [];
}

export function descendantIds(section: ProgramSection): string[] {
  const ids: string[] = [];
  const walk = (list: ProgramSection[]) => {
    for (const s of list) {
      ids.push(s.id);
      if (s.children) walk(s.children);
    }
  };
  walk(section.children || []);
  return ids;
}

/** Does the subtree rooted at `rootId` contain `id` (or is it `id` itself)? */
export function isWithin(
  sections: ProgramSection[],
  rootId: string,
  id: string
): boolean {
  return pathTo(sections, id).includes(rootId);
}

export function collectItems(sections: ProgramSection[]): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  const walk = (list: ProgramSection[]) => {
    for (const s of list) {
      items.push(...s.evidenceItems);
      if (s.children) walk(s.children);
    }
  };
  walk(sections);
  return items;
}

export function countSections(sections: ProgramSection[]): number {
  return sections.reduce((n, s) => n + 1 + countSections(s.children || []), 0);
}

export function flattenSections(
  sections: ProgramSection[],
  depth = 0
): { section: ProgramSection; depth: number }[] {
  const out: { section: ProgramSection; depth: number }[] = [];
  for (const s of sections) {
    out.push({ section: s, depth });
    if (s.children) out.push(...flattenSections(s.children, depth + 1));
  }
  return out;
}

export function emptyTally(): Tally {
  return { total: 0, provided: 0, partial: 0, missing: 0, notChecked: 0 };
}

export function tallyItems(items: EvidenceItem[]): Tally {
  const t = emptyTally();
  for (const item of items) {
    t.total++;
    if (item.status === 'provided') t.provided++;
    else if (item.status === 'partial') t.partial++;
    else if (item.status === 'missing') t.missing++;
    else t.notChecked++;
  }
  return t;
}

export function addTally(a: Tally, b: Tally): Tally {
  return {
    total: a.total + b.total,
    provided: a.provided + b.provided,
    partial: a.partial + b.partial,
    missing: a.missing + b.missing,
    notChecked: a.notChecked + b.notChecked,
  };
}

/** Items with any verdict at all */
export function assessed(t: Tally): number {
  return t.total - t.notChecked;
}

/**
 * The roots a scope covers: the whole guide for ALL_SECTIONS_ID, otherwise the
 * one section (or nothing, if the id is unknown).
 */
export function scopeRoots(
  sections: ProgramSection[],
  scopeId: string
): ProgramSection[] {
  if (scopeId === ALL_SECTIONS_ID) return sections;
  const s = findSection(sections, scopeId);
  return s ? [s] : [];
}

/** Drop any id whose ancestor is also in the list, so subtrees never overlap */
export function topmost(sections: ProgramSection[], ids: string[]): string[] {
  const set = new Set(ids);
  return ids.filter((id) => {
    const path = pathTo(sections, id);
    return path.length > 0 && !path.slice(0, -1).some((p) => set.has(p));
  });
}

/**
 * IDs come back from the model loosely ("1.2-e1", "1.2 - E1"). Match the way
 * the checklist always has: exact, then whitespace and case, then dashes too.
 */
export function normalizeItemId(id: string): string {
  return id.replace(/[-\s]/g, '').toLowerCase();
}
