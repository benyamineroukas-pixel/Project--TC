import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, CalendarDays, CheckCircle2, MapPin, PartyPopper } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { APPLICATION_STATUS_FOR_CANDIDATE, useCandidateData } from '@/features/candidate/api/candidateApi';
import { CandidateStatusBadge, InterviewActions, ProgressSteps } from '@/features/candidate/components/CandidateWidgets';
import { Card } from '@/components/ui/Card';
import { InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, StatCard, formatDate } from '@/components/ui/Form';

const ACTIVE = ['RECEIVED', 'SHORTLISTED', 'IN_EVALUATION', 'EVALUATED'];

export function CandidateDashboard() {
  const { user } = useAuth();
  const { applications, interviews, postingsById, titleOf, isLoading, error } = useCandidateData();

  const active = applications.filter((a) => ACTIVE.includes(a.status));
  const now = new Date().toISOString();
  const upcoming = interviews
    .filter((i) => ['PROPOSED', 'CONFIRMED', 'RESCHEDULE_REQUESTED'].includes(i.status) && i.scheduled_at >= now)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const toConfirm = upcoming.filter((i) => i.status === 'PROPOSED');
  const hired = applications.find((a) => a.status === 'HIRED');
  const value = (n: number) => (isLoading ? '—' : n);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-[var(--doxa-text-primary)]">Hello, {user?.first_name}</h1>
        <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">Follow your applications and manage your interviews.</p>
      </div>
      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      {hired && (
        <div className="flex items-center gap-3 rounded-[var(--doxa-radius-lg)] border border-[#bfe895] bg-[#f4fce9] p-5">
          <PartyPopper className="h-5 w-5 text-[var(--doxa-focus-green)]" />
          <div>
            <p className="text-sm font-bold text-[var(--doxa-text-primary)]">Congratulations!</p>
            <p className="text-xs text-[var(--doxa-focus-green)]">
              You were selected for “{postingsById.get(hired.job_posting_id)?.title ?? 'the position'}”. HR will contact you about the next steps.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Applications" value={value(applications.length)} hint={`${active.length} in progress`} />
        <StatCard label="Upcoming interviews" value={value(upcoming.length)} accent="blue" />
        <StatCard label="To confirm" value={value(toConfirm.length)} hint="Interview proposals waiting for you" accent="amber" />
      </div>

      {/* Action needed */}
      {toConfirm.length > 0 && (
        <Card>
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Action needed</h2>
          <p className="mt-0.5 text-xs text-[var(--doxa-text-secondary)]">Please confirm these interview proposals or ask for another date.</p>
          <div className="mt-4 space-y-3">
            {toConfirm.map((i) => (
              <div key={i.id} className="rounded-[var(--doxa-radius-md)] border border-amber-200 bg-amber-50/60 p-4">
                <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">{titleOf(i.application_id)}</p>
                <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-[var(--doxa-text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" /> {formatDate(i.scheduled_at, true)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {i.location ?? 'Location to be confirmed'}
                  </span>
                </div>
                <div className="mt-3">
                  <InterviewActions interview={i} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[var(--doxa-focus-green)]" />
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">My applications</h2>
            </div>
            <Link to="/my-applications" className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {applications.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">{isLoading ? 'Loading...' : 'No application yet.'}</p>
            ) : (
              applications.slice(0, 3).map((a) => (
                <div key={a.id} className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{postingsById.get(a.job_posting_id)?.title ?? 'Job application'}</p>
                      <p className="text-xs text-[var(--doxa-text-muted)]">Applied {formatDate(a.applied_at)}</p>
                    </div>
                    <CandidateStatusBadge status={a.status} />
                  </div>
                  <div className="mt-3">
                    <ProgressSteps status={a.status} />
                  </div>
                  <p className="mt-2 text-xs text-[var(--doxa-text-secondary)]">{APPLICATION_STATUS_FOR_CANDIDATE[a.status]?.help}</p>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-sky-700" />
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Upcoming interviews</h2>
            </div>
            <Link to="/interviews" className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {upcoming.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-4 text-sm text-[var(--doxa-text-secondary)]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>No upcoming interview.</span>
              </div>
            ) : (
              upcoming.slice(0, 4).map((i) => (
                <Link
                  key={i.id}
                  to="/interviews"
                  className="flex items-center justify-between gap-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3 hover:bg-[var(--doxa-surface-muted)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{formatDate(i.scheduled_at, true)}</p>
                    <p className="truncate text-xs text-[var(--doxa-text-muted)]">{titleOf(i.application_id)} · {i.location ?? 'Location to be confirmed'}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <InterviewStatusBadge status={i.status} />
                    <ArrowRight className="h-4 w-4 text-[var(--doxa-text-muted)]" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
