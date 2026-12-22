import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { hrApi } from '@/features/hr/api/hrApi';
import { usePostingTitles } from '@/features/hr/api/lookups';
import type { ApplicationStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { ApplicationStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, TableShell, formatDate } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: ApplicationStatus | '' }> = [
  { label: 'Awaiting decision', value: 'EVALUATED' },
  { label: 'In evaluation', value: 'IN_EVALUATION' },
  { label: 'Shortlisted', value: 'SHORTLISTED' },
  { label: 'Hired', value: 'HIRED' },
  { label: 'Not selected', value: 'NOT_SELECTED' },
  { label: 'All', value: '' },
];

export function HrApplicationsPage() {
  const [status, setStatus] = useState<ApplicationStatus | ''>('EVALUATED');
  const postingTitle = usePostingTitles();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['hr', 'applications', { status }],
    queryFn: () => hrApi.listApplications({ status }),
  });
  const applications = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Applications"
        subtitle="Evaluated applications forwarded by recruiters. Review the synthesis and record the final decision."
      />
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading applications...</p>
        </Card>
      ) : isError ? (
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Unable to load applications.</p>
        </Card>
      ) : applications.length === 0 ? (
        <EmptyState
          title={status === 'EVALUATED' ? 'No application awaiting a decision' : 'No applications found'}
          description="An application appears in “Awaiting decision” once the recruiter forwards it to HR."
        />
      ) : (
        <TableShell head={['Candidate', 'Job posting', 'Applied', 'Status', '']}>
          {applications.map((a) => (
            <tr key={a.id} className="transition-colors hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4">
                <p className="font-semibold text-[var(--doxa-text-primary)]">
                  {a.candidate ? `${a.candidate.first_name} ${a.candidate.last_name}` : '—'}
                </p>
                <p className="text-xs text-[var(--doxa-text-muted)]">{a.candidate?.email}</p>
              </td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{postingTitle(a.job_posting_id)}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(a.applied_at)}</td>
              <td className="px-5 py-4">
                <ApplicationStatusBadge status={a.status} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  to={`/applications/${a.id}`}
                  className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  {a.status === 'EVALUATED' ? 'Decide' : 'Open'}
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
