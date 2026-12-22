import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Briefcase, CheckCircle2, FileText, Gavel, Scale } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { requestsApi } from '@/features/manager/api/requestsApi';
import { postingsApi } from '@/features/manager/api/postingsApi';
import { hrApi } from '@/features/hr/api/hrApi';
import { notificationsApi } from '@/features/notifications/notificationsApi';
import { useStructureNames, useUserNames } from '@/features/hr/api/lookups';
import { Card } from '@/components/ui/Card';
import { StatCard, formatDate } from '@/components/ui/Form';
import { DecisionTypeBadge, PostingStatusBadge, RequestStatusBadge } from '@/components/ui/Badge';

function QueueItem({ to, title, meta, badge }: { to: string; title: string; meta: string; badge?: ReactNode }) {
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
        {badge}
        <ArrowRight className="h-4 w-4 text-[var(--doxa-text-muted)]" />
      </div>
    </Link>
  );
}

function QueueCard({
  icon,
  title,
  link,
  linkLabel,
  empty,
  children,
  count,
}: {
  icon: ReactNode;
  title: string;
  link: string;
  linkLabel: string;
  empty: string;
  children: ReactNode[];
  count: number;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">{title}</h2>
        </div>
        <Link to={link} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
          {linkLabel}
        </Link>
      </div>
      <div className="mt-4 space-y-2.5">
        {count === 0 ? (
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

export function HrDashboard() {
  const { user } = useAuth();
  const userName = useUserNames();
  const structureName = useStructureNames();

  const submittedQuery = useQuery({
    queryKey: ['requests', { status: 'SUBMITTED', page: 1, size: 50 }],
    queryFn: () => requestsApi.listRequests({ status: 'SUBMITTED', page: 1, size: 50 }),
  });
  const pendingPostingsQuery = useQuery({
    queryKey: ['postings', { status: 'PENDING_APPROVAL', page: 1, size: 50 }],
    queryFn: () => postingsApi.listPostings({ status: 'PENDING_APPROVAL', page: 1, size: 50 }),
  });
  const evaluatedQuery = useQuery({
    queryKey: ['hr', 'applications', { status: 'EVALUATED' }],
    queryFn: () => hrApi.listApplications({ status: 'EVALUATED' }),
  });
  const pendingDecisionsQuery = useQuery({
    queryKey: ['hr', 'decisions', { pending: true }],
    queryFn: () => hrApi.listDecisions({ pending_manager_approval: true }),
  });
  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationsApi.unreadCount(),
  });

  const submitted = submittedQuery.data?.items ?? [];
  const pendingPostings = pendingPostingsQuery.data?.items ?? [];
  const evaluated = evaluatedQuery.data?.items ?? [];
  const pendingDecisions = pendingDecisionsQuery.data?.items ?? [];
  const dash = (loading: boolean, n: number) => (loading ? '—' : n);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--doxa-text-primary)]">
            Welcome back, {user?.first_name}
          </h1>
          <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">
            HR Workspace · Review requests, publish postings, validate AHP weights and record final decisions.
          </p>
        </div>
        <Link
          to="/notifications"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--doxa-border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--doxa-text-primary)] hover:bg-[var(--doxa-surface-muted)]"
        >
          <Bell className="h-4 w-4" />
          {unreadQuery.data?.count ?? 0} unread
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Requests to review"
          value={dash(submittedQuery.isLoading, submitted.length)}
          hint="Submitted by managers"
          accent="blue"
        />
        <StatCard
          label="Postings to validate"
          value={dash(pendingPostingsQuery.isLoading, pendingPostings.length)}
          hint="Awaiting publication"
          accent="amber"
        />
        <StatCard
          label="Awaiting decision"
          value={dash(evaluatedQuery.isLoading, evaluated.length)}
          hint="Applications forwarded to HR"
          accent="green"
        />
        <StatCard
          label="Pending manager sign-off"
          value={dash(pendingDecisionsQuery.isLoading, pendingDecisions.length)}
          hint="Your decisions not yet final"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <QueueCard
          icon={<FileText className="h-4 w-4 text-sky-700" />}
          title="Recruitment requests to review"
          link="/requests"
          linkLabel="All requests"
          empty="No request is waiting for your review."
          count={submitted.length}
        >
          {submitted.slice(0, 5).map((r) => (
            <QueueItem
              key={r.id}
              to={`/requests/${r.id}`}
              title={r.title}
              meta={`${userName(r.manager_id)} · ${structureName(r.structure_id)} · ${r.number_of_positions} position${r.number_of_positions > 1 ? 's' : ''}`}
              badge={<RequestStatusBadge status={r.status} />}
            />
          ))}
        </QueueCard>

        <QueueCard
          icon={<Briefcase className="h-4 w-4 text-amber-700" />}
          title="Job postings to validate"
          link="/postings"
          linkLabel="All postings"
          empty="No posting is waiting for validation."
          count={pendingPostings.length}
        >
          {pendingPostings.slice(0, 5).map((p) => (
            <QueueItem
              key={p.id}
              to={`/postings/${p.id}`}
              title={p.title}
              meta={`${p.location ?? 'No location'} · ${p.contract_type ?? '—'} · v${p.version}`}
              badge={<PostingStatusBadge status={p.status} />}
            />
          ))}
        </QueueCard>

        <QueueCard
          icon={<Gavel className="h-4 w-4 text-[var(--doxa-focus-green)]" />}
          title="Applications awaiting your decision"
          link="/applications"
          linkLabel="All applications"
          empty="No evaluated application is waiting for a decision."
          count={evaluated.length}
        >
          {evaluated.slice(0, 5).map((a) => (
            <QueueItem
              key={a.id}
              to={`/applications/${a.id}`}
              title={a.candidate ? `${a.candidate.first_name} ${a.candidate.last_name}` : 'Candidate'}
              meta={`Applied ${formatDate(a.applied_at)}`}
            />
          ))}
        </QueueCard>

        <QueueCard
          icon={<Scale className="h-4 w-4 text-[var(--doxa-text-secondary)]" />}
          title="Decisions pending manager approval"
          link="/decisions"
          linkLabel="All decisions"
          empty="Every decision you recorded is final."
          count={pendingDecisions.length}
        >
          {pendingDecisions.slice(0, 5).map((d) => (
            <QueueItem
              key={d.id}
              to={`/applications/${d.application_id}`}
              title={d.reason || 'No rationale'}
              meta={`Recorded ${formatDate(d.decided_at)}`}
              badge={<DecisionTypeBadge decision={d.decision} />}
            />
          ))}
        </QueueCard>
      </div>
    </div>
  );
}
