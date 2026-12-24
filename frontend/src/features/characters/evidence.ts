import type { EvidenceRow } from '../../services/precinct';

// A quote row is not a report. Keep the original rows for review and count
// only rows that can be traced to a source within this character's file.
export function groupClues(rows: EvidenceRow[]) {
  const groups = new Map<string, EvidenceRow[]>();
  for (const entry of rows) {
    if (!entry.reportId) continue;
    const key = (entry.clue || 'Reported sightings').trim().toLowerCase();
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  return [...groups]
    .map(([key, entries]) => ({
      key,
      title: entries[0].clue || 'Reported sightings',
      entries,
      reports: new Set(entries.map((e) => e.reportId)).size,
      days: new Set(entries.map((e) => e.day)).size,
    }))
    .sort((a, b) => b.reports - a.reports);
}
