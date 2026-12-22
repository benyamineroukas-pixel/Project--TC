import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute, PublicOnlyRoute, RoleGuard } from '@/components/routing/RouteGuards';
import { LoginPage } from '@/features/auth/LoginPage';
import { ModulePlaceholderPage } from '@/features/common/ModulePlaceholderPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DecisionDetailPage } from '@/features/manager/decisions/DecisionDetailPage';
import { DecisionsListPage } from '@/features/manager/decisions/DecisionsListPage';
import { PostingAhpPage } from '@/features/manager/postings/PostingAhpPage';
import { PostingsListPage } from '@/features/manager/postings/PostingsListPage';
import { CreateRequestPage } from '@/features/manager/requests/CreateRequestPage';
import { RequestDetailPage } from '@/features/manager/requests/RequestDetailPage';
import { RequestsListPage } from '@/features/manager/requests/RequestsListPage';
import { ByRole } from '@/components/routing/ByRole';
import { HrDashboard } from '@/features/hr/dashboard/HrDashboard';
import { HrRequestsListPage } from '@/features/hr/requests/HrRequestsListPage';
import { HrRequestReviewPage } from '@/features/hr/requests/HrRequestReviewPage';
import { HrPostingsListPage } from '@/features/hr/postings/HrPostingsListPage';
import { HrPostingReviewPage } from '@/features/hr/postings/HrPostingReviewPage';
import { HrApplicationsPage } from '@/features/hr/applications/HrApplicationsPage';
import { HrApplicationDecisionPage } from '@/features/hr/applications/HrApplicationDecisionPage';
import { HrDecisionsListPage } from '@/features/hr/decisions/HrDecisionsListPage';
import { HrDecisionRedirect } from '@/features/hr/decisions/HrDecisionRedirect';
import { HrCandidatesPage } from '@/features/hr/candidates/HrCandidatesPage';
import { HrInterviewsPage } from '@/features/hr/interviews/HrInterviewsPage';
import { AdminLayout } from '@/features/hr/admin/AdminLayout';
import { UsersPage } from '@/features/hr/admin/UsersPage';
import { StructuresPage } from '@/features/hr/admin/StructuresPage';
import { EmployeesPage } from '@/features/hr/admin/EmployeesPage';
import { AuditLogPage } from '@/features/hr/admin/AuditLogPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { RecruiterDashboard } from '@/features/recruiter/dashboard/RecruiterDashboard';
import { AssignmentsPage } from '@/features/recruiter/assignments/AssignmentsPage';
import { RecruiterPostingsListPage } from '@/features/recruiter/postings/RecruiterPostingsListPage';
import { PostingEditorPage } from '@/features/recruiter/postings/PostingEditorPage';
import { RecruiterCandidatesPage } from '@/features/recruiter/candidates/RecruiterCandidatesPage';
import { MatchingPage } from '@/features/recruiter/matching/MatchingPage';
import { CvSearchPage } from '@/features/cv-search/CvSearchPage';
import { PreprocessingPage } from '@/features/recruiter/preprocessing/PreprocessingPage';
import { CoordinatorDashboard } from '@/features/coordinator/dashboard/CoordinatorDashboard';
import { WorkflowPage } from '@/features/coordinator/workflow/WorkflowPage';
import { OperationsPage } from '@/features/coordinator/operations/OperationsPage';
import { CoordinatorCandidatesPage } from '@/features/coordinator/candidates/CoordinatorCandidatesPage';
import { EvaluatorDashboard } from '@/features/evaluator/dashboard/EvaluatorDashboard';
import { AssignedEvaluationsPage } from '@/features/evaluator/assigned/AssignedEvaluationsPage';
import { EvaluatorCandidatesPage } from '@/features/evaluator/candidates/EvaluatorCandidatesPage';
import { MyEvaluationsPage } from '@/features/evaluator/evaluations/MyEvaluationsPage';
import { EvaluationFormPage } from '@/features/evaluator/evaluations/EvaluationFormPage';
import { CandidateDashboard } from '@/features/candidate/dashboard/CandidateDashboard';
import { MyProfilePage } from '@/features/candidate/profile/MyProfilePage';
import { MyApplicationsPage } from '@/features/candidate/applications/MyApplicationsPage';
import { CandidateInterviewsPage } from '@/features/candidate/interviews/CandidateInterviewsPage';
import { MyDocumentsPage } from '@/features/candidate/documents/MyDocumentsPage';

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/',
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: '/notifications',
            element: <NotificationsPage />,
          },
          {
            element: <RoleGuard allowedRoles={['MANAGER', 'HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR', 'CANDIDATE', 'EMPLOYEE']} />,
            children: [
              {
                path: '/dashboard',
                element: (
                  <ByRole
                    pages={{ HR: <HrDashboard />, RECRUITER: <RecruiterDashboard />, INTERNAL_EVALUATOR: <CoordinatorDashboard />, OPERATIONAL_EVALUATOR: <EvaluatorDashboard />,
                      CANDIDATE: <CandidateDashboard />,
                      EMPLOYEE: <CandidateDashboard />,
                    }}
                    fallback={<DashboardPage />}
                  />
                ),
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['MANAGER', 'HR', 'RECRUITER']} />,
            children: [
              {
                path: '/requests',
                element: <ByRole pages={{ HR: <HrRequestsListPage /> }} fallback={<RequestsListPage />} />,
              },
              {
                path: '/requests/:requestId',
                element: <ByRole pages={{ HR: <HrRequestReviewPage /> }} fallback={<RequestDetailPage />} />,
              },
              {
                path: '/postings',
                element: <ByRole pages={{ HR: <HrPostingsListPage />, RECRUITER: <RecruiterPostingsListPage /> }} fallback={<PostingsListPage />} />,
              },
              {
                path: '/postings/:postingId',
                element: <ByRole pages={{ HR: <HrPostingReviewPage />, RECRUITER: <PostingEditorPage /> }} fallback={<PostingAhpPage />} />,
              },
              {
                path: '/decisions',
                element: <ByRole pages={{ HR: <HrDecisionsListPage /> }} fallback={<DecisionsListPage />} />,
              },
              {
                path: '/decisions/:decisionId',
                element: <ByRole pages={{ HR: <HrDecisionRedirect /> }} fallback={<DecisionDetailPage />} />,
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['MANAGER']} />,
            children: [
              {
                path: '/requests/new',
                element: <CreateRequestPage />,
              },
            ],
          },
          {
            // CV search (Agentic AI "retrieve info CV"): same roles as POST /cv-search
            element: <RoleGuard allowedRoles={['HR', 'RECRUITER']} />,
            children: [{ path: '/cv-search', element: <CvSearchPage /> }],
          },
          {
            element: <RoleGuard allowedRoles={['RECRUITER']} />,
            children: [
              { path: '/assignments', element: <AssignmentsPage /> },
              { path: '/matching', element: <MatchingPage /> },
              { path: '/preprocessing', element: <PreprocessingPage /> },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['INTERNAL_EVALUATOR']} />,
            children: [
              { path: '/workflow', element: <WorkflowPage /> },
              { path: '/operations', element: <OperationsPage /> },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['OPERATIONAL_EVALUATOR']} />,
            children: [
              { path: '/assigned', element: <AssignedEvaluationsPage /> },
              { path: '/evaluations', element: <MyEvaluationsPage /> },
              { path: '/evaluations/:interviewId', element: <EvaluationFormPage /> },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['HR']} />,
            children: [
              { path: '/applications', element: <HrApplicationsPage /> },
              { path: '/applications/:applicationId', element: <HrApplicationDecisionPage /> },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR']} />,
            children: [
              {
                path: '/candidates',
                element: (
                  <ByRole
                    pages={{ HR: <HrCandidatesPage />, RECRUITER: <RecruiterCandidatesPage />, INTERNAL_EVALUATOR: <CoordinatorCandidatesPage />, OPERATIONAL_EVALUATOR: <EvaluatorCandidatesPage /> }}
                    fallback={
                      <ModulePlaceholderPage
                        title="Candidates & Applications"
                        stepRange="Steps 5 & 6"
                        description="Manage candidate profiles, upload CVs, screen applications, and view advisory AI match scores."
                      />
                    }
                  />
                ),
              },
            ],
          },
          {
            element: (
              <RoleGuard
                allowedRoles={['HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR', 'CANDIDATE', 'EMPLOYEE']}
              />
            ),
            children: [
              {
                path: '/interviews',
                element: (
                  <ByRole
                    pages={{ HR: <HrInterviewsPage />, RECRUITER: <HrInterviewsPage />, INTERNAL_EVALUATOR: <Navigate to="/operations" replace />, OPERATIONAL_EVALUATOR: <Navigate to="/assigned" replace />,
                      CANDIDATE: <CandidateInterviewsPage />,
                      EMPLOYEE: <CandidateInterviewsPage />,
                    }}
                    fallback={
                      <ModulePlaceholderPage
                        title="Interviews & Evaluations"
                        stepRange="Steps 7 & 8"
                        description="Schedule interviews, assign evaluators, manage reschedules, and submit criterion evaluations."
                      />
                    }
                  />
                ),
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['HR']} />,
            children: [
              {
                path: '/admin',
                element: <AdminLayout />,
                children: [
                  { index: true, element: <Navigate to="/admin/users" replace /> },
                  { path: 'users', element: <UsersPage /> },
                  { path: 'structures', element: <StructuresPage /> },
                  { path: 'employees', element: <EmployeesPage /> },
                  { path: 'audit', element: <AuditLogPage /> },
                ],
              },
            ],
          },
          {
            element: <RoleGuard allowedRoles={['CANDIDATE', 'EMPLOYEE']} />,
            children: [
              {
                path: '/portal',
                element: <Navigate to="/dashboard" replace />,
              },
              { path: '/profile', element: <MyProfilePage /> },
              { path: '/my-applications', element: <MyApplicationsPage /> },
              { path: '/documents', element: <MyDocumentsPage /> },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
]);
