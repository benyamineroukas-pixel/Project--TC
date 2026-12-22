import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, FileText, MapPin } from 'lucide-react';
import { APPLICATION_STATUS_FOR_CANDIDATE, useCandidateData } from '@/features/candidate/api/candidateApi';
import { CandidateStatusBadge, ProgressSteps } from '@/features/candidate/components/CandidateWidgets';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, FilterPills, formatDate } from '@/components/ui/Form';
import { CONTRACT_TYPE_OPTIONS } from '@/types/enums';
import type { PostingRead } from '@/types/domain';

type Filter = 'ACTIVE' | 'CLOSED' | 'ALL';
const FILTERS: Array<{ label: string; value: Filter }> = [
  { label: 'In progress', value: 'ACTIVE' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'All', value: 'ALL' },
];
const ACTIVE = ['RECEIVED', 'SHORTLISTED', 'IN_EVALUATION', 'EVALUATED'];

/** The job posting list also returns the description (backend JobPostingRead). */
type PostingWithText = PostingRead & { description?: string | null };

const contractLabel = (value: string | null | undefined) =>
  CONTRACT_TYPE_OPTIONS.find((o) => o.value === value)?.label ?? value ?? '—';

export function MyApplicationsPage() {
  const [filter, setFilter] = useState<Filter>('ALL');
  const { applications, interviews, postingsById, isLoading, error } = useCandidateData();

  const list = applications.filter((a) =>
    filter === 'ALL' ? true : filter === 'ACTIVE' ? ACTIVE.includes(a.status) : !ACTIVE.includes(a.status),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="My applications" subtitle="Where each of your applications stands." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}
      <FilterPills options={FILTERS} value={filter} onChange={setFilter} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading your applications...</p>
        </Card>
      ) : list.length === 0 ? (
        <EmptyState title="No application" description="No application matches this filter." />
      ) : (
        list.map((a) => {
          const posting = postingsById.get(a.job_posting_id) as PostingWithText | undefined;
          const appInterviews = interviews
            .filter((i) => i.application_id === a.id)
            .sort((x, y) => y.scheduled_at.localeCompare(x.scheduled_at));
          return (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">{posting?.title ?? 'Job application'}</h2>
                  <div className="mt-1 flex flex-wrap gap-4 text-xs text-[var(--doxa-text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> {posting?.location ?? '—'}
                    </span>
                    <span>{contractLabel(posting?.contract_type)}</span>
                    <span>Applied {formatDate(a.applied_at)}</span>
                  </div>
                </div>
                <CandidateStatusBadge status={a.status} />
              </div>

              <div className="mt-5">
                <ProgressSteps status={a.status} />
              </div>
              <p className="mt-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3 text-sm text-[var(--doxa-text-secondary)]">
                {APPLICATION_STATUS_FOR_CANDIDATE[a.status]?.help}
              </p>

              {posting?.description && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-xs font-semibold text-[var(--doxa-focus-green)]">About this position</summary>
                  <p className="mt-2 whitespace-pre-line text-[var(--doxa-text-secondary)]">{posting.description}</p>
                </details>
              )}

              {appInterviews.length > 0 && (
                <div className="mt-4 border-t border-[var(--doxa-border-subtle)] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">Interviews</p>
                  <div className="mt-2 space-y-2">
                    {appInterviews.map((i) => (
                      <Link
                        key={i.id}
                        to="/interviews"
                        className="flex items-center justify-between rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2.5 hover:bg-[var(--doxa-surface-muted)]"
                      >
                        <span className="flex items-center gap-2 text-sm text-[var(--doxa-text-primary)]">
                          <CalendarDays className="h-4 w-4 text-[var(--doxa-text-muted)]" />
                          {formatDate(i.scheduled_at, true)}
                        </span>
                        <InterviewStatusBadge status={i.status} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex items-center gap-1.5 text-xs text-[var(--doxa-text-muted)]">
                <FileText className="h-3.5 w-3.5" />
                {a.cv_id ? 'A CV is attached to this application.' : 'No CV attached yet.'}{' '}
                <Link to="/documents" className="font-semibold text-[var(--doxa-focus-green)] hover:underline">
                  My documents
                </Link>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
