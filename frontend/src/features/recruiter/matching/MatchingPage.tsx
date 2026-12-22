import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Info, Sparkles, XCircle } from 'lucide-react';
import { recruiterApi, type MatchAssessmentRead, type RankingItem } from '@/features/recruiter/api/recruiterApi';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, formatDate, inputClass } from '@/components/ui/Form';

function ScoreBar({ score }: { score: number | null }) {
  if (score == null) return <span className="text-xs text-[var(--doxa-text-muted)]">Not scored</span>;
  const color = score >= 75 ? 'bg-[var(--doxa-lime)]' : score >= 50 ? 'bg-amber-400' : 'bg-red-300';
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-[var(--doxa-surface-muted)]">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, score)}%` }} />
      </div>
      <span className="text-sm font-bold text-[var(--doxa-text-primary)]">{score.toFixed(1)}</span>
    </div>
  );
}

function Explanation({ assessment }: { assessment: MatchAssessmentRead }) {
  const labelOf = (id: string) =>
    String(assessment.criteria_snapshot?.find((c) => c.criterion_id === id)?.value ?? 'Criterion');
  const exp = assessment.explanation;
  return (
    <div className="space-y-2">
      {exp?.summary && <p className="text-sm text-[var(--doxa-text-secondary)]">{exp.summary}</p>}
      {exp?.criteria?.map((c) => (
        <div key={c.criterion_id} className="flex items-start gap-2 text-sm">
          {c.matched ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--doxa-text-muted)]" />
          )}
          <div>
            <span className="font-medium text-[var(--doxa-text-primary)]">{labelOf(c.criterion_id)}</span>
            {c.evidence && <p className="text-xs text-[var(--doxa-text-muted)]">{c.evidence}</p>}
          </div>
        </div>
      ))}
      {exp?.warnings?.map((w) => (
        <p key={w} className="text-[11px] text-amber-700">⚠ {w}</p>
      ))}
    </div>
  );
}

