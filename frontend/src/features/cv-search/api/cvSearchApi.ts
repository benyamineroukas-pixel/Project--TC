/**
 * CV search ("retrieve info CV", Agentic AI team) — POST /api/v1/cv-search.
 * Types mirror backend/app/modules/cv_search/schemas.py.
 */
import { apiClient } from '@/lib/api/client';
import { API_V1 } from '@/lib/api/endpoints';
import type { MatchAssessmentRead } from '@/features/recruiter/api/recruiterApi';

export interface CvSearchRequest {
  query: string;
  job_posting_id?: string | null;
  verify: boolean;
  limit: number;
}

export interface CvEvidence {
  criterion: string;
  matched_statement: string | null;
  matched_quote: string | null;
  similarity: number | null;
  /** null when LLM verification was not requested */
  verified: boolean | null;
  proof_quote: string | null;
}

export interface CvSearchItem {
  rank: number;
  document_id: string;
  file_name: string;
  candidate_id: string;
  candidate_name: string;
  application_id: string | null;
  application_status: string | null;
  job_posting_id: string | null;
  job_title: string | null;
  similarity: number;
  rerank_score: number | null;
  verified_count: number | null;
  criteria_count: number;
  all_criteria_proven: boolean | null;
  evidence: CvEvidence[];
}

export interface CvSearchResult {
  query: string;
  criteria: string[];
  exclusions: string[];
  required_entities: string[];
  verified: boolean;
  scanned_documents: number;
  indexed_now: number;
  pending_index: number;
  unreadable_documents: number;
  preselected: number;
  verification_errors: number;
  scoring_version: string;
  advisory_notice: string;
  items: CvSearchItem[];
}

/** Score saved in application_match_assessments (0-100): proven criteria ratio, else semantic similarity. */
export function assessmentScore(item: CvSearchItem): number {
  if (item.verified_count != null && item.criteria_count > 0) {
    return Math.round((item.verified_count / item.criteria_count) * 1000) / 10;
  }
  return Math.round(Math.max(0, Math.min(1, item.similarity)) * 1000) / 10;
}

export const cvSearchApi = {
  search: (payload: CvSearchRequest) => apiClient.post<CvSearchResult>(`${API_V1}/cv-search`, payload),

  /** Keeps a result in the existing application_match_assessments table (recruiter only, backend rule). */
  saveAsAssessment: (item: CvSearchItem, result: CvSearchResult) => {
    const proofs = item.evidence
      .map((e) => `${e.criterion}: ${e.verified ? `« ${e.proof_quote ?? e.matched_quote ?? ''} »` : 'not proven'}`)
      .join(' · ');
    const proven = item.verified_count != null ? `${item.verified_count}/${item.criteria_count} criteria proven` : 'not verified';
    return apiClient.post<MatchAssessmentRead>(`${API_V1}/applications/${item.application_id}/match-assessments`, {
      score: assessmentScore(item),
      scoring_version: result.scoring_version,
      explanation: {
        summary: `CV search "${result.query}" — ${proven}. ${proofs}`.slice(0, 2000),
        source: 'cv-search',
        query: result.query,
        criteria_text: result.criteria,
        evidence: item.evidence,
        similarity: item.similarity,
        document_id: item.document_id,
      },
    });
  },
};
