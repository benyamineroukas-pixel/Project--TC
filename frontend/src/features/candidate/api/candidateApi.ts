/**
 * Candidate workspace API (roles CANDIDATE and EMPLOYEE — a hired candidate becomes EMPLOYEE and keeps
 * access to their own files). Every call maps 1:1 to a backend endpoint; the backend filters everything
 * to the candidate files that share the account's email.
 * Read-only for profile and documents: only the recruiter / HR can edit them (backend RecruiterOrHR).
 */
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiClient } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type {
  ApplicationListItem,
  CandidateRead,
  DocumentRead,
  EmployeeRead,
  InterviewDetail,
  InterviewRead,
  PostingRead,
} from '@/types/domain';

const page100 = 'page=1&size=100';

export const candidateApi = {
  /** CANDIDATE only (EMPLOYEE → 403). */
  myProfile: () => apiClient.get<CandidateRead>(endpoints.candidates.me),
  /** CANDIDATE / EMPLOYEE — 404 until hired. */
  myEmployeeRecord: () => apiClient.get<EmployeeRead>(endpoints.employees.me),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.post<void>(
      endpoints.auth.changePassword,
      { current_password: currentPassword, new_password: newPassword },
      { keepSessionOn401: true }, // backend answers 401 INVALID_CREDENTIALS for a wrong current password
    ),

  listApplications: () => apiClient.get<Page<ApplicationListItem>>(`${endpoints.applications.list}?${page100}`),
  listPostings: () => apiClient.get<Page<PostingRead>>(`${endpoints.postings.list}?${page100}`),
  listInterviews: () => apiClient.get<Page<InterviewRead>>(`${endpoints.interviews.list}?${page100}`),
  listDocuments: () => apiClient.get<Page<DocumentRead>>(`${endpoints.documents.list}?${page100}`),

  /** PROPOSED → CONFIRMED (CANDIDATE only). */
  confirmInterview: (id: string) => apiClient.post<InterviewDetail>(endpoints.interviews.confirm(id)),
  /** PROPOSED / CONFIRMED → RESCHEDULE_REQUESTED (CANDIDATE only). Reason: 3+ characters. */
  requestReschedule: (id: string, reason: string, preferredDates: string | null) =>
    apiClient.post<InterviewDetail>(endpoints.interviews.requestReschedule(id), {
      reason,
      preferred_dates: preferredDates,
    }),
};

/** Candidate-facing wording of the application statuses (no internal jargon). */
export const APPLICATION_STATUS_FOR_CANDIDATE: Record<string, { label: string; tone: 'neutral' | 'blue' | 'amber' | 'green' | 'red' | 'lime'; help: string }> = {
  RECEIVED: { label: 'Application received', tone: 'neutral', help: 'The recruiter is reviewing your application.' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'blue', help: 'Good news: you were shortlisted. An interview will be proposed to you.' },
  IN_EVALUATION: { label: 'Interviews in progress', tone: 'amber', help: 'Your interviews and evaluations are in progress.' },
  EVALUATED: { label: 'Final review', tone: 'lime', help: 'Your evaluation is complete. A decision will be made soon.' },
  HIRED: { label: 'Hired', tone: 'green', help: 'Congratulations, you were selected for this position.' },
  NOT_SELECTED: { label: 'Not selected', tone: 'neutral', help: 'Your application was not selected this time.' },
  REJECTED: { label: 'Not retained', tone: 'neutral', help: 'Your application was not retained for this position.' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral', help: 'This application was withdrawn.' },
};

/** Progress steps shown to the candidate. Index of the current step per status. */
export const PROGRESS_STEPS = ['Received', 'Shortlisted', 'Interviews', 'Final review', 'Decision'];
export const PROGRESS_INDEX: Record<string, number> = {
  RECEIVED: 0,
  REJECTED: 0,
  WITHDRAWN: 0,
  SHORTLISTED: 1,
  IN_EVALUATION: 2,
  EVALUATED: 3,
  HIRED: 4,
  NOT_SELECTED: 4,
};

export const DOCUMENT_LABELS: Record<string, string> = { CV: 'CV', COVER_LETTER: 'Cover letter', DIPLOMA: 'Diploma', OTHER: 'Other' };

/** Shared queries of the candidate workspace. */
export function useCandidateData() {
  const applicationsQuery = useQuery({ queryKey: ['candidate', 'applications'], queryFn: candidateApi.listApplications });
  const postingsQuery = useQuery({ queryKey: ['candidate', 'postings'], queryFn: candidateApi.listPostings, staleTime: 60_000 });
  const interviewsQuery = useQuery({ queryKey: ['candidate', 'interviews'], queryFn: candidateApi.listInterviews });

  const postingsById = useMemo(
    () => new Map((postingsQuery.data?.items ?? []).map((p) => [p.id, p])),
    [postingsQuery.data],
  );
  const applicationsById = useMemo(
    () => new Map((applicationsQuery.data?.items ?? []).map((a) => [a.id, a])),
    [applicationsQuery.data],
  );

  return {
    applications: applicationsQuery.data?.items ?? [],
    interviews: interviewsQuery.data?.items ?? [],
    postingsById,
    applicationsById,
    /** Job title of an application, from its posting. */
    titleOf: (applicationId: string) => {
      const app = applicationsById.get(applicationId);
      return (app && postingsById.get(app.job_posting_id)?.title) ?? 'Job application';
    },
    isLoading: applicationsQuery.isLoading || interviewsQuery.isLoading,
    error: applicationsQuery.error ?? interviewsQuery.error ?? postingsQuery.error,
  };
}
