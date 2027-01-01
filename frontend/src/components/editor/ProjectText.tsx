import { useRef, useState, type SetStateAction } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { updateProject } from '@/api/endpoints';
import { MarkdownTextarea } from '@/components/shared/MarkdownTextarea';
import { useMarkdownAttachments } from '@/components/shared/useMarkdownAttachments';
import PresetCapsules from '@/components/shared/PresetCapsules';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { persistedMarkdown } from '@/utils/markdownImages';
import { useProjectStore } from '@/store/useProjectStore';

const copy = {
  zh: { failed: '保存失败，请重试' },
  en: { failed: 'Unable to save. Please try again.' },
};

type TextField = 'outline_text' | 'description_text' | 'idea_prompt' | 'outline_requirements' | 'description_requirements';

// Each editor is keyed by project, so unmounting flushes the previous project's draft.
export function useProjectText(projectId: string, field: TextField, initialValue: string) {
  const { show } = useToast();
  const t = useT(copy);
  const [value, setValue] = useState(initialValue);
  const latest = useRef(initialValue);
  const saved = useRef(initialValue);
  const queue = useRef(Promise.resolve(true));

  function save() {
    queue.current = queue.current.then(async () => {
      const text = persistedMarkdown(latest.current);
      if (text === saved.current) return true;
      try {
        await updateProject(projectId, { [field]: text });
        saved.current = text;
        const { currentProject, setCurrentProject } = useProjectStore.getState();
        if (currentProject?.id === projectId) setCurrentProject({ ...currentProject, [field]: text });
        return true;
      } catch {
        show({ message: t('failed'), type: 'error' });
        return false;
      }
    });
    return queue.current;
  }

  const schedule = useDebouncedCallback(save, 1000, { flushOnExit: true });

  function change(next: SetStateAction<string>) {
    latest.current = typeof next === 'function' ? next(latest.current) : next;
    setValue(latest.current);
    schedule();
  }

  function flush() {
    schedule.cancel();
    return save();
  }

  return { value, change, flush, projectId };
}

interface ProjectTextProps {
  field: ReturnType<typeof useProjectText>;
  placeholder: string;
  preset?: 'outline' | 'description';
}

export function ProjectText({ field, placeholder, preset }: ProjectTextProps) {
  const { projectId, value, change, flush } = field;
  const { editorProps, picker } = useMarkdownAttachments({ projectId, setContent: change });

  return (
    <div className="space-y-3">
      <div data-testid={preset && (preset === 'outline' ? 'outline' : 'desc') + '-requirements-textarea'}>
        <MarkdownTextarea
          {...editorProps}
          value={value}
          onChange={change}
          onBlur={flush}
          placeholder={placeholder}
          rows={preset ? 3 : 6}
          showImagePreview={!preset}
          className="text-sm [&_[contenteditable]]:max-h-[38vh]"
        />
      </div>
      {preset && (
        <PresetCapsules
          type={preset}
          onAppend={text => change(previous => previous ? previous + '\n' + text : text)}
        />
      )}
      {picker}
    </div>
  );
}
