import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle2, Info, RotateCcw, XCircle } from 'lucide-react';
import { decisionsApi } from '@/features/manager/api/decisionsApi';
import { hrApi } from '@/features/hr/api/hrApi';
import { useUserNames } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, Badge, DecisionStateBadge, DecisionTypeBadge } from '@/components/ui/Badge';
import { Alert, Field, StatCard, formatDate, textareaClass } from '@/components/ui/Form';

const score = (v: number | null | undefined, digits = 2) => (v != null ? v.toFixed(digits) : '—');
const errorText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function HrApplicationDecisionPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const queryClient = useQueryClient();
  const userName = useUserNames();
  const [reason, setReason] = useState('');
  const [complementReason, setComplementReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const appQuery = useQuery({
    queryKey: ['hr', 'application', applicationId],
    queryFn: () => hrApi.getApplication(applicationId!),
    enabled: Boolean(applicationId),
  });
  const synthesisQuery = useQuery({
    queryKey: ['synthesis', applicationId],
    queryFn: () => decisionsApi.getSynthesis(applicationId!),
    enabled: Boolean(applicationId),
    retry: false,
  });
  const historyQuery = useQuery({
    queryKey: ['hr', 'application-decisions', applicationId],
    queryFn: () => hrApi.applicationDecisions(applicationId!),
    enabled: Boolean(applicationId),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['hr'] });
    void queryClient.invalidateQueries({ queryKey: ['decisions'] });
  };

  const decideMutation = useMutation({
    mutationFn: (decision: 'HIRE' | 'REJECT') => hrApi.recordDecision(applicationId!, decision, reason.trim() || null),
    onSuccess: (d) => {
      setReason('');
      setError(null);
      setSuccess(
        `${d.decision === 'HIRE' ? 'Hire' : 'Reject'} decision recorded. It becomes final once the requesting manager approves it.`,
      );
      refresh();
    },
    onError: (err) => {
      setSuccess(null);
      setError(errorText(err, 'Decision failed.'));
    },
  });
  const complementMutation = useMutation({
    mutationFn: () => hrApi.requestComplement(applicationId!, complementReason.trim()),
    onSuccess: () => {
      setComplementReason('');
      setError(null);
      setSuccess('Complementary evaluation requested. The application is back in evaluation.');
      refresh();
    },
    onError: (err) => {
      setSuccess(null);
      setError(errorText(err, 'Request failed.'));
    },
  });

  const app = appQuery.data;
  if (appQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading application...</p>
        </Card>
      </div>
    );
  }
  if (!app) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Application not found.</p>
        </Card>
      </div>
    );
  }

  const synthesis = synthesisQuery.data;
  const history = historyQuery.data ?? [];
  const current = history.find((d) => d.is_current);
  const canDecide = app.status === 'EVALUATED';
  const busy = decideMutation.isPending || complementMutation.isPending;
  const candidateName = app.candidate ? `${app.candidate.first_name} ${app.candidate.last_name}` : 'Candidate';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={candidateName}
        subtitle={`${app.job_posting_title} · applied ${formatDate(app.applied_at)}`}
        backLink={
          <Link
            to="/applications"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to applications
          </Link>
        }
        actions={<ApplicationStatusBadge status={app.status} />}
      />

      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Evaluator weighted score" value={`${score(synthesis?.evaluator_weighted_score)} / 5`} />
        <StatCard label="Manager weighted score" value={`${score(synthesis?.manager_weighted_score)} / 5`} />
        <StatCard
          label="AI advisory match"
          value={
            (synthesis?.latest_match_score ?? app.latest_match_score) != null
              ? `${(synthesis?.latest_match_score ?? app.latest_match_score)!.toFixed(1)}%`
              : '—'
          }
          hint="Indicative only"
        />
      </div>

      {synthesis && (
        <div className="flex items-start gap-2.5 rounded-[var(--doxa-radius-md)] border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <span>{synthesis.ai_notice}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Criteria synthesis</h2>
              {synthesis && synthesis.flagged_criteria.length > 0 && (
                <Badge tone="amber">
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  {synthesis.flagged_criteria.length} disagreement{synthesis.flagged_criteria.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>
            {!synthesis ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">
                {synthesisQuery.isLoading ? 'Loading synthesis...' : 'No synthesis available yet (no criterion scores).'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface-muted)] text-xs font-semibold uppercase text-[var(--doxa-text-muted)]">
                      <th className="px-4 py-3">Criterion</th>
                      <th className="px-4 py-3">Weight</th>
                      <th className="px-4 py-3">Evaluators</th>
                      <th className="px-4 py-3">Manager</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--doxa-border-subtle)]">
                    {synthesis.criteria.map((c) => (
                      <tr key={c.criterion_id}>
                        <td className="px-4 py-3 font-medium text-[var(--doxa-text-primary)]">
                          {c.value}
                          {c.is_mandatory && (
                            <span className="ml-2 text-[11px] font-semibold text-[var(--doxa-focus-green)]">Mandatory</span>
                          )}
                          {c.evaluator_scores.length > 0 && (
                            <p className="mt-0.5 text-[11px] font-normal text-[var(--doxa-text-muted)]">
                              {c.evaluator_scores.map((s) => `${s.author_name}: ${s.score}`).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--doxa-text-secondary)]">
                          {c.weight != null ? `${(c.weight * 100).toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-4 py-3 text-[var(--doxa-text-secondary)]">{score(c.evaluator_average, 1)}</td>
                        <td className="px-4 py-3 text-[var(--doxa-text-secondary)]">{score(c.manager_score, 1)}</td>
                        <td className="px-4 py-3">
                          {c.flagged ? (
                            <Badge tone="amber">{c.flag_reasons.includes('SCORE_GAP') ? 'Score gap' : 'Threshold split'}</Badge>
                          ) : (
                            <Badge tone="green">Aligned</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {synthesis && synthesis.evaluations.length > 0 && (
            <Card className="space-y-4">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluation reports</h2>
              <div className="divide-y divide-[var(--doxa-border-subtle)]">
                {synthesis.evaluations.map((e) => (
                  <div key={e.evaluator_id} className="py-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">{e.evaluator_name}</p>
                      <div className="flex items-center gap-2">
                        {e.recommendation && <Badge tone="blue">{e.recommendation}</Badge>}
                        <span className="text-xs font-semibold text-[var(--doxa-text-secondary)]">
                          {score(e.overall_score, 1)} / 5
                        </span>
                      </div>
                    </div>
                    {e.comments && <p className="mt-1 text-sm text-[var(--doxa-text-secondary)]">{e.comments}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {canDecide ? (
            <>
              <Card className="space-y-4">
                <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Final decision</h2>
                {current && !current.manager_approved_at && (
                  <Alert tone="info">
                    A {current.decision} decision is pending manager approval. Recording a new one replaces it.
                  </Alert>
                )}
                <Field label="Rationale">
                  <textarea
                    rows={4}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why this decision?"
                    className={textareaClass}
                  />
                </Field>
                <div className="flex flex-col gap-2">
                  <Button disabled={busy} onClick={() => decideMutation.mutate('HIRE')}>
                    <CheckCircle2 className="h-4 w-4" />
                    Hire
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => decideMutation.mutate('REJECT')}>
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
                <p className="text-[11px] text-[var(--doxa-text-muted)]">
                  The requesting manager must approve the decision for it to become final.
                </p>
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Need more input?</h2>
                <textarea
                  rows={3}
                  value={complementReason}
                  onChange={(e) => setComplementReason(e.target.value)}
                  placeholder="What should the complementary evaluation cover?"
                  className={textareaClass}
                />
                <Button
                  variant="outline"
                  disabled={busy || complementReason.trim().length < 3}
                  onClick={() => complementMutation.mutate()}
                >
                  <RotateCcw className="h-4 w-4" />
                  Request complementary evaluation
                </Button>
              </Card>
            </>
          ) : (
            <Card>
              <p className="text-sm text-[var(--doxa-text-secondary)]">
                {app.status === 'IN_EVALUATION' || app.status === 'SHORTLISTED' || app.status === 'RECEIVED'
                  ? 'The recruiter has not forwarded this application to HR yet.'
                  : 'This application already has a final outcome.'}
              </p>
            </Card>
          )}

          <Card className="space-y-3">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Decision history</h2>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">No decision yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((d) => (
                  <div
                    key={d.id}
                    className={`rounded-[var(--doxa-radius-md)] border p-3 ${
                      d.is_current ? 'border-[var(--doxa-border)]' : 'border-[var(--doxa-border-subtle)] opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <DecisionTypeBadge decision={d.decision} />
                      <DecisionStateBadge approvedAt={d.manager_approved_at} />
                    </div>
                    {d.reason && <p className="mt-2 text-xs text-[var(--doxa-text-secondary)]">{d.reason}</p>}
                    <p className="mt-1 text-[11px] text-[var(--doxa-text-muted)]">
                      {userName(d.decided_by)} · {formatDate(d.decided_at, true)}
                      {!d.is_current && ' · superseded'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
