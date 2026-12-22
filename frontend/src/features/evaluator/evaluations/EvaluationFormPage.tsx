import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, CheckCircle2, Lock, MapPin } from 'lucide-react';
import {
  RECOMMENDATION_OPTIONS,
  SCORING_STATUSES,
  evaluatorApi,
} from '@/features/evaluator/api/evaluatorApi';
import type { RecommendationValue } from '@/features/evaluator/api/evaluatorApi';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, InterviewStatusBadge, SkillCategoryBadge } from '@/components/ui/Badge';
import { Alert, Field, formatDate, inputClass, textareaClass } from '@/components/ui/Form';
import type { SkillCategory } from '@/types/enums';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Unexpected error.');

const SCALE = [1, 2, 3, 4, 5];
const SCALE_HINT: Record<number, string> = { 1: 'Insufficient', 2: 'Weak', 3: 'Adequate', 4: 'Good', 5: 'Excellent' };

interface Draft {
  score: number | null;
  comment: string;
}

/** Criterion scoring (per application) + evaluation report (per interview) for one assigned interview. */
export function EvaluationFormPage() {
  const { interviewId = '' } = useParams();
  const queryClient = useQueryClient();

  const interviewQuery = useQuery({ queryKey: ['evaluator', 'interview', interviewId], queryFn: () => evaluatorApi.getInterview(interviewId) });
  const interview = interviewQuery.data;
  const applicationId = interview?.application_id ?? '';

  const applicationQuery = useQuery({
    queryKey: ['evaluator', 'application', applicationId],
    queryFn: () => evaluatorApi.getApplication(applicationId),
    enabled: Boolean(applicationId),
  });
  const application = applicationQuery.data;
  const postingQuery = useQuery({
    queryKey: ['evaluator', 'posting', application?.job_posting_id],
    queryFn: () => evaluatorApi.getPosting(application!.job_posting_id),
    enabled: Boolean(application?.job_posting_id),
  });
  const posting = postingQuery.data;
  const scoresQuery = useQuery({
    queryKey: ['evaluator', 'scores', applicationId],
    queryFn: () => evaluatorApi.listScores(applicationId),
    enabled: Boolean(applicationId),
  });
  const evaluationsQuery = useQuery({
    queryKey: ['evaluator', 'evaluations', interviewId],
    queryFn: () => evaluatorApi.listEvaluations(interviewId),
    enabled: interview?.status === 'COMPLETED',
  });
  const evaluation = evaluationsQuery.data?.[0] ?? null;

  /* --------------------------------------------------------- criterion scores */
  const criteria = useMemo(
    () => [...(posting?.criteria ?? [])].sort((a, b) => Number(b.is_mandatory) - Number(a.is_mandatory) || (b.weight ?? 0) - (a.weight ?? 0)),
    [posting],
  );
  const existing = useMemo(() => new Map((scoresQuery.data ?? []).map((s) => [s.criterion_id, s])), [scoresQuery.data]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  useEffect(() => {
    const next: Record<string, Draft> = {};
    for (const c of criteria) {
      const s = existing.get(c.id);
      next[c.id] = { score: s?.score ?? null, comment: s?.comment ?? '' };
    }
    setDrafts(next);
  }, [criteria, existing]);

  const scoringBlocked: string | null = !application
    ? null
    : !SCORING_STATUSES.includes(application.status)
      ? `Scores are frozen: the application is “${application.status}”.`
      : posting && !posting.weights_validated_at
        ? 'HR has not validated the criteria weights yet: scoring opens once they are validated.'
        : null;

  const [scoreFeedback, setScoreFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const saveScores = useMutation({
    mutationFn: async () => {
      const toCreate: Array<{ criterion_id: string; score: number; comment: string | null }> = [];
      const toUpdate: Array<Promise<unknown>> = [];
      for (const c of criteria) {
        const d = drafts[c.id];
        if (!d || d.score == null) continue;
        const comment = d.comment.trim() || null;
        const prev = existing.get(c.id);
        if (!prev) toCreate.push({ criterion_id: c.id, score: d.score, comment });
        else if (prev.score !== d.score || (prev.comment ?? null) !== comment) {
          toUpdate.push(evaluatorApi.updateScore(prev.id, { score: d.score, comment }));
        }
      }
      if (toCreate.length) await evaluatorApi.addScores(applicationId, toCreate);
      await Promise.all(toUpdate);
      return toCreate.length + toUpdate.length;
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: ['evaluator', 'scores', applicationId] });
      setScoreFeedback({ tone: 'success', text: count ? `${count} score(s) saved.` : 'Nothing to save.' });
    },
    onError: (e) => {
      void queryClient.invalidateQueries({ queryKey: ['evaluator', 'scores', applicationId] });
      setScoreFeedback({ tone: 'error', text: errorText(e) });
    },
  });
  const scored = criteria.filter((c) => existing.has(c.id)).length;

  /* ------------------------------------------------------------------ report */
  const [overall, setOverall] = useState('');
  const [recommendation, setRecommendation] = useState<RecommendationValue | ''>('');
  const [comments, setComments] = useState('');
  useEffect(() => {
    setOverall(evaluation?.overall_score != null ? String(evaluation.overall_score) : '');
    setRecommendation((evaluation?.recommendation as RecommendationValue | null) ?? '');
    setComments(evaluation?.comments ?? '');
  }, [evaluation]);

  const [reportFeedback, setReportFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const payload = () => ({
    overall_score: overall === '' ? null : Number(overall),
    recommendation: recommendation || null,
    comments: comments.trim() || null,
  });
  const refreshReport = () => {
    void queryClient.invalidateQueries({ queryKey: ['evaluator', 'evaluations'] });
  };
  const saveReport = useMutation({
    mutationFn: (submit: boolean) =>
      evaluation
        ? evaluatorApi.updateEvaluation(evaluation.id, payload()).then((e) => (submit ? evaluatorApi.submitEvaluation(e.id) : e))
        : evaluatorApi.createEvaluation(interviewId, { ...payload(), submit }),
    onSuccess: (e) => {
      refreshReport();
      setReportFeedback({ tone: 'success', text: e.submitted_at ? 'Report submitted. It can no longer be changed.' : 'Draft saved.' });
    },
    onError: (e) => {
      refreshReport();
      setReportFeedback({ tone: 'error', text: errorText(e) });
    },
  });
  const complete = useMutation({
    mutationFn: () => evaluatorApi.completeInterview(interviewId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['evaluator'] }),
  });

  const submitted = Boolean(evaluation?.submitted_at);
  const overallValid = overall === '' || (Number(overall) >= 1 && Number(overall) <= 5);
  const canSubmit = overall !== '' && overallValid && recommendation !== '';

  if (interviewQuery.isLoading) {
    return <p className="text-sm text-[var(--doxa-text-secondary)]">Loading evaluation...</p>;
  }
  if (!interview) {
    return <Alert tone="error">{interviewQuery.error ? errorText(interviewQuery.error) : 'Interview not found.'}</Alert>;
  }
  const name = application?.candidate ? `${application.candidate.first_name} ${application.candidate.last_name}` : 'Candidate';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title={`Evaluate ${name}`}
        subtitle={application?.job_posting_title}
        backLink={
          <Link to="/assigned" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Assigned evaluations
          </Link>
        }
        actions={application && <ApplicationStatusBadge status={application.status} />}
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-5 text-sm text-[var(--doxa-text-secondary)]">
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              <span className="font-semibold text-[var(--doxa-text-primary)]">{formatDate(interview.scheduled_at, true)}</span>
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4" /> {interview.location ?? 'No location'}
            </span>
          </div>
          <InterviewStatusBadge status={interview.status} />
        </div>
        {interview.notes && <p className="mt-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3 text-sm text-[var(--doxa-text-secondary)]">{interview.notes}</p>}
        <p className="mt-3 text-xs text-[var(--doxa-text-muted)]">
          Panel: {interview.evaluators.map((e) => `${e.first_name} ${e.last_name}`).join(', ')}
        </p>
        {interview.status === 'CONFIRMED' && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={() => complete.mutate()} disabled={complete.isPending}>
              <CheckCircle2 className="h-4 w-4" /> Mark interview as completed
            </Button>
            <span className="text-xs text-[var(--doxa-text-secondary)]">Do this once the interview has taken place, to open your report.</span>
          </div>
        )}
        {complete.isError && (
          <div className="mt-3">
            <Alert tone="error">{errorText(complete.error)}</Alert>
          </div>
        )}
        {(interview.status === 'PROPOSED' || interview.status === 'RESCHEDULE_REQUESTED') && (
          <div className="mt-4">
            <Alert tone="info">The candidate has not confirmed this slot yet.</Alert>
          </div>
        )}
        {interview.status === 'CANCELLED' && (
          <div className="mt-4">
            <Alert tone="warning">This interview was cancelled.</Alert>
          </div>
        )}
      </Card>

      {/* Criterion scores */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">1. Score the criteria</h2>
            <p className="mt-0.5 text-xs text-[var(--doxa-text-secondary)]">
              Rate each criterion of the job posting from 1 to 5. Scores belong to the application and can be corrected until the final decision.
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-[var(--doxa-text-secondary)]">
            {scored}/{criteria.length} scored
          </span>
        </div>

        {scoringBlocked && (
          <div className="mt-4">
            <Alert tone="warning">{scoringBlocked}</Alert>
          </div>
        )}

        {postingQuery.isLoading || scoresQuery.isLoading ? (
          <p className="mt-4 text-sm text-[var(--doxa-text-secondary)]">Loading criteria...</p>
        ) : criteria.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--doxa-text-secondary)]">This job posting has no criteria.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {criteria.map((c) => {
              const d = drafts[c.id] ?? { score: null, comment: '' };
              const below = d.score != null && c.min_score != null && d.score < c.min_score;
              return (
                <div key={c.id} className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--doxa-text-primary)]">{c.value}</span>
                    {c.category && <SkillCategoryBadge category={c.category as SkillCategory} />}
                    {c.is_mandatory && <span className="text-[11px] font-semibold text-[var(--doxa-error)]">Mandatory</span>}
                    <span className="ml-auto text-[11px] text-[var(--doxa-text-muted)]">
                      {c.weight != null ? `Weight ${Math.round(c.weight * 100)}%` : ''}
                      {c.min_score != null ? ` · minimum ${c.min_score}/5` : ''}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {SCALE.map((n) => (
                      <button
                        key={n}
                        type="button"
                        title={SCALE_HINT[n]}
                        disabled={Boolean(scoringBlocked)}
                        onClick={() => setDrafts((prev) => ({ ...prev, [c.id]: { ...d, score: n } }))}
                        className={`h-9 w-9 cursor-pointer rounded-[var(--doxa-radius-md)] text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          d.score === n
                            ? 'bg-[var(--doxa-obsidian)] text-white'
                            : 'border border-[var(--doxa-border)] bg-white text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                    {d.score != null && (
                      <span className={`text-xs font-semibold ${below ? 'text-amber-700' : 'text-[var(--doxa-text-secondary)]'}`}>
                        {SCALE_HINT[d.score]}
                        {below ? ' · below the minimum' : ''}
                      </span>
                    )}
                  </div>
                  <input
                    className={`${inputClass} mt-3`}
                    placeholder="Comment (optional)"
                    value={d.comment}
                    disabled={Boolean(scoringBlocked)}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [c.id]: { ...d, comment: e.target.value } }))}
                  />
                </div>
              );
            })}
          </div>
        )}

        {scoreFeedback && (
          <div className="mt-4">
            <Alert tone={scoreFeedback.tone}>{scoreFeedback.text}</Alert>
          </div>
        )}
        {!scoringBlocked && criteria.length > 0 && (
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" onClick={() => saveScores.mutate()} disabled={saveScores.isPending}>
              {saveScores.isPending ? 'Saving...' : 'Save scores'}
            </Button>
          </div>
        )}
      </Card>

      {/* Evaluation report */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">2. Write your report</h2>
            <p className="mt-0.5 text-xs text-[var(--doxa-text-secondary)]">
              Overall score and recommendation are required to submit. A submitted report is final.
            </p>
          </div>
          {submitted && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700">
              <Lock className="h-3.5 w-3.5" /> Submitted {formatDate(evaluation?.submitted_at)}
            </span>
          )}
        </div>

        {interview.status !== 'COMPLETED' ? (
          <p className="mt-4 text-sm text-[var(--doxa-text-secondary)]">The report opens once the interview is marked as completed.</p>
        ) : evaluationsQuery.isLoading ? (
          <p className="mt-4 text-sm text-[var(--doxa-text-secondary)]">Loading report...</p>
        ) : (
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSubmit && window.confirm('Submit your report? It cannot be changed afterwards.')) saveReport.mutate(true);
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Overall score (1–5)" required>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.5}
                  className={inputClass}
                  value={overall}
                  disabled={submitted}
                  onChange={(e) => setOverall(e.target.value)}
                />
              </Field>
              <Field label="Recommendation" required>
                <select className={inputClass} value={recommendation} disabled={submitted} onChange={(e) => setRecommendation(e.target.value as RecommendationValue | '')}>
                  <option value="">Select...</option>
                  {RECOMMENDATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Comments" hint="Strengths, weaknesses, observations during the interview.">
              <textarea className={textareaClass} rows={5} value={comments} disabled={submitted} onChange={(e) => setComments(e.target.value)} />
            </Field>
            {!overallValid && <Alert tone="error">The overall score must be between 1 and 5.</Alert>}
            {reportFeedback && <Alert tone={reportFeedback.tone}>{reportFeedback.text}</Alert>}
            {!submitted && (
              <div className="flex justify-end gap-2.5">
                <Button variant="outline" onClick={() => saveReport.mutate(false)} disabled={!overallValid || saveReport.isPending}>
                  Save draft
                </Button>
                <Button type="submit" disabled={!canSubmit || saveReport.isPending}>
                  Submit report
                </Button>
              </div>
            )}
          </form>
        )}
      </Card>
    </div>
  );
}
