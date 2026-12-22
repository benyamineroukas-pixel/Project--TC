import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarPlus, Download, FileText, Mail, Phone } from 'lucide-react';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { RECOMMENDATION_LABELS, candidateName, coordinatorApi } from '@/features/coordinator/api/coordinatorApi';
import { WORKFLOW_STAGES, useCoordinatorData, useEvaluators } from '@/features/coordinator/api/useCoordinatorData';
import type { PipelineItem } from '@/features/coordinator/api/useCoordinatorData';
import type { ApplicationStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApplicationStatusBadge, InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, FilterPills, formatDate, inputClass } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: ApplicationStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Shortlisted', value: 'SHORTLISTED' },
  { label: 'In evaluation', value: 'IN_EVALUATION' },
  { label: 'Awaiting HR decision', value: 'EVALUATED' },
  { label: 'Hired', value: 'HIRED' },
  { label: 'Not selected', value: 'NOT_SELECTED' },
];

const DOC_LABELS: Record<string, string> = { CV: 'CV', COVER_LETTER: 'Cover letter', DIPLOMA: 'Diploma', OTHER: 'Other' };

/**
 * Evaluation reports of one completed interview. The weighted synthesis is reserved to HR,
 * the recruiter and the manager (backend 403 for the coordinator), so only the reports are shown.
 */
