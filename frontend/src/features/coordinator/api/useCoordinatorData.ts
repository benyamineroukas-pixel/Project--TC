import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ApplicationListItem, InterviewRead } from '@/types/domain';
import { coordinatorApi } from './coordinatorApi';

/** Pipeline stages of the evaluation phase (PRD steps 7 & 8), derived from application + interview statuses. */
export type WorkflowStage = 'TO_SCHEDULE' | 'PLANNED' | 'CONFIRMED' | 'DONE' | 'EVALUATED';

export const WORKFLOW_STAGES: Array<{ key: WorkflowStage; label: string; hint: string }> = [
  { key: 'TO_SCHEDULE', label: 'To schedule', hint: 'Shortlisted, no interview yet' },
  { key: 'PLANNED', label: 'Interview proposed', hint: 'Waiting for the candidate' },
  { key: 'CONFIRMED', label: 'Confirmed', hint: 'Interview will take place' },
  { key: 'DONE', label: 'Awaiting evaluations', hint: 'Interview done, reports pending' },
  { key: 'EVALUATED', label: 'Evaluated & decided', hint: 'Handed to HR: decision pending or made' },
];

export interface PipelineItem {
  application: ApplicationListItem;
  stage: WorkflowStage;
  /** Interview that drives the stage (latest non-cancelled one), if any. */
  interview: InterviewRead | null;
  interviews: InterviewRead[];
}

/** The coordinator also sees applications after the HR decision (backend EVALUATION_STAGE_STATUSES). */
const DECIDED_OR_EVALUATED: string[] = ['EVALUATED', 'HIRED', 'NOT_SELECTED'];

export function stageOf(application: ApplicationListItem, interviews: InterviewRead[]): PipelineItem {
  const live = interviews
    .filter((i) => i.status !== 'CANCELLED')
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
  const active = live.find((i) => ['PROPOSED', 'RESCHEDULE_REQUESTED', 'CONFIRMED'].includes(i.status)) ?? null;
  const completed = live.find((i) => i.status === 'COMPLETED') ?? null;

  let stage: WorkflowStage;
  if (DECIDED_OR_EVALUATED.includes(application.status)) stage = 'EVALUATED';
  else if (active) stage = active.status === 'CONFIRMED' ? 'CONFIRMED' : 'PLANNED';
  else if (completed) stage = 'DONE';
  else stage = 'TO_SCHEDULE';

  return { application, stage, interview: active ?? completed, interviews };
}

/** Applications in the evaluation stage + every visible interview, joined into pipeline items. */
export function useCoordinatorData() {
  const applicationsQuery = useQuery({
    queryKey: ['coordinator', 'applications'],
    queryFn: () => coordinatorApi.listApplications(),
  });
  const interviewsQuery = useQuery({
    queryKey: ['coordinator', 'interviews'],
    queryFn: () => coordinatorApi.listInterviews(),
  });

  const pipeline = useMemo(() => {
    const byApplication = new Map<string, InterviewRead[]>();
    for (const i of interviewsQuery.data?.items ?? []) {
      byApplication.set(i.application_id, [...(byApplication.get(i.application_id) ?? []), i]);
    }
    return (applicationsQuery.data?.items ?? []).map((a) => stageOf(a, byApplication.get(a.id) ?? []));
  }, [applicationsQuery.data, interviewsQuery.data]);

  const applicationsById = useMemo(() => {
    const map = new Map<string, ApplicationListItem>();
    for (const a of applicationsQuery.data?.items ?? []) map.set(a.id, a);
    return map;
  }, [applicationsQuery.data]);

  return {
    pipeline,
    applicationsById,
    interviews: interviewsQuery.data?.items ?? [],
    isLoading: applicationsQuery.isLoading || interviewsQuery.isLoading,
    error: applicationsQuery.error ?? interviewsQuery.error,
  };
}

/** id → "First Last" of operational evaluators (the coordinator can list users). */
export function useEvaluators() {
  const query = useQuery({
    queryKey: ['coordinator', 'evaluators'],
    queryFn: () => coordinatorApi.listEvaluators(),
    staleTime: 60_000,
  });
  const evaluators = useMemo(() => query.data?.items ?? [], [query.data]);
  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of evaluators) map.set(u.id, `${u.first_name} ${u.last_name}`);
    return (id: string) => map.get(id) ?? 'Evaluator';
  }, [evaluators]);
  return { evaluators, nameOf, isLoading: query.isLoading };
}
