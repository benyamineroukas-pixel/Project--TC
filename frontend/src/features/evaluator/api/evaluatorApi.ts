/**
 * Evaluator workspace API (role OPERATIONAL_EVALUATOR) — every call maps 1:1 to a backend endpoint.
 * The backend only returns the interviews the evaluator is assigned to, the related applications,
 * and the evaluator's OWN evaluations and criterion scores.
 */
import { apiClient } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type {
  ApplicationDetail,
  ApplicationListItem,
  DocumentRead,
  EvaluationRead,
  InterviewDetail,
  InterviewRead,
  PostingDetail,
} from '@/types/domain';

export type RecommendationValue = 'RECOMMENDED' | 'RECOMMENDED_WITH_RESERVATIONS' | 'NOT_RECOMMENDED';

export const RECOMMENDATION_OPTIONS: Array<{ value: RecommendationValue; label: string }> = [
  { value: 'RECOMMENDED', label: 'Recommended' },
  { value: 'RECOMMENDED_WITH_RESERVATIONS', label: 'Recommended with reservations' },
  { value: 'NOT_RECOMMENDED', label: 'Not recommended' },
];

export const recommendationLabel = (value: string | null | undefined) =>
  RECOMMENDATION_OPTIONS.find((o) => o.value === value)?.label ?? '—';

/** Backend `CriterionScoreRead`. */
export interface CriterionScoreRead {
  id: string;
  application_id: string;
  criterion_id: string;
  author_id: string;
  score: number;
  comment: string | null;
  created_at: string;
}

export interface EvaluationPayload {
  overall_score?: number | null;
  recommendation?: RecommendationValue | null;
  comments?: string | null;
}

/** Applications whose criteria can still be scored (backend SCORING_STATUSES). */
export const SCORING_STATUSES = ['IN_EVALUATION', 'EVALUATED'];

const page100 = 'page=1&size=100';

export const evaluatorApi = {
  listInterviews: () => apiClient.get<Page<InterviewRead>>(`${endpoints.interviews.list}?${page100}`),
  getInterview: (id: string) => apiClient.get<InterviewDetail>(endpoints.interviews.byId(id)),
  /** CONFIRMED → COMPLETED (allowed for an assigned evaluator). */
  completeInterview: (id: string) => apiClient.post<InterviewDetail>(endpoints.interviews.complete(id)),

  listApplications: () => apiClient.get<Page<ApplicationListItem>>(`${endpoints.applications.list}?${page100}`),
  getApplication: (id: string) => apiClient.get<ApplicationDetail>(endpoints.applications.byId(id)),
  getPosting: (id: string) => apiClient.get<PostingDetail>(endpoints.postings.byId(id)),
  listDocuments: (candidateId: string) =>
    apiClient.get<Page<DocumentRead>>(`${endpoints.documents.list}?candidate_id=${candidateId}&${page100}`),

  // Evaluation report — one per evaluator and per interview; the list only returns my own
  listEvaluations: (interviewId: string) =>
    apiClient.get<EvaluationRead[]>(`${endpoints.interviews.byId(interviewId)}/evaluations`),
  createEvaluation: (interviewId: string, payload: EvaluationPayload & { submit: boolean }) =>
    apiClient.post<EvaluationRead>(`${endpoints.interviews.byId(interviewId)}/evaluations`, payload),
  updateEvaluation: (evaluationId: string, payload: EvaluationPayload) =>
    apiClient.patch<EvaluationRead>(`/api/v1/evaluations/${evaluationId}`, payload),
  submitEvaluation: (evaluationId: string) =>
    apiClient.post<EvaluationRead>(`/api/v1/evaluations/${evaluationId}/submit`),

  // Criterion scores (1–5) — per application, my own only
  listScores: (applicationId: string) =>
    apiClient.get<CriterionScoreRead[]>(`${endpoints.applications.byId(applicationId)}/criterion-scores`),
  addScores: (applicationId: string, scores: Array<{ criterion_id: string; score: number; comment: string | null }>) =>
    apiClient.post<CriterionScoreRead[]>(`${endpoints.applications.byId(applicationId)}/criterion-scores`, { scores }),
  updateScore: (scoreId: string, payload: { score?: number; comment?: string | null }) =>
    apiClient.patch<CriterionScoreRead>(`/api/v1/criterion-scores/${scoreId}`, payload),
};
