import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { postingsApi } from '@/features/manager/api/postingsApi';
import type { JobPostingStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { PostingStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, TableShell, formatDate } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: JobPostingStatus | '' }> = [
  { label: 'To validate', value: 'PENDING_APPROVAL' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'All', value: '' },
];

export function HrPostingsListPage() {
  const [status, setStatus] = useState<JobPostingStatus | ''>('PENDING_APPROVAL');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['postings', { status, page: 1, size: 100 }],
    queryFn: () => postingsApi.listPostings({ status, page: 1, size: 100 }),
  });
  const postings = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Job Postings"
        subtitle="Validate AHP weights, publish postings submitted by recruiters, and follow their lifecycle."
      />
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading postings...</p>
        </Card>
      ) : isError ? (
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Unable to load postings.</p>
        </Card>
      ) : postings.length === 0 ? (
        <EmptyState
          title={status === 'PENDING_APPROVAL' ? 'Nothing to validate' : 'No postings found'}
          description="Postings appear here once a recruiter submits them with their distribution strategy."
        />
      ) : (
        <TableShell head={['Title', 'Location', 'Contract', 'Closing date', 'Version', 'Status', '']}>
          {postings.map((p) => (
            <tr key={p.id} className="transition-colors hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{p.title}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{p.location ?? '—'}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{p.contract_type ?? '—'}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(p.closing_date)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">v{p.version}</td>
              <td className="px-5 py-4">
                <PostingStatusBadge status={p.status} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  to={`/postings/${p.id}`}
                  className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  {p.status === 'PENDING_APPROVAL' ? 'Validate' : 'Open'}
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
