import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { Crop, Eraser, Maximize2, Minimize2, Sparkles, Wand2 } from 'lucide-react';
import {
  processMaterialImage, type Material, type MaterialProcessOperation, type MaterialSelectionRect,
} from '@/api/endpoints';
import { MaterialCanvas, type Stage } from '@/components/materials/MaterialCanvas';
import { MaterialReferences } from '@/components/materials/MaterialInputs';
import { MaterialRunList } from '@/components/materials/MaterialRunList';
import { materialGeneratorI18n } from '@/components/materials/materialGeneratorI18n';
import { useMaterialRuns } from '@/hooks/useMaterialRuns';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { cn } from '@/utils';
import { AspectRatioOptions } from './AspectRatioPicker';
import { Button } from './Button';
import { MaterialSelector, materialUrlToFile } from './MaterialSelector';
import { Modal } from './Modal';
import { Textarea } from './Textarea';
import { useToast } from './Toast';

interface MaterialGeneratorModalProps {
  projectId?: string | null;
  isOpen?: boolean;
  onClose?: () => void;
  embedded?: boolean;
}

const tools = {
  generate: { icon: Sparkles, name: 'toolGenerate', placeholder: 'promptPlaceholderGenerate' },
  edit_full: { icon: Wand2, name: 'toolEditFull', placeholder: 'promptPlaceholderEdit' },
  region_edit: { icon: Crop, name: 'toolRegionEdit', placeholder: 'promptPlaceholderRegion' },
  erase_region: { icon: Eraser, name: 'toolEraseRegion', placeholder: 'promptPlaceholderErase' },
} as const;

function ToolPicker({ mode, onChange }: { mode: MaterialProcessOperation; onChange: (mode: MaterialProcessOperation) => void }) {
  const t = useT(materialGeneratorI18n);
  return (
    <div role="group" aria-label={t('material.toolModeLabel')} className="grid grid-cols-2 gap-1 rounded-xl bg-background-tertiary p-1">
      {(Object.keys(tools) as MaterialProcessOperation[]).map(value => {
        const { icon: Icon, name } = tools[value];
        return (
          <button
            type="button"
            key={value}
            aria-pressed={value === mode}
            title={t('material.' + name + 'Desc')}
            onClick={() => onChange(value)}
            className={cn('control h-10 gap-1.5 px-1 text-[13px]', value === mode && 'bg-background-secondary text-action shadow-sm')}
          >
            <Icon size={16} />{t('material.' + name)}
          </button>
        );
      })}
    </div>
  );
}

type ApplyMode = 'overlay_selection' | 'replace_full';
const applyModes = { overlay_selection: 'applyOverlay', replace_full: 'applyReplaceFull' } as const;

function RegionOptions({ value, onChange }: { value: ApplyMode; onChange: (value: ApplyMode) => void }) {
  const t = useT(materialGeneratorI18n);
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-sm font-medium text-foreground-secondary">{t('material.applyModeLabel')}</legend>
      {(Object.keys(applyModes) as ApplyMode[]).map(mode => (
        <button
          type="button" key={mode}
          onClick={() => onChange(mode)}
          aria-pressed={value === mode}
          className={cn('control h-9 w-full justify-start border px-3 text-[13px]',
            value === mode ? 'border-banana-500 bg-action-tint text-action' : 'border-border')}
        >
          {t('material.' + applyModes[mode])}
        </button>
      ))}
    </fieldset>
  );
}

export function MaterialGeneratorModal(props: MaterialGeneratorModalProps) {
  return <MaterialToolbox key={props.projectId} {...props} />;
}

