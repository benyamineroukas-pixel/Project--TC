import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { recommendationLabel } from '@/features/evaluator/api/evaluatorApi';
import { candidateName, useEvaluatorData } from '@/features/evaluator/api/useEvaluatorData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Alert, FilterPills, StatCard, TableShell, formatDate } from '@/components/ui/Form';

type Filter = 'ALL' | 'DRAFT' | 'SUBMITTED';

const FILTERS: Array<{ label: string; value: Filter }> = [
  { label: 'All', value: 'ALL' },
  { label: 'Drafts', value: 'DRAFT' },
  { label: 'Submitted', value: 'SUBMITTED' },
];

/** Every report I have started: drafts to finish and final submitted reports. */
export function MyEvaluationsPage() {
  const postingTitle = usePostingTitles();
  const [filter, setFilter] = useState<Filter>('ALL');
  const { assignments, isLoading, evaluationsLoading, error } = useEvaluatorData();

  const withReport = assignments.filter((a) => a.evaluation);
  const submitted = withReport.filter((a) => a.evaluation?.submitted_at);
  const drafts = withReport.filter((a) => !a.evaluation?.submitted_at);
  const pending = assignments.filter((a) => a.state === 'TO_EVALUATE');
  const scores = submitted.map((a) => a.evaluation?.overall_score).filter((s): s is number => s != null);
  const average = scores.length ? (scores.reduce((x, y) => x + y, 0) / scores.length).toFixed(1) : '—';

  const list = (filter === 'DRAFT' ? drafts : filter === 'SUBMITTED' ? submitted : withReport).sort((a, b) =>
    (b.evaluation?.updated_at ?? '').localeCompare(a.evaluation?.updated_at ?? ''),
  );
  const loading = isLoading || evaluationsLoading;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="My evaluations" subtitle="Your evaluation reports. A submitted report is final." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Submitted" value={loading ? '—' : submitted.length} accent="green" />
        <StatCard label="Drafts" value={loading ? '—' : drafts.length} accent="amber" />
        <StatCard label="Not started" value={loading ? '—' : pending.length} hint="Completed interviews without a report" accent="blue" />
        <StatCard label="Average overall score" value={loading ? '—' : average} hint="Submitted reports, out of 5" />
      </div>

      {pending.length > 0 && (
        <Alert tone="warning">
          {pending.length} completed interview(s) still need your report.{' '}
          <Link to="/assigned" className="font-semibold underline">
            Open assigned evaluations
          </Link>
        </Alert>
      )}

      <FilterPills options={FILTERS} value={filter} onChange={setFilter} />

      {loading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading your reports...</p>
        </Card>
      ) : list.length === 0 ? (
        <EmptyState title="No report" description="Reports appear here once you start one on a completed interview." />
      ) : (
        <TableShell head={['Candidate', 'Job posting', 'Interview', 'Overall', 'Recommendation', 'Status', '']}>
          {list.map((a) => {
            const e = a.evaluation!;
            return (
              <tr key={e.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
                <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{candidateName(a.application)}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{a.application ? postingTitle(a.application.job_posting_id) : '—'}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{formatDate(a.interview.scheduled_at)}</td>
                <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{e.overall_score != null ? `${e.overall_score}/5` : '—'}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{recommendationLabel(e.recommendation)}</td>
                <td className="px-5 py-4">
                  {e.submitted_at ? <Badge tone="green">Submitted {formatDate(e.submitted_at)}</Badge> : <Badge tone="amber">Draft</Badge>}
                </td>
                <td className="px-5 py-4 text-right">
                  <Link to={`/evaluations/${a.interview.id}`} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
                    {e.submitted_at ? 'View' : 'Continue'}
                  </Link>
                </td>
              </tr>
            );
          })}
        </TableShell>
      )}
    </div>
  );
}
