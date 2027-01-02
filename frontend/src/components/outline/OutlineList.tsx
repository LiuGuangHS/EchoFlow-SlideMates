import { useState, type ComponentProps } from 'react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Skeleton } from '@/components/shared/Loading';
import { useProjectStore } from '@/store/useProjectStore';
import type { Page } from '@/types';
import { cn } from '@/utils';
import { OutlineCard } from './OutlineCard';

function SortablePage({ streaming, ...props }: ComponentProps<typeof OutlineCard> & { streaming: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.page.id || props.page.page_id || 'page-' + props.index,
    disabled: streaming,
  });
  return (
    <div
      id={'slide-' + props.index}
      data-testid="outline-card"
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative scroll-mt-36 lg:scroll-mt-24', isDragging && 'z-10 shadow-panel')}
    >
      <OutlineCard {...props} readOnly={streaming} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  );
}

interface OutlineListProps {
  pages: Page[];
  projectId: string;
  streaming: boolean;
  refining: boolean;
}

export function OutlineList({ pages, projectId, streaming, refining }: OutlineListProps) {
  const { updatePageLocal, deletePageById, reorderPages } = useProjectStore();
  const [selected, setSelected] = useState<string>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = pages.map((page, index) => page.id || page.page_id || 'page-' + index);

  function finishDrag({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    reorderPages(arrayMove(ids, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={finishDrag}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {pages.map((page, index) => {
          const id = ids[index];
          return (
            <SortablePage
              key={id} page={page} index={index}
              projectId={projectId}
              onUpdate={data => updatePageLocal(id, data, projectId)}
              onDelete={() => deletePageById(id)}
              onClick={() => setSelected(id)}
              isSelected={selected === id}
              streaming={streaming}
              isAiRefining={refining}
            />
          );
        })}
        {streaming && (
          <div className="studio-panel space-y-3 p-6" data-testid="outline-skeleton" role="status">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}
      </SortableContext>
    </DndContext>
  );
}
