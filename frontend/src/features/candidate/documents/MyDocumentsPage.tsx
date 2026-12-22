import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, FileText } from 'lucide-react';
import { DOCUMENT_LABELS, candidateApi, useCandidateData } from '@/features/candidate/api/candidateApi';
import { recruiterApi } from '@/features/recruiter/api/recruiterApi';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert, TableShell, formatDate } from '@/components/ui/Form';

function formatSize(bytes: number | null): string {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** My documents (CV, cover letters, diplomas). Uploads are done by the recruiter (backend RecruiterOrHR). */
export function MyDocumentsPage() {
  const documentsQuery = useQuery({ queryKey: ['candidate', 'documents'], queryFn: candidateApi.listDocuments });
  const { applications } = useCandidateData();
  // Same authenticated blob download as the other workspaces; surfaces backend errors such as FILE_MISSING.
  const download = useMutation({ mutationFn: recruiterApi.downloadDocument });

  const documents = documentsQuery.data?.items ?? [];
  const selectedCvs = new Set(applications.map((a) => a.cv_id).filter(Boolean));

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Documents" subtitle="The documents attached to your candidate file." />
      <Alert tone="info">
        To add or replace a document (new CV, diploma...), send it to the recruiter in charge of your application.
      </Alert>
      {documentsQuery.isError && <Alert tone="error">{(documentsQuery.error as Error).message}</Alert>}
      {download.isError && <Alert tone="error">{(download.error as Error).message}</Alert>}

      {documentsQuery.isLoading ? (
        <Card>
          <p className="text-sm text-[var(--doxa-text-secondary)]">Loading your documents...</p>
        </Card>
      ) : documents.length === 0 ? (
        <EmptyState title="No document" description="No document is attached to your file yet." />
      ) : (
        <TableShell head={['Document', 'Type', 'Size', 'Added', '']}>
          {documents.map((d) => (
            <tr key={d.id} className="hover:bg-[var(--doxa-surface-muted)]/60">
              <td className="px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--doxa-text-muted)]" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--doxa-text-primary)]">{d.file_name}</p>
                    {selectedCvs.has(d.id) && <p className="text-xs text-[var(--doxa-focus-green)]">Used for an application</p>}
                  </div>
                </div>
              </td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{DOCUMENT_LABELS[d.document_type] ?? d.document_type}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{formatSize(d.file_size)}</td>
              <td className="px-5 py-4 text-[var(--doxa-text-secondary)]">{formatDate(d.created_at)}</td>
              <td className="px-5 py-4 text-right">
                <button
                  type="button"
                  onClick={() => download.mutate(d)}
                  disabled={download.isPending}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--doxa-focus-green)] hover:underline disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}
