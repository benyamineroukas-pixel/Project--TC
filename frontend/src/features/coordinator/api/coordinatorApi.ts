/**
 * Coordinator workspace API (role INTERNAL_EVALUATOR) — every call maps 1:1 to a backend endpoint.
 * The coordinator schedules interviews, assigns operational evaluators and follows evaluations.
 * It cannot read /candidates (identity comes from `ApplicationListItem.candidate`) nor the
 * evaluation synthesis (HR, recruiter, manager only): it reads the evaluation reports instead.
 */
import { apiClient } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type { UserBrief } from '@/types/auth';
import type {
  ApplicationDetail,
  ApplicationListItem,
  DocumentRead,
  EvaluationRead,
  InterviewDetail,
  InterviewRead,
} from '@/types/domain';
import type { ApplicationStatus, InterviewStatus } from '@/types/enums';

type QueryValue = string | number | boolean | null | undefined;

function withQuery(path: string, params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

export interface InterviewCreatePayload {
  application_id: string;
  /** ISO-8601 with a timezone, in the future (backend validator). */
  scheduled_at: string;
  location?: string | null;
  notes?: string | null;
  evaluator_ids: string[];
}

export interface InterviewUpdatePayload {
  scheduled_at?: string;
  location?: string | null;
  notes?: string | null;
}

export interface EvaluatorAccount extends UserBrief {
  email: string;
  is_active: boolean;
}

/** Interview states in which the meeting is still going to happen. */
export const ACTIVE_INTERVIEW_STATUSES: InterviewStatus[] = ['PROPOSED', 'CONFIRMED', 'RESCHEDULE_REQUESTED'];

export const RECOMMENDATION_LABELS: Record<string, string> = {
  RECOMMENDED: 'Recommended',
  RECOMMENDED_WITH_RESERVATIONS: 'Recommended with reservations',
  NOT_RECOMMENDED: 'Not recommended',
};

export const coordinatorApi = {
  // Applications in the evaluation stage (SHORTLISTED, IN_EVALUATION, EVALUATED — backend scope)
  listApplications: (params: { status?: ApplicationStatus | ''; job_posting_id?: string } = {}) =>
    apiClient.get<Page<ApplicationListItem>>(withQuery(endpoints.applications.list, { page: 1, size: 100, ...params })),

  getApplication: (id: string) => apiClient.get<ApplicationDetail>(endpoints.applications.byId(id)),

  listDocuments: (params: { candidate_id?: string; application_id?: string }) =>
    apiClient.get<Page<DocumentRead>>(withQuery(endpoints.documents.list, { page: 1, size: 100, ...params })),

  // Operational evaluators that can be assigned to an interview
  listEvaluators: () =>
    apiClient.get<Page<EvaluatorAccount>>(
      withQuery(endpoints.users.list, { role: 'OPERATIONAL_EVALUATOR', is_active: true, page: 1, size: 100 }),
    ),

  // Interviews
  listInterviews: (params: { status?: InterviewStatus | ''; application_id?: string; evaluator_id?: string } = {}) =>
    apiClient.get<Page<InterviewRead>>(withQuery(endpoints.interviews.list, { page: 1, size: 100, ...params })),

  getInterview: (id: string) => apiClient.get<InterviewDetail>(endpoints.interviews.byId(id)),

  createInterview: (payload: InterviewCreatePayload) =>
    apiClient.post<InterviewDetail>(endpoints.interviews.list, payload),

  updateInterview: (id: string, payload: InterviewUpdatePayload) =>
    apiClient.patch<InterviewDetail>(endpoints.interviews.byId(id), payload),

  addEvaluator: (id: string, evaluatorId: string) =>
    apiClient.post<InterviewDetail>(`${endpoints.interviews.byId(id)}/evaluators`, { evaluator_id: evaluatorId }),

  removeEvaluator: (id: string, evaluatorId: string) =>
    apiClient.delete<InterviewDetail>(`${endpoints.interviews.byId(id)}/evaluators/${evaluatorId}`),

  /** Confirm the slot on behalf of the candidate (PROPOSED → CONFIRMED). */
  confirm: (id: string) => apiClient.post<InterviewDetail>(endpoints.interviews.confirm(id)),

  /** CONFIRMED → COMPLETED. */
  complete: (id: string) => apiClient.post<InterviewDetail>(endpoints.interviews.complete(id)),

  cancel: (id: string, reason: string) =>
    apiClient.post<InterviewDetail>(endpoints.interviews.cancel(id), { reason }),

  listEvaluations: (interviewId: string) =>
    apiClient.get<EvaluationRead[]>(`${endpoints.interviews.byId(interviewId)}/evaluations`),
};

/** `<input type="datetime-local">` value → ISO string with timezone (UTC "Z"), as the backend requires. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

/** ISO string → `<input type="datetime-local">` value in the browser's timezone. */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function candidateName(app: ApplicationListItem | undefined): string {
  if (!app?.candidate) return 'Candidate';
  return `${app.candidate.first_name} ${app.candidate.last_name}`;
}
