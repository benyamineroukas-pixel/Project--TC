import { useState } from 'react';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCandidateData } from '@/features/candidate/api/candidateApi';
import { InterviewActions } from '@/features/candidate/components/CandidateWidgets';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InterviewStatusBadge } from '@/components/ui/Badge';
import { Alert, FilterPills } from '@/components/ui/Form';

type Filter = 'UPCOMING' | 'PAST' | 'ALL';
const FILTERS: Array<{ label: string; value: Filter }> = [
  { label: 'Upcoming', value: 'UPCOMING' },
  { label: 'Past & cancelled', value: 'PAST' },
  { label: 'All', value: 'ALL' },
];
const OPEN = ['PROPOSED', 'CONFIRMED', 'RESCHEDULE_REQUESTED'];

/** My interviews: confirm a proposed slot, or ask for another date (CANDIDATE only). */
export function CandidateInterviewsPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('UPCOMING');
  const { interviews, titleOf, isLoading, error } = useCandidateData();

  const list = interviews
    .filter((i) => (filter === 'ALL' ? true : filter === 'UPCOMING' ? OPEN.includes(i.status) : !OPEN.includes(i.status)))
    .sort((a, b) => (filter === 'UPCOMING' ? a.scheduled_at.localeCompare(b.scheduled_at) : b.scheduled_at.localeCompare(a.scheduled_at)));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="Interviews" subtitle="Confirm your interviews or ask for another date." />
      {error && <Alert tone="error">{(error as Error).message}</Alert>}
      {user?.role === 'EMPLOYEE' && <Alert tone="info">Your recruitment is complete: your past interviews are kept here for reference.</Alert>}
      <FilterPills options={FILTERS} value={filter} onChange={setFilter} />

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading your interviews...</p>
        </Card>
      ) : list.length === 0 ? (
        <EmptyState title="No interview" description="No interview matches this filter." />
      ) : (
        list.map((i) => {
          const d = new Date(i.scheduled_at);
          return (
            <Card key={i.id}>
              <div className="flex gap-5">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)]">
                  <span className="text-[11px] font-semibold uppercase text-[var(--doxa-text-muted)]">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                  <span className="text-2xl font-bold leading-none text-[var(--doxa-text-primary)]">{d.getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">{titleOf(i.application_id)}</h2>
                    <InterviewStatusBadge status={i.status} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-4 text-sm text-[var(--doxa-text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4" /> {d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" /> {d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" /> {i.location ?? 'Location to be confirmed'}
                    </span>
                  </div>
                  {i.notes && (
                    <p className="mt-3 whitespace-pre-line rounded-[var(--doxa-radius-md)] bg-[var(--doxa-surface-muted)] p-3 text-sm text-[var(--doxa-text-secondary)]">{i.notes}</p>
                  )}
                  <div className="mt-4">
                    <InterviewActions interview={i} />
                  </div>
                </div>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
