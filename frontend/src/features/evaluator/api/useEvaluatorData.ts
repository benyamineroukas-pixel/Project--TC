import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import type { ApplicationListItem, EvaluationRead, InterviewRead } from '@/types/domain';
import { evaluatorApi } from './evaluatorApi';

/** What the evaluator has to do for one assigned interview. */
export type AssignmentState = 'UPCOMING' | 'TO_COMPLETE' | 'TO_EVALUATE' | 'DRAFT' | 'SUBMITTED' | 'CANCELLED';

export const ASSIGNMENT_STATE_LABELS: Record<AssignmentState, string> = {
  UPCOMING: 'Waiting for confirmation',
  TO_COMPLETE: 'Interview confirmed',
  TO_EVALUATE: 'Report to write',
  DRAFT: 'Draft report',
  SUBMITTED: 'Submitted',
  CANCELLED: 'Cancelled',
};

export interface Assignment {
  interview: InterviewRead;
  application: ApplicationListItem | undefined;
  /** My own report for this interview (the backend only returns mine). */
  evaluation: EvaluationRead | null;
  state: AssignmentState;
}

function stateOf(interview: InterviewRead, evaluation: EvaluationRead | null): AssignmentState {
  if (interview.status === 'CANCELLED') return 'CANCELLED';
  if (interview.status === 'COMPLETED') {
    if (!evaluation) return 'TO_EVALUATE';
    return evaluation.submitted_at ? 'SUBMITTED' : 'DRAFT';
  }
  if (interview.status === 'CONFIRMED') return 'TO_COMPLETE';
  return 'UPCOMING'; // PROPOSED or RESCHEDULE_REQUESTED
}

export const candidateName = (app: ApplicationListItem | undefined) =>
  app?.candidate ? `${app.candidate.first_name} ${app.candidate.last_name}` : 'Candidate';

/** My assigned interviews + their applications + my report on each completed interview. */
export function useEvaluatorData() {
  const interviewsQuery = useQuery({ queryKey: ['evaluator', 'interviews'], queryFn: evaluatorApi.listInterviews });
  const applicationsQuery = useQuery({ queryKey: ['evaluator', 'applications'], queryFn: evaluatorApi.listApplications });

  const interviews = useMemo(() => interviewsQuery.data?.items ?? [], [interviewsQuery.data]);
  const completed = interviews.filter((i) => i.status === 'COMPLETED');

  const evaluationQueries = useQueries({
    queries: completed.map((i) => ({
      queryKey: ['evaluator', 'evaluations', i.id],
      queryFn: () => evaluatorApi.listEvaluations(i.id),
    })),
  });
  const evaluationsKey = evaluationQueries.map((q) => q.dataUpdatedAt).join(',');

  const assignments = useMemo<Assignment[]>(() => {
    const apps = new Map((applicationsQuery.data?.items ?? []).map((a) => [a.id, a]));
    const mine = new Map<string, EvaluationRead>();
    completed.forEach((i, index) => {
      const own = evaluationQueries[index]?.data?.[0];
      if (own) mine.set(i.id, own);
    });
    return interviews.map((interview) => {
      const evaluation = mine.get(interview.id) ?? null;
      return { interview, application: apps.get(interview.application_id), evaluation, state: stateOf(interview, evaluation) };
    });
    // evaluationsKey tracks the evaluation queries' data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviews, applicationsQuery.data, evaluationsKey]);

  return {
    assignments,
    applications: applicationsQuery.data?.items ?? [],
    isLoading: interviewsQuery.isLoading || applicationsQuery.isLoading,
    evaluationsLoading: evaluationQueries.some((q) => q.isLoading),
    error: interviewsQuery.error ?? applicationsQuery.error,
  };
}
