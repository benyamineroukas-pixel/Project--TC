import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BadgeCheck, KeyRound, Mail, Phone, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/lib/auth/permissions';
import { candidateApi } from '@/features/candidate/api/candidateApi';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert, Field, formatDate, inputClass } from '@/components/ui/Form';

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3">
      <span className="mt-0.5 text-[var(--doxa-text-muted)]">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">{label}</p>
        <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{value}</p>
      </div>
    </div>
  );
}

const EMPLOYMENT_LABELS: Record<string, string> = { ACTIVE: 'Active', ON_PROBATION: 'On probation', TERMINATED: 'Terminated' };

/** Personal details (read-only: the recruiter or HR updates them) + password change. */
export function MyProfilePage() {
  const { user } = useAuth();
  const isCandidate = user?.role === 'CANDIDATE';

  const profileQuery = useQuery({ queryKey: ['candidate', 'me'], queryFn: candidateApi.myProfile, enabled: isCandidate });
  const employeeQuery = useQuery({
    queryKey: ['candidate', 'employee'],
    queryFn: candidateApi.myEmployeeRecord,
    retry: false, // 404 until hired
  });
  const profile = profileQuery.data;
  const employee = employeeQuery.data;

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const changePassword = useMutation({
    mutationFn: () => candidateApi.changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setRepeat('');
      setMessage({ tone: 'success', text: 'Your password was changed.' });
    },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Unexpected error.' }),
  });
  const mismatch = repeat !== '' && next !== repeat;
  const valid = current !== '' && next.length >= 8 && next === repeat;

  const firstName = profile?.first_name ?? user?.first_name ?? '';
  const lastName = profile?.last_name ?? user?.last_name ?? '';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="My profile" subtitle="Your personal details and account security." />

      <Card>
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--doxa-lime)] text-lg font-extrabold text-[var(--doxa-obsidian)]">
            {firstName.charAt(0)}
            {lastName.charAt(0)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">
              {firstName} {lastName}
            </h2>
            <p className="text-sm text-[var(--doxa-text-secondary)]">{user ? ROLE_LABELS[user.role] : ''}</p>
          </div>
        </div>

        {profileQuery.isError && !(profileQuery.error instanceof ApiError && profileQuery.error.status === 404) && (
          <div className="mt-4">
            <Alert tone="error">{(profileQuery.error as Error).message}</Alert>
          </div>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <InfoRow icon={<UserRound className="h-4 w-4" />} label="Full name" value={`${firstName} ${lastName}`} />
          <InfoRow icon={<Mail className="h-4 w-4" />} label="Email" value={profile?.email ?? user?.email ?? '—'} />
          {isCandidate && <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone" value={profile?.phone_number ?? '—'} />}
          {isCandidate && <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Candidate since" value={formatDate(profile?.created_at)} />}
        </div>
        <p className="mt-4 text-xs text-[var(--doxa-text-muted)]">
          To correct your details, please contact the recruiter in charge of your application.
        </p>
      </Card>

      {employee && (
        <Card>
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Employee record</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Employee number" value={employee.employee_number} />
            <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Job title" value={employee.job_title ?? '—'} />
            <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Department" value={employee.department ?? '—'} />
            <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Hire date" value={formatDate(employee.hire_date)} />
            <InfoRow icon={<BadgeCheck className="h-4 w-4" />} label="Status" value={EMPLOYMENT_LABELS[employee.employment_status] ?? employee.employment_status} />
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[var(--doxa-text-secondary)]" />
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Change my password</h2>
        </div>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) changePassword.mutate();
          }}
        >
          <Field label="Current password" required>
            <input type="password" autoComplete="current-password" className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" required hint="At least 8 characters.">
              <input type="password" autoComplete="new-password" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} />
            </Field>
            <Field label="Repeat the new password" required>
              <input type="password" autoComplete="new-password" className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value)} maxLength={128} />
            </Field>
          </div>
          {mismatch && <Alert tone="error">The two new passwords do not match.</Alert>}
          {message && <Alert tone={message.tone}>{message.text}</Alert>}
          <div className="flex justify-end">
            <Button type="submit" disabled={!valid || changePassword.isPending}>
              {changePassword.isPending ? 'Saving...' : 'Update password'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
