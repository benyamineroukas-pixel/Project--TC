import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { postingsApi } from '@/features/manager/api/postingsApi';
import { hrApi } from './hrApi';

/** id → "First Last" for every account (HR can list all users). */
export function useUserNames() {
  const query = useQuery({
    queryKey: ['hr', 'users', 'all'],
    queryFn: () => hrApi.listUsers({}),
    staleTime: 60_000,
  });
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const u of query.data?.items ?? []) map.set(u.id, `${u.first_name} ${u.last_name}`);
    return (id: string | null | undefined) => (id ? (map.get(id) ?? '—') : '—');
  }, [query.data]);
}

export function useStructureNames() {
  const query = useQuery({
    queryKey: ['hr', 'structures'],
    queryFn: () => hrApi.listStructures(),
    staleTime: 60_000,
  });
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const s of query.data?.items ?? []) map.set(s.id, s.name);
    return (id: string | null | undefined) => (id ? (map.get(id) ?? '—') : '—');
  }, [query.data]);
}

export function usePostingTitles() {
  const query = useQuery({
    queryKey: ['postings', { page: 1, size: 100 }],
    queryFn: () => postingsApi.listPostings({ page: 1, size: 100 }),
    staleTime: 60_000,
  });
  return useMemo(() => {
    const map = new Map<string, string>();
    for (const p of query.data?.items ?? []) map.set(p.id, p.title);
    return (id: string | null | undefined) => (id ? (map.get(id) ?? '—') : '—');
  }, [query.data]);
}
