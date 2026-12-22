import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { hrApi } from '@/features/hr/api/hrApi';
import { useUserNames } from '@/features/hr/api/lookups';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field, TableShell, formatDate, inputClass } from '@/components/ui/Form';

const ENTITY_TYPES = [
  '',
  'user',
  'structure',
  'recruitment_request',
  'job_posting',
  'candidate',
  'document',
  'application',
  'interview',
  'evaluation',
  'decision',
  'employee',
];
const PAGE_SIZE = 25;

export function AuditLogPage() {
  const userName = useUserNames();
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'audit', { entityType, action, page }],
    queryFn: () =>
      hrApi.listAuditLogs({ entity_type: entityType, action: action.trim(), page, size: PAGE_SIZE }),
  });
  const logs = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Entity type">
          <select className={inputClass} value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>{t || 'All entities'}</option>
            ))}
          </select>
        </Field>
        <Field label="Action" hint="Exact action name, e.g. recruitment_request.review">
          <input className={inputClass} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
        </Field>
      </div>

      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading audit log...</p>
        </Card>
      ) : (
        <>
          <TableShell head={['When', 'User', 'Action', 'Entity', 'Details']}>
            {logs.map((log) => (
              <tr key={log.id} className="align-top hover:bg-[var(--doxa-surface-muted)]/60">
                <td className="whitespace-nowrap px-5 py-3 text-xs text-[var(--doxa-text-muted)]">{formatDate(log.created_at, true)}</td>
                <td className="px-5 py-3 text-[var(--doxa-text-secondary)]">{log.user_id ? userName(log.user_id) : 'System'}</td>
                <td className="px-5 py-3">
                  <Badge tone="neutral">{log.action}</Badge>
                </td>
                <td className="px-5 py-3 text-xs text-[var(--doxa-text-secondary)]">
                  {log.entity_type}
                  {log.entity_id && <span className="block font-mono text-[10px] text-[var(--doxa-text-muted)]">{log.entity_id.slice(0, 8)}…</span>}
                </td>
                <td className="max-w-sm px-5 py-3">
                  {log.details ? (
                    <code className="block truncate font-mono text-[11px] text-[var(--doxa-text-secondary)]" title={JSON.stringify(log.details)}>
                      {JSON.stringify(log.details)}
                    </code>
                  ) : (
                    <span className="text-[var(--doxa-text-muted)]">—</span>
                  )}
                </td>
              </tr>
            ))}
          </TableShell>
          <div className="flex items-center justify-between text-xs text-[var(--doxa-text-secondary)]">
            <span>{data?.total ?? 0} entries</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span>Page {page} / {totalPages}</span>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
