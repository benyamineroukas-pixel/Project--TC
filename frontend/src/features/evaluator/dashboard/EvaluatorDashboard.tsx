import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, PenLine } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { ASSIGNMENT_STATE_LABELS, candidateName, useEvaluatorData } from '@/features/evaluator/api/useEvaluatorData';
import type { Assignment } from '@/features/evaluator/api/useEvaluatorData';
import { Card } from '@/components/ui/Card';
import { Alert, StatCard, formatDate } from '@/components/ui/Form';
import { InterviewStatusBadge } from '@/components/ui/Badge';

function Panel({ icon, title, link, items, empty, render }: {
  icon: ReactNode;
  title: string;
  link: string;
  items: Assignment[];
  empty: string;
  render: (a: Assignment) => ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">{title}</h2>
        </div>
        <Link to={link} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
          View all
        </Link>
      </div>
      <div className="mt-4 space-y-2.5">
        {items.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-4 text-sm text-[var(--doxa-text-secondary)]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{empty}</span>
          </div>
        ) : (
          items.slice(0, 5).map(render)
        )}
      </div>
    </Card>
  );
}

export function EvaluatorDashboard() {
  const { user } = useAuth();
  const postingTitle = usePostingTitles();
  const { assignments, isLoading, error } = useEvaluatorData();

  const toWrite = assignments.filter((a) => a.state === 'TO_EVALUATE' || a.state === 'DRAFT');
  const upcoming = assignments
    .filter((a) => a.state === 'UPCOMING' || a.state === 'TO_COMPLETE')
    .sort((a, b) => a.interview.scheduled_at.localeCompare(b.interview.scheduled_at));
  const submitted = assignments.filter((a) => a.state === 'SUBMITTED');
  const value = (n: number) => (isLoading ? '—' : n);

  const row = (a: Assignment, right: ReactNode) => (
    <Link
      key={a.interview.id}
      to={`/evaluations/${a.interview.id}`}
      className="flex items-center justify-between gap-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3 transition-colors hover:bg-[var(--doxa-surface-muted)]"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{candidateName(a.application)}</p>
        <p className="mt-0.5 truncate text-xs text-[var(--doxa-text-muted)]">
          {a.application ? postingTitle(a.application.job_posting_id) : '—'} · {formatDate(a.interview.scheduled_at, true)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <ArrowRight className="h-4 w-4 text-[var(--doxa-text-muted)]" />
      </div>
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--doxa-text-primary)]">Welcome back, {user?.first_name}</h1>
        <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">
          Evaluator Workspace · Attend your interviews, score the criteria and submit your reports.
        </p>
      </div>
      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Assigned interviews" value={value(assignments.filter((a) => a.state !== 'CANCELLED').length)} hint="All your assignments" />
        <StatCard label="Upcoming" value={value(upcoming.length)} hint="Interviews still to take place" accent="blue" />
        <StatCard label="Reports to write" value={value(toWrite.length)} hint={`${toWrite.filter((a) => a.state === 'DRAFT').length} draft(s)`} accent="amber" />
        <StatCard label="Submitted" value={value(submitted.length)} hint="Final reports" accent="green" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          icon={<PenLine className="h-4 w-4 text-amber-700" />}
          title="Reports to write"
          link="/assigned"
          items={toWrite}
          empty="No report waiting for you."
          render={(a) => row(a, <span className="text-xs font-semibold text-amber-700">{ASSIGNMENT_STATE_LABELS[a.state]}</span>)}
        />
        <Panel
          icon={<CalendarClock className="h-4 w-4 text-sky-700" />}
          title="Upcoming interviews"
          link="/assigned"
          items={upcoming}
          empty="No upcoming interview."
          render={(a) => row(a, <InterviewStatusBadge status={a.interview.status} />)}
        />
      </div>

      <Panel
        icon={<ClipboardCheck className="h-4 w-4 text-[var(--doxa-focus-green)]" />}
        title="Recently submitted"
        link="/evaluations"
        items={[...submitted].sort((a, b) => (b.evaluation?.submitted_at ?? '').localeCompare(a.evaluation?.submitted_at ?? ''))}
        empty="No submitted report yet."
        render={(a) => row(a, <span className="text-xs font-semibold text-emerald-700">{a.evaluation?.overall_score ?? '—'}/5</span>)}
      />
    </div>
  );
}
