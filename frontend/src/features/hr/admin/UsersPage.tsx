import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Search, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { hrApi } from '@/features/hr/api/hrApi';
import { ApiError } from '@/lib/api/client';
import { ROLE_LABELS } from '@/lib/auth/permissions';
import type { Role } from '@/types/enums';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert, Field, FilterPills, TableShell, inputClass } from '@/components/ui/Form';

/** Internal roles HR assigns. CANDIDATE accounts come from the candidate file; EMPLOYEE from a final HIRE. */
const INTERNAL_ROLES: Role[] = ['MANAGER', 'HR', 'RECRUITER', 'INTERNAL_EVALUATOR', 'OPERATIONAL_EVALUATOR'];
const EMPTY = { first_name: '', last_name: '', email: '', password: '', role: 'MANAGER' as Role };

export function UsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role | ''>('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'users', { role, search }],
    queryFn: () => hrApi.listUsers({ role, search: search.trim() || undefined }),
  });
  const users = data?.items ?? [];

  const done = (msg: string) => {
    setError(null);
    setSuccess(msg);
    void queryClient.invalidateQueries({ queryKey: ['hr', 'users'] });
  };
  const fail = (err: unknown) => {
    setSuccess(null);
    setError(err instanceof ApiError ? err.message : 'Operation failed.');
  };

  const createMutation = useMutation({
    mutationFn: () => hrApi.createUser({ ...form, email: form.email.trim() }),
    onSuccess: (u) => {
      setForm(EMPTY);
      setShowForm(false);
      done(`Account created for ${u.email} (${ROLE_LABELS[u.role]}).`);
    },
    onError: fail,
  });
  const updateMutation = useMutation({
    mutationFn: (args: { id: string; role?: Role; is_active?: boolean }) =>
      hrApi.updateUser(args.id, { role: args.role, is_active: args.is_active }),
    onSuccess: (u) => done(`${u.first_name} ${u.last_name} updated.`),
    onError: fail,
  });
  const resetMutation = useMutation({
    mutationFn: () => hrApi.resetPassword(resetFor!, newPassword),
    onSuccess: () => {
      setResetFor(null);
      setNewPassword('');
      done('Password reset. Share it through a secure channel.');
    },
    onError: fail,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-5">
      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--doxa-text-muted)]" />
          <input className={`${inputClass} pl-9`} placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close' : 'New account'}
        </Button>
      </div>

      {showForm && (
        <Card>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="First name" required>
              <input required className={inputClass} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </Field>
            <Field label="Last name" required>
              <input required className={inputClass} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </Field>
            <Field label="Role" required>
              <select className={inputClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {INTERNAL_ROLES.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </Field>
            <Field label="Email" required>
              <input required type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Temporary password" required hint="8 characters minimum.">
              <input required minLength={8} type="password" autoComplete="new-password" className={inputClass} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create account'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <FilterPills<Role | ''>
        options={[{ label: 'All roles', value: '' }, ...(Object.keys(ROLE_LABELS) as Role[]).map((r) => ({ label: ROLE_LABELS[r], value: r }))]}
        value={role}
        onChange={setRole}
      />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading users...</p>
        </Card>
      ) : (
        <TableShell head={['Name', 'Email', 'Role', 'Status', '']}>
          {users.map((u) => {
            const isMe = u.id === me?.id;
            const editableRole = INTERNAL_ROLES.includes(u.role);
            return (
              <tr key={u.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
                <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">
                  {u.first_name} {u.last_name}
                  {isMe && <span className="ml-2 text-[11px] font-semibold text-[var(--doxa-text-muted)]">(you)</span>}
                </td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{u.email}</td>
                <td className="px-5 py-4">
                  {editableRole && !isMe ? (
                    <select
                      className={`${inputClass} h-8 w-48 text-xs`}
                      value={u.role}
                      disabled={updateMutation.isPending}
                      onChange={(e) => updateMutation.mutate({ id: u.id, role: e.target.value as Role })}
                    >
                      {INTERNAL_ROLES.map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm text-[var(--doxa-text-secondary)]">{ROLE_LABELS[u.role] ?? u.role}</span>
                  )}
                </td>
                <td className="px-5 py-4">
                  <Badge tone={u.is_active ? 'green' : 'neutral'}>{u.is_active ? 'Active' : 'Disabled'}</Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  {resetFor === u.id ? (
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="password"
                        autoComplete="new-password"
                        placeholder="New password (8+)"
                        className={`${inputClass} h-8 w-44`}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                      <Button size="sm" disabled={newPassword.length < 8 || resetMutation.isPending} onClick={() => resetMutation.mutate()}>
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setResetFor(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => { setResetFor(u.id); setNewPassword(''); }}>
                        <KeyRound className="h-3.5 w-3.5" />
                        Reset password
                      </Button>
                      {!isMe && (
                        <Button
                          size="sm"
                          variant={u.is_active ? 'danger' : 'outline'}
                          disabled={updateMutation.isPending}
                          onClick={() => updateMutation.mutate({ id: u.id, is_active: !u.is_active })}
                        >
                          {u.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </TableShell>
      )}
    </div>
  );
}
