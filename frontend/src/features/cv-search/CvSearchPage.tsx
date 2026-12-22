import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Download, FileSearch, Info, Quote, Save, Search, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import {
  assessmentScore,
  cvSearchApi,
  type CvSearchItem,
  type CvSearchResult,
} from '@/features/cv-search/api/cvSearchApi';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, inputClass } from '@/components/ui/Form';
import type { DocumentRead } from '@/types/domain';

const EXAMPLES = [
  '3 years of experience in accounting with SAP',
  'Développeur Python ayant travaillé avec PostgreSQL',
  'Commercial terrain avec permis B, sans expérience en banque',
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'AI_SERVICE_UNAVAILABLE') {
      return 'The AI CV search service is not reachable. Ask the team to start it (see README) and try again.';
    }
    return err.message;
  }
  return 'The search failed.';
}

function ProofLine({ evidence, verifiedMode }: { evidence: CvSearchItem['evidence'][number]; verifiedMode: boolean }) {
  const proven = verifiedMode ? evidence.verified === true : true;
  const quote = verifiedMode ? evidence.proof_quote : evidence.matched_quote;
  return (
    <div className="flex items-start gap-2.5 text-sm">
      {proven ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--doxa-text-muted)]" />
      )}
      <div className="min-w-0">
        <p className="font-medium text-[var(--doxa-text-primary)]">
          {evidence.criterion}
          {verifiedMode && !proven && <span className="ml-2 text-xs font-normal text-[var(--doxa-text-muted)]">not proven</span>}
        </p>
        {quote && (
          <p className="mt-0.5 flex gap-1.5 text-xs text-[var(--doxa-text-secondary)]">
            <Quote className="mt-0.5 h-3 w-3 shrink-0" />
            <span className="italic">{quote}</span>
          </p>
        )}
        {!verifiedMode && evidence.matched_statement && evidence.matched_statement !== quote && (
          <p className="mt-0.5 text-[11px] text-[var(--doxa-text-muted)]">{evidence.matched_statement}</p>
        )}
      </div>
    </div>
  );
}

function ResultCard({ item, result, canSave }: { item: CvSearchItem; result: CvSearchResult; canSave: boolean }) {
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const download = useMutation({
    mutationFn: () => recruiterApi.downloadDocument({ id: item.document_id, file_name: item.file_name } as DocumentRead),
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err) }),
  });
  const save = useMutation({
    mutationFn: () => cvSearchApi.saveAsAssessment(item, result),
    onSuccess: () => setMessage({ tone: 'success', text: 'Saved in the application matching history.' }),
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err) }),
  });

  const verifiedMode = result.verified;
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--doxa-surface-muted)] text-sm font-bold text-[var(--doxa-text-primary)]">
            {item.rank}
          </span>
          <div>
            <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">{item.candidate_name || 'Unnamed candidate'}</h3>
            <p className="text-xs text-[var(--doxa-text-muted)]">
              {item.job_title ? item.job_title : 'No linked application'} · {item.file_name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {verifiedMode && item.verified_count != null && (
            <Badge tone={item.all_criteria_proven ? 'green' : item.verified_count > 0 ? 'amber' : 'neutral'}>
              {item.verified_count}/{item.criteria_count} criteria proven
            </Badge>
          )}
          <Badge tone="blue">Similarity {(item.similarity * 100).toFixed(0)}%</Badge>
          {item.application_status && <ApplicationStatusBadge status={item.application_status} />}
        </div>
      </div>

      <div className="space-y-2.5 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-4">
        {item.evidence.length === 0 ? (
          <p className="text-sm text-[var(--doxa-text-secondary)]">No cited evidence returned.</p>
        ) : (
          item.evidence.map((e, i) => <ProofLine key={`${e.criterion}-${i}`} evidence={e} verifiedMode={verifiedMode} />)
        )}
      </div>

      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>
          <Download className="h-3.5 w-3.5" />
          Open CV
        </Button>
        {canSave && item.application_id && (
          <Button size="sm" variant="secondary" disabled={save.isPending || save.isSuccess} onClick={() => save.mutate()}>
            <Save className="h-3.5 w-3.5" />
            Save as matching result ({assessmentScore(item).toFixed(0)})
          </Button>
        )}
      </div>
    </Card>
  );
}

