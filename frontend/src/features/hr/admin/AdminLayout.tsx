import { NavLink, Outlet } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';

const TABS = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/structures', label: 'Structures' },
  { to: '/admin/employees', label: 'Employees' },
  { to: '/admin/audit', label: 'Audit log' },
];

export function AdminLayout() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Administration"
        subtitle="Internal accounts, organizational structures, hired employees and the audit trail."
      />
      <div className="mb-6 flex gap-1 border-b border-[var(--doxa-border-subtle)]">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                isActive
                  ? 'border-[var(--doxa-lime-active)] text-[var(--doxa-text-primary)]'
                  : 'border-transparent text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
