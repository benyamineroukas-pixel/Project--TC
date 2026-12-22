import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, CheckCircle2, MapPin, UserMinus, UserPlus, X } from 'lucide-react';
import { usePostingTitles } from '@/features/hr/api/lookups';
import {
  ACTIVE_INTERVIEW_STATUSES,
  RECOMMENDATION_LABELS,
  candidateName,
  coordinatorApi,
  isoToLocalInput,
  localInputToIso,
} from '@/features/coordinator/api/coordinatorApi';
import { useCoordinatorData, useEvaluators } from '@/features/coordinator/api/useCoordinatorData';
import type { ApplicationListItem, InterviewRead } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, Field, FilterPills, formatDate, inputClass, textareaClass } from '@/components/ui/Form';

type ListFilter = 'ACTIVE' | 'RESCHEDULE_REQUESTED' | 'COMPLETED' | 'CANCELLED' | 'ALL';

const FILTERS: Array<{ label: string; value: ListFilter }> = [
  { label: 'Upcoming', value: 'ACTIVE' },
  { label: 'Reschedule requested', value: 'RESCHEDULE_REQUESTED' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Cancelled', value: 'CANCELLED' },
  { label: 'All', value: 'ALL' },
];

function matches(filter: ListFilter, i: InterviewRead): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'ACTIVE') return ACTIVE_INTERVIEW_STATUSES.includes(i.status);
  return i.status === filter;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Unexpected error.');

/* ------------------------------------------------------------------ schedule */

function EvaluatorPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { evaluators, isLoading } = useEvaluators();
  if (isLoading) return <p className="text-xs text-[var(--doxa-text-muted)]">Loading evaluators...</p>;
  if (evaluators.length === 0) return <p className="text-xs text-[var(--doxa-error)]">No active operational evaluator.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {evaluators.map((u) => {
        const selected = value.includes(u.id);
        return (
          <button
            key={u.id}
            type="button"
            onClick={() => onChange(selected ? value.filter((id) => id !== u.id) : [...value, u.id])}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              selected
                ? 'bg-[var(--doxa-obsidian)] text-white'
                : 'border border-[var(--doxa-border)] bg-white text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)]'
            }`}
          >
            {u.first_name} {u.last_name}
          </button>
        );
      })}
    </div>
  );
}

function ScheduleForm({
  applications,
  initialApplicationId,
  onDone,
  onClose,
}: {
  applications: ApplicationListItem[];
  initialApplicationId: string;
  onDone: (interviewId: string) => void;
  onClose: () => void;
}) {
  const postingTitle = usePostingTitles();
  const queryClient = useQueryClient();
  const [applicationId, setApplicationId] = useState(initialApplicationId);
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [evaluatorIds, setEvaluatorIds] = useState<string[]>([]);

  useEffect(() => setApplicationId(initialApplicationId), [initialApplicationId]);

  // Backend: only SHORTLISTED or IN_EVALUATION applications can be convened.
  const schedulable = applications.filter((a) => a.status === 'SHORTLISTED' || a.status === 'IN_EVALUATION');

  const mutation = useMutation({
    mutationFn: () =>
      coordinatorApi.createInterview({
        application_id: applicationId,
        scheduled_at: localInputToIso(when),
        location: location.trim() || null,
        notes: notes.trim() || null,
        evaluator_ids: evaluatorIds,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['coordinator'] });
      onDone(created.id);
    },
  });

  const valid = applicationId && when && evaluatorIds.length > 0;

  return (
    <Card>
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-[var(--doxa-text-primary)]">Schedule an interview</h2>
          <p className="mt-0.5 text-xs text-[var(--doxa-text-secondary)]">
            The candidate receives a proposal to confirm. A shortlisted application moves to “In evaluation”.
          </p>
        </div>
        <button type="button" onClick={onClose} className="cursor-pointer text-[var(--doxa-text-muted)] hover:text-[var(--doxa-text-primary)]">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) mutation.mutate();
        }}
      >
        <Field label="Candidate" required>
          <select className={inputClass} value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
            <option value="">Select a candidate...</option>
            {schedulable.map((a) => (
              <option key={a.id} value={a.id}>
                {candidateName(a)} — {postingTitle(a.job_posting_id)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date & time" required hint="Must be in the future.">
            <input type="datetime-local" className={inputClass} value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
          <Field label="Location">
            <input className={inputClass} placeholder="Head office, room 3 / video link" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={255} />
          </Field>
        </div>
        <Field label="Notes" hint="Interview type, agenda, instructions for the candidate.">
          <textarea className={textareaClass} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field label="Operational evaluators" required hint="At least one evaluator.">
          <EvaluatorPicker value={evaluatorIds} onChange={setEvaluatorIds} />
        </Field>

        {mutation.isError && <Alert tone="error">{errorText(mutation.error)}</Alert>}

        <div className="flex justify-end gap-2.5">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid || mutation.isPending}>
            {mutation.isPending ? 'Scheduling...' : 'Schedule interview'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------- interview */

function InterviewPanel({ interviewId, application }: { interviewId: string; application?: ApplicationListItem }) {
  const postingTitle = usePostingTitles();
  const queryClient = useQueryClient();
  const { evaluators, nameOf } = useEvaluators();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [addId, setAddId] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['coordinator', 'interview', interviewId],
    queryFn: () => coordinatorApi.getInterview(interviewId),
  });
  const evaluationsQuery = useQuery({
    queryKey: ['coordinator', 'interview', interviewId, 'evaluations'],
    queryFn: () => coordinatorApi.listEvaluations(interviewId),
  });
  const interview = detailQuery.data;

  useEffect(() => {
    setFeedback(null);
    setEditing(false);
    setShowCancel(false);
    setCancelReason('');
  }, [interviewId]);

  const run = (label: string) => ({
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coordinator'] });
      setFeedback({ tone: 'success' as const, text: label });
    },
    onError: (e: unknown) => setFeedback({ tone: 'error' as const, text: errorText(e) }),
  });

  const confirm = useMutation({ mutationFn: () => coordinatorApi.confirm(interviewId), ...run('Interview confirmed on behalf of the candidate.') });
  const complete = useMutation({ mutationFn: () => coordinatorApi.complete(interviewId), ...run('Interview marked as completed. Evaluators can now submit their reports.') });
  const update = useMutation({
    mutationFn: () => {
      const original = interview!;
      const payload: { scheduled_at?: string; location?: string | null; notes?: string | null } = {
        location: location.trim() || null,
        notes: notes.trim() || null,
      };
      if (when && when !== isoToLocalInput(original.scheduled_at)) payload.scheduled_at = localInputToIso(when);
      return coordinatorApi.updateInterview(interviewId, payload);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['coordinator'] });
      setEditing(false);
      setFeedback({
        tone: 'success',
        text: updated.status === 'PROPOSED' && interview?.status !== 'PROPOSED'
          ? 'Interview updated. The new date was sent to the candidate for confirmation.'
          : 'Interview updated.',
      });
    },
    onError: (e: unknown) => setFeedback({ tone: 'error', text: errorText(e) }),
  });
  const addEvaluator = useMutation({
    mutationFn: () => coordinatorApi.addEvaluator(interviewId, addId),
    ...run('Evaluator assigned.'),
    onSettled: () => setAddId(''),
  });
  const removeEvaluator = useMutation({
    mutationFn: (evaluatorId: string) => coordinatorApi.removeEvaluator(interviewId, evaluatorId),
    ...run('Evaluator removed.'),
  });
  const cancel = useMutation({
    mutationFn: () => coordinatorApi.cancel(interviewId, cancelReason.trim()),
    ...run('Interview cancelled.'),
    onSettled: () => setShowCancel(false),
  });

  if (detailQuery.isLoading) {
    return (
      <Card>
        <p className="text-sm text-[var(--doxa-text-secondary)]">Loading interview...</p>
      </Card>
    );
  }
  if (!interview) {
    return <Alert tone="error">{detailQuery.error ? errorText(detailQuery.error) : 'Interview not found.'}</Alert>;
  }

  const ended = interview.status === 'COMPLETED' || interview.status === 'CANCELLED';
  const assignedIds = new Set(interview.evaluators.map((e) => e.id));
  const evaluations = evaluationsQuery.data ?? [];
  const submitted = evaluations.filter((e) => e.submitted_at).length;
  const startEdit = () => {
    setWhen(isoToLocalInput(interview.scheduled_at));
    setLocation(interview.location ?? '');
    setNotes(interview.notes ?? '');
    setEditing(true);
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">Interview</p>
            <h2 className="mt-1 text-lg font-bold text-[var(--doxa-text-primary)]">{candidateName(application)}</h2>
            <p className="text-sm text-[var(--doxa-text-secondary)]">{application ? postingTitle(application.job_posting_id) : '—'}</p>
          </div>
          <InterviewStatusBadge status={interview.status} />
        </div>

        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2 text-[var(--doxa-text-secondary)]">
            <CalendarDays className="h-4 w-4" />
            <span className="font-semibold text-[var(--doxa-text-primary)]">{formatDate(interview.scheduled_at, true)}</span>
          </div>
          <div className="flex items-center gap-2 text-[var(--doxa-text-secondary)]">
            <MapPin className="h-4 w-4" />
            <span>{interview.location ?? 'No location'}</span>
          </div>
        </div>
        {interview.notes && (
          <p className="mt-3 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3 text-sm text-[var(--doxa-text-secondary)]">{interview.notes}</p>
        )}

        {interview.status === 'RESCHEDULE_REQUESTED' && (
          <div className="mt-4">
            <Alert tone="warning">The candidate asked for another date. Edit the interview to propose a new slot.</Alert>
          </div>
        )}

        {feedback && (
          <div className="mt-4">
            <Alert tone={feedback.tone}>{feedback.text}</Alert>
          </div>
        )}

        {!ended && !editing && (
          <div className="mt-5 flex flex-wrap gap-2.5">
            {interview.status === 'PROPOSED' && (
              <Button onClick={() => confirm.mutate()} disabled={confirm.isPending}>
                <CheckCircle2 className="h-4 w-4" /> Confirm for the candidate
              </Button>
            )}
            {interview.status === 'CONFIRMED' && (
              <Button onClick={() => complete.mutate()} disabled={complete.isPending}>
                <CheckCircle2 className="h-4 w-4" /> Mark as completed
              </Button>
            )}
            <Button variant="outline" onClick={startEdit}>
              Edit / reschedule
            </Button>
            <Button variant="danger" onClick={() => setShowCancel((v) => !v)}>
              Cancel interview
            </Button>
          </div>
        )}

        {editing && (
          <form
            className="mt-5 space-y-4 border-t border-[var(--doxa-border-subtle)] pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              update.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date & time" hint="A new date sends the interview back to the candidate for confirmation.">
                <input type="datetime-local" className={inputClass} value={when} onChange={(e) => setWhen(e.target.value)} />
              </Field>
              <Field label="Location">
                <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={255} />
              </Field>
            </div>
            <Field label="Notes">
              <textarea className={textareaClass} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setEditing(false)}>
                Discard
              </Button>
              <Button type="submit" disabled={update.isPending}>
                {update.isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        )}

        {showCancel && !ended && (
          <form
            className="mt-5 space-y-3 border-t border-[var(--doxa-border-subtle)] pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              cancel.mutate();
            }}
          >
            <Field label="Reason for cancelling" required hint="At least 3 characters. Participants are notified.">
              <textarea className={textareaClass} rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="danger" disabled={cancelReason.trim().length < 3 || cancel.isPending}>
                Confirm cancellation
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card>
        <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluators</h3>
        <p className="mt-0.5 text-xs text-[var(--doxa-text-secondary)]">
          An evaluator who already started a report cannot be removed.
        </p>
        <div className="mt-4 space-y-2">
          {interview.evaluators.map((e) => (
            <div key={e.id} className="flex items-center justify-between rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] px-3 py-2.5">
              <span className="text-sm font-semibold text-[var(--doxa-text-primary)]">
                {e.first_name} {e.last_name}
              </span>
              {!ended && (
                <button
                  type="button"
                  onClick={() => removeEvaluator.mutate(e.id)}
                  disabled={removeEvaluator.isPending}
                  className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-700 hover:underline disabled:opacity-50"
                >
                  <UserMinus className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {!ended && (
          <div className="mt-3 flex gap-2.5">
            <select className={inputClass} value={addId} onChange={(e) => setAddId(e.target.value)}>
              <option value="">Add an evaluator...</option>
              {evaluators
                .filter((u) => !assignedIds.has(u.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.first_name} {u.last_name}
                  </option>
                ))}
            </select>
            <Button variant="secondary" onClick={() => addEvaluator.mutate()} disabled={!addId || addEvaluator.isPending}>
              <UserPlus className="h-4 w-4" /> Assign
            </Button>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[var(--doxa-text-primary)]">Evaluation reports</h3>
          <span className="text-xs font-semibold text-[var(--doxa-text-secondary)]">
            {submitted}/{interview.evaluators.length} submitted
          </span>
        </div>
        {interview.status !== 'COMPLETED' ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">Evaluators write their report once the interview is completed.</p>
        ) : evaluations.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--doxa-text-secondary)]">No report started yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {evaluations.map((e) => (
              <div key={e.id} className="rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--doxa-text-primary)]">{nameOf(e.evaluator_id)}</span>
                  <span className={`text-xs font-semibold ${e.submitted_at ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {e.submitted_at ? `Submitted ${formatDate(e.submitted_at)}` : 'Draft'}
                  </span>
                </div>
                {e.submitted_at && (
                  <p className="mt-1 text-xs text-[var(--doxa-text-secondary)]">
                    Overall {e.overall_score ?? '—'}/5 · {e.recommendation ? RECOMMENDATION_LABELS[e.recommendation] ?? e.recommendation : 'No recommendation'}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

/** Day-to-day interview operations of the coordinator (INTERNAL_EVALUATOR). */
export function OperationsPage() {
  const postingTitle = usePostingTitles();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<ListFilter>('ACTIVE');
  const { interviews, applicationsById, isLoading, error } = useCoordinatorData();

  const selectedId = params.get('interview') ?? '';
  const scheduleFor = params.get('schedule');
  const list = interviews
    .filter((i) => matches(filter, i))
    .sort((a, b) => (filter === 'ACTIVE' ? a.scheduled_at.localeCompare(b.scheduled_at) : b.scheduled_at.localeCompare(a.scheduled_at)));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Operations"
        subtitle="Schedule interviews, assign evaluators, handle confirmations and reschedules."
        actions={
          <Button onClick={() => setParams({ schedule: '' })}>
            <CalendarPlus className="h-4 w-4" /> Schedule interview
          </Button>
        }
      />
      {error && <Alert tone="error">{errorText(error)}</Alert>}
      <FilterPills options={FILTERS} value={filter} onChange={setFilter} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-2.5">
          {isLoading ? (
            <Card>
              <p className="text-sm text-[var(--doxa-text-secondary)]">Loading interviews...</p>
            </Card>
          ) : list.length === 0 ? (
            <EmptyState title="No interviews" description="No interview matches this filter." />
          ) : (
            list.map((i) => {
              const app = applicationsById.get(i.application_id);
              const active = i.id === selectedId;
              return (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => setParams({ interview: i.id })}
                  className={`block w-full cursor-pointer rounded-[var(--doxa-radius-md)] border bg-white p-4 text-left shadow-xs transition-colors ${
                    active ? 'border-[var(--doxa-focus-green)] ring-1 ring-[var(--doxa-focus-green)]' : 'border-[var(--doxa-border-subtle)] hover:bg-[var(--doxa-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{app ? candidateName(app) : 'Candidate'}</span>
                    <InterviewStatusBadge status={i.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--doxa-text-muted)]">
                    {formatDate(i.scheduled_at, true)} · {app ? postingTitle(app.job_posting_id) : 'Application outside the evaluation stage'}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div>
          {scheduleFor !== null ? (
            <ScheduleForm
              applications={[...applicationsById.values()]}
              initialApplicationId={scheduleFor}
              onDone={(id) => setParams({ interview: id })}
              onClose={() => setParams({})}
            />
          ) : selectedId ? (
            <InterviewPanel interviewId={selectedId} application={applicationsById.get(interviews.find((i) => i.id === selectedId)?.application_id ?? '')} />
          ) : (
            <EmptyState title="Select an interview" description="Pick an interview on the left, or schedule a new one." />
          )}
        </div>
      </div>
    </div>
  );
}
