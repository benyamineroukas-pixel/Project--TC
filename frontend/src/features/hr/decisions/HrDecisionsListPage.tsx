import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { hrApi } from '@/features/hr/api/hrApi';
import { useUserNames } from '@/features/hr/api/lookups';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { DecisionStateBadge, DecisionTypeBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, TableShell, formatDate } from '@/components/ui/Form';

type Filter = 'pending' | 'all';

export function HrDecisionsListPage() {
  const [filter, setFilter] = useState<Filter>('pending');
  const userName = useUserNames();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['hr', 'decisions', { pending: filter === 'pending' }],
    queryFn: () => hrApi.listDecisions({ pending_manager_approval: filter === 'pending' ? true : undefined }),
  });
  const decisions = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Decisions"
        subtitle="Decisions recorded by HR. Each becomes final once the requesting manager approves it."
      />
      <FilterPills<Filter>
        options={[
          { label: 'Pending manager approval', value: 'pending' },
          { label: 'All decisions', value: 'all' },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading decisions...</p>
        </Card>
      ) : isError ? (
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Unable to load decisions.</p>
        </Card>
      ) : decisions.length === 0 ? (
        <EmptyState
          title={filter === 'pending' ? 'No decision pending' : 'No decision recorded yet'}
          description="Record a decision from an evaluated application."
        />
      ) : (
        <TableShell head={['Decision', 'Rationale', 'Decided by', 'Decided at', 'State', '']}>
          {decisions.map((d) => (
            <tr key={d.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4">
                <DecisionTypeBadge decision={d.decision} />
              </td>
              <td className="max-w-sm truncate px-5 py-4 text-[var(--doxa-text-secondary)]">{d.reason || '—'}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{userName(d.decided_by)}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(d.decided_at)}</td>
              <td className="px-5 py-4">
                <DecisionStateBadge approvedAt={d.manager_approved_at} />
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  to={`/applications/${d.application_id}`}
                  className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  Open application
                </Link>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
