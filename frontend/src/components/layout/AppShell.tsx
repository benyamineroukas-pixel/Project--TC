import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  FileText,
  Filter,
  FolderOpen,
  Gavel,
  GitBranch,
  ListChecks,
  PenLine,
  Wrench,
  LayoutDashboard,
  LogOut,
  UserRound,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS, hasAnyRole } from '@/lib/auth/permissions';
import { notificationsApi } from '@/features/notifications/notificationsApi';
import type { Role } from '@/types/enums';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['MANAGER', 'HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR', 'CANDIDATE', 'EMPLOYEE'] },
  // Candidate portal (CANDIDATE, and EMPLOYEE once hired)
  { to: '/profile', label: 'My Profile', icon: UserRound, roles: ['CANDIDATE', 'EMPLOYEE'] },
  { to: '/my-applications', label: 'My Applications', icon: Briefcase, roles: ['CANDIDATE', 'EMPLOYEE'] },
  // Coordinator (INTERNAL_EVALUATOR): evaluation pipeline and interview operations
  { to: '/workflow', label: 'Workflow', icon: GitBranch, roles: ['INTERNAL_EVALUATOR'] },
  { to: '/operations', label: 'Operations', icon: Wrench, roles: ['INTERNAL_EVALUATOR'] },
  // Evaluator (OPERATIONAL_EVALUATOR): interviews assigned to me and my reports
  { to: '/assigned', label: 'Assigned Evaluations', icon: ListChecks, roles: ['OPERATIONAL_EVALUATOR'] },
  { to: '/requests', label: 'Requests', icon: FileText, roles: ['MANAGER', 'HR'] },
  // Recruiter: approved requests waiting for a job posting
  { to: '/assignments', label: 'Assignments', icon: ClipboardList, roles: ['RECRUITER'] },
  { to: '/postings', label: 'Job Postings', icon: Briefcase, roles: ['MANAGER', 'HR', 'RECRUITER'] },
  { to: '/applications', label: 'Applications', icon: Gavel, roles: ['HR'] },
  { to: '/candidates', label: 'Candidates', icon: Users, roles: ['HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR'] },
  { to: '/evaluations', label: 'My Evaluations', icon: PenLine, roles: ['OPERATIONAL_EVALUATOR'] },
  { to: '/matching', label: 'AI Matching', icon: Sparkles, roles: ['RECRUITER'] },
  { to: '/cv-search', label: 'CV Search', icon: FileSearch, roles: ['HR', 'RECRUITER'] },
  { to: '/preprocessing', label: 'Preprocessing', icon: Filter, roles: ['RECRUITER'] },
  {
    to: '/interviews',
    label: 'Interviews',
    icon: Calendar,
    roles: ['HR', 'RECRUITER', 'CANDIDATE', 'EMPLOYEE'],
  },
  { to: '/documents', label: 'Documents', icon: FolderOpen, roles: ['CANDIDATE', 'EMPLOYEE'] },
  { to: '/decisions', label: 'Decisions', icon: ClipboardCheck, roles: ['MANAGER', 'HR'] },
  { to: '/admin', label: 'Administration', icon: ShieldCheck, roles: ['HR'] },
];

/** Every workspace uses the light Figma variant: white sidebar, off-white content area. */
const theme = {
  aside: 'border-r border-[var(--doxa-border-subtle)] bg-white text-[var(--doxa-text-primary)]',
  logo: 'text-[var(--doxa-obsidian)]',
  idle: 'text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)] hover:text-[var(--doxa-text-primary)]',
  footer: 'border-[var(--doxa-border-subtle)]',
  name: 'text-[var(--doxa-text-primary)]',
  main: 'bg-[var(--doxa-surface-muted)]',
} as const;

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const visibleNav = NAV_ITEMS.filter((item) => hasAnyRole(user?.role, item.roles));

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });
  const unread = unreadQuery.data?.count ?? 0;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-[var(--doxa-radius-md)] px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-[var(--doxa-lime)] text-[var(--doxa-obsidian)]' : theme.idle
    }`;

  return (
    <div className="flex min-h-screen text-[var(--doxa-text-primary)]">
      <aside className={`sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between px-5 py-6 ${theme.aside}`}>
        <div>
          <div className={`mb-8 px-2 text-base font-extrabold tracking-[0.14em] ${theme.logo}`}>DOXA</div>
          <nav className="space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={linkClass}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <NavLink to="/notifications" className={linkClass}>
              <Bell className="h-4 w-4 shrink-0" />
              <span className="flex-1">Notifications</span>
              {unread > 0 && (
                <span className="rounded-full bg-[var(--doxa-lime)] px-2 py-0.5 text-[11px] font-bold text-[var(--doxa-obsidian)]">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </NavLink>
          </nav>
        </div>

        <div className={`border-t pt-4 ${theme.footer}`}>
          {user && (
            <div className="mb-3 px-2">
              <div className={`truncate text-sm font-semibold ${theme.name}`}>
                {user.first_name} {user.last_name}
              </div>
              <div className="truncate text-xs text-[var(--doxa-text-muted)]">{ROLE_LABELS[user.role]}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-2.5 rounded-[var(--doxa-radius-md)] px-3 py-2 text-sm font-medium transition-colors ${theme.idle}`}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className={`flex-1 p-8 ${theme.main}`}>
        <Outlet />
      </main>
    </div>
  );
}
