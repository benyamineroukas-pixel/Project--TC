import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { APPLICATION_STATUS_FOR_CANDIDATE, PROGRESS_INDEX, PROGRESS_STEPS, candidateApi } from '@/features/candidate/api/candidateApi';
import type { InterviewRead } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert, Field, inputClass, textareaClass } from '@/components/ui/Form';

export function CandidateStatusBadge({ status }: { status: string }) {
  const cfg = APPLICATION_STATUS_FOR_CANDIDATE[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

/** Horizontal stepper: Received → Shortlisted → Interviews → Final review → Decision. */
export function ProgressSteps({ status }: { status: string }) {
  const current = PROGRESS_INDEX[status] ?? 0;
  const stopped = status === 'REJECTED' || status === 'WITHDRAWN' || status === 'NOT_SELECTED';
  return (
    <ol className="flex items-center gap-1">
      {PROGRESS_STEPS.map((step, i) => {
        const done = i < current || (i === current && (status === 'HIRED' || status === 'NOT_SELECTED'));
        const active = i === current && !done;
        return (
          <li key={step} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <div className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : i <= current ? 'bg-[var(--doxa-focus-green)]' : 'bg-[var(--doxa-border)]'}`} />
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? stopped && i === current
                      ? 'bg-[var(--doxa-text-muted)] text-white'
                      : 'bg-[var(--doxa-focus-green)] text-white'
                    : active
                      ? stopped
                        ? 'bg-[var(--doxa-text-muted)] text-white'
                        : 'bg-[var(--doxa-lime)] text-[var(--doxa-obsidian)]'
                      : 'border border-[var(--doxa-border)] bg-white text-[var(--doxa-text-muted)]'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className={`h-0.5 flex-1 ${i === PROGRESS_STEPS.length - 1 ? 'opacity-0' : i < current ? 'bg-[var(--doxa-focus-green)]' : 'bg-[var(--doxa-border)]'}`} />
            </div>
            <span className={`text-center text-[10.5px] font-semibold ${i <= current ? 'text-[var(--doxa-text-primary)]' : 'text-[var(--doxa-text-muted)]'}`}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Confirm a proposed slot, or ask for another date (backend: CANDIDATE only, PROPOSED/CONFIRMED).
 * An EMPLOYEE (already hired) only sees the interview.
 */
export function InterviewActions({ interview }: { interview: InterviewRead }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [preferred, setPreferred] = useState('');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['candidate', 'interviews'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
  const onError = (e: unknown) => setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Unexpected error.' });

  const confirm = useMutation({
    mutationFn: () => candidateApi.confirmInterview(interview.id),
    onSuccess: () => {
      refresh();
      setMessage({ tone: 'success', text: 'Thank you, your attendance is confirmed.' });
    },
    onError,
  });
  const reschedule = useMutation({
    mutationFn: () => candidateApi.requestReschedule(interview.id, reason.trim(), preferred.trim() || null),
    onSuccess: () => {
      refresh();
      setOpen(false);
      setMessage({ tone: 'success', text: 'Your request was sent. The coordinator will propose a new date.' });
    },
    onError,
  });

  if (user?.role !== 'CANDIDATE') return null;
  const canConfirm = interview.status === 'PROPOSED';
  const canReschedule = interview.status === 'PROPOSED' || interview.status === 'CONFIRMED';

  return (
    <div className="space-y-3">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      {interview.status === 'RESCHEDULE_REQUESTED' && (
        <p className="text-xs text-amber-800">You asked for another date. The coordinator will send you a new proposal.</p>
      )}
      {(canConfirm || canReschedule) && !open && (
        <div className="flex flex-wrap gap-2.5">
          {canConfirm && (
            <Button size="sm" onClick={() => confirm.mutate()} disabled={confirm.isPending}>
              <CheckCircle2 className="h-4 w-4" /> Confirm my attendance
            </Button>
          )}
          {canReschedule && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              Ask for another date
            </Button>
          )}
        </div>
      )}
      {open && (
        <form
          className="space-y-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface-muted)] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            reschedule.mutate();
          }}
        >
          <Field label="Why do you need another date?" required hint="At least 3 characters.">
            <textarea className={textareaClass} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={5000} />
          </Field>
          <Field label="Your availability" hint="For example: Thursday morning, or any afternoon next week.">
            <input className={inputClass} value={preferred} onChange={(e) => setPreferred(e.target.value)} maxLength={255} />
          </Field>
          <div className="flex justify-end gap-2.5">
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" disabled={reason.trim().length < 3 || reschedule.isPending}>
              Send request
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
