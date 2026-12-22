import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { hrApi } from '@/features/hr/api/hrApi';
import { ApiError } from '@/lib/api/client';
import type { StructureRead } from '@/types/domain';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert, Field, TableShell, formatDate, inputClass } from '@/components/ui/Form';

const EMPTY = { name: '', description: '', parent_structure_id: '' };

export function StructuresPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<StructureRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ['hr', 'structures'], queryFn: () => hrApi.listStructures() });
  const structures = data?.items ?? [];
  const nameOf = (id: string | null) => structures.find((s) => s.id === id)?.name ?? '—';

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        parent_structure_id: form.parent_structure_id || null,
      };
      return editing ? hrApi.updateStructure(editing.id, payload) : hrApi.createStructure(payload);
    },
    onSuccess: (s) => {
      setError(null);
      setSuccess(editing ? `Structure “${s.name}” updated.` : `Structure “${s.name}” created.`);
      setForm(EMPTY);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['hr', 'structures'] });
    },
    onError: (err) => {
      setSuccess(null);
      setError(err instanceof ApiError ? err.message : 'Save failed.');
    },
  });

  const startEdit = (s: StructureRead) => {
    setEditing(s);
    setForm({ name: s.name, description: s.description ?? '', parent_structure_id: s.parent_structure_id ?? '' });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {isLoading ? (
          <Card>
            <p className="text-sm text-[var(--doxa-text-secondary)]">Loading structures...</p>
          </Card>
        ) : (
          <TableShell head={['Name', 'Parent', 'Description', 'Created', '']}>
            {structures.map((s) => (
              <tr key={s.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
                <td className="px-5 py-4 font-semibold text-[var(--doxa-text-primary)]">{s.name}</td>
                <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{nameOf(s.parent_structure_id)}</td>
                <td className="max-w-xs truncate px-5 py-4 text-[var(--doxa-text-secondary)]">{s.description ?? '—'}</td>
                <td className="px-5 py-4 text-xs text-[var(--doxa-text-muted)]">{formatDate(s.created_at)}</td>
                <td className="px-5 py-4 text-right">
                  <Button size="sm" variant="ghost" onClick={() => startEdit(s)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Card className="h-fit space-y-4">
        <h2 className="text-base font-bold text-[var(--doxa-text-primary)]">
          {editing ? `Edit “${editing.name}”` : 'New structure'}
        </h2>
        {success && <Alert tone="success">{success}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        <form onSubmit={submit} className="space-y-4">
          <Field label="Name" required>
            <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Parent structure">
            <select className={inputClass} value={form.parent_structure_id} onChange={(e) => setForm({ ...form, parent_structure_id: e.target.value })}>
              <option value="">None (top level)</option>
              {structures
                .filter((s) => s.id !== editing?.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
            </select>
          </Field>
          <Field label="Description">
            <input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={saveMutation.isPending}>
              {editing ? 'Save changes' : (<><Plus className="h-4 w-4" />Create</>)}
            </Button>
            {editing && (
              <Button variant="ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
