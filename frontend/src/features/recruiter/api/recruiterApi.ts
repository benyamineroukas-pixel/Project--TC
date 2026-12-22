/**
 * Recruiter workspace API — every call maps 1:1 to an endpoint of backend/API.md.
 */
import { apiClient, ApiError } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import { env } from '@/config/env';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import type { Page } from '@/types/api';
import type {
  ApplicationDetail,
  ApplicationListItem,
  CandidateRead,
  CriterionRead,
  DocumentRead,
  InterviewRead,
  PostingDetail,
  PostingRead,
  RequestRead,
} from '@/types/domain';
import type { ApplicationStatus, ContractType, InterviewStatus, JobPostingStatus } from '@/types/enums';

type QueryValue = string | number | boolean | null | undefined;

function withQuery(path: string, params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Exact backend enums (app/core/enums.py). */
export type DocumentTypeValue = 'CV' | 'COVER_LETTER' | 'DIPLOMA' | 'OTHER';
export type DistributionChannelValue = 'INTERNAL' | 'JOB_BOARD' | 'PROFESSIONAL_NETWORK' | 'RECRUITMENT_AGENCY';

export const DOCUMENT_TYPE_OPTIONS: Array<{ value: DocumentTypeValue; label: string }> = [
  { value: 'CV', label: 'CV' },
  { value: 'COVER_LETTER', label: 'Cover letter' },
  { value: 'DIPLOMA', label: 'Diploma' },
  { value: 'OTHER', label: 'Other' },
];

export const CHANNEL_OPTIONS: Array<{ value: DistributionChannelValue; label: string }> = [
  { value: 'INTERNAL', label: 'Internal' },
  { value: 'JOB_BOARD', label: 'Job board' },
  { value: 'PROFESSIONAL_NETWORK', label: 'Professional network' },
  { value: 'RECRUITMENT_AGENCY', label: 'Recruitment agency' },
];

export interface PostingPayload {
  title?: string | null;
  description?: string | null;
  responsibilities?: string | null;
  location?: string | null;
  contract_type?: ContractType | null;
  required_documents?: DocumentTypeValue[];
  distribution_channels?: DistributionChannelValue[];
  closing_date?: string | null;
}

export interface CriterionPayload {
  value: string;
  category?: string | null;
  is_mandatory?: boolean;
  minimum_level?: string | null;
  min_score?: number | null;
  synonyms?: string[];
}

export interface MatchAssessmentRead {
  id: string;
  application_id: string;
  score: number;
  scoring_version: string;
  criteria_snapshot: Array<Record<string, unknown>> | null;
  explanation: {
    summary?: string;
    criteria?: Array<{ criterion_id: string; matched: boolean; evidence: string | null }>;
    warnings?: string[];
  } | null;
  created_at: string;
}

export interface RankingItem {
  application_id: string;
  candidate_id: string;
  candidate_name: string;
  status: ApplicationStatus;
  score: number | null;
  scoring_version: string | null;
  assessed_at: string | null;
}

export interface Ranking {
  job_posting_id: string;
  advisory_notice: string;
  items: RankingItem[];
}

export const recruiterApi = {
  // ------------------------------------------------ assignments (approved requests)
  listApprovedRequests: () =>
    apiClient.get<Page<RequestRead>>(withQuery(endpoints.requests.list, { status: 'APPROVED', page: 1, size: 100 })),

  // ------------------------------------------------------------- job postings
  listPostings: (params: { status?: JobPostingStatus | ''; recruitment_request_id?: string }) =>
    apiClient.get<Page<PostingRead>>(withQuery(endpoints.postings.list, { page: 1, size: 100, ...params })),

  getPosting: (id: string) => apiClient.get<PostingDetail>(endpoints.postings.byId(id)),

  createPosting: (recruitmentRequestId: string, payload: PostingPayload) =>
    apiClient.post<PostingDetail>(endpoints.postings.list, { recruitment_request_id: recruitmentRequestId, ...payload }),

  updatePosting: (id: string, payload: PostingPayload) =>
    apiClient.patch<PostingDetail>(endpoints.postings.byId(id), payload),

  submitPosting: (id: string) => apiClient.post<PostingDetail>(endpoints.postings.submit(id)),

  cancelPosting: (id: string) => apiClient.post<PostingDetail>(endpoints.postings.cancel(id)),

  closePosting: (id: string) => apiClient.post<PostingDetail>(endpoints.postings.close(id)),

  addCriterion: (postingId: string, payload: CriterionPayload) =>
    apiClient.post<CriterionRead>(endpoints.postings.criteria(postingId), payload),

  criteriaFromSkills: (postingId: string) =>
    apiClient.post<CriterionRead[]>(`${endpoints.postings.criteria(postingId)}/from-skills`),

  deleteCriterion: (postingId: string, criterionId: string) =>
    apiClient.delete<void>(`${endpoints.postings.criteria(postingId)}/${criterionId}`),

  // --------------------------------------------------------------- candidates
  listCandidates: (search?: string) =>
    apiClient.get<Page<CandidateRead>>(withQuery(endpoints.candidates.list, { search, page: 1, size: 100 })),

  createCandidate: (payload: { first_name: string; last_name: string; email: string; phone_number?: string | null }) =>
    apiClient.post<CandidateRead>(endpoints.candidates.list, payload),

  listDocuments: (params: { candidate_id?: string; application_id?: string; document_type?: DocumentTypeValue }) =>
    apiClient.get<Page<DocumentRead>>(withQuery(endpoints.documents.list, { page: 1, size: 100, ...params })),

  uploadDocument: (candidateId: string, documentType: DocumentTypeValue, file: File, applicationId?: string) => {
    const form = new FormData();
    form.append('candidate_id', candidateId);
    form.append('document_type', documentType);
    form.append('file', file);
    if (applicationId) form.append('application_id', applicationId);
    return apiClient.post<DocumentRead>(endpoints.documents.list, form);
  },

  /** The download route needs the Bearer token, so it is fetched as a blob, not opened as a link. */
  downloadDocument: async (doc: DocumentRead) => {
    const token = tokenStorage.get();
    const response = await fetch(`${env.apiBaseUrl}${endpoints.documents.download(doc.id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      // e.g. 404 FILE_MISSING: metadata exists but the stored file is gone (ephemeral disk on Render).
      const envelope = (await response.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
      throw new ApiError(
        response.status,
        envelope?.error?.code ?? 'HTTP_ERROR',
        envelope?.error?.message ?? 'Download failed.',
      );
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.file_name;
    link.click();
    URL.revokeObjectURL(url);
  },

  // ------------------------------------------------------------- applications
  listApplications: (params: { status?: ApplicationStatus | ''; job_posting_id?: string; candidate_id?: string }) =>
    apiClient.get<Page<ApplicationListItem>>(withQuery(endpoints.applications.list, { page: 1, size: 100, ...params })),

  getApplication: (id: string) => apiClient.get<ApplicationDetail>(endpoints.applications.byId(id)),

  createApplication: (payload: { candidate_id: string; job_posting_id: string; cv_id?: string | null }) =>
    apiClient.post<ApplicationDetail>(endpoints.applications.list, payload),

  selectCv: (applicationId: string, cvId: string) =>
    apiClient.patch<ApplicationDetail>(`${endpoints.applications.byId(applicationId)}/cv`, { cv_id: cvId }),

  screen: (applicationId: string, decision: 'SHORTLIST' | 'REJECT', reason: string) =>
    apiClient.post<ApplicationDetail>(endpoints.applications.screen(applicationId), { decision, reason }),

  withdraw: (applicationId: string, reason: string) =>
    apiClient.post<ApplicationDetail>(`${endpoints.applications.byId(applicationId)}/withdraw`, { reason }),

  forwardToHr: (applicationId: string, summary: string | null) =>
    apiClient.post<ApplicationDetail>(endpoints.applications.forwardToHr(applicationId), { summary }),

  // ---------------------------------------------------------------- matching
  ranking: (postingId: string) => apiClient.get<Ranking>(endpoints.postings.matchRanking(postingId)),

  matchHistory: (applicationId: string) =>
    apiClient.get<MatchAssessmentRead[]>(`${endpoints.applications.byId(applicationId)}/match-assessments`),

  recordMatch: (applicationId: string, score: number, scoringVersion: string, summary: string | null) =>
    apiClient.post<MatchAssessmentRead>(`${endpoints.applications.byId(applicationId)}/match-assessments`, {
      score,
      scoring_version: scoringVersion,
      explanation: summary ? { summary } : null,
    }),

  // -------------------------------------------------------------- interviews
  listInterviews: (params: { status?: InterviewStatus | ''; application_id?: string }) =>
    apiClient.get<Page<InterviewRead>>(withQuery(endpoints.interviews.list, { page: 1, size: 100, ...params })),
};
