import { useEffect, useRef, useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { getSettings, updateSettings } from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import type { Settings } from '@/types';

type DescriptionSettings = Pick<Settings, 'description_generation_mode' | 'description_extra_fields' | 'image_prompt_extra_fields'>;
const labels = { zh: { failed: '描述设置保存失败' }, en: { failed: 'Could not save description settings' } };
export const defaultFields = ['配图与素材', '版式与重点', '演讲者备注'];
const fieldsKey = 'banana-available-extra-fields';

function readFields(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(fieldsKey) || 'null');
    if (Array.isArray(stored)) return stored.filter(value => typeof value === 'string' && value.trim());
  } catch {
    // An earlier build may have saved invalid JSON.
  }
  return defaultFields;
}

export function useDescriptionSettings() {
  const { show } = useToast();
  const t = useT(labels);
  const [mode, setMode] = useState<DescriptionSettings['description_generation_mode']>('streaming');
  const [detail, setDetail] = useState(() => sessionStorage.getItem('banana-detail-level') || 'default');
  const [active, setActive] = useState(defaultFields);
  const [imageFields, setImageFields] = useState(defaultFields.slice(0, 2));
  const [pool, setPool] = useState(readFields);
  const pending = useRef<Partial<DescriptionSettings>>({});
  const saving = useRef(Promise.resolve(true));
  const changed = useRef(false);

  function save() {
    saving.current = saving.current.then(async () => {
      const updates = pending.current;
      if (!Object.keys(updates).length) return true;
      pending.current = {};
      try {
        const { data } = await updateSettings(updates);
        if (data) sessionStorage.setItem('banana-settings', JSON.stringify(data));
        return true;
      } catch {
        pending.current = { ...updates, ...pending.current };
        show({ message: t('failed'), type: 'error' });
        return false;
      }
    });
    return saving.current;
  }

  const schedule = useDebouncedCallback(save, 800, { flushOnExit: true });

  function update(patch: Partial<DescriptionSettings>) {
    changed.current = true;
    Object.assign(pending.current, patch);
    schedule();
  }

  useEffect(() => {
    let cancelled = false;
    getSettings().then(({ data }) => {
      if (!data || cancelled || changed.current) return;
      const fields = data.description_extra_fields || defaultFields;
      setMode(data.description_generation_mode || 'streaming');
      setActive(fields);
      setPool(previous => [...new Set([...previous, ...fields])]);
      if (data.image_prompt_extra_fields) setImageFields(data.image_prompt_extra_fields);
      sessionStorage.setItem('banana-settings', JSON.stringify(data));
    }).catch(() => { /* Local preferences are usable offline. */ });
    return () => { cancelled = true; };
  }, []);

  function changeFields(nextPool: string[], selected: string[]) {
    const fields = nextPool.filter(name => selected.includes(name));
    // The API requires at least one field. Keep the restored defaults visible in the picker too.
    const next = fields.length ? fields : defaultFields;
    const available = [...new Set([...nextPool, ...next])];
    setPool(available);
    localStorage.setItem(fieldsKey, JSON.stringify(available));
    setActive(next);
    update({ description_extra_fields: next });
  }

  return {
    mode, detail, active, imageFields, pool, changeFields,
    flush() {
      schedule.cancel();
      return save();
    },
    changeMode(value: DescriptionSettings['description_generation_mode']) {
      setMode(value);
      update({ description_generation_mode: value });
    },
    changeDetail(value: string) {
      setDetail(value);
      sessionStorage.setItem('banana-detail-level', value);
    },
    toggleImage(name: string) {
      const next = imageFields.includes(name) ? imageFields.filter(field => field !== name) : [...imageFields, name];
      setImageFields(next);
      update({ image_prompt_extra_fields: next });
    },
  };
}
