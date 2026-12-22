import { Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { decisionsApi } from '@/features/manager/api/decisionsApi';
import { Card } from '@/components/ui/Card';

/** HR works on decisions from the application page (synthesis + history). */
export function HrDecisionRedirect() {
  const { decisionId } = useParams<{ decisionId: string }>();
  const { data, isError } = useQuery({
    queryKey: ['decision', decisionId],
    queryFn: () => decisionsApi.getDecision(decisionId!),
    enabled: Boolean(decisionId),
  });
  if (data) return <Navigate to={`/applications/${data.application_id}`} replace />;
  return (
    <div className="mx-auto max-w-5xl">
      <Card>
        <p className={`text-sm ${isError ? 'text-[var(--doxa-error)]' : 'text-[var(--doxa-text-secondary)]'}`}>
          {isError ? 'Decision not found.' : 'Opening decision...'}
        </p>
      </Card>
    </div>
  );
}
