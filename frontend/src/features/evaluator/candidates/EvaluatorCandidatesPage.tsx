import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, FileText, Mail } from 'lucide-react';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { evaluatorApi } from '@/features/evaluator/api/evaluatorApi';
import { ASSIGNMENT_STATE_LABELS, candidateName, useEvaluatorData } from '@/features/evaluator/api/useEvaluatorData';
import type { Assignment } from '@/features/evaluator/api/useEvaluatorData';
import type { ApplicationListItem } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApplicationStatusBadge, InterviewStatusBadge, SkillCategoryBadge } from '@/components/ui/Badge';
import { Alert, formatDate, inputClass } from '@/components/ui/Form';
import type { SkillCategory } from '@/types/enums';

const DOC_LABELS: Record<string, string> = { CV: 'CV', COVER_LETTER: 'Cover letter', DIPLOMA: 'Diploma', OTHER: 'Other' };

function CandidateFile({ application, assignments }: { application: ApplicationListItem; assignments: Assignment[] }) {
  const postingTitle = usePostingTitles();
  const documentsQuery = useQuery({
    queryKey: ['evaluator', 'documents', application.candidate_id],
    queryFn: () => evaluatorApi.listDocuments(application.candidate_id),
  });
  const postingQuery = useQuery({
    queryKey: ['evaluator', 'posting', application.job_posting_id],
    queryFn: () => evaluatorApi.getPosting(application.job_posting_id),
  });
  const download = useMutation({ mutationFn: recruiterApi.downloadDocument });
  const documents = documentsQuery.data?.items ?? [];
  const criteria = postingQuery.data?.criteria ?? [];

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">{candidateName(application)}</h2>
            <p className="text-sm text-[var(--doxa-text-secondary)]">{postingTitle(application.job_posting_id)}</p>
          </div>
          <ApplicationStatusBadge status={application.status} />
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm text-[var(--doxa-text-secondary)]">
          <Mail className="h-4 w-4" /> {application.candidate?.email ?? '—'}
        </div>
        <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">Applied {formatDate(application.applied_at)}</p>
      </Card>

      <Card>
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">My interviews with this candidate</h3>
        <div className="mt-3 space-y-2">
          {assignments.map((a) => (
            <Link
              key={a.interview.id}
              to={`/evaluations/${a.interview.id}`}
              className="flex items-center justify-between gap-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2.5 hover:bg-[var(--doxa-surface-muted)]"
            >
              <div>
                <p className="text-sm text-[var(--doxa-text-primary)]">{formatDate(a.interview.scheduled_at, true)}</p>
                <p className="text-xs text-[var(--doxa-text-muted)]">{ASSIGNMENT_STATE_LABELS[a.state]}</p>
              </div>
              <InterviewStatusBadge status={a.interview.status} />
            </Link>
          ))}
        </div>
      </Card>

      <Card>
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Documents</h3>
        {download.isError && (
          <div className="mt-3">
            <Alert tone="error">{(download.error as Error).message}</Alert>
          </div>
        )}
        {documentsQuery.isLoading ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">Loading documents...</p>
        ) : documentsQuery.isError ? (
          <div className="mt-3">
            <Alert tone="error">{(documentsQuery.error as Error).message}</Alert>
          </div>
        ) : documents.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">No document.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {documents.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--doxa-text-muted)]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{d.file_name}</p>
                    <p className="text-xs text-[var(--doxa-text-muted)]">
                      {DOC_LABELS[d.document_type] ?? d.document_type}
                      {d.id === application.cv_id ? ' · selected CV' : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => download.mutate(d)}
                  className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Criteria to assess</h3>
        {criteria.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">{postingQuery.isLoading ? 'Loading...' : 'No criteria.'}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {criteria.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--doxa-border-subtle)] bg-white px-3 py-1 text-xs text-[var(--doxa-text-primary)]">
                {c.value}
                {c.category && <SkillCategoryBadge category={c.category as SkillCategory} />}
                {c.is_mandatory && <span className="font-semibold text-[var(--doxa-error)]">*</span>}
              </span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/** Candidates of the interviews I am assigned to (backend scope: assigned applications, open postings). */
export function EvaluatorCandidatesPage() {
  const postingTitle = usePostingTitles();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const { applications, assignments, isLoading, error } = useEvaluatorData();

  const selectedId = params.get('application') ?? '';
  const selected = applications.find((a) => a.id === selectedId);
  const q = search.trim().toLowerCase();
  const list = applications.filter((a) => !q || `${candidateName(a)} ${a.candidate?.email ?? ''}`.toLowerCase().includes(q));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Candidates" subtitle="Candidates you interview, with their documents and the criteria to assess." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-2.5">
          <input className={inputClass} placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
          {isLoading ? (
            <Card>
              <p className="text-sm text-[var(--doxa-text-secondary)]">Loading candidates...</p>
            </Card>
          ) : list.length === 0 ? (
            <EmptyState title="No candidates" description="You are not assigned to any candidate yet." />
          ) : (
            list.map((a) => {
              const active = a.id === selectedId;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setParams({ application: a.id })}
                  className={`block w-full cursor-pointer rounded-[var(--doxa-radius-md)] border bg-white p-4 text-left shadow-xs transition-colors ${
                    active ? 'border-[var(--doxa-focus-green)] ring-1 ring-[var(--doxa-focus-green)]' : 'border-[var(--doxa-border-subtle)] hover:bg-[var(--doxa-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{candidateName(a)}</span>
                    <ApplicationStatusBadge status={a.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--doxa-text-muted)]">{postingTitle(a.job_posting_id)}</p>
                </button>
              );
            })
          )}
        </div>
        <div>
          {selected ? (
            <CandidateFile key={selected.id} application={selected} assignments={assignments.filter((x) => x.interview.application_id === selected.id)} />
          ) : (
            <EmptyState title="Select a candidate" description="Pick a candidate on the left to see their file." />
          )}
        </div>
      </div>
    </div>
  );
}
