import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin } from 'lucide-react';
import { usePostingTitles } from '@/features/hr/api/lookups';
import { candidateName } from '@/features/coordinator/api/coordinatorApi';
import { WORKFLOW_STAGES, useCoordinatorData } from '@/features/coordinator/api/useCoordinatorData';
import type { PipelineItem, WorkflowStage } from '@/features/coordinator/api/useCoordinatorData';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Alert, formatDate, inputClass } from '@/components/ui/Form';
import { InterviewStatusBadge } from '@/components/ui/Badge';

const STAGE_ACCENT: Record<WorkflowStage, string> = {
  TO_SCHEDULE: 'bg-sky-500',
  PLANNED: 'bg-amber-500',
  CONFIRMED: 'bg-[var(--doxa-lime)]',
  DONE: 'bg-violet-500',
  EVALUATED: 'bg-emerald-600',
};

/** Where clicking a card takes the coordinator. */
function targetOf(item: PipelineItem): { to: string; label: string } {
  if (item.stage === 'TO_SCHEDULE') return { to: `/operations?schedule=${item.application.id}`, label: 'Schedule interview' };
  if (item.stage === 'EVALUATED') return { to: `/candidates?application=${item.application.id}`, label: 'View file' };
  return { to: `/operations?interview=${item.interview?.id ?? ''}`, label: 'Manage interview' };
}

function PipelineCard({ item, postingTitle }: { item: PipelineItem; postingTitle: string }) {
  const target = targetOf(item);
  return (
    <Link
      to={target.to}
      className="block rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border-subtle)] bg-white p-3 shadow-xs transition-colors hover:border-[var(--doxa-focus-green)]"
    >
      <p className="truncate text-sm font-semibold text-[var(--doxa-text-primary)]">{candidateName(item.application)}</p>
      <p className="mt-0.5 truncate text-xs text-[var(--doxa-text-muted)]">{postingTitle}</p>
      {item.interview && (
        <div className="mt-2.5 space-y-1 text-xs text-[var(--doxa-text-secondary)]">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{formatDate(item.interview.scheduled_at, true)}</span>
          </div>
          {item.interview.location && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              <span className="truncate">{item.interview.location}</span>
            </div>
          )}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        {item.interview ? <InterviewStatusBadge status={item.interview.status} /> : <span />}
        <span className="text-[11px] font-semibold text-[var(--doxa-focus-green)]">{target.label} →</span>
      </div>
    </Link>
  );
}

/** Kanban view of the evaluation phase: shortlisted → interview → evaluations → ready for HR. */
export function WorkflowPage() {
  const postingTitle = usePostingTitles();
  const { pipeline, isLoading, error } = useCoordinatorData();
  const [posting, setPosting] = useState('');
  const [search, setSearch] = useState('');

  const postingIds = useMemo(
    () => [...new Set(pipeline.map((p) => p.application.job_posting_id))],
    [pipeline],
  );
  const filtered = pipeline.filter((p) => {
    if (posting && p.application.job_posting_id !== posting) return false;
    if (search && !candidateName(p.application).toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <PageHeader
        title="Workflow"
        subtitle="Follow every shortlisted candidate through interviews and evaluations, stage by stage."
      />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}

      <div className="flex flex-wrap gap-3">
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Search a candidate..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className={`${inputClass} max-w-xs`} value={posting} onChange={(e) => setPosting(e.target.value)}>
          <option value="">All job postings</option>
          {postingIds.map((id) => (
            <option key={id} value={id}>
              {postingTitle(id)}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading the workflow...</p>
        </Card>
      ) : (
        <div className="grid gap-4 overflow-x-auto pb-2 lg:grid-cols-5">
          {WORKFLOW_STAGES.map((stage, index) => {
            const items = filtered.filter((p) => p.stage === stage.key);
            return (
              <section
                key={stage.key}
                className="flex min-w-[220px] flex-col rounded-[var(--doxa-radius-lg)] border border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface)] p-3"
              >
                <header className="mb-3 px-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${STAGE_ACCENT[stage.key]}`} />
                      <h2 className="text-sm font-bold text-[var(--doxa-text-primary)]">
                        {index + 1}. {stage.label}
                      </h2>
                    </div>
                    <span className="rounded-full bg-[var(--doxa-surface-muted)] px-2 py-0.5 text-xs font-bold text-[var(--doxa-text-secondary)]">
                      {items.length}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--doxa-text-muted)]">{stage.hint}</p>
                </header>
                <div className="flex-1 space-y-2.5 rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-2">
                  {items.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-[var(--doxa-text-muted)]">Nothing here</p>
                  ) : (
                    items.map((item) => (
                      <PipelineCard key={item.application.id} item={item} postingTitle={postingTitle(item.application.job_posting_id)} />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
