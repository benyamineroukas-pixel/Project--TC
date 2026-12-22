import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, LogOut, Send, XCircle } from 'lucide-react';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import type { ApplicationListItem } from '@/types/domain';
import type { ApplicationStatus } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, FilterPills, formatDate, inputClass, textareaClass } from '@/components/ui/Form';

const FILTERS: Array<{ label: string; value: ApplicationStatus | '' }> = [
  { label: 'To screen', value: 'RECEIVED' },
  { label: 'Shortlisted', value: 'SHORTLISTED' },
  { label: 'In evaluation', value: 'IN_EVALUATION' },
  { label: 'Forwarded to HR', value: 'EVALUATED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'All', value: '' },
];

const FINAL: ApplicationStatus[] = ['HIRED', 'NOT_SELECTED', 'REJECTED', 'WITHDRAWN'];

function ApplicationPanel({ app }: { app: ApplicationListItem }) {
  const queryClient = useQueryClient();
  const postingTitle = usePostingTitles();
  const [reason, setReason] = useState('');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['recruiter', 'application', app.id],
    queryFn: () => recruiterApi.getApplication(app.id),
  });
  const cvsQuery = useQuery({
    queryKey: ['recruiter', 'documents', app.candidate_id, 'CV'],
    queryFn: () => recruiterApi.listDocuments({ candidate_id: app.candidate_id, document_type: 'CV' }),
  });
  const detail = detailQuery.data;
  const status = detail?.status ?? app.status;
  const cvs = cvsQuery.data?.items ?? [];
  const currentCv = cvs.find((d) => d.id === (detail?.cv_id ?? app.cv_id));

  const ok = (msg: string) => {
    setError(null);
    setSuccess(msg);
    setReason('');
    void queryClient.invalidateQueries({ queryKey: ['recruiter'] });
  };
  const ko = (err: unknown) => {
    setSuccess(null);
    setError(err instanceof ApiError ? err.message : 'Operation failed.');
  };

  const screenMutation = useMutation({
    mutationFn: (decision: 'SHORTLIST' | 'REJECT') => recruiterApi.screen(app.id, decision, reason.trim()),
    onSuccess: (a) => ok(a.status === 'SHORTLISTED' ? 'Candidate shortlisted. The internal evaluator can now schedule interviews.' : 'Application rejected.'),
    onError: ko,
  });
  const cvMutation = useMutation({
    mutationFn: (cvId: string) => recruiterApi.selectCv(app.id, cvId),
    onSuccess: () => ok('CV selected for this application.'),
    onError: ko,
  });
  const withdrawMutation = useMutation({
    mutationFn: () => recruiterApi.withdraw(app.id, reason.trim()),
    onSuccess: () => ok('Withdrawal recorded.'),
    onError: ko,
  });
  const forwardMutation = useMutation({
    mutationFn: () => recruiterApi.forwardToHr(app.id, summary.trim() || null),
    onSuccess: () => {
      setSummary('');
      ok('Forwarded to HR for the final decision.');
    },
    onError: ko,
  });
  const downloadMutation = useMutation({ mutationFn: recruiterApi.downloadDocument, onError: ko });

  const busy = screenMutation.isPending || withdrawMutation.isPending || forwardMutation.isPending || cvMutation.isPending;
  const reasonOk = reason.trim().length >= 3;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">
            {app.candidate ? `${app.candidate.first_name} ${app.candidate.last_name}` : 'Candidate'}
          </h2>
          <p className="text-xs text-[var(--doxa-text-muted)]">
            {app.candidate?.email} · {postingTitle(app.job_posting_id)} · applied {formatDate(app.applied_at)}
          </p>
        </div>
        <ApplicationStatusBadge status={status} />
      </div>
      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">AI match (indicative)</p>
          <p className="mt-1 text-xl font-bold text-[var(--doxa-text-primary)]">
            {detail?.latest_match_score != null ? `${detail.latest_match_score.toFixed(1)}` : '—'}
          </p>
        </div>
        <div className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">CV</p>
          {currentCv ? (
            <button type="button" onClick={() => downloadMutation.mutate(currentCv)} className="mt-1 flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[var(--doxa-focus-green)] hover:underline">
              <Download className="h-3.5 w-3.5" />
              <span className="truncate">{currentCv.file_name}</span>
            </button>
          ) : (
            <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">No CV selected</p>
          )}
        </div>
      </div>

      {!FINAL.includes(status) && cvs.length > 0 && (
        <Field label="Selected CV">
          <select className={inputClass} value={currentCv?.id ?? ''} disabled={busy} onChange={(e) => e.target.value && cvMutation.mutate(e.target.value)}>
            <option value="">—</option>
            {cvs.map((d) => (
              <option key={d.id} value={d.id}>{d.file_name}</option>
            ))}
          </select>
        </Field>
      )}

      {status === 'RECEIVED' && (
        <div className="space-y-3">
          <Field label="Screening reason" required hint="Required (3 characters minimum), kept in the audit trail.">
            <textarea rows={3} className={textareaClass} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button disabled={busy || !reasonOk} onClick={() => screenMutation.mutate('SHORTLIST')}>
              <CheckCircle2 className="h-4 w-4" />
              Shortlist
            </Button>
            <Button variant="danger" disabled={busy || !reasonOk} onClick={() => screenMutation.mutate('REJECT')}>
              <XCircle className="h-4 w-4" />
              Reject
            </Button>
          </div>
        </div>
      )}

      {status === 'IN_EVALUATION' && (
        <div className="space-y-3 rounded-[var(--doxa-radius-md)] border border-[#bfe895] bg-[#f4fce9] p-4">
          <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">Forward to HR</p>
          <p className="text-xs text-[var(--doxa-text-secondary)]">Requires at least one submitted evaluation report.</p>
          <textarea rows={3} className={textareaClass} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary for HR (optional)" />
          <Button disabled={busy} onClick={() => forwardMutation.mutate()}>
            <Send className="h-4 w-4" />
            Forward to HR
          </Button>
        </div>
      )}

      {!FINAL.includes(status) && status !== 'RECEIVED' && (
        <div className="space-y-2 border-t border-[var(--doxa-border-subtle)] pt-4">
          <p className="text-xs font-semibold text-[var(--doxa-text-secondary)]">Candidate withdrew?</p>
          <input className={inputClass} placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button size="sm" variant="ghost" disabled={busy || !reasonOk} onClick={() => withdrawMutation.mutate()}>
            <LogOut className="h-3.5 w-3.5" />
            Record withdrawal
          </Button>
        </div>
      )}
    </div>
  );
}

