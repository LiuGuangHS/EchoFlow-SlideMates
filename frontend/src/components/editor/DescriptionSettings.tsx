import { useState } from 'react';
import {
  DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, ImageIcon, ImageOff, Plus, X } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { defaultFields, type useDescriptionSettings } from './useDescriptionSettings';

const labels = {
  zh: {
    mode: '生成模式', streaming: '流式', parallel: '并行', level: '详细程度', concise: '精简', default: '默认', detailed: '详细',
    modeHelp: '流式按顺序逐页撰写，并行可同时生成多页。',
    extra: '额外字段', add: '添加字段', remove: '删除字段', reorder: '拖动调整顺序',
    imageOn: '用于图片生成，点击关闭', imageOff: '不影响图片生成，点击开启',
  },
  en: {
    mode: 'Generation mode', streaming: 'Streaming', parallel: 'Parallel', level: 'Detail level',
    concise: 'Concise', default: 'Default', detailed: 'Detailed',
    modeHelp: 'Write slides in order or generate several slides at once.',
    extra: 'Extra Fields', add: 'Add Field', remove: 'Delete field', reorder: 'Reorder',
    imageOn: 'Used in image generation. Click to turn off.', imageOff: 'Excluded from image generation. Click to turn on.',
  },
};

type Options = ReturnType<typeof useDescriptionSettings>;

function FieldRow({ name, settings }: { name: string; settings: Options }) {
  const t = useT(labels);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: name });
  const { active, pool, imageFields, toggleImage, changeFields } = settings;
  const selected = active.includes(name);
  const inPrompt = imageFields.includes(name);
  const label = t(inPrompt ? 'imageOn' : 'imageOff');

  function remove() {
    changeFields(pool.filter(field => field !== name), active);
    if (inPrompt) toggleImage(name);
  }

  return (
    <div
      ref={setNodeRef}
      className={cn('relative flex items-center rounded-lg border bg-background-secondary pr-1.5', selected ? 'border-border' : 'border-transparent', isDragging && 'z-10 shadow-md')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button type="button" className="control h-9 w-7 cursor-grab touch-none text-foreground-tertiary" aria-label={t('reorder') + ' ' + name} {...attributes} {...listeners}>
        <GripVertical size={14} />
      </button>
      <button
        type="button"
        className="control h-9 min-w-0 flex-1 justify-start gap-2 px-1 text-[13px]"
        onClick={() => changeFields(pool, selected ? active.filter(field => field !== name) : [...active, name])}
        aria-pressed={selected}
      >
        <span className={cn('grid size-4 shrink-0 place-items-center rounded border', selected ? 'border-accent-600 bg-accent-600 text-white' : 'border-border-hover')}>
          {selected && <Check size={12} strokeWidth={3} />}
        </span>
        <span className="truncate">{name}</span>
      </button>
      {selected ? (
        <button
          type="button"
          onClick={() => toggleImage(name)}
          className={cn('control-square size-8', inPrompt && 'text-action')}
          title={label} aria-label={name + ' ' + label} aria-pressed={inPrompt}
        >
          {inPrompt ? <ImageIcon size={15} /> : <ImageOff size={15} />}
        </button>
      ) : !defaultFields.includes(name) && (
        <button type="button" onClick={remove} className="control-square size-8 hover:text-red-500" aria-label={t('remove') + ' ' + name}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function DescriptionSettings({ settings }: { settings: Options }) {
  const t = useT(labels);
  const [newField, setNewField] = useState('');
  const { pool, active, mode, detail, changeFields, changeDetail, changeMode } = settings;
  const trimmed = newField.trim();
  const canAdd = Boolean(trimmed && !pool.includes(trimmed) && pool.length < 10);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onDragEnd({ active: dragging, over }: DragEndEvent) {
    if (!over || dragging.id === over.id) return;
    const from = pool.indexOf(String(dragging.id));
    const to = pool.indexOf(String(over.id));
    if (from >= 0 && to >= 0) changeFields(arrayMove(pool, from, to), active);
  }

  const optionStyle = 'control h-9 flex-1 border border-border px-2 text-[13px] aria-pressed:border-accent aria-pressed:bg-action-tint aria-pressed:text-action';
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-sm font-medium" title={t('modeHelp')}>{t('mode')}</legend>
        <div className="flex gap-2">
          {(['streaming', 'parallel'] as const).map(value => (
            <button type="button" key={value} onClick={() => changeMode(value)} className={optionStyle} aria-pressed={mode === value}>
              {t(value)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t('level')}</legend>
        <div className="flex gap-2">
          {['concise', 'default', 'detailed'].map(value => (
            <button type="button" key={value} onClick={() => changeDetail(value)} className={optionStyle} aria-pressed={detail === value}>
              {t(value)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-sm font-medium">{t('extra')}</legend>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={pool} strategy={verticalListSortingStrategy}>
            {pool.map(name => <FieldRow key={name} name={name} settings={settings} />)}
          </SortableContext>
        </DndContext>
        <form
          className="flex items-center gap-1"
          onSubmit={event => {
            event.preventDefault();
            if (!canAdd) return;
            changeFields([...pool, trimmed], [...active, trimmed]);
            setNewField('');
          }}
        >
          <input
            type="text" className="field h-9 min-w-0 flex-1 text-[13px]"
            aria-label={t('add')} placeholder={t('add')}
            value={newField} onChange={event => setNewField(event.target.value)}
          />
          <button type="submit" disabled={!canAdd} className="control-square" aria-label={t('add')}><Plus size={17} /></button>
        </form>
      </fieldset>
    </>
  );
}
