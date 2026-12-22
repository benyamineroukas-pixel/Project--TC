import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { requestsApi } from '@/features/manager/api/requestsApi';
import { useStructureNames, useUserNames } from '@/features/hr/api/lookups';
import type { RequestStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { RequestStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, TableShell, formatDate } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: RequestStatus | '' }> = [
  { label: 'To review', value: 'SUBMITTED' },
  { label: 'Clarification requested', value: 'NEEDS_CLARIFICATION' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'All', value: '' },
];

export function HrRequestsListPage() {
  const [status, setStatus] = useState<RequestStatus | ''>('SUBMITTED');
  const userName = useUserNames();
  const structureName = useStructureNames();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['requests', { status, page: 1, size: 100 }],
    queryFn: () => requestsApi.listRequests({ status, page: 1, size: 100 }),
  });
  // Drafts belong to the manager: HR only works on submitted requests.
  const requests = (data?.items ?? []).filter((r) => r.status !== 'DRAFT');

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Recruitment Requests"
        subtitle="Review hiring needs submitted by managers: approve, reject, or ask for clarification."
      />
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading requests...</p>
        </Card>
      ) : isError ? (
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Unable to load requests.</p>
        </Card>
      ) : requests.length === 0 ? (
        <EmptyState
          title={status === 'SUBMITTED' ? 'Nothing to review' : 'No requests found'}
          description="Requests appear here once a manager submits them to HR."
        />
      ) : (
        <TableShell head={['Role title', 'Manager', 'Structure', 'Positions', 'Urgency', 'Updated', 'Status', '']}>
          {requests.map((r) => (
            <tr key={r.id} className="transition-colors hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{r.title}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{userName(r.manager_id)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{structureName(r.structure_id)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{r.number_of_positions}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{r.urgency ?? '—'}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(r.updated_at)}</td>
              <td className="px-5 py-4">
                <RequestStatusBadge status={r.status} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  to={`/requests/${r.id}`}
                  className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  {r.status === 'SUBMITTED' ? 'Review' : 'Open'}
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
