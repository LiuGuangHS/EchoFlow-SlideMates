import * as api from '@/api/endpoints';
import type { Page, Project } from '@/types';
import { debounce } from '@/utils';

export type PageEdit = Partial<Pick<Page,
  'description_content' | 'outline_content' | 'narration_text' | 'part' | 'template_style_text'
>>;

async function saveFields(projectId: string, pageId: string, changes: PageEdit) {
  const requests = [];
  if (changes.description_content) {
    requests.push(api.updatePageDescription(projectId, pageId, changes.description_content));
  }
  if (changes.outline_content) {
    requests.push(api.updatePageOutline(projectId, pageId, changes.outline_content));
  }
  if ('narration_text' in changes) {
    requests.push(api.updatePageNarration(projectId, pageId, changes.narration_text ?? ''));
  }
  if ('part' in changes) {
    requests.push(api.updatePage(projectId, pageId, { part: changes.part ?? '' }));
  }
  if ('template_style_text' in changes) {
    requests.push(api.updatePageTemplate(projectId, pageId, {
      template_style_text: changes.template_style_text?.trim() || null, selection_source: 'manual',
    }));
  }
  if (!requests.length) requests.push(api.updatePage(projectId, pageId, changes));
  // Wait for every endpoint before retrying any part of this page.
  const results = await Promise.allSettled(requests);
  return results.every(result => result.status === 'fulfilled' && result.value?.success !== false);
}

interface ProjectEdits {
  changes: Map<string, PageEdit>;
  pending?: Promise<boolean>;
  schedule: () => void;
  failed: boolean;
}

export function createPageEdits(
  onStatus: (projectId: string, saving: boolean, failed: boolean) => void,
  onSaved: (projectId: string) => Promise<void>
) {
  const projects = new Map<string, ProjectEdits>();

  async function drain(projectId: string, queue: ProjectEdits) {
    while (queue.changes.size) {
      const snapshot = [...queue.changes];
      const saved = await Promise.all(snapshot.map(async ([id, changes]) => {
        const ok = await saveFields(projectId, id, changes);
        // The page may have been deleted or edited again while the request was in flight.
        if (queue.changes.get(id) !== changes) return true;
        if (ok) queue.changes.delete(id);
        return ok;
      }));
      if (!saved.every(Boolean)) return false;
    }
    await onSaved(projectId);
    return true;
  }

  async function flush(projectId: string): Promise<boolean> {
    const queue = projects.get(projectId);
    if (!queue) return true;
    if (!queue.pending) {
      queue.failed = false;
      onStatus(projectId, true, false);
      queue.pending = drain(projectId, queue).catch(() => false).then(ok => {
        queue.pending = undefined;
        queue.failed = !ok;
        if (!queue.changes.size) projects.delete(projectId);
        onStatus(projectId, ok && queue.changes.size > 0, !ok);
        return ok;
      });
    }
    const saved = await queue.pending;
    // A change may have arrived while the post-save refresh was running.
    if (saved && queue.changes.size) return flush(projectId);
    return saved;
  }

  function enqueue(projectId: string, pageId: string, data: PageEdit) {
    let queue = projects.get(projectId);
    if (!queue) {
      queue = {
        changes: new Map(), failed: false,
        schedule: debounce(() => {
          if (projects.get(projectId) === queue && !queue?.failed) void flush(projectId);
        }, 1000),
      };
      projects.set(projectId, queue);
    }
    queue.failed = false;
    queue.changes.set(pageId, { ...queue.changes.get(pageId), ...data });
    onStatus(projectId, true, false);
    queue.schedule();
  }

  function discard(projectId: string, pageId: string) {
    const queue = projects.get(projectId);
    if (!queue?.changes.delete(pageId) || queue.pending || queue.changes.size) return;
    projects.delete(projectId);
    onStatus(projectId, false, false);
  }

  function merge(project: Project) {
    const changes = projects.get(project.id || project.project_id)?.changes;
    if (!changes?.size) return project;
    return {
      ...project,
      pages: project.pages.map(page => {
        const patch = changes.get(page.id || page.page_id);
        return patch ? { ...page, ...patch } : page;
      }),
    };
  }

  return {
    enqueue, flush, discard, merge,
    status(projectId?: string) {
      const queue = projectId ? projects.get(projectId) : undefined;
      return { isSavingPages: !!queue && !queue.failed, pageSaveFailed: !!queue?.failed };
    },
  };
}