function MaterialToolbox({
  projectId, isOpen = true, onClose, embedded = false,
}: MaterialGeneratorModalProps) {
  const t = useT(materialGeneratorI18n);
  const { show } = useToast();
  const projectRatio = useProjectStore(({ currentProject }) =>
    (projectId && currentProject?.id === projectId && currentProject.image_aspect_ratio) || '16:9'
  );
  const { runs, addRun, resume } = useMaterialRuns(projectId || 'global');
  const [mode, setMode] = useState<MaterialProcessOperation>('generate');
  const [stage, setStage] = useState<Stage>('result');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState(projectRatio);
  const [applyMode, setApplyMode] = useState<ApplyMode>('overlay_selection');
  const [sourceImage, setSourceImage] = useState<File | null>(null);
  const [refImage, setRefImage] = useState<File | null>(null);
  const [extraImages, setExtraImages] = useState<File[]>([]);
  const [selection, setSelection] = useState<MaterialSelectionRect | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [picker, setPicker] = useState<'source' | 'references' | null>(null);
  // Undefined follows the latest task, null is an explicitly cleared preview.
  const [selectedId, setSelectedId] = useState<string | null>();
  const activeRun = selectedId === undefined ? runs[runs.length - 1] : runs.find(run => run.taskId === selectedId);
  const regional = mode === 'region_edit' || mode === 'erase_region';

  useEffect(() => {
    if (isOpen) {
      setAspectRatio(projectRatio);
      setApplyMode('overlay_selection');
    } else {
      setFullscreen(false);
      setPicker(null);
    }
  }, [isOpen, projectId, projectRatio]);

  function chooseTool(next: MaterialProcessOperation) {
    setMode(next);
    setStage(next === 'generate' ? 'result' : 'source');
  }

  function chooseSource(file: File) {
    setSourceImage(file);
    setSelection(null);
    if (mode === 'generate') setMode('edit_full');
    setStage('source');
  }

  async function selectMaterials(materials: Material[]) {
    try {
      const files = await Promise.all(materials.map(material => materialUrlToFile(material)));
      if (!files.length) return;
      if (picker === 'source') {
        chooseSource(files[0]);
        show({ message: t('material.messages.sourceLoaded'), type: 'success' });
      } else {
        if (!refImage) setRefImage(files[0]);
        const extra = refImage ? files : files.slice(1);
        setExtraImages(previous => [...previous, ...extra]);
        show({ message: t('material.messages.materialAdded', { count: files.length }), type: 'success' });
      }
    } catch {
      show({ message: t('material.messages.loadMaterialFailed'), type: 'error' });
    }
  }

  async function promote(url: string) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Missing result');
      const blob = await response.blob();
      const ext = blob.type.split('/')[1] || 'png';
      chooseSource(new File([blob], 'material-result.' + ext, { type: blob.type || 'image/png' }));
      setMode('edit_full');
      show({ message: t('material.messages.resultPromoted'), type: 'success' });
    } catch {
      show({ message: t('material.messages.loadMaterialFailed'), type: 'error' });
    }
  }

  function showRun(taskId: string | null) {
    setSelectedId(taskId);
    setStage('result');
  }

  async function generate() {
    if (submittingRef.current || (mode !== 'erase_region' && !prompt.trim())) return;
    if (mode !== 'generate' && !sourceImage) {
      setStage('source');
      show({ message: t('material.messages.chooseSource'), type: 'error' });
      return;
    }
    if (regional && (!selection || selection.width < 3 || selection.height < 3)) {
      setStage('source');
      show({ message: t('material.messages.chooseSelection'), type: 'error' });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const response = await processMaterialImage(projectId || 'none', {
        operation: mode, prompt: prompt.trim(), refImage, extraImages,
        aspectRatio: mode === 'generate' ? aspectRatio : undefined,
        sourceImage: mode === 'generate' ? null : sourceImage,
        selection: regional ? selection : null,
        applyMode: mode === 'region_edit' ? applyMode : undefined,
      });
      const taskId = response.data?.task_id;
      if (taskId) {
        addRun({ taskId, prompt: prompt.trim(), status: 'pending' });
        showRun(taskId);
      } else {
        show({ message: t('material.messages.noTaskId'), type: 'error' });
      }
    } catch (error) {
      const message = isAxiosError(error) && error.response?.data?.error?.message;
      show({ message: message || t('material.messages.generateFailed'), type: 'error' });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const content = (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(340px,370px)_minmax(0,1fr)] lg:gap-5">
      <div className={cn('flex min-w-0 flex-col gap-4', embedded && 'studio-panel p-4 sm:p-5')}>
        <ToolPicker mode={mode} onChange={chooseTool} />
        <Textarea
          value={prompt}
          label={t('material.promptLabel')}
          placeholder={t('material.' + tools[mode].placeholder)}
          onChange={event => setPrompt(event.target.value)}
          className="min-h-[112px]"
        />
        {mode === 'generate' && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-foreground-secondary">{t('material.aspectRatioLabel')}</legend>
            <AspectRatioOptions value={aspectRatio} onChange={setAspectRatio} />
          </fieldset>
        )}
        {mode === 'region_edit' && <RegionOptions value={applyMode} onChange={setApplyMode} />}
        <MaterialReferences
          primary={refImage}
          extras={extraImages}
          onPrimaryChange={setRefImage}
          onExtrasChange={setExtraImages}
          onLibrary={() => setPicker('references')}
        />
        <Button
          className="mt-auto h-11 w-full"
          onClick={generate}
          loading={submitting}
          disabled={mode !== 'erase_region' && !prompt.trim()}
          icon={<Sparkles size={17} />}
        >
          {t('material.runTool')}
        </Button>
      </div>
      <section className="studio-panel flex min-w-0 flex-col overflow-hidden">
        <MaterialCanvas
          stage={stage} onStage={setStage}
          source={sourceImage} onSource={chooseSource} onLibrary={() => setPicker('source')}
          allowSelection={regional} selection={selection} onSelection={setSelection}
          run={activeRun} onClear={() => showRun(null)} onPromote={promote} ratio={aspectRatio}
        />
        <MaterialRunList runs={runs} activeId={activeRun?.taskId} onSelect={showRun} onResume={resume} />
        <p className="border-t border-border px-4 py-3 text-center text-xs text-foreground-tertiary">
          {t('material.saveToLibraryNote')}
        </p>
      </section>
      <MaterialSelector
        projectId={projectId || undefined}
        isOpen={picker !== null}
        onClose={() => setPicker(null)}
        onSelect={selectMaterials}
        multiple={picker === 'references'}
      />
    </div>
  );

  if (embedded) return content;
  const toggleLabel = t(fullscreen ? 'material.exitFullscreen' : 'material.enterFullscreen');
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => onClose?.()}
      title={t('material.title')}
      size={fullscreen ? 'full' : 'wide'}
      headerActions={(
        <button
          type="button"
          data-testid="material-fullscreen-toggle"
          onClick={() => setFullscreen(!fullscreen)}
          className="control-square" aria-label={toggleLabel} title={toggleLabel}
        >
          {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>
      )}
    >
      {content}
    </Modal>
  );
}
