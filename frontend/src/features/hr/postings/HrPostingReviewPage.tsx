import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Lock, RotateCcw, ShieldCheck, UserX, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { postingsApi } from '@/features/manager/api/postingsApi';
import { hrApi } from '@/features/hr/api/hrApi';
import { useUserNames } from '@/features/hr/api/lookups';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ApplicationStatusBadge, Badge, PostingStatusBadge } from '@/components/ui/Badge';
import { Alert, Field, formatDate, textareaClass } from '@/components/ui/Form';

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">{label}</p>
      <div className="mt-1 text-sm text-[var(--doxa-text-primary)]">{children || '—'}</div>
    </div>
  );
}

const errorText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function HrPostingReviewPage() {
  const { postingId } = useParams<{ postingId: string }>();
  const queryClient = useQueryClient();
  const userName = useUserNames();
  const [comment, setComment] = useState('');
  const [noHireReason, setNoHireReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const postingQuery = useQuery({
    queryKey: ['posting', postingId],
    queryFn: () => postingsApi.getPosting(postingId!),
    enabled: Boolean(postingId),
  });
  const ahpQuery = useQuery({
    queryKey: ['posting-ahp', postingId],
    queryFn: () => postingsApi.getAhp(postingId!),
    enabled: Boolean(postingId),
    retry: false, // 404 while the manager has not entered comparisons yet
  });
  const applicationsQuery = useQuery({
    queryKey: ['hr', 'applications', { job_posting_id: postingId }],
    queryFn: () => hrApi.listApplications({ job_posting_id: postingId }),
    enabled: Boolean(postingId),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['posting', postingId] });
    void queryClient.invalidateQueries({ queryKey: ['posting-ahp', postingId] });
    void queryClient.invalidateQueries({ queryKey: ['postings'] });
    void queryClient.invalidateQueries({ queryKey: ['hr'] });
  };

  const onDone = (message: string) => {
    setError(null);
    setSuccess(message);
    refresh();
  };
  const onFail = (fallback: string) => (err: unknown) => {
    setSuccess(null);
    setError(errorText(err, fallback));
  };

  const validateMutation = useMutation({
    mutationFn: () => hrApi.validateAhp(postingId!),
    onSuccess: () => onDone('AHP weights validated. Criteria are now locked.'),
    onError: onFail('Weight validation failed.'),
  });
  const reviewMutation = useMutation({
    mutationFn: (action: 'APPROVE' | 'REQUEST_CHANGES') =>
      hrApi.reviewPosting(postingId!, action, comment.trim() || null),
    onSuccess: (_d, action) => {
      setComment('');
      onDone(action === 'APPROVE' ? 'Posting published.' : 'Changes requested. The posting is back to the recruiter.');
    },
    onError: onFail('Review failed.'),
  });
  const closeMutation = useMutation({
    mutationFn: () => hrApi.closePosting(postingId!),
    onSuccess: () => onDone('Posting closed.'),
    onError: onFail('Closing failed.'),
  });
  const cancelMutation = useMutation({
    mutationFn: () => hrApi.cancelPosting(postingId!),
    onSuccess: () => onDone('Posting cancelled.'),
    onError: onFail('Cancellation failed.'),
  });
  const noHireMutation = useMutation({
    mutationFn: () => hrApi.noHire(postingId!, noHireReason.trim()),
    onSuccess: (list) => {
      setNoHireReason('');
      onDone(`"No hire" recorded on ${list.length} application(s). The manager must approve it.`);
    },
    onError: onFail('No-hire decision failed.'),
  });

  const posting = postingQuery.data;
  if (postingQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading posting...</p>
        </Card>
      </div>
    );
  }
  if (!posting) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <p className="text-sm text-[var(--doxa-error)]">Posting not found.</p>
        </Card>
      </div>
    );
  }

  const ahp = ahpQuery.data;
  const busy =
    validateMutation.isPending || reviewMutation.isPending || closeMutation.isPending ||
    cancelMutation.isPending || noHireMutation.isPending;
  const applications = applicationsQuery.data?.items ?? [];
  const evaluatedCount = applications.filter((a) => a.status === 'EVALUATED').length;
  const weightsValidated = Boolean(posting.weights_validated_at) || Boolean(ahp?.validated);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={posting.title}
        subtitle={`Created by ${userName(posting.created_by)} · version ${posting.version}`}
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-5">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Posting content</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Info label="Location">{posting.location}</Info>
              <Info label="Contract">{posting.contract_type}</Info>
              <Info label="Closing date">{formatDate(posting.closing_date)}</Info>
            </div>
            <Info label="Description">
              <p className="whitespace-pre-line">{posting.description}</p>
            </Info>
            <Info label="Responsibilities">
              <p className="whitespace-pre-line">{posting.responsibilities}</p>
            </Info>
            <div className="grid gap-4 sm:grid-cols-2">
              <Info label="Distribution channels">
                {posting.distribution_channels?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {posting.distribution_channels.map((c) => (
                      <Badge key={c} tone="blue">{c}</Badge>
                    ))}
                  </div>
                ) : null}
              </Info>
              <Info label="Required documents">
                {posting.required_documents?.length ? posting.required_documents.join(', ') : null}
              </Info>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Criteria & AHP weights</h2>
              {ahp && (
                <Badge tone={ahp.is_consistent ? 'green' : 'red'}>
                  CR = {ahp.consistency_ratio.toFixed(3)} {ahp.is_consistent ? '≤ 0.10' : '> 0.10'}
                </Badge>
              )}
            </div>
            {posting.criteria.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">No criteria defined yet.</p>
            ) : (
              <div className="space-y-3">
                {posting.criteria.map((c) => {
                  const weight = ahp?.weights?.[c.id] ?? c.weight;
                  return (
                    <div key={c.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-[var(--doxa-text-primary)]">
                          {c.value}
                          {c.is_mandatory && (
                            <span className="ml-2 text-[11px] font-semibold text-[var(--doxa-focus-green)]">
                              Mandatory
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-semibold text-[var(--doxa-text-secondary)]">
                          {weight != null ? `${(weight * 100).toFixed(1)}%` : '—'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--doxa-surface-muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--doxa-lime)]"
                          style={{ width: `${weight != null ? Math.min(100, weight * 100) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {!ahp && (
              <Alert tone="info">The requesting manager has not entered the AHP pairwise comparisons yet.</Alert>
            )}
            {ahp && !ahp.is_consistent && (
              <Alert tone="warning">
                The comparisons are inconsistent (CR &gt; 0.10). The manager must revise them before you can validate.
              </Alert>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">
              Applications ({applications.length})
            </h2>
            {applications.length === 0 ? (
              <p className="text-sm text-[var(--doxa-text-secondary)]">No application on this posting.</p>
            ) : (
              <div className="divide-y divide-[var(--doxa-border-subtle)]">
                {applications.map((a) => (
                  <Link
                    key={a.id}
                    to={`/applications/${a.id}`}
                    className="flex items-center justify-between py-3 hover:opacity-80"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--doxa-text-primary)]">
                        {a.candidate ? `${a.candidate.first_name} ${a.candidate.last_name}` : 'Candidate'}
                      </p>
                      <p className="text-xs text-[var(--doxa-text-muted)]">Applied {formatDate(a.applied_at)}</p>
                    </div>
                    <ApplicationStatusBadge status={a.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {posting.status === 'PENDING_APPROVAL' && (
            <Card className="space-y-4">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">HR validation</h2>
              <ol className="space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      weightsValidated ? 'bg-[var(--doxa-lime)] text-[var(--doxa-obsidian)]' : 'bg-[var(--doxa-surface-muted)] text-[var(--doxa-text-secondary)]'
                    }`}
                  >
                    1
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold text-[var(--doxa-text-primary)]">Validate AHP weights</p>
                    {weightsValidated ? (
                      <p className="text-xs text-[var(--doxa-focus-green)]">
                        Validated {formatDate(posting.weights_validated_at ?? ahp?.weights_validated_at, true)}
                      </p>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2"
                        disabled={busy || !ahp?.is_consistent}
                        onClick={() => validateMutation.mutate()}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Validate weights
                      </Button>
                    )}
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--doxa-surface-muted)] text-[11px] font-bold text-[var(--doxa-text-secondary)]">
                    2
                  </span>
                  <p className="font-semibold text-[var(--doxa-text-primary)]">Publish or request changes</p>
                </li>
              </ol>
              <Field label="Comment to the recruiter">
                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional when publishing..."
                  className={textareaClass}
                />
              </Field>
              <div className="flex flex-col gap-2">
                <Button disabled={busy || !weightsValidated} onClick={() => reviewMutation.mutate('APPROVE')}>
                  <CheckCircle2 className="h-4 w-4" />
                  Publish posting
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => reviewMutation.mutate('REQUEST_CHANGES')}>
                  <RotateCcw className="h-4 w-4" />
                  Request changes
                </Button>
              </div>
              {!weightsValidated && (
                <p className="text-[11px] text-[var(--doxa-text-muted)]">
                  Publishing requires validated AHP weights.
                </p>
              )}
            </Card>
          )}

          {posting.status === 'PUBLISHED' && evaluatedCount > 0 && (
            <Card className="space-y-3">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Hire no one</h2>
              <p className="text-xs text-[var(--doxa-text-secondary)]">
                Records a NO_HIRE decision on the {evaluatedCount} evaluated application(s). Each must then be
                approved by the requesting manager.
              </p>
              <textarea
                rows={3}
                value={noHireReason}
                onChange={(e) => setNoHireReason(e.target.value)}
                placeholder="Reason (required)"
                className={textareaClass}
              />
              <Button
                variant="danger"
                disabled={busy || noHireReason.trim().length < 3}
                onClick={() => noHireMutation.mutate()}
              >
                <UserX className="h-4 w-4" />
                Record "no hire"
              </Button>
            </Card>
          )}

          {(posting.status === 'PUBLISHED' || posting.status === 'DRAFT' || posting.status === 'PENDING_APPROVAL') && (
            <Card className="space-y-3">
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">Lifecycle</h2>
              {posting.status === 'PUBLISHED' ? (
                <Button variant="outline" disabled={busy} onClick={() => closeMutation.mutate()}>
                  <Lock className="h-4 w-4" />
                  Close posting
                </Button>
              ) : (
                <Button variant="danger" disabled={busy} onClick={() => cancelMutation.mutate()}>
                  <XCircle className="h-4 w-4" />
                  Cancel posting
                </Button>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