export function PreprocessingPage() {
  const postingTitle = usePostingTitles();
  const [status, setStatus] = useState<ApplicationStatus | ''>('RECEIVED');
  const [postingId, setPostingId] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const postingsQuery = useQuery({ queryKey: ['recruiter', 'postings', ''], queryFn: () => recruiterApi.listPostings({}) });
  const { data, isLoading } = useQuery({
    queryKey: ['recruiter', 'applications', status, postingId],
    queryFn: () => recruiterApi.listApplications({ status, job_posting_id: postingId || undefined }),
  });
  const applications = data?.items ?? [];
  const selected = applications.find((a) => a.id === selectedId) ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="Preprocessing" subtitle="Screen received applications, select CVs and forward evaluated candidates to HR." />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <FilterPills options={FILTERS} value={status} onChange={(v) => { setStatus(v); setSelectedId(null); }} />
        <select className={`${inputClass} w-64`} value={postingId} onChange={(e) => { setPostingId(e.target.value); setSelectedId(null); }}>
          <option value="">All postings</option>
          {(postingsQuery.data?.items ?? []).filter((p) => p.status !== 'DRAFT' && p.status !== 'CANCELLED').map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading applications...</p>
        </Card>
      ) : applications.length === 0 ? (
        <EmptyState title="Nothing here" description="No application matches this filter." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="divide-y divide-[var(--doxa-border-subtle)] p-0 lg:col-span-2">
            {applications.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedId(a.id)}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                  selectedId === a.id ? 'bg-[#f4fce9]' : 'hover:bg-[var(--doxa-surface-muted)]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">
                    {a.candidate ? `${a.candidate.first_name} ${a.candidate.last_name}` : 'Candidate'}
                  </p>
                  <p className="truncate text-xs text-[var(--doxa-text-muted)]">{postingTitle(a.job_posting_id)}</p>
                </div>
                <ApplicationStatusBadge status={a.status} />
              </button>
            ))}
          </Card>
          <Card className="lg:col-span-3">
            {selected ? (
              <ApplicationPanel key={selected.id} app={selected} />
            ) : (
              <p className="py-10 text-center text-sm text-[var(--doxa-text-secondary)]">Select an application to screen it.</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
