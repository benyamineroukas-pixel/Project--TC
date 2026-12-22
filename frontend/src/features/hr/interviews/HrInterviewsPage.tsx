import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { hrApi } from '@/features/hr/api/hrApi';
import type { InterviewStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { InterviewStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, FilterPills, TableShell, formatDate } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: InterviewStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Proposed', value: 'PROPOSED' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Reschedule requested', value: 'RESCHEDULE_REQUESTED' },
  { label: 'Completed', value: 'COMPLETED' },
];

/** Read-only for HR and recruiters: scheduling belongs to the internal evaluator (API permission matrix). */
export function HrInterviewsPage() {
  const { user } = useAuth();
  const isHr = user?.role === 'HR';
  const [status, setStatus] = useState<InterviewStatus | ''>('');
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'interviews', status],
    queryFn: () => hrApi.listInterviews({ status }),
  });
  const interviews = [...(data?.items ?? [])].sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Interviews" subtitle="Follow the interview calendar across all recruitments." />
      <Alert tone="info">Interviews are scheduled by the internal evaluator. This calendar is read-only.</Alert>
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading interviews...</p>
        </Card>
      ) : interviews.length === 0 ? (
        <EmptyState title="No interviews" description="No interview matches this filter." />
      ) : (
        <TableShell head={['Date', 'Location', 'Notes', 'Status', '']}>
          {interviews.map((i) => (
            <tr key={i.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{formatDate(i.scheduled_at, true)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{i.location ?? '—'}</td>
              <td className="max-w-xs truncate px-5 py-4 text-[var(--doxa-text-secondary)]">{i.notes ?? '—'}</td>
              <td className="px-5 py-4">
                <InterviewStatusBadge status={i.status} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  to={isHr ? `/applications/${i.application_id}` : '/preprocessing'}
                  className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  Application
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
