import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { requestsApi } from '@/features/manager/api/requestsApi';
import { hrApi, type RequestReviewAction } from '@/features/hr/api/hrApi';
import { useStructureNames, useUserNames } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import { skillKindOf } from '@/types/enums';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { RequestStatusBadge, SkillCategoryBadge } from '@/components/ui/Badge';
import { Alert, Field, formatDate, textareaClass } from '@/components/ui/Form';

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">{label}</p>
      <p className="mt-1 text-sm text-[var(--doxa-text-primary)]">{children || '—'}</p>
    </div>
  );
}

const ACTION_LABELS: Record<RequestReviewAction, string> = {
  APPROVE: 'Request approved. The recruiter can now create the job posting.',
  REJECT: 'Request rejected. The manager has been notified.',
  REQUEST_CLARIFICATION: 'Clarification requested. The manager has been notified.',
};

export function HrRequestReviewPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const queryClient = useQueryClient();
  const userName = useUserNames();
  const structureName = useStructureNames();
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data: request, isLoading } = useQuery({
    queryKey: ['request', requestId],
    queryFn: () => requestsApi.getRequest(requestId!),
    enabled: Boolean(requestId),
  });

  const reviewMutation = useMutation({
    mutationFn: (action: RequestReviewAction) =>
      hrApi.reviewRequest(requestId!, action, comment.trim() || null),
    onSuccess: (_data, action) => {
      setError(null);
      setSuccess(ACTION_LABELS[action]);
      setComment('');
      void queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (err) => {
      setSuccess(null);
      setError(err instanceof ApiError ? err.message : 'Review failed.');
    },
  });

  const review = (action: RequestReviewAction) => {
    // Backend rule: the comment is mandatory for REJECT and REQUEST_CLARIFICATION.
    if (action !== 'APPROVE' && !comment.trim()) {
      setSuccess(null);
      setError('A comment is required to reject or to ask for clarification.');
      return;
    }
    reviewMutation.mutate(action);
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading request...</p>
        </Card>
      </div>
    );
  }
  if (!request) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Request not found.</p>
        </Card>
      </div>
    );
  }

  const canReview = request.status === 'SUBMITTED';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={request.title}
        subtitle={`Submitted by ${userName(request.manager_id)} · ${structureName(request.structure_id)}`}
        backLink={
          <Link
            to="/requests"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to requests
          </Link>
        }
        actions={<RequestStatusBadge status={request.status} />}
      />

      {success && <Alert tone="success">{success}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-5">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Hiring need</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Info label="Positions">{request.number_of_positions}</Info>
              <Info label="Contract">{request.contract_type}</Info>
              <Info label="Urgency">{request.urgency}</Info>
              <Info label="Reason">{request.reason}</Info>
              <Info label="Desired start">{formatDate(request.desired_start_date)}</Info>
              <Info label="Experience">{request.experience_level}</Info>
            </div>
            <Info label="Need summary">{request.need_summary}</Info>
            <Info label="Responsibilities">{request.responsibilities}</Info>
            {request.missions && request.missions.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">
                  Missions
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-[var(--doxa-text-primary)]">
                  {request.missions.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Info label="Required education">{request.required_education}</Info>
              <Info label="Team context">{request.team_context}</Info>
            </div>
            <Info label="Constraints">{request.constraints}</Info>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">
              Required skills ({request.skills.length})
            </h2>
            {request.skills.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">No skill listed.</p>
            ) : (
              <div className="divide-y divide-[var(--doxa-border-subtle)]">
                {request.skills.map((s) => (
                  <div key={s.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">{s.name}</p>
                      <p className="mt-0.5 text-xs text-[var(--doxa-text-muted)]">
                        {s.family === 'TECHNICAL' ? 'Technical' : 'Behavioral'}
                        {s.required_level ? ` · Level: ${s.required_level}` : ''}
                        {s.justification ? ` · ${s.justification}` : ''}
                      </p>
                    </div>
                    <SkillCategoryBadge category={skillKindOf(s)} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">HR review</h2>
            {canReview ? (
              <>
                <Field label="Comment" hint="Required to reject or to ask for clarification.">
                  <textarea
                    rows={5}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Explain your decision to the manager..."
                    className={textareaClass}
                  />
                </Field>
                <div className="flex flex-col gap-2">
                  <Button disabled={reviewMutation.isPending} onClick={() => review('APPROVE')}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve request
                  </Button>
                  <Button
                    variant="outline"
                    disabled={reviewMutation.isPending}
                    onClick={() => review('REQUEST_CLARIFICATION')}
                  >
                    <HelpCircle className="h-4 w-4" />
                    Ask for clarification
                  </Button>
                  <Button variant="danger" disabled={reviewMutation.isPending} onClick={() => review('REJECT')}>
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              </>
            ) : (
              <div className="space-y-3 text-sm">
                <p className="text-[var(--doxa-text-secondary)]">
                  {request.status === 'NEEDS_CLARIFICATION'
                    ? 'Waiting for the manager to answer and resubmit.'
                    : 'This request is not waiting for an HR review.'}
                </p>
                <Info label="HR comment">{request.hr_comment}</Info>
                <Info label="Decided by">{request.decided_by ? userName(request.decided_by) : null}</Info>
                <Info label="Decision date">
                  {request.decision_date ? formatDate(request.decision_date, true) : null}
                </Info>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
