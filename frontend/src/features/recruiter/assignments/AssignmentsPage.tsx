import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { useStructureNames } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import type { RequestRead } from '@/types/domain';
import { CONTRACT_TYPE_OPTIONS, type ContractType } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, PostingStatusBadge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, Field, formatDate, inputClass } from '@/components/ui/Form';

function CreatePostingForm({ request, onClose }: { request: RequestRead; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const contract = CONTRACT_TYPE_OPTIONS.some((o) => o.value === request.contract_type)
    ? (request.contract_type as ContractType)
    : 'CDI';
  const [form, setForm] = useState({ title: request.title, location: '', contract_type: contract, closing_date: '' });
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      recruiterApi.createPosting(request.id, {
        title: form.title.trim() || null,
        location: form.location.trim() || null,
        contract_type: form.contract_type,
        closing_date: form.closing_date || null,
        required_documents: ['CV'],
        distribution_channels: ['INTERNAL'],
      }),
    onSuccess: (posting) => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter'] });
      void queryClient.invalidateQueries({ queryKey: ['postings'] });
      navigate(`/postings/${posting.id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Creation failed.'),
  });

  return (
    <div className="mt-4 space-y-4 border-t border-[var(--doxa-border-subtle)] pt-4">
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Posting title" className="lg:col-span-2">
          <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Location">
          <input className={inputClass} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Alger" />
        </Field>
        <Field label="Contract">
          <select className={inputClass} value={form.contract_type} onChange={(e) => setForm({ ...form, contract_type: e.target.value as ContractType })}>
            {CONTRACT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Closing date">
          <input type="date" className={inputClass} value={form.closing_date} onChange={(e) => setForm({ ...form, closing_date: e.target.value })} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
          {createMutation.isPending ? 'Creating...' : 'Create draft posting'}
        </Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
      <p className="text-[11px] text-[var(--doxa-text-muted)]">
        You can complete the description, channels and criteria in the posting editor.
      </p>
    </div>
  );
}

export function AssignmentsPage() {
  const structureName = useStructureNames();
  const [openFor, setOpenFor] = useState<string | null>(null);

  const requestsQuery = useQuery({ queryKey: ['recruiter', 'assignments'], queryFn: () => recruiterApi.listApprovedRequests() });
  const postingsQuery = useQuery({ queryKey: ['recruiter', 'postings', ''], queryFn: () => recruiterApi.listPostings({}) });

  const requests = requestsQuery.data?.items ?? [];
  const postings = postingsQuery.data?.items ?? [];
  const postingOf = (requestId: string) =>
    postings.find((p) => p.recruitment_request_id === requestId && p.status !== 'CANCELLED');
  const sorted = [...requests].sort((a, b) => Number(Boolean(postingOf(a.id))) - Number(Boolean(postingOf(b.id))));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Assignments"
        subtitle="Recruitment requests approved by HR. Turn each one into a job posting."
      />
      {requestsQuery.isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading assignments...</p>
        </Card>
      ) : requests.length === 0 ? (
        <EmptyState title="No assignment" description="Approved recruitment requests will appear here." />
      ) : (
        <div className="space-y-3">
          {sorted.map((r) => {
            const posting = postingOf(r.id);
            return (
              <Card key={r.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-base font-bold text-[var(--doxa-text-primary)]">{r.title}</p>
                      {!posting && <Badge tone="blue">New</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-[var(--doxa-text-muted)]">
                      {structureName(r.structure_id)} · {r.number_of_positions} position(s) · {r.contract_type ?? '—'} · urgency{' '}
                      {r.urgency ?? '—'} · start {formatDate(r.desired_start_date)}
                    </p>
                  </div>
                  {posting ? (
                    <div className="flex items-center gap-3">
                      <PostingStatusBadge status={posting.status} />
                      <Link to={`/postings/${posting.id}`} className="text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline">
                        Open posting
                      </Link>
                    </div>
                  ) : openFor === r.id ? (
                    <Button variant="ghost" size="sm" onClick={() => setOpenFor(null)}>
                      <X className="h-3.5 w-3.5" />
                      Close
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setOpenFor(r.id)}>
                      <Plus className="h-3.5 w-3.5" />
                      Create posting
                    </Button>
                  )}
                </div>
                {openFor === r.id && !posting && <CreatePostingForm request={r} onClose={() => setOpenFor(null)} />}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
