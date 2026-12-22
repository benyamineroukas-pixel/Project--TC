import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, CalendarPlus, CheckCircle2, ClipboardCheck, GitBranch, RefreshCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { candidateName } from '@/features/coordinator/api/coordinatorApi';
import { WORKFLOW_STAGES, useCoordinatorData } from '@/features/coordinator/api/useCoordinatorData';
import { Card } from '@/components/ui/Card';
import { Alert, StatCard, formatDate } from '@/components/ui/Form';
import { InterviewStatusBadge } from '@/components/ui/Badge';

function Row({ to, title, meta, right }: { to: string; title: string; meta: string; right?: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3 transition-colors hover:bg-[var(--doxa-surface-muted)]"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{title}</p>
        <p className="mt-0.5 truncate text-xs text-[var(--doxa-text-muted)]">{meta}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <ArrowRight className="h-4 w-4 text-[var(--doxa-text-muted)]" />
      </div>
    </Link>
  );
}

function Panel({ icon, title, link, children, empty }: { icon: ReactNode; title: string; link: string; children: ReactNode[]; empty: string }) {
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
        {children.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-4 text-sm text-[var(--doxa-text-secondary)]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{empty}</span>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}

export function CoordinatorDashboard() {
  const { user } = useAuth();
  const postingTitle = usePostingTitles();
  const { pipeline, applicationsById, interviews, isLoading, error } = useCoordinatorData();

  const toSchedule = pipeline.filter((p) => p.stage === 'TO_SCHEDULE');
  const awaitingEvaluations = pipeline.filter((p) => p.stage === 'DONE');
  const proposed = interviews.filter((i) => i.status === 'PROPOSED');
  const reschedule = interviews.filter((i) => i.status === 'RESCHEDULE_REQUESTED');
  const upcoming = interviews
    .filter((i) => ['PROPOSED', 'CONFIRMED'].includes(i.status))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const value = (n: number) => (isLoading ? '—' : n);
  const who = (applicationId: string) => {
    const app = applicationsById.get(applicationId);
    return app ? `${candidateName(app)} · ${postingTitle(app.job_posting_id)}` : 'Application';
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--doxa-text-primary)]">
          Welcome back, {user?.first_name}
        </h1>
        <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">
          Coordinator Workspace · Schedule interviews, assign evaluators and follow evaluations until candidates are ready for HR.
        </p>
      </div>

      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="To schedule" value={value(toSchedule.length)} hint="Shortlisted candidates" accent="blue" />
        <StatCard label="Awaiting confirmation" value={value(proposed.length)} hint="Proposed interviews" />
        <StatCard label="Reschedule requests" value={value(reschedule.length)} hint="Candidates asked for a new date" accent="amber" />
        <StatCard label="Awaiting evaluations" value={value(awaitingEvaluations.length)} hint="Interviews done, reports pending" accent="green" />
      </div>

      {/* Compact pipeline overview */}
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[var(--doxa-focus-green)]" />
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluation workflow</h2>
          </div>
          <Link to="/workflow" className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
            Open board
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          {WORKFLOW_STAGES.map((s, index) => {
            const count = pipeline.filter((p) => p.stage === s.key).length;
            return (
              <div key={s.key} className="rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">
                  {index + 1}. {s.label}
                </p>
                <p className="mt-1 text-2xl font-bold text-[var(--doxa-text-primary)]">{isLoading ? '—' : count}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={<CalendarPlus className="h-4 w-4 text-sky-700" />} title="Candidates to schedule" link="/workflow" empty="Every shortlisted candidate has an interview.">
          {toSchedule.slice(0, 5).map((p) => (
            <Row
              key={p.application.id}
              to={`/operations?schedule=${p.application.id}`}
              title={candidateName(p.application)}
              meta={`${postingTitle(p.application.job_posting_id)} · shortlisted`}
              right={<span className="text-xs font-semibold text-[var(--doxa-focus-green)]">Schedule</span>}
            />
          ))}
        </Panel>

        <Panel icon={<RefreshCcw className="h-4 w-4 text-amber-700" />} title="Reschedule requests" link="/operations" empty="No reschedule request.">
          {reschedule.slice(0, 5).map((i) => (
            <Row key={i.id} to={`/operations?interview=${i.id}`} title={who(i.application_id)} meta={`Was ${formatDate(i.scheduled_at, true)}`} right={<InterviewStatusBadge status={i.status} />} />
          ))}
        </Panel>

        <Panel icon={<CalendarClock className="h-4 w-4 text-[var(--doxa-text-secondary)]" />} title="Upcoming interviews" link="/operations" empty="No upcoming interview.">
          {upcoming.slice(0, 5).map((i) => (
            <Row key={i.id} to={`/operations?interview=${i.id}`} title={formatDate(i.scheduled_at, true)} meta={`${who(i.application_id)} · ${i.location ?? 'No location'}`} right={<InterviewStatusBadge status={i.status} />} />
          ))}
        </Panel>

        <Panel icon={<ClipboardCheck className="h-4 w-4 text-[var(--doxa-focus-green)]" />} title="Awaiting evaluations" link="/workflow" empty="No evaluation pending.">
          {awaitingEvaluations.slice(0, 5).map((p) => (
            <Row
              key={p.application.id}
              to={p.interview ? `/operations?interview=${p.interview.id}` : '/operations'}
              title={candidateName(p.application)}
              meta={`${postingTitle(p.application.job_posting_id)} · interview ${formatDate(p.interview?.scheduled_at)}`}
            />
          ))}
        </Panel>
      </div>
    </div>
  );
}
