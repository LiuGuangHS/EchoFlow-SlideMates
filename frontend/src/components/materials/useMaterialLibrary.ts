import { useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { isAxiosError } from 'axios';
import { useToast, type ToastHandler } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { deleteMaterial, listMaterials, uploadMaterial } from '@/api/endpoints';
import type { Material } from '@/types';

const labels = {
  zh: {
    loadError: '加载素材失败', badFormat: '不支持的图片格式', uploaded: '素材上传成功', uploadError: '上传素材失败',
    deleted: '素材已删除', deleteError: '删除素材失败',
  },
  en: {
    loadError: 'Failed to load materials', badFormat: 'Unsupported image format', uploaded: 'Material uploaded', uploadError: 'Failed to upload material',
    deleted: 'Material deleted', deleteError: 'Failed to delete material',
  },
};

const formats = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/bmp', 'image/svg+xml'];
const options = { revalidateOnFocus: false, shouldRetryOnError: false };

async function fetchItems([, filter]: [string, string]) {
  const { data } = await listMaterials(filter);
  if (!data?.materials) throw new Error('Missing material list');
  return data.materials;
}

export function useMaterialLibrary(filter: string | null, notify?: ToastHandler) {
  const { show: toast } = useToast();
  const show = notify ?? toast;
  const t = useT(labels);
  const { mutate } = useSWRConfig();
  const { data: items = [], isLoading, isValidating, error, mutate: reload } =
    useSWR(filter ? ['materials', filter] : null, fetchItems, {
      ...options,
      onError: () => notify?.({ message: t('loadError'), type: 'error' }),
    });
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  function refreshLibrary() {
    return mutate(key => Array.isArray(key) && key[0] === 'materials');
  }

  async function upload(file: File) {
    if (!formats.includes(file.type)) {
      show({ message: t('badFormat'), type: 'error' });
      return;
    }
    setUploading(true);
    try {
      const projectId = filter === 'all' || filter === 'none' ? null : filter;
      await uploadMaterial(file, projectId, true);
      await refreshLibrary();
      show({ message: t('uploaded'), type: 'success' });
    } catch (error) {
      const message = isAxiosError(error) && error.response?.data?.error?.message;
      show({ message: message || t('uploadError'), type: 'error' });
    } finally {
      setUploading(false);
    }
  }

  async function remove(item: Material) {
    if (!item.id || deleting.has(item.id)) return false;
    setDeleting(previous => new Set(previous).add(item.id));
    try {
      await deleteMaterial(item.id);
      await mutate(
        key => Array.isArray(key) && key[0] === 'materials',
        (cached?: Material[]) => cached?.filter(material => material.id !== item.id),
        { revalidate: true }
      );
      show({ message: t('deleted'), type: 'success' });
      return true;
    } catch (error) {
      const message = isAxiosError(error) && error.response?.data?.error?.message;
      show({ message: message || t('deleteError'), type: 'error' });
      return false;
    } finally {
      setDeleting(previous => {
        const next = new Set(previous);
        next.delete(item.id);
        return next;
      });
    }
  }

  return { items, isLoading, isValidating, error, reload, upload, uploading, remove, deleting };
}
