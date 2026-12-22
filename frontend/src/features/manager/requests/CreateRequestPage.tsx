import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { requestsApi } from '@/features/manager/api/requestsApi';
import {
  CONTRACT_TYPE_OPTIONS,
  REQUEST_REASON_OPTIONS,
  SKILL_FAMILY_OPTIONS,
  SKILL_KIND_OPTIONS,
  URGENCY_OPTIONS,
  skillKindToPayload,
} from '@/types/enums';
import type { ContractType, RequestReason, SkillFamily, SkillKind, Urgency } from '@/types/enums';
import { ApiError } from '@/lib/api/client';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

/** Ligne du formulaire : le choix affiché (`kind`) est traduit en champs backend à l'envoi. */
interface SkillRow {
  name: string;
  family: SkillFamily;
  kind: SkillKind;
}

export function CreateRequestPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const structuresQuery = useQuery({
    queryKey: ['structures'],
    queryFn: () => requestsApi.listStructures(),
  });

  const [structureId, setStructureId] = useState('');
  const [title, setTitle] = useState('');
  const [numberOfPositions, setNumberOfPositions] = useState(1);
  const [contractType, setContractType] = useState<ContractType>('CDI');
  const [urgency, setUrgency] = useState<Urgency>('NORMAL');
  const [reason, setReason] = useState<RequestReason>('NEW_POSITION');
  const [desiredStartDate, setDesiredStartDate] = useState('');
  const [needSummary, setNeedSummary] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [requiredEducation, setRequiredEducation] = useState('');
  const [skills, setSkills] = useState<SkillRow[]>([
    {
      name: '',
      family: 'TECHNICAL',
      kind: 'MUST_HAVE',
    },
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: async (submitImmediately: boolean) => {
      const cleanedSkills = skills
        .filter((s) => s.name.trim().length > 0)
        .map((s) => ({ name: s.name.trim(), family: s.family, ...skillKindToPayload(s.kind) }));
      const created = await requestsApi.createRequest({
        structure_id: structureId,
        title: title.trim(),
        number_of_positions: numberOfPositions,
        contract_type: contractType,
        urgency,
        reason,
        desired_start_date: desiredStartDate || null,
        need_summary: needSummary.trim() || null,
        responsibilities: responsibilities.trim() || null,
        experience_level: experienceLevel.trim() || null,
        required_education: requiredEducation.trim() || null,
        skills: cleanedSkills,
      });

      if (submitImmediately) {
        return requestsApi.submitRequest(created.id);
      }
      return created;
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      navigate(`/requests/${created.id}`);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Failed to save recruitment request.');
      }
    },
  });

  const handleAddSkillRow = () => {
    setSkills((prev) => [
      ...prev,
      {
        name: '',
        family: 'TECHNICAL',
        kind: 'MUST_HAVE',
      },
    ]);
  };

  const handleRemoveSkillRow = (index: number) => {
    setSkills((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSkillChange = (index: number, patch: Partial<SkillRow>) => {
    setSkills((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const handleFormSubmit = (event: FormEvent, submitImmediately: boolean) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!structureId) {
      setErrorMsg('Please select a structure / department.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter a role title.');
      return;
    }

    createMutation.mutate(submitImmediately);
  };

  const structures = structuresQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="New Recruitment Request"
        subtitle="Define the position, context, and required skills. You can save as a draft or submit directly to HR."
        backLink={
          <Link
            to="/requests"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--doxa-text-secondary)] hover:text-[var(--doxa-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to requests
          </Link>
        }
      />

      <form onSubmit={(e) => handleFormSubmit(e, false)} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">
            1. Position Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Role Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Backend Engineer"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Structure / Department *
              </label>
              <select
                required
                value={structureId}
                onChange={(e) => setStructureId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              >
                <option value="">Select structure...</option>
                {structures.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Number of Positions *
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={numberOfPositions}
                onChange={(e) => setNumberOfPositions(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Contract Type
              </label>
              <select
                value={contractType}
                onChange={(e) => setContractType(e.target.value as ContractType)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              >
                {CONTRACT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Urgency
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as Urgency)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              >
                {URGENCY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Reason
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as RequestReason)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              >
                {REQUEST_REASON_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Desired Start Date
              </label>
              <input
                type="date"
                value={desiredStartDate}
                onChange={(e) => setDesiredStartDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Experience Level
              </label>
              <input
                type="text"
                placeholder="e.g. 3-5 years"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Required Education
              </label>
              <input
                type="text"
                placeholder="e.g. Master in Computer Science"
                value={requiredEducation}
                onChange={(e) => setRequiredEducation(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Need Summary
              </label>
              <textarea
                rows={2}
                placeholder="Why is this recruitment needed?"
                value={needSummary}
                onChange={(e) => setNeedSummary(e.target.value)}
                className="mt-1.5 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] p-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--doxa-text-primary)]">
                Responsibilities
              </label>
              <textarea
                rows={3}
                placeholder="Key missions and daily responsibilities..."
                value={responsibilities}
                onChange={(e) => setResponsibilities(e.target.value)}
                className="mt-1.5 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] p-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
              />
            </div>
          </div>
        </Card>

        {/* Skills Builder */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">
                2. Expected Skills
              </h2>
              <p className="text-xs text-[var(--doxa-text-secondary)]">
                Classify each skill as Must-have, Learnable after hiring, or Nice-to-have.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleAddSkillRow}>
              <Plus className="h-3.5 w-3.5" />
              Add Skill
            </Button>
          </div>

          <div className="space-y-3">
            {skills.map((skill, idx) => (
              <div
                key={idx}
                className="grid items-end gap-3 rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface-muted)] p-3.5 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-[var(--doxa-text-secondary)]">
                    Skill Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Python / FastAPI"
                    value={skill.name}
                    onChange={(e) => handleSkillChange(idx, { name: e.target.value })}
                    className="mt-1 h-9 w-full rounded-[var(--doxa-radius-sm)] border border-[var(--doxa-border)] bg-white px-2.5 text-sm outline-none focus:border-[var(--doxa-focus-green)]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[var(--doxa-text-secondary)]">
                    Family
                  </label>
                  <select
                    value={skill.family}
                    onChange={(e) => handleSkillChange(idx, { family: e.target.value as SkillFamily })}
                    className="mt-1 h-9 w-full rounded-[var(--doxa-radius-sm)] border border-[var(--doxa-border)] bg-white px-2 text-sm outline-none"
                  >
                    {SKILL_FAMILY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[var(--doxa-text-secondary)]">
                    Category
                  </label>
                  <select
                    value={skill.kind}
                    onChange={(e) => handleSkillChange(idx, { kind: e.target.value as SkillKind })}
                    className="mt-1 h-9 w-full rounded-[var(--doxa-radius-sm)] border border-[var(--doxa-border)] bg-white px-2 text-sm outline-none"
                  >
                    {SKILL_KIND_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end sm:col-span-1">
                  {skills.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSkillRow(idx)}
                      className="cursor-pointer rounded p-2 text-[var(--doxa-text-muted)] hover:bg-red-50 hover:text-[var(--doxa-error)]"
                      aria-label="Remove skill"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {errorMsg && (
          <div className="rounded-[var(--doxa-radius-md)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="outline" onClick={() => navigate('/requests')}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="secondary"
            disabled={createMutation.isPending}
          >
            Save as Draft
          </Button>
          <Button
            type="button"
            disabled={createMutation.isPending}
            onClick={(e) => handleFormSubmit(e as unknown as FormEvent, true)}
          >
            Save & Submit to HR
          </Button>
        </div>
      </form>
    </div>
  );
}
