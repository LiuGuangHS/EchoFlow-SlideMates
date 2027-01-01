import { useCallback, useEffect, useState, type SetStateAction } from 'react';
import { persistedMarkdown } from '@/utils/markdownImages';
import { useTranslation } from 'react-i18next';
import { buildReportPrompt, emptyReport, type ReportFields } from '@/components/shared/ReportForm';

export const creationModes = ['idea', 'outline', 'description', 'ppt_renovation'] as const;
export type CreationMode = typeof creationModes[number];

interface Draft {
  mode: CreationMode;
  freeText: string;
  reportMode: boolean;
  fields: ReportFields;
  editedReport: string | null;
}

const draftKey = 'home-creation-draft';

function readDraft(): Draft {
  const initial: Draft = {
    mode: 'idea', freeText: '', reportMode: false, fields: emptyReport, editedReport: null,
  };
  try {
    const stored = sessionStorage.getItem(draftKey);
    if (!stored) {
      const mode = sessionStorage.getItem('home-draft-tab') as CreationMode;
      return {
        ...initial,
        mode: creationModes.includes(mode) ? mode : initial.mode,
        freeText: sessionStorage.getItem('home-draft-content') || '',
      };
    }
    const draft = JSON.parse(stored);
    if (creationModes.includes(draft.mode)
      && typeof draft.freeText === 'string'
      && typeof draft.reportMode === 'boolean'
      && (draft.editedReport === null || typeof draft.editedReport === 'string')
      && Object.keys(emptyReport).every(key => typeof draft.fields?.[key] === 'string')) {
      return draft;
    }
  } catch {
    // The in-memory editor also works when session storage is unavailable.
  }
  return initial;
}

function persistDraft(draft?: Draft) {
  try {
    if (draft) {
      sessionStorage.setItem(draftKey, JSON.stringify({
        ...draft, freeText: persistedMarkdown(draft.freeText),
        editedReport: draft.editedReport && persistedMarkdown(draft.editedReport),
      }));
    } else {
      sessionStorage.removeItem(draftKey);
    }
    sessionStorage.removeItem('home-draft-tab');
    sessionStorage.removeItem('home-draft-content');
  } catch {
    // Quota errors must not interrupt typing or project creation.
  }
}

export function useCreationDraft() {
  const { i18n } = useTranslation();
  const zh = i18n.language?.startsWith('zh');
  const [draft, setDraft] = useState(readDraft);
  const structured = draft.mode === 'idea' && draft.reportMode;
  const content = structured ? draft.editedReport ?? buildReportPrompt(draft.fields, zh) : draft.freeText;

  useEffect(() => persistDraft(draft), [draft]);

  const update = (patch: Partial<Draft>) => setDraft(prev => ({ ...prev, ...patch }));
  const setContent = useCallback((value: SetStateAction<string>) => {
    setDraft(prev => {
      const current = structured ? prev.editedReport ?? buildReportPrompt(prev.fields, zh) : prev.freeText;
      const text = typeof value === 'function' ? value(current) : value;
      return structured ? { ...prev, editedReport: text } : { ...prev, freeText: text };
    });
  }, [structured, zh]);

  return { ...draft, content, setContent, structured, update, clear: () => persistDraft(), zh };
}
