import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { hrApi } from '@/features/hr/api/hrApi';
import { ApiError } from '@/lib/api/client';
import type { EmployeeRead } from '@/types/domain';
import type { EmploymentStatus } from '@/types/enums';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, FilterPills, TableShell, formatDate, inputClass } from '@/components/ui/Form';

const STATUS_LABELS: Record<EmploymentStatus, string> = {
  ACTIVE: 'Active',
  ON_PROBATION: 'On probation',
  TERMINATED: 'Terminated',
};

interface Draft {
  department: string;
  job_title: string;
  hire_date: string;
  employment_status: EmploymentStatus;
}

export function EmployeesPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<EmploymentStatus | ''>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'employees', status],
    queryFn: () => hrApi.listEmployees({ employment_status: status }),
  });
  const employees = data?.items ?? [];

  const saveMutation = useMutation({
    mutationFn: () =>
      hrApi.updateEmployee(editingId!, {
        department: draft!.department.trim() || null,
        job_title: draft!.job_title.trim() || null,
        hire_date: draft!.hire_date || null,
        employment_status: draft!.employment_status,
      }),
    onSuccess: () => {
      setError(null);
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['hr', 'employees'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Save failed.'),
  });

  const startEdit = (e: EmployeeRead) => {
    setEditingId(e.id);
    setDraft({
      department: e.department ?? '',
      job_title: e.job_title ?? '',
      hire_date: e.hire_date ?? '',
      employment_status: e.employment_status,
    });
  };

  return (
    <div className="space-y-5">
      {error && <Alert tone="error">{error}</Alert>}
      <FilterPills<EmploymentStatus | ''>
        options={[
          { label: 'All', value: '' },
          { label: 'Active', value: 'ACTIVE' },
          { label: 'On probation', value: 'ON_PROBATION' },
          { label: 'Terminated', value: 'TERMINATED' },
        ]}
        value={status}
        onChange={setStatus}
      />
      {isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading employees...</p>
        </Card>
      ) : employees.length === 0 ? (
        <EmptyState
          title="No employees"
          description="An employee profile is created automatically when the manager approves a HIRE decision."
        />
      ) : (
        <TableShell head={['Number', 'Job title', 'Department', 'Hire date', 'Status', '']}>
          {employees.map((e) =>
            editingId === e.id && draft ? (
              <tr key={e.id} className="bg-[var(--doxa-surface-muted)]/60">
                <td className="px-5 py-3 font-semibold text-[var(--doxa-text-primary)]">{e.employee_number}</td>
                <td className="px-3 py-3">
                  <input className={`${inputClass} h-8`} value={draft.job_title} onChange={(ev) => setDraft({ ...draft, job_title: ev.target.value })} />
                </td>
                <td className="px-3 py-3">
                  <input className={`${inputClass} h-8`} value={draft.department} onChange={(ev) => setDraft({ ...draft, department: ev.target.value })} />
                </td>
                <td className="px-3 py-3">
                  <input type="date" className={`${inputClass} h-8`} value={draft.hire_date} onChange={(ev) => setDraft({ ...draft, hire_date: ev.target.value })} />
                </td>
                <td className="px-3 py-3">
                  <select className={`${inputClass} h-8`} value={draft.employment_status} onChange={(ev) => setDraft({ ...draft, employment_status: ev.target.value as EmploymentStatus })}>
                    {(Object.keys(STATUS_LABELS) as EmploymentStatus[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>Save</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={e.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
                <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{e.employee_number}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{e.job_title ?? '—'}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{e.department ?? '—'}</td>
                <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(e.hire_date)}</td>
                <td className="px-5 py-4">
                  <Badge tone={e.employment_status === 'ACTIVE' ? 'green' : e.employment_status === 'ON_PROBATION' ? 'amber' : 'neutral'}>
                    {STATUS_LABELS[e.employment_status] ?? e.employment_status}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <Button size="sm" variant="ghost" onClick={() => startEdit(e)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </td>
              </tr>
            ),
          )}
        </TableShell>
      )}
    </div>
  );
}
