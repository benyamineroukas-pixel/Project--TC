import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import type { JobPostingStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PostingStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, TableShell, formatDate } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: JobPostingStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Pending HR', value: 'PENDING_APPROVAL' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Closed', value: 'CLOSED' },
];

export function RecruiterPostingsListPage() {
  const [status, setStatus] = useState<JobPostingStatus | ''>('');
  const { data, isLoading } = useQuery({
    queryKey: ['recruiter', 'postings', status],
    queryFn: () => recruiterApi.listPostings({ status }),
  });
  const postings = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Job Postings"
        subtitle="Write postings, define their evaluation criteria and submit them to HR for publication."
        actions={
          <Link to="/assignments">
            <Button>
              <Plus className="h-4 w-4" />
              New from assignment
            </Button>
          </Link>
        }
      />
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />
      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading postings...</p>
        </Card>
      ) : postings.length === 0 ? (
        <EmptyState title="No postings" description="Create a posting from an approved assignment." />
      ) : (
        <TableShell head={['Title', 'Location', 'Contract', 'Closing date', 'Version', 'Status', '']}>
          {postings.map((p) => (
            <tr key={p.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{p.title}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{p.location ?? '—'}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{p.contract_type ?? '—'}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(p.closing_date)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">v{p.version}</td>
              <td className="px-5 py-4">
                <PostingStatusBadge status={p.status} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link to={`/postings/${p.id}`} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
                  {p.status === 'DRAFT' ? 'Edit' : 'Open'}
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
