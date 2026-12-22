import type { ReactNode } from 'react';
import type { JobPostingStatus, RequestStatus, SkillCategory, SkillKind } from '@/types/enums';

type BadgeTone = 'neutral' | 'lime' | 'green' | 'amber' | 'red' | 'blue';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#eff1ec] text-[#4b5148] border-[#d8dcd3]',
  lime: 'bg-[#e7f8d3] text-[#1f4313] border-[#bfe895]',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-sky-50 text-sky-800 border-sky-200',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold leading-tight ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const REQUEST_STATUS_MAP: Record<RequestStatus, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SUBMITTED: { label: 'Submitted to HR', tone: 'blue' },
  NEEDS_CLARIFICATION: { label: 'Clarification Requested', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const cfg = REQUEST_STATUS_MAP[status] ?? { label: status, tone: 'neutral' as BadgeTone };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const POSTING_STATUS_MAP: Record<JobPostingStatus, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'Pending HR Approval', tone: 'amber' },
  PUBLISHED: { label: 'Published', tone: 'green' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

export function PostingStatusBadge({ status }: { status: JobPostingStatus }) {
  const cfg = POSTING_STATUS_MAP[status] ?? { label: status, tone: 'neutral' as BadgeTone };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const SKILL_CATEGORY_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  MUST_HAVE: { label: 'Must-have', tone: 'lime' },
  LEARNABLE: { label: 'Learnable', tone: 'blue' },
  NICE_TO_HAVE: { label: 'Nice-to-have', tone: 'neutral' },
};

export function SkillCategoryBadge({ category }: { category: SkillCategory | SkillKind }) {
  const cfg = SKILL_CATEGORY_MAP[category] ?? { label: category, tone: 'neutral' as BadgeTone };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const APPLICATION_STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  RECEIVED: { label: 'Received', tone: 'neutral' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'blue' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  IN_EVALUATION: { label: 'In evaluation', tone: 'amber' },
  EVALUATED: { label: 'Awaiting HR decision', tone: 'lime' },
  HIRED: { label: 'Hired', tone: 'green' },
  NOT_SELECTED: { label: 'Not selected', tone: 'neutral' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral' },
};

export function ApplicationStatusBadge({ status }: { status: string }) {
  const cfg = APPLICATION_STATUS_MAP[status] ?? { label: status, tone: 'neutral' as BadgeTone };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const INTERVIEW_STATUS_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  PROPOSED: { label: 'Proposed', tone: 'blue' },
  CONFIRMED: { label: 'Confirmed', tone: 'green' },
  RESCHEDULE_REQUESTED: { label: 'Reschedule requested', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

export function InterviewStatusBadge({ status }: { status: string }) {
  const cfg = INTERVIEW_STATUS_MAP[status] ?? { label: status, tone: 'neutral' as BadgeTone };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function DecisionTypeBadge({ decision }: { decision: string }) {
  const tone: BadgeTone = decision === 'HIRE' ? 'green' : decision === 'REJECT' ? 'red' : 'amber';
  const label = decision === 'NO_HIRE' ? 'No hire' : decision === 'HIRE' ? 'Hire' : 'Reject';
  return <Badge tone={tone}>{label}</Badge>;
}

/** Decision is final once the requesting manager approved it (DecisionRead has no is_final). */
export function DecisionStateBadge({ approvedAt }: { approvedAt: string | null }) {
  return (
    <Badge tone={approvedAt ? 'green' : 'amber'}>
      {approvedAt ? 'Finalized' : 'Pending manager approval'}
    </Badge>
  );
}
