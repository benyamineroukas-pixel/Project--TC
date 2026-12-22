import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Briefcase, Calendar, CheckCircle2, ClipboardList, Filter, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { Card } from '@/components/ui/Card';
import { StatCard, formatDate } from '@/components/ui/Form';
import { InterviewStatusBadge, PostingStatusBadge } from '@/components/ui/Badge';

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

export function RecruiterDashboard() {
  const { user } = useAuth();
  const postingTitle = usePostingTitles();

  const requestsQuery = useQuery({ queryKey: ['recruiter', 'assignments'], queryFn: () => recruiterApi.listApprovedRequests() });
  const postingsQuery = useQuery({ queryKey: ['recruiter', 'postings', ''], queryFn: () => recruiterApi.listPostings({}) });
  const applicationsQuery = useQuery({ queryKey: ['recruiter', 'applications', ''], queryFn: () => recruiterApi.listApplications({}) });
  const interviewsQuery = useQuery({ queryKey: ['recruiter', 'interviews', ''], queryFn: () => recruiterApi.listInterviews({}) });

  const postings = postingsQuery.data?.items ?? [];
  const usedRequests = new Set(postings.filter((p) => p.status !== 'CANCELLED').map((p) => p.recruitment_request_id));
  const assignments = (requestsQuery.data?.items ?? []).filter((r) => !usedRequests.has(r.id));
  const drafts = postings.filter((p) => p.status === 'DRAFT');
  const published = postings.filter((p) => p.status === 'PUBLISHED');
  const applications = applicationsQuery.data?.items ?? [];
  const toScreen = applications.filter((a) => a.status === 'RECEIVED');
  const inEvaluation = applications.filter((a) => a.status === 'IN_EVALUATION');
  const upcoming = (interviewsQuery.data?.items ?? [])
    .filter((i) => ['PROPOSED', 'CONFIRMED', 'RESCHEDULE_REQUESTED'].includes(i.status))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const loading = (q: { isLoading: boolean }, n: number) => (q.isLoading ? '—' : n);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--doxa-text-primary)]">
          Welcome back, {user?.first_name}
        </h1>
        <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">
          Recruiter Workspace · Turn approved requests into postings, source candidates and prepare them for evaluation.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="New assignments" value={loading(requestsQuery, assignments.length)} hint="Approved requests without a posting" accent="blue" />
        <StatCard label="Published postings" value={loading(postingsQuery, published.length)} hint={`${drafts.length} draft(s) in progress`} accent="green" />
        <StatCard label="To screen" value={loading(applicationsQuery, toScreen.length)} hint="Applications received" accent="amber" />
        <StatCard label="In evaluation" value={loading(applicationsQuery, inEvaluation.length)} hint="Forward to HR once evaluated" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={<ClipboardList className="h-4 w-4 text-sky-700" />} title="Assignments" link="/assignments" empty="Every approved request has a posting.">
          {assignments.slice(0, 5).map((r) => (
            <Row key={r.id} to="/assignments" title={r.title} meta={`${r.number_of_positions} position(s) · ${r.contract_type ?? '—'} · urgency ${r.urgency ?? '—'}`} />
          ))}
        </Panel>

        <Panel icon={<Briefcase className="h-4 w-4 text-[var(--doxa-focus-green)]" />} title="My job postings" link="/postings" empty="No posting yet.">
          {postings
            .filter((p) => p.status !== 'CANCELLED')
            .slice(0, 5)
            .map((p) => (
              <Row key={p.id} to={`/postings/${p.id}`} title={p.title} meta={`${p.location ?? 'No location'} · closes ${formatDate(p.closing_date)}`} right={<PostingStatusBadge status={p.status} />} />
            ))}
        </Panel>

        <Panel icon={<Filter className="h-4 w-4 text-amber-700" />} title="Applications to screen" link="/preprocessing" empty="No application waiting for screening.">
          {toScreen.slice(0, 5).map((a) => (
            <Row
              key={a.id}
              to="/preprocessing"
              title={a.candidate ? `${a.candidate.first_name} ${a.candidate.last_name}` : 'Candidate'}
              meta={`${postingTitle(a.job_posting_id)} · applied ${formatDate(a.applied_at)}`}
            />
          ))}
        </Panel>

        <Panel icon={<Calendar className="h-4 w-4 text-[var(--doxa-text-secondary)]" />} title="Upcoming interviews" link="/interviews" empty="No upcoming interview.">
          {upcoming.slice(0, 5).map((i) => (
            <Row key={i.id} to="/interviews" title={formatDate(i.scheduled_at, true)} meta={i.location ?? 'No location'} right={<InterviewStatusBadge status={i.status} />} />
          ))}
        </Panel>
      </div>

      <Link
        to="/matching"
        className="flex items-center justify-between rounded-[var(--doxa-radius-lg)] border border-[#bfe895] bg-[#f4fce9] p-5 transition-colors hover:bg-[#eaf9d8]"
      >
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-[var(--doxa-focus-green)]" />
          <div>
            <p className="text-sm font-bold text-[var(--doxa-text-primary)]">AI Matching</p>
            <p className="text-xs text-[var(--doxa-focus-green)]">
              See the indicative AI ranking of candidates for each published posting.
            </p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-[var(--doxa-focus-green)]" />
      </Link>
    </div>
  );
}
