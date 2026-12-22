import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, Plus, Search, Send, X } from 'lucide-react';
import { DOCUMENT_TYPE_OPTIONS, recruiterApi, type DocumentTypeValue } from '@/features/recruiter/api/recruiterApi';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import type { CandidateRead } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, formatDate, inputClass } from '@/components/ui/Form';

const errorText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);
const EMPTY = { first_name: '', last_name: '', email: '', phone_number: '' };

function CandidatePanel({ candidate }: { candidate: CandidateRead }) {
  const queryClient = useQueryClient();
  const postingTitle = usePostingTitles();
  const [docType, setDocType] = useState<DocumentTypeValue>('CV');
  const [file, setFile] = useState<File | null>(null);
  const [postingId, setPostingId] = useState('');
  const [cvId, setCvId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const docsQuery = useQuery({
    queryKey: ['recruiter', 'documents', candidate.id],
    queryFn: () => recruiterApi.listDocuments({ candidate_id: candidate.id }),
  });
  const appsQuery = useQuery({
    queryKey: ['recruiter', 'applications', 'candidate', candidate.id],
    queryFn: () => recruiterApi.listApplications({ candidate_id: candidate.id }),
  });
  const publishedQuery = useQuery({
    queryKey: ['recruiter', 'postings', 'PUBLISHED'],
    queryFn: () => recruiterApi.listPostings({ status: 'PUBLISHED' }),
  });

  const docs = docsQuery.data?.items ?? [];
  const cvs = docs.filter((d) => d.document_type === 'CV');
  const apps = appsQuery.data?.items ?? [];
  const appliedTo = new Set(apps.map((a) => a.job_posting_id));
  const openPostings = (publishedQuery.data?.items ?? []).filter((p) => !appliedTo.has(p.id));

  const ok = (msg: string) => {
    setError(null);
    setSuccess(msg);
    void queryClient.invalidateQueries({ queryKey: ['recruiter'] });
  };
  const ko = (fallback: string) => (err: unknown) => {
    setSuccess(null);
    setError(errorText(err, fallback));
  };

  const uploadMutation = useMutation({
    mutationFn: () => recruiterApi.uploadDocument(candidate.id, docType, file!),
    onSuccess: (d) => {
      setFile(null);
      ok(`${d.file_name} uploaded.`);
    },
    onError: ko('Upload failed.'),
  });
  const applyMutation = useMutation({
    mutationFn: () => recruiterApi.createApplication({ candidate_id: candidate.id, job_posting_id: postingId, cv_id: cvId || null }),
    onSuccess: (a) => {
      setPostingId('');
      ok(`Application registered on “${a.job_posting_title}”.`);
    },
    onError: ko('Application failed.'),
  });
  const downloadMutation = useMutation({
    mutationFn: recruiterApi.downloadDocument,
    onError: ko('Download failed.'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">
          {candidate.first_name} {candidate.last_name}
        </h2>
        <p className="text-xs text-[var(--doxa-text-muted)]">
          {candidate.email} · {candidate.phone_number ?? 'no phone'}
        </p>
      </div>
      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-[var(--doxa-text-primary)]">Documents ({docs.length})</h3>
        {docs.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-2 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[var(--doxa-text-primary)]">{d.file_name}</p>
              <p className="text-[11px] text-[var(--doxa-text-muted)]">
                {d.document_type} · {d.file_size != null ? `${Math.round(d.file_size / 1024)} KB` : '—'} · {formatDate(d.created_at)}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => downloadMutation.mutate(d)}>
              <Download className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-end gap-2 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3">
          <select className={`${inputClass} h-9 w-36`} value={docType} onChange={(e) => setDocType(e.target.value as DocumentTypeValue)}>
            {DOCUMENT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.odt,.txt,.png,.jpg"
            className="min-w-0 flex-1 text-xs text-[var(--doxa-text-secondary)] file:mr-2 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button size="sm" disabled={!file || uploadMutation.isPending} onClick={() => uploadMutation.mutate()}>
            <FileUp className="h-3.5 w-3.5" />
            Upload
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-[var(--doxa-text-primary)]">Applications ({apps.length})</h3>
        {apps.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2">
            <div>
              <p className="text-sm font-medium text-[var(--doxa-text-primary)]">{postingTitle(a.job_posting_id)}</p>
              <p className="text-[11px] text-[var(--doxa-text-muted)]">Applied {formatDate(a.applied_at)}{a.cv_id ? ' · CV attached' : ' · no CV'}</p>
            </div>
            <ApplicationStatusBadge status={a.status} />
          </div>
        ))}
        {openPostings.length > 0 ? (
          <div className="space-y-2 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3">
            <select className={`${inputClass} h-9`} value={postingId} onChange={(e) => setPostingId(e.target.value)}>
              <option value="">Choose a published posting...</option>
              {openPostings.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <select className={`${inputClass} h-9`} value={cvId} onChange={(e) => setCvId(e.target.value)}>
              <option value="">No CV (attach later)</option>
              {cvs.map((d) => (
                <option key={d.id} value={d.id}>{d.file_name}</option>
              ))}
            </select>
            <Button size="sm" disabled={!postingId || applyMutation.isPending} onClick={() => applyMutation.mutate()}>
              <Send className="h-3.5 w-3.5" />
              Register application
            </Button>
          </div>
        ) : (
          <p className="text-xs text-[var(--doxa-text-muted)]">No other published posting to apply to.</p>
        )}
      </section>
    </div>
  );
}

export function RecruiterCandidatesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CandidateRead | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['recruiter', 'candidates', search],
    queryFn: () => recruiterApi.listCandidates(search.trim() || undefined),
  });
  const candidates = data?.items ?? [];

  const createMutation = useMutation({
    mutationFn: () =>
      recruiterApi.createCandidate({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone_number: form.phone_number.trim() || null,
      }),
    onSuccess: (c) => {
      setError(null);
      setForm(EMPTY);
      setShowForm(false);
      setSelected(c);
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'candidates'] });
    },
    onError: (err) => setError(errorText(err, 'Registration failed.')),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Candidates"
        subtitle="Register candidates, upload their CVs and register their applications on published postings."
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Close' : 'New candidate'}
          </Button>
        }
      />
      {error && <Alert tone="error">{error}</Alert>}
      {showForm && (
        <Card>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="First name" required>
              <input required className={inputClass} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </Field>
            <Field label="Last name" required>
              <input required className={inputClass} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </Field>
            <Field label="Email" required>
              <input required type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <input className={inputClass} value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={createMutation.isPending}>Register</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--doxa-text-muted)]" />
            <input className={`${inputClass} pl-9`} placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {isLoading ? (
            <Card>
              <p className="text-sm text-[var(--doxa-text-secondary)]">Loading candidates...</p>
            </Card>
          ) : candidates.length === 0 ? (
            <EmptyState title="No candidates" description="Register a first candidate." />
          ) : (
            <Card className="divide-y divide-[var(--doxa-border-subtle)] p-0">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c)}
                  className={`flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors ${
                    selected?.id === c.id ? 'bg-[#f4fce9]' : 'hover:bg-[var(--doxa-surface-muted)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">
                      {c.first_name} {c.last_name}
                    </p>
                    <p className="truncate text-xs text-[var(--doxa-text-muted)]">{c.email}</p>
                  </div>
                  {selected?.id === c.id && <Badge tone="lime">Open</Badge>}
                </button>
              ))}
            </Card>
          )}
        </div>
        <div className="lg:col-span-3">
          <Card>
            {selected ? (
              <CandidatePanel key={selected.id} candidate={selected} />
            ) : (
              <p className="py-10 text-center text-sm text-[var(--doxa-text-secondary)]">
                Select a candidate to manage documents and applications.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
