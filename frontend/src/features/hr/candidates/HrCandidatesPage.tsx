import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Search, X } from 'lucide-react';
import { hrApi } from '@/features/hr/api/hrApi';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, TableShell, formatDate, inputClass } from '@/components/ui/Form';

const EMPTY = { first_name: '', last_name: '', email: '', phone_number: '' };

export function HrCandidatesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [accountFor, setAccountFor] = useState<string | null>(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'candidates', search],
    queryFn: () => hrApi.listCandidates(search.trim() || undefined),
  });
  const candidates = data?.items ?? [];

  const fail = (err: unknown) => {
    setSuccess(null);
    setError(err instanceof ApiError ? err.message : 'Operation failed.');
  };

  const createMutation = useMutation({
    mutationFn: () =>
      hrApi.createCandidate({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone_number: form.phone_number.trim() || null,
      }),
    onSuccess: (c) => {
      setError(null);
      setSuccess(`Candidate ${c.first_name} ${c.last_name} registered.`);
      setForm(EMPTY);
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: ['hr', 'candidates'] });
    },
    onError: fail,
  });

  const accountMutation = useMutation({
    mutationFn: () => hrApi.createCandidateAccount(accountFor!, accountPassword),
    onSuccess: (c) => {
      setError(null);
      setSuccess(`Login account created for ${c.email}. Share the temporary password through a secure channel.`);
      setAccountFor(null);
      setAccountPassword('');
    },
    onError: fail,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Candidates"
        subtitle="Register candidates and create their portal login so they can confirm interviews."
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Close' : 'New candidate'}
          </Button>
        }
      />

      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {showForm && (
        <Card>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" required>
              <input required className={inputClass} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </Field>
            <Field label="Last name" required>
              <input required className={inputClass} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </Field>
            <Field label="Email" required>
              <input required type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <input className={inputClass} value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Saving...' : 'Register candidate'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--doxa-text-muted)]" />
        <input
          className={`${inputClass} pl-9`}
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading candidates...</p>
        </Card>
      ) : candidates.length === 0 ? (
        <EmptyState title="No candidates found" description="Register a candidate to start an application." />
      ) : (
        <TableShell head={['Name', 'Email', 'Phone', 'Registered', '']}>
          {candidates.map((c) => (
            <tr key={c.id} className="align-top hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">
                {c.first_name} {c.last_name}
              </td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{c.email}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{c.phone_number ?? '—'}</td>
              <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(c.created_at)}</td>
              <td className="px-5 py-4 text-right">
                {accountFor === c.id ? (
                  <div className="flex items-center justify-end gap-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Temporary password (8+)"
                      className={`${inputClass} h-8 w-48`}
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                    />
                    <Button size="sm" disabled={accountPassword.length < 8 || accountMutation.isPending} onClick={() => accountMutation.mutate()}>
                      Create
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setAccountFor(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => { setAccountFor(c.id); setAccountPassword(''); }}>
                    <KeyRound className="h-3.5 w-3.5" />
                    Create login
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
