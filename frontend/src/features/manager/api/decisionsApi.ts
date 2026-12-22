import { apiClient } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type { DecisionDetail } from '@/types/domain';

/** Champs EXACTS de `CriterionSynthesisRead` (backend/app/modules/evaluations/schemas.py). */
/** Backend `EvaluatorScore`: the author of a criterion score (author_id / author_name). */
export interface EvaluatorScore {
  author_id: string;
  author_name: string;
  score: number;
  comment: string | null;
}

export interface CriterionSynthesisRead {
  criterion_id: string;
  value: string;
  is_mandatory: boolean;
  weight: number | null;
  min_score: number | null;
  evaluator_scores: EvaluatorScore[];
  evaluator_average: number | null;
  manager_score: number | null;
  manager_comment: string | null;
  flagged: boolean;
  /** SCORE_GAP (écart ≥ 2) ou THRESHOLD_SPLIT (de part et d'autre de min_score) */
  flag_reasons: string[];
}

export interface EvaluationSummary {
  evaluator_id: string;
  evaluator_name: string;
  overall_score: number | null;
  recommendation: string | null;
  comments: string | null;
  submitted_at: string | null;
}

export interface SynthesisRead {
  application_id: string;
  evaluator_weighted_score: number | null;
  manager_weighted_score: number | null;
  criteria: CriterionSynthesisRead[];
  flagged_criteria: CriterionSynthesisRead[];
  evaluations: EvaluationSummary[];
  latest_match_score?: number | null;
  ai_notice: string;
}

export const decisionsApi = {
  listDecisions: (params?: { pending_manager_approval?: boolean; page?: number; size?: number }) => {
    const query = new URLSearchParams();
    if (params?.pending_manager_approval !== undefined) {
      query.set('pending_manager_approval', String(params.pending_manager_approval));
    }
    query.set('page', String(params?.page ?? 1));
    query.set('size', String(params?.size ?? 20));
    return apiClient.get<Page<DecisionDetail>>(`${endpoints.decisions.list}?${query.toString()}`);
  },

  getDecision: (id: string) => apiClient.get<DecisionDetail>(endpoints.decisions.byId(id)),

  approveDecision: (id: string) =>
    apiClient.post<DecisionDetail>(endpoints.decisions.approve(id)),

  getSynthesis: (applicationId: string) =>
    apiClient.get<SynthesisRead>(endpoints.applications.synthesis(applicationId)),
};
