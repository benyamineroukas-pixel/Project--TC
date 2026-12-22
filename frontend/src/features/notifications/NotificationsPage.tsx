import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/features/notifications/notificationsApi';
import type { NotificationRead } from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPills, formatDate } from '@/components/ui/Form';

/** Where a notification leads, based on related_entity_type (see API.md « Événements émis »). */
function targetOf(n: NotificationRead): string | null {
  if (!n.related_entity_id) return null;
  switch (n.related_entity_type) {
    case 'recruitment_request':
      return `/requests/${n.related_entity_id}`;
    case 'job_posting':
      return `/postings/${n.related_entity_id}`;
    case 'application':
      return `/applications/${n.related_entity_id}`;
    case 'decision':
      return `/decisions/${n.related_entity_id}`;
    case 'interview':
      return '/interviews';
    default:
      return null;
  }
}

type Filter = 'unread' | 'all';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('unread');

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'list', filter],
    queryFn: () => notificationsApi.list(filter === 'unread'),
  });
  const items = data?.items ?? [];

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const readMutation = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh });
  const readAllMutation = useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh });

  const open = (n: NotificationRead) => {
    if (!n.read_at) readMutation.mutate(n.id);
    const target = targetOf(n);
    if (target) navigate(target);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Notifications"
        subtitle="Workflow events that concern you."
        actions={
          <Button variant="outline" disabled={readAllMutation.isPending} onClick={() => readAllMutation.mutate()}>
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        }
      />
      <FilterPills<Filter>
        options={[
          { label: 'Unread', value: 'unread' },
          { label: 'All', value: 'all' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading notifications...</p>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState title={filter === 'unread' ? "You're all caught up" : 'No notifications'} description="New workflow events will appear here." />
      ) : (
        <Card className="divide-y divide-[var(--doxa-border-subtle)] p-0">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => open(n)}
              className="flex w-full cursor-pointer items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-[var(--doxa-surface-muted)]"
            >
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-[var(--doxa-lime-active)]'}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className={`truncate text-sm ${n.read_at ? 'font-medium text-[var(--doxa-text-secondary)]' : 'font-semibold text-[var(--doxa-text-primary)]'}`}>
                    {n.title}
                  </p>
                  <span className="shrink-0 text-[11px] text-[var(--doxa-text-muted)]">{formatDate(n.created_at, true)}</span>
                </div>
                <p className="mt-0.5 text-sm text-[var(--doxa-text-secondary)]">{n.message}</p>
              </div>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
