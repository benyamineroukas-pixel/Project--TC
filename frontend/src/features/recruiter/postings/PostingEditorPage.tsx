import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Lock, Plus, Save, Send, Trash2, Wand2, XCircle } from 'lucide-react';
import {
  CHANNEL_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  recruiterApi,
  type DistributionChannelValue,
  type DocumentTypeValue,
} from '@/features/recruiter/api/recruiterApi';
import { ApiError } from '@/lib/api/client';
import { CONTRACT_TYPE_OPTIONS, type ContractType } from '@/types/enums';
import type { PostingDetail } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, PostingStatusBadge } from '@/components/ui/Badge';
import { Alert, Field, inputClass, textareaClass } from '@/components/ui/Form';

interface FormState {
  title: string;
  description: string;
  responsibilities: string;
  location: string;
  contract_type: ContractType | '';
  closing_date: string;
  required_documents: DocumentTypeValue[];
  distribution_channels: DistributionChannelValue[];
}

function toForm(p: PostingDetail): FormState {
  return {
    title: p.title,
    description: p.description ?? '',
    responsibilities: p.responsibilities ?? '',
    location: p.location ?? '',
    contract_type: (p.contract_type as ContractType | null) ?? '',
    closing_date: p.closing_date ?? '',
    required_documents: (p.required_documents ?? []) as DocumentTypeValue[],
    distribution_channels: (p.distribution_channels ?? []) as DistributionChannelValue[],
  };
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function CheckGroup<T extends string>({ options, value, onChange, disabled }: {
  options: Array<{ value: T; label: string }>;
  value: T[];
  onChange: (v: T[]) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(toggle(value, o.value))}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
              on
                ? 'border-[#bfe895] bg-[#e7f8d3] text-[#1f4313]'
                : 'border-[var(--doxa-border)] bg-white text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const EMPTY_CRITERION = { value: '', category: 'TECHNICAL', is_mandatory: false, minimum_level: '', min_score: '' };

export function PostingEditorPage() {
  const { postingId } = useParams<{ postingId: string }>();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState | null>(null);
  const [criterion, setCriterion] = useState(EMPTY_CRITERION);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data: posting, isLoading } = useQuery({
    queryKey: ['posting', postingId],
    queryFn: () => recruiterApi.getPosting(postingId!),
    enabled: Boolean(postingId),
  });

  useEffect(() => {
    if (posting) setForm(toForm(posting));
  }, [posting]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['posting', postingId] });
    void queryClient.invalidateQueries({ queryKey: ['recruiter'] });
    void queryClient.invalidateQueries({ queryKey: ['postings'] });
  };
  const done = (msg: string) => {
    setError(null);
    setSuccess(msg);
    refresh();
  };
  const fail = (err: unknown) => {
    setSuccess(null);
    setError(err instanceof ApiError ? err.message : 'Operation failed.');
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      recruiterApi.updatePosting(postingId!, {
        title: form!.title.trim() || null,
        description: form!.description.trim() || null,
        responsibilities: form!.responsibilities.trim() || null,
        location: form!.location.trim() || null,
        contract_type: form!.contract_type || null,
        closing_date: form!.closing_date || null,
        required_documents: form!.required_documents,
        distribution_channels: form!.distribution_channels,
      }),
    onSuccess: (p) => done(`Saved (version ${p.version}).`),
    onError: fail,
  });
  const submitMutation = useMutation({
    mutationFn: async () => {
      await saveMutation.mutateAsync();
      return recruiterApi.submitPosting(postingId!);
    },
    onSuccess: () => done('Submitted to HR for validation and publication.'),
    onError: fail,
  });
  const fromSkillsMutation = useMutation({
    mutationFn: () => recruiterApi.criteriaFromSkills(postingId!),
    onSuccess: (list) => done(`${list.length} criteria generated from the request skills.`),
    onError: fail,
  });
  const addCriterionMutation = useMutation({
    mutationFn: () =>
      recruiterApi.addCriterion(postingId!, {
        value: criterion.value.trim(),
        category: criterion.category || null,
        is_mandatory: criterion.is_mandatory,
        minimum_level: criterion.minimum_level.trim() || null,
        min_score: criterion.min_score ? Number(criterion.min_score) : null,
      }),
    onSuccess: () => {
      setCriterion(EMPTY_CRITERION);
      done('Criterion added. The manager must redo the AHP comparisons.');
    },
    onError: fail,
  });
  const deleteCriterionMutation = useMutation({
    mutationFn: (id: string) => recruiterApi.deleteCriterion(postingId!, id),
    onSuccess: () => done('Criterion removed.'),
    onError: fail,
  });
  const cancelMutation = useMutation({
    mutationFn: () => recruiterApi.cancelPosting(postingId!),
    onSuccess: () => done('Posting cancelled.'),
    onError: fail,
  });
  const closeMutation = useMutation({
    mutationFn: () => recruiterApi.closePosting(postingId!),
    onSuccess: () => done('Posting closed.'),
    onError: fail,
  });

  if (isLoading || (posting && !form)) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading posting...</p>
        </Card>
      </div>
    );
  }
  if (!posting || !form) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Posting not found.</p>
        </Card>
      </div>
    );
  }

  const editable = posting.status === 'DRAFT';
  const criteriaEditable = editable && !posting.locked;
  const busy = saveMutation.isPending || submitMutation.isPending;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={posting.title}
        subtitle={`Version ${posting.version}${editable ? ' · draft' : ''}`}
        backLink={
          <Link
            to="/postings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to postings
          </Link>
        }
        actions={
          <>
            {posting.locked && (
              <Badge tone="neutral">
                <Lock className="mr-1 h-3 w-3" />
                Criteria locked
              </Badge>
            )}
            <PostingStatusBadge status={posting.status} />
          </>
        }
      />

      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {posting.status === 'PENDING_APPROVAL' && <Alert tone="info">Waiting for HR validation. Editing is disabled.</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Posting content</h2>
            <Field label="Title">
              <input disabled={!editable} className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Location">
                <input disabled={!editable} className={inputClass} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </Field>
              <Field label="Contract">
                <select disabled={!editable} className={inputClass} value={form.contract_type} onChange={(e) => setForm({ ...form, contract_type: e.target.value as ContractType })}>
                  <option value="">—</option>
                  {CONTRACT_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Closing date">
                <input disabled={!editable} type="date" className={inputClass} value={form.closing_date} onChange={(e) => setForm({ ...form, closing_date: e.target.value })} />
              </Field>
            </div>
            <Field label="Description">
              <textarea disabled={!editable} rows={5} className={textareaClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Field label="Responsibilities">
              <textarea disabled={!editable} rows={4} className={textareaClass} value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} />
            </Field>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Distribution strategy</h2>
            <Field label="Channels">
              <CheckGroup options={CHANNEL_OPTIONS} value={form.distribution_channels} disabled={!editable} onChange={(v) => setForm({ ...form, distribution_channels: v })} />
            </Field>
            <Field label="Required documents">
              <CheckGroup options={DOCUMENT_TYPE_OPTIONS} value={form.required_documents} disabled={!editable} onChange={(v) => setForm({ ...form, required_documents: v })} />
            </Field>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluation criteria ({posting.criteria.length})</h2>
              {criteriaEditable && (
                <Button size="sm" variant="outline" disabled={fromSkillsMutation.isPending} onClick={() => fromSkillsMutation.mutate()}>
                  <Wand2 className="h-3.5 w-3.5" />
                  Generate from request skills
                </Button>
              )}
            </div>
            {posting.criteria.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">No criteria yet.</p>
            ) : (
              <div className="divide-y divide-[var(--doxa-border-subtle)]">
                {posting.criteria.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">
                        {c.value}
                        {c.is_mandatory && <span className="ml-2 text-[11px] font-semibold text-[var(--doxa-focus-green)]">Mandatory</span>}
                      </p>
                      <p className="text-xs text-[var(--doxa-text-muted)]">
                        {c.category ?? '—'}
                        {c.minimum_level ? ` · level ${c.minimum_level}` : ''}
                        {c.min_score != null ? ` · min score ${c.min_score}/5` : ''}
                        {c.weight != null ? ` · weight ${(c.weight * 100).toFixed(1)}%` : ''}
                      </p>
                    </div>
                    {criteriaEditable && (
                      <Button size="sm" variant="ghost" disabled={deleteCriterionMutation.isPending} onClick={() => deleteCriterionMutation.mutate(c.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {criteriaEditable && (
              <div className="grid gap-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-4 sm:grid-cols-6">
                <Field label="Criterion" className="sm:col-span-2">
                  <input className={inputClass} value={criterion.value} onChange={(e) => setCriterion({ ...criterion, value: e.target.value })} />
                </Field>
                <Field label="Category">
                  <select className={inputClass} value={criterion.category} onChange={(e) => setCriterion({ ...criterion, category: e.target.value })}>
                    <option value="TECHNICAL">Technical</option>
                    <option value="BEHAVIORAL">Behavioral</option>
                  </select>
                </Field>
                <Field label="Level">
                  <input className={inputClass} value={criterion.minimum_level} onChange={(e) => setCriterion({ ...criterion, minimum_level: e.target.value })} />
                </Field>
                <Field label="Min score">
                  <select className={inputClass} value={criterion.min_score} onChange={(e) => setCriterion({ ...criterion, min_score: e.target.value })}>
                    <option value="">—</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </Field>
                <div className="flex flex-col justify-end gap-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--doxa-text-secondary)]">
                    <input type="checkbox" checked={criterion.is_mandatory} onChange={(e) => setCriterion({ ...criterion, is_mandatory: e.target.checked })} />
                    Mandatory
                  </label>
                  <Button size="sm" disabled={!criterion.value.trim() || addCriterionMutation.isPending} onClick={() => addCriterionMutation.mutate()}>
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {editable && (
            <Card className="space-y-3">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Actions</h2>
              <Button variant="outline" className="w-full" disabled={busy} onClick={() => saveMutation.mutate()}>
                <Save className="h-4 w-4" />
                Save draft
              </Button>
              <Button className="w-full" disabled={busy || posting.criteria.length === 0} onClick={() => submitMutation.mutate()}>
                <Send className="h-4 w-4" />
                Save & submit to HR
              </Button>
              {posting.criteria.length === 0 && (
                <p className="text-[11px] text-[var(--doxa-text-muted)]">Add at least one criterion before submitting.</p>
              )}
            </Card>
          )}
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Workflow</h2>
            <ol className="space-y-2 text-xs text-[var(--doxa-text-secondary)]">
              <li>1. You write the posting and its criteria.</li>
              <li>2. The requesting manager weights the criteria (AHP).</li>
              <li>3. HR validates the weights and publishes the posting.</li>
              <li>4. You register candidates and their applications.</li>
            </ol>
          </Card>
          {(editable || posting.status === 'PENDING_APPROVAL') && (
            <Button variant="danger" className="w-full" disabled={cancelMutation.isPending} onClick={() => cancelMutation.mutate()}>
              <XCircle className="h-4 w-4" />
              Cancel posting
            </Button>
          )}
          {posting.status === 'PUBLISHED' && (
            <Button variant="outline" className="w-full" disabled={closeMutation.isPending} onClick={() => closeMutation.mutate()}>
              <Lock className="h-4 w-4" />
              Close posting
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
