import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { ASSIGNMENT_STATE_LABELS, candidateName, useEvaluatorData } from '@/features/evaluator/api/useEvaluatorData';
import type { AssignmentState } from '@/features/evaluator/api/useEvaluatorData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge, InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, FilterPills, TableShell, formatDate } from '@/components/ui/Form';

type Filter = 'TODO' | 'UPCOMING' | 'SUBMITTED' | 'ALL';

const FILTERS: Array<{ label: string; value: Filter }> = [
  { label: 'To do', value: 'TODO' },
  { label: 'Upcoming', value: 'UPCOMING' },
  { label: 'Submitted', value: 'SUBMITTED' },
  { label: 'All', value: 'ALL' },
];

const IN_FILTER: Record<Filter, AssignmentState[]> = {
  TODO: ['TO_COMPLETE', 'TO_EVALUATE', 'DRAFT'],
  UPCOMING: ['UPCOMING', 'TO_COMPLETE'],
  SUBMITTED: ['SUBMITTED'],
  ALL: ['UPCOMING', 'TO_COMPLETE', 'TO_EVALUATE', 'DRAFT', 'SUBMITTED', 'CANCELLED'],
};

const STATE_TONE: Record<AssignmentState, 'neutral' | 'blue' | 'amber' | 'green' | 'red' | 'lime'> = {
  UPCOMING: 'neutral',
  TO_COMPLETE: 'blue',
  TO_EVALUATE: 'amber',
  DRAFT: 'amber',
  SUBMITTED: 'green',
  CANCELLED: 'red',
};

const ACTION: Record<AssignmentState, string> = {
  UPCOMING: 'View',
  TO_COMPLETE: 'Open',
  TO_EVALUATE: 'Evaluate',
  DRAFT: 'Continue',
  SUBMITTED: 'View report',
  CANCELLED: 'View',
};

/** Interviews the coordinator assigned to me, with what I have to do on each. */
export function AssignedEvaluationsPage() {
  const postingTitle = usePostingTitles();
  const [filter, setFilter] = useState<Filter>('TODO');
  const { assignments, isLoading, error } = useEvaluatorData();
  const list = assignments
    .filter((a) => IN_FILTER[filter].includes(a.state))
    .sort((a, b) => a.interview.scheduled_at.localeCompare(b.interview.scheduled_at));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Assigned evaluations" subtitle="Interviews you were assigned to by the coordinator." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}
      <FilterPills options={FILTERS} value={filter} onChange={setFilter} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading assignments...</p>
        </Card>
      ) : list.length === 0 ? (
        <EmptyState title="Nothing here" description="No assignment matches this filter." />
      ) : (
        <TableShell head={['Candidate', 'Job posting', 'Interview', 'Interview status', 'My report', '']}>
          {list.map((a) => (
            <tr key={a.interview.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{candidateName(a.application)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{a.application ? postingTitle(a.application.job_posting_id) : '—'}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">
                {formatDate(a.interview.scheduled_at, true)}
                <div className="text-xs text-[var(--doxa-text-muted)]">{a.interview.location ?? 'No location'}</div>
              </td>
              <td className="px-5 py-4">
                <InterviewStatusBadge status={a.interview.status} />
              </td>
              <td className="px-5 py-4">
                <Badge tone={STATE_TONE[a.state]}>{ASSIGNMENT_STATE_LABELS[a.state]}</Badge>
              </td>
              <td className="px-5 py-4 text-right">
                <Link to={`/evaluations/${a.interview.id}`} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
                  {ACTION[a.state]}
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