function CandidateMatch({ item }: { item: RankingItem }) {
  const queryClient = useQueryClient();
  const [score, setScore] = useState('');
  const [version, setVersion] = useState('manual-v1');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ['recruiter', 'match-history', item.application_id],
    queryFn: () => recruiterApi.matchHistory(item.application_id),
  });
  const history = [...(historyQuery.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const recordMutation = useMutation({
    mutationFn: () => recruiterApi.recordMatch(item.application_id, Number(score), version.trim(), summary.trim() || null),
    onSuccess: () => {
      setError(null);
      setScore('');
      setSummary('');
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'match-history', item.application_id] });
      void queryClient.invalidateQueries({ queryKey: ['recruiter', 'ranking'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Recording failed.'),
  });
  const scoreValid = score !== '' && Number(score) >= 0 && Number(score) <= 100 && version.trim().length > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">{item.candidate_name}</h2>
          <p className="text-xs text-[var(--doxa-text-muted)]">
            {item.assessed_at ? `Last assessed ${formatDate(item.assessed_at, true)} · ${item.scoring_version}` : 'No assessment yet'}
          </p>
        </div>
        <ApplicationStatusBadge status={item.status} />
      </div>

      {history[0] ? (
        <div className="space-y-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-4">
          <ScoreBar score={history[0].score} />
          <Explanation assessment={history[0]} />
        </div>
      ) : (
        <p className="text-sm text-[var(--doxa-text-secondary)]">{historyQuery.isLoading ? 'Loading...' : 'No AI assessment recorded.'}</p>
      )}

      {history.length > 1 && (
        <div>
          <h3 className="mb-2 text-sm font-bold text-[var(--doxa-text-primary)]">History</h3>
          <div className="space-y-1.5">
            {history.slice(1).map((h) => (
              <div key={h.id} className="flex items-center justify-between text-xs text-[var(--doxa-text-secondary)]">
                <span>{formatDate(h.created_at, true)} · {h.scoring_version}</span>
                <span className="font-semibold">{h.score.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-4">
        <h3 className="text-sm font-bold text-[var(--doxa-text-primary)]">Record a matching result</h3>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Score (0–100)">
            <input type="number" min={0} max={100} step={0.5} className={inputClass} value={score} onChange={(e) => setScore(e.target.value)} />
          </Field>
          <Field label="Scoring version">
            <input className={inputClass} value={version} onChange={(e) => setVersion(e.target.value)} />
          </Field>
        </div>
        <Field label="Summary">
          <input className={inputClass} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Short explanation (optional)" />
        </Field>
        <Button size="sm" disabled={!scoreValid || recordMutation.isPending} onClick={() => recordMutation.mutate()}>
          <Sparkles className="h-3.5 w-3.5" />
          Save score
        </Button>
        <p className="text-[11px] text-[var(--doxa-text-muted)]">
          The current posting criteria are frozen with the score. The score never changes the workflow.
        </p>
      </div>
    </div>
  );
}

export function MatchingPage() {
  const [postingId, setPostingId] = useState('');
  const [selected, setSelected] = useState<RankingItem | null>(null);

  const postingsQuery = useQuery({ queryKey: ['recruiter', 'postings', ''], queryFn: () => recruiterApi.listPostings({}) });
  const postings = (postingsQuery.data?.items ?? []).filter((p) => p.status === 'PUBLISHED' || p.status === 'CLOSED');

  useEffect(() => {
    if (!postingId && postings.length > 0) setPostingId(postings[0].id);
  }, [postingId, postings]);

  const rankingQuery = useQuery({
    queryKey: ['recruiter', 'ranking', postingId],
    queryFn: () => recruiterApi.ranking(postingId),
    enabled: Boolean(postingId),
  });
  const ranking = rankingQuery.data;
  const items = ranking?.items ?? [];

  useEffect(() => {
    setSelected((current) => (current ? (items.find((i) => i.application_id === current.application_id) ?? null) : null));
  }, [ranking]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader title="AI Matching" subtitle="Indicative ranking of applications by their latest AI matching score." />

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Job posting" className="w-full max-w-md">
          <select className={inputClass} value={postingId} onChange={(e) => { setPostingId(e.target.value); setSelected(null); }}>
            {postings.length === 0 && <option value="">No published posting</option>}
            {postings.map((p) => (
              <option key={p.id} value={p.id}>{p.title}{p.status === 'CLOSED' ? ' (closed)' : ''}</option>
            ))}
          </select>
        </Field>
      </div>

      {ranking && (
        <div className="flex items-start gap-2.5 rounded-[var(--doxa-radius-md)] border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <span>{ranking.advisory_notice}</span>
        </div>
      )}

      {!postingId ? (
        <EmptyState title="No published posting" description="AI matching is available once a posting is published and receives applications." />
      ) : rankingQuery.isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading ranking...</p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState title="No applications" description="Register applications on this posting from the Candidates page." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="divide-y divide-[var(--doxa-border-subtle)] p-0 lg:col-span-3">
            {items.map((item, index) => (
              <button
                key={item.application_id}
                type="button"
                onClick={() => setSelected(item)}
                className={`flex w-full cursor-pointer items-center gap-4 px-5 py-3.5 text-left transition-colors ${
                  selected?.application_id === item.application_id ? 'bg-[#f4fce9]' : 'hover:bg-[var(--doxa-surface-muted)]'
                }`}
              >
                <span className="w-6 text-sm font-bold text-[var(--doxa-text-muted)]">#{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{item.candidate_name}</p>
                  <div className="mt-1">
                    <ScoreBar score={item.score} />
                  </div>
                </div>
                <ApplicationStatusBadge status={item.status} />
              </button>
            ))}
          </Card>
          <Card className="lg:col-span-2">
            {selected ? (
              <CandidateMatch key={selected.application_id} item={selected} />
            ) : (
              <div className="py-10 text-center">
                <Badge tone="lime">Tip</Badge>
                <p className="mt-2 text-sm text-[var(--doxa-text-secondary)]">Select a candidate to see the AI explanation.</p>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
