/**
 * HR (DRH) workspace API — every call maps 1:1 to an endpoint of backend/API.md.
 */
import { apiClient } from '@/lib/api/client';
import { endpoints } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type { UserRead } from '@/types/auth';
import type {
  AHPRead,
  ApplicationDetail,
  ApplicationListItem,
  AuditLogRead,
  CandidateRead,
  DecisionDetail,
  DecisionRead,
  EmployeeRead,
  InterviewRead,
  PostingDetail,
  RequestDetail,
  StructureRead,
} from '@/types/domain';
import type {
  ApplicationStatus,
  EmploymentStatus,
  InterviewStatus,
  Role,
} from '@/types/enums';

type QueryValue = string | number | boolean | null | undefined;

function withQuery(path: string, params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

export type RequestReviewAction = 'APPROVE' | 'REJECT' | 'REQUEST_CLARIFICATION';
export type PostingReviewAction = 'APPROVE' | 'REQUEST_CHANGES';

export interface UserCreatePayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  role: Role;
}

export interface UserUpdatePayload {
  first_name?: string;
  last_name?: string;
  role?: Role;
  is_active?: boolean;
}

export interface StructurePayload {
  name: string;
  description?: string | null;
  parent_structure_id?: string | null;
}

export interface CandidateCreatePayload {
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string | null;
}

export interface EmployeeUpdatePayload {
  department?: string | null;
  job_title?: string | null;
  hire_date?: string | null;
  employment_status?: EmploymentStatus;
}

export interface AuditFilters {
  entity_type?: string;
  action?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  size?: number;
}

export const hrApi = {
  // ----------------------------------------------------------- step 2: requests
  reviewRequest: (id: string, action: RequestReviewAction, comment: string | null) =>
    apiClient.post<RequestDetail>(endpoints.requests.review(id), { action, comment }),

  // ------------------------------------------------- step 3-4: postings & AHP
  reviewPosting: (id: string, action: PostingReviewAction, comment: string | null) =>
    apiClient.post<PostingDetail>(endpoints.postings.review(id), { action, comment }),

  closePosting: (id: string) => apiClient.post<PostingDetail>(endpoints.postings.close(id)),

  cancelPosting: (id: string) => apiClient.post<PostingDetail>(endpoints.postings.cancel(id)),

  validateAhp: (postingId: string) =>
    apiClient.post<AHPRead>(`${endpoints.postings.ahp(postingId)}/validate`),

  // ---------------------------------------------------- step 9: applications
  listApplications: (params: {
    status?: ApplicationStatus | '';
    job_posting_id?: string;
    page?: number;
    size?: number;
  }) =>
    apiClient.get<Page<ApplicationListItem>>(
      withQuery(endpoints.applications.list, { page: 1, size: 100, ...params }),
    ),

  getApplication: (id: string) =>
    apiClient.get<ApplicationDetail>(endpoints.applications.byId(id)),

  requestComplement: (id: string, reason: string) =>
    apiClient.post<ApplicationDetail>(`${endpoints.applications.byId(id)}/request-complement`, {
      reason,
    }),

  recordDecision: (applicationId: string, decision: 'HIRE' | 'REJECT', reason: string | null) =>
    apiClient.post<DecisionDetail>(endpoints.applications.decisions(applicationId), {
      decision,
      reason,
    }),

  applicationDecisions: (applicationId: string) =>
    apiClient.get<DecisionDetail[]>(endpoints.applications.decisions(applicationId)),

  noHire: (postingId: string, reason: string) =>
    apiClient.post<DecisionDetail[]>(`${endpoints.postings.byId(postingId)}/no-hire-decisions`, {
      reason,
    }),

  listDecisions: (params: { pending_manager_approval?: boolean; job_posting_id?: string }) =>
    apiClient.get<Page<DecisionRead>>(
      withQuery(endpoints.decisions.list, { page: 1, size: 100, ...params }),
    ),

  // ------------------------------------------------------ step 5: candidates
  listCandidates: (search?: string) =>
    apiClient.get<Page<CandidateRead>>(
      withQuery(endpoints.candidates.list, { search, page: 1, size: 100 }),
    ),

  createCandidate: (payload: CandidateCreatePayload) =>
    apiClient.post<CandidateRead>(endpoints.candidates.list, payload),

  createCandidateAccount: (candidateId: string, password: string) =>
    apiClient.post<CandidateRead & { user_id: string }>(
      `${endpoints.candidates.byId(candidateId)}/account`,
      { password },
    ),

  // ----------------------------------------------------- step 7: interviews
  listInterviews: (params: { status?: InterviewStatus | '' }) =>
    apiClient.get<Page<InterviewRead>>(
      withQuery(endpoints.interviews.list, { page: 1, size: 100, ...params }),
    ),

  // --------------------------------------------------- administration: users
  listUsers: (params: { role?: Role | ''; is_active?: boolean; search?: string }) =>
    apiClient.get<Page<UserRead>>(
      withQuery(endpoints.users.list, { page: 1, size: 100, ...params }),
    ),

  createUser: (payload: UserCreatePayload) =>
    apiClient.post<UserRead>(endpoints.users.list, payload),

  updateUser: (id: string, payload: UserUpdatePayload) =>
    apiClient.patch<UserRead>(endpoints.users.byId(id), payload),

  resetPassword: (id: string, newPassword: string) =>
    apiClient.post<void>(endpoints.users.resetPassword(id), { new_password: newPassword }),

  // ---------------------------------------------- administration: structures
  listStructures: () =>
    apiClient.get<Page<StructureRead>>(withQuery(endpoints.structures.list, { page: 1, size: 100 })),

  createStructure: (payload: StructurePayload) =>
    apiClient.post<StructureRead>(endpoints.structures.list, payload),

  updateStructure: (id: string, payload: Partial<StructurePayload>) =>
    apiClient.patch<StructureRead>(endpoints.structures.byId(id), payload),

  // ----------------------------------------------- administration: employees
  listEmployees: (params: { employment_status?: EmploymentStatus | ''; search?: string }) =>
    apiClient.get<Page<EmployeeRead>>(
      withQuery(endpoints.employees.list, { page: 1, size: 100, ...params }),
    ),

  updateEmployee: (id: string, payload: EmployeeUpdatePayload) =>
    apiClient.patch<EmployeeRead>(endpoints.employees.byId(id), payload),

  // --------------------------------------------------- administration: audit
  listAuditLogs: (filters: AuditFilters) =>
    apiClient.get<Page<AuditLogRead>>(
      withQuery(endpoints.auditLogs, { page: 1, size: 50, ...filters }),
    ),
};
