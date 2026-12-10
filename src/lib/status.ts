export type ProjectStatus = 'live' | 'in-progress' | 'coming' | 'concept';

const labels: Record<Exclude<ProjectStatus, 'coming'>, string> = {
  live: 'Live',
  'in-progress': 'In progress',
  concept: 'Concept build',
};

export function badgeText(status: ProjectStatus, statusNote?: string): string {
  if (status === 'coming') {
    if (!statusNote) throw new Error('A "coming" project needs a statusNote saying when it launches.');
    return statusNote;
  }
  return statusNote ?? labels[status];
}