export function CvSearchPage() {
  const { user } = useAuth();
  const canSave = user?.role === 'RECRUITER'; // backend: match assessments are recorded by the recruiter
  const [query, setQuery] = useState('');
  const [postingId, setPostingId] = useState('');
  const [verify, setVerify] = useState(true);
  const [limit, setLimit] = useState(10);
  const [onlyProven, setOnlyProven] = useState(true);

  const postingsQuery = useQuery({ queryKey: ['cv-search', 'postings'], queryFn: () => recruiterApi.listPostings({}) });
  const postings = (postingsQuery.data?.items ?? []).filter((p) => p.status !== 'DRAFT' && p.status !== 'CANCELLED');

  const search = useMutation({
    mutationFn: () => cvSearchApi.search({ query: query.trim(), job_posting_id: postingId || null, verify, limit }),
  });
  const result = search.data;
  const items = result
    ? result.items.filter((i) => !result.verified || !onlyProven || i.all_criteria_proven)
    : [];

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim().length >= 3) search.mutate();
  };

  return (
    <div>
      <PageHeader
        title="CV Search"
        subtitle="Describe the profile you need in plain language. The AI reads the CVs and cites the passages that prove each criterion."
      />

      <Card className="mb-6 p-5">
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="What are you looking for?">
            <textarea
              className={`${inputClass} min-h-[84px] py-2.5`}
              value={query}
              maxLength={500}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Accountant with 3 years of experience and SAP, no banking background"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setQuery(ex)}
                className="cursor-pointer rounded-full border border-[var(--doxa-border-subtle)] px-3 py-1 text-xs text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)]"
              >
                {ex}
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Job posting">
              <select className={inputClass} value={postingId} onChange={(e) => setPostingId(e.target.value)}>
                <option value="">All CVs I can access</option>
                {postings.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </Field>
            <Field label="Max results">
              <select className={inputClass} value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {[5, 10, 20, 30].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-[var(--doxa-text-secondary)]">
              <input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} />
              Strict AI verification (slower)
            </label>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={query.trim().length < 3 || search.isPending}>
              <Search className="h-4 w-4" />
              {search.isPending ? 'Searching…' : 'Search CVs'}
            </Button>
            {search.isPending && (
              <span className="text-xs text-[var(--doxa-text-muted)]">
                The first search can take a minute while new CVs are indexed.
              </span>
            )}
          </div>
        </form>
      </Card>

      {search.isError && <div className="mb-6"><Alert tone="error">{errorMessage(search.error)}</Alert></div>}

      {result && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-[var(--doxa-radius-md)] bg-sky-50 px-4 py-3 text-xs text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.advisory_notice}</span>
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-[var(--doxa-text-primary)]">Understood criteria:</span>
              {result.criteria.map((c) => <Badge key={c} tone="lime">{c}</Badge>)}
              {result.exclusions.map((c) => <Badge key={c} tone="red">not: {c}</Badge>)}
              {result.required_entities.map((c) => <Badge key={c} tone="blue">must mention: {c}</Badge>)}
            </div>
            <p className="mt-3 text-xs text-[var(--doxa-text-muted)]">
              {result.scanned_documents} CVs searched · {result.preselected} preselected
              {result.indexed_now > 0 && ` · ${result.indexed_now} newly indexed`}
              {result.pending_index > 0 && ` · ${result.pending_index} still waiting to be indexed (search again later)`}
              {result.unreadable_documents > 0 && ` · ${result.unreadable_documents} unreadable (scanned or unsupported format)`}
              {result.verification_errors > 0 && ` · ${result.verification_errors} verification errors`}
            </p>
            {result.verified && (
              <label className="mt-3 flex items-center gap-2 text-sm text-[var(--doxa-text-secondary)]">
                <input type="checkbox" checked={onlyProven} onChange={(e) => setOnlyProven(e.target.checked)} />
                Show only CVs that prove every criterion
              </label>
            )}
          </Card>

          {items.length === 0 ? (
            <EmptyState
              title="No matching CV"
              description={
                result.items.length > 0
                  ? 'Some CVs match partially: untick “only CVs that prove every criterion” to see them.'
                  : 'No CV satisfies all the criteria. Try a broader request or another job posting.'
              }
            />
          ) : (
            items.map((item) => <ResultCard key={item.document_id} item={item} result={result} canSave={canSave} />)
          )}
        </div>
      )}

      {!result && !search.isPending && !search.isError && (
        <EmptyState
          title="Search the CV base"
          description="Only CVs you are allowed to see are searched. Candidates never have access to this tool."
          action={<FileSearch className="h-8 w-8 text-[var(--doxa-text-muted)]" />}
        />
      )}
    </div>
  );
}
