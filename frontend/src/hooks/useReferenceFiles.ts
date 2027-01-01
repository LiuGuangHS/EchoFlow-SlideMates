import useSWR, { type SWRConfiguration } from 'swr';
import { listProjectReferenceFiles, triggerFileParse, type ReferenceFile } from '@/api/endpoints';

export function useReferenceFiles(projectId?: string | null, options?: SWRConfiguration<ReferenceFile[]>) {
  return useSWR(
    projectId ? ['reference-files', projectId] : null,
    async ([, id]) => (await listProjectReferenceFiles(id)).data?.files ?? [],
    { revalidateOnFocus: false, ...options },
  );
}

export function isParsing(file: ReferenceFile) {
  return file.parse_status === 'pending' || file.parse_status === 'parsing';
}

export async function startFileParse(file: ReferenceFile): Promise<ReferenceFile> {
  const { data } = await triggerFileParse(file.id);
  return data?.file ?? { ...file, parse_status: 'parsing' };
}
