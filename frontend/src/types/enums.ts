/**
 * Backend role & workflow status enums aligned with DOXA API Reference (app/core/enums.py).
 */

export type Role =
  | 'MANAGER'
  | 'HR'
  | 'RECRUITER'
  | 'INTERNAL_EVALUATOR'
  | 'OPERATIONAL_EVALUATOR'
  | 'CANDIDATE'
  | 'EMPLOYEE';

export type RequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'NEEDS_CLARIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

// Valeurs EXACTES acceptées par le backend (backend/app/core/enums.py). Toute autre valeur → 422.
export type RequestReason = 'DEPARTURE' | 'NEW_POSITION' | 'ACTIVITY_INCREASE' | 'OTHER';
export type ContractType = 'CDI' | 'CDD' | 'INTERNSHIP' | 'FREELANCE';
export type Urgency = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export type SkillFamily = 'TECHNICAL' | 'BEHAVIORAL';
/** Le backend n'a que deux catégories ; « apprenable » est le drapeau `learnable_after_hiring`. */
export type SkillCategory = 'MUST_HAVE' | 'NICE_TO_HAVE';

export const REQUEST_REASON_OPTIONS: { value: RequestReason; label: string }[] = [
  { value: 'NEW_POSITION', label: 'New position' },
  { value: 'DEPARTURE', label: 'Replacement (departure)' },
  { value: 'ACTIVITY_INCREASE', label: 'Activity increase' },
  { value: 'OTHER', label: 'Other' },
];

export const CONTRACT_TYPE_OPTIONS: { value: ContractType; label: string }[] = [
  { value: 'CDI', label: 'CDI' },
  { value: 'CDD', label: 'CDD' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'FREELANCE', label: 'Freelance' },
];

export const URGENCY_OPTIONS: { value: Urgency; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

export const SKILL_FAMILY_OPTIONS: { value: SkillFamily; label: string }[] = [
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'BEHAVIORAL', label: 'Behavioral' },
];

/** Les trois choix affichés à l'utilisateur (cahier des charges, étape 1). */
export type SkillKind = 'MUST_HAVE' | 'LEARNABLE' | 'NICE_TO_HAVE';

export const SKILL_KIND_OPTIONS: { value: SkillKind; label: string }[] = [
  { value: 'MUST_HAVE', label: 'Must-have (day one)' },
  { value: 'LEARNABLE', label: 'Learnable after hiring' },
  { value: 'NICE_TO_HAVE', label: 'Nice-to-have' },
];

/** Traduit le choix affiché en champs du backend. */
export function skillKindToPayload(kind: SkillKind): {
  category: SkillCategory;
  needed_day_one: boolean;
  learnable_after_hiring: boolean;
} {
  switch (kind) {
    case 'MUST_HAVE':
      return { category: 'MUST_HAVE', needed_day_one: true, learnable_after_hiring: false };
    case 'LEARNABLE':
      return { category: 'MUST_HAVE', needed_day_one: false, learnable_after_hiring: true };
    case 'NICE_TO_HAVE':
      return { category: 'NICE_TO_HAVE', needed_day_one: false, learnable_after_hiring: false };
  }
}

/** Retrouve le choix affiché à partir d'une compétence renvoyée par l'API. */
export function skillKindOf(skill: { category: SkillCategory; learnable_after_hiring: boolean }): SkillKind {
  if (skill.learnable_after_hiring) return 'LEARNABLE';
  return skill.category === 'NICE_TO_HAVE' ? 'NICE_TO_HAVE' : 'MUST_HAVE';
}

export type JobPostingStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'CLOSED'
  | 'CANCELLED';

export type DocumentType = string;
export type DistributionChannel = string;

export type ApplicationStatus =
  | 'RECEIVED'
  | 'SHORTLISTED'
  | 'REJECTED'
  | 'IN_EVALUATION'
  | 'EVALUATED'
  | 'HIRED'
  | 'NOT_SELECTED'
  | 'WITHDRAWN';

export type InterviewStatus =
  | 'PROPOSED'
  | 'CONFIRMED'
  | 'RESCHEDULE_REQUESTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type Recommendation = string;
export type DecisionType = 'HIRE' | 'REJECT' | 'NO_HIRE';
export type EmploymentStatus = 'ACTIVE' | 'ON_PROBATION' | 'TERMINATED';