function InterviewReports({ interviewId, scheduledAt }: { interviewId: string; scheduledAt: string }) {
  const { nameOf } = useEvaluators();
  const query = useQuery({
    queryKey: ['coordinator', 'interview', interviewId, 'evaluations'],
    queryFn: () => coordinatorApi.listEvaluations(interviewId),
  });
  const reports = query.data ?? [];
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluation reports</h3>
        <span className="text-xs text-[var(--doxa-text-secondary)]">Interview of {formatDate(scheduledAt)}</span>
      </div>
      {query.isLoading ? (
        <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">Loading reports...</p>
      ) : query.isError ? (
        <div className="mt-3">
          <Alert tone="error">{(query.error as Error).message}</Alert>
        </div>
      ) : reports.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">No report started yet.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {reports.map((e) => (
            <div key={e.id} className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--doxa-text-primary)]">{nameOf(e.evaluator_id)}</span>
                <span className={`text-xs font-semibold ${e.submitted_at ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {e.submitted_at ? `Submitted ${formatDate(e.submitted_at)}` : 'Draft'}
                </span>
              </div>
              {e.submitted_at && (
                <>
                  <p className="mt-1 text-xs text-[var(--doxa-text-secondary)]">
                    Overall {e.overall_score ?? '—'}/5 · {e.recommendation ? RECOMMENDATION_LABELS[e.recommendation] ?? e.recommendation : 'No recommendation'}
                  </p>
                  {e.comments && <p className="mt-1.5 text-sm text-[var(--doxa-text-secondary)]">{e.comments}</p>}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function CandidateFile({ item }: { item: PipelineItem }) {
  const app = item.application;
  const detailQuery = useQuery({ queryKey: ['coordinator', 'application', app.id], queryFn: () => coordinatorApi.getApplication(app.id) });
  const documentsQuery = useQuery({
    queryKey: ['coordinator', 'documents', app.candidate_id],
    queryFn: () => coordinatorApi.listDocuments({ candidate_id: app.candidate_id }),
  });
  const download = useMutation({ mutationFn: recruiterApi.downloadDocument });

  const detail = detailQuery.data;
  const documents = documentsQuery.data?.items ?? [];
  const stage = WORKFLOW_STAGES.find((s) => s.key === item.stage);
  const interviews = [...item.interviews].sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">{candidateName(app)}</h2>
            <p className="text-sm text-[var(--doxa-text-secondary)]">{detail?.job_posting_title ?? '—'}</p>
          </div>
          <ApplicationStatusBadge status={app.status} />
        </div>
        <div className="mt-4 grid gap-2 text-sm text-[var(--doxa-text-secondary)] sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4" /> <span className="truncate">{app.candidate?.email ?? '—'}</span>
          </div>
          {detail?.candidate?.phone_number && (
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4" /> <span>{detail.candidate.phone_number}</span>
            </div>
          )}
          <div>Applied {formatDate(app.applied_at)}</div>
          <div>
            Stage: <span className="font-semibold text-[var(--doxa-text-primary)]">{stage?.label}</span>
          </div>
          {detail?.latest_match_score != null && (
            <div>
              AI match score: <span className="font-semibold text-[var(--doxa-text-primary)]">{Math.round(detail.latest_match_score)}/100</span>{' '}
              <span className="text-xs text-[var(--doxa-text-muted)]">(indicative)</span>
            </div>
          )}
        </div>
        {item.stage === 'TO_SCHEDULE' && (
          <div className="mt-5">
            <Link to={`/operations?schedule=${app.id}`}>
              <Button>
                <CalendarPlus className="h-4 w-4" /> Schedule interview
              </Button>
            </Link>
          </div>
        )}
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
                      {d.id === app.cv_id ? ' · selected CV' : ''}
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
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Interviews</h3>
        {interviews.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">No interview yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {interviews.map((i) => (
              <Link
                key={i.id}
                to={`/operations?interview=${i.id}`}
                className="flex items-center justify-between rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2.5 hover:bg-[var(--doxa-surface-muted)]"
              >
                <span className="text-sm text-[var(--doxa-text-primary)]">
                  {formatDate(i.scheduled_at, true)} · {i.location ?? 'No location'}
                </span>
                <InterviewStatusBadge status={i.status} />
              </Link>
            ))}
          </div>
        )}
      </Card>

      {interviews.filter((i) => i.status === 'COMPLETED').map((i) => (
        <InterviewReports key={i.id} interviewId={i.id} scheduledAt={i.scheduled_at} />
      ))}
    </div>
  );
}

/** Candidates in the evaluation stage (the coordinator only sees SHORTLISTED → EVALUATED applications). */
export function CoordinatorCandidatesPage() {
  const postingTitle = usePostingTitles();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<ApplicationStatus | ''>('');
  const [search, setSearch] = useState('');
  const { pipeline, isLoading, error } = useCoordinatorData();

  const selectedId = params.get('application') ?? '';
  const selected = pipeline.find((p) => p.application.id === selectedId);
  const list = pipeline.filter((p) => {
    if (status && p.application.status !== status) return false;
    const q = search.trim().toLowerCase();
    if (q && !`${candidateName(p.application)} ${p.application.candidate?.email ?? ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Candidates" subtitle="Shortlisted candidates and their interview and evaluation files." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}
      <FilterPills options={FILTERS} value={status} onChange={setStatus} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-2.5">
          <input className={inputClass} placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
          {isLoading ? (
            <Card>
              <p className="text-sm text-[var(--doxa-text-secondary)]">Loading candidates...</p>
            </Card>
          ) : list.length === 0 ? (
            <EmptyState title="No candidates" description="No candidate matches this filter." />
          ) : (
            list.map((p) => {
              const active = p.application.id === selectedId;
              return (
                <button
                  key={p.application.id}
                  type="button"
                  onClick={() => setParams({ application: p.application.id })}
                  className={`block w-full cursor-pointer rounded-[var(--doxa-radius-md)] border bg-white p-4 text-left shadow-xs transition-colors ${
                    active ? 'border-[var(--doxa-focus-green)] ring-1 ring-[var(--doxa-focus-green)]' : 'border-[var(--doxa-border-subtle)] hover:bg-[var(--doxa-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{candidateName(p.application)}</span>
                    <ApplicationStatusBadge status={p.application.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--doxa-text-muted)]">
                    {postingTitle(p.application.job_posting_id)} · {WORKFLOW_STAGES.find((s) => s.key === p.stage)?.label}
                  </p>
                </button>
              );
            })
          )}
        </div>
        <div>
          {selected ? (
            <CandidateFile key={selected.application.id} item={selected} />
          ) : (
            <EmptyState title="Select a candidate" description="Pick a candidate on the left to see their file." />
          )}
        </div>
      </div>
    </div>
  );
}
