/**
 * Zustand Store 测试
 * 
 * 测试useProjectStore的核心状态管理功能
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useProjectStore } from '@/store/useProjectStore'
import type { Project } from '@/types'

// Mock API模块
vi.mock('@/api/endpoints', () => ({
  createProject: vi.fn(),
  getProject: vi.fn(),
  updatePage: vi.fn(),
  deletePage: vi.fn(),
  updatePageDescription: vi.fn(),
  updatePageOutline: vi.fn(),
  generateOutline: vi.fn(),
  generateDescriptions: vi.fn(),
  generateDescriptionsStream: vi.fn(),
  generateImages: vi.fn(),
  getTaskStatus: vi.fn(),
  exportPPTX: vi.fn(),
  exportPDF: vi.fn(),
  uploadTemplateAsset: vi.fn(),
  listTemplateAssets: vi.fn(),
  switchTemplateMode: vi.fn(),
  deleteTemplateAsset: vi.fn(),
  generateOutlineStream: vi.fn(),
}))

import {
  deleteTemplateAsset, listTemplateAssets, uploadTemplateAsset, generateOutlineStream, switchTemplateMode,
  generateDescriptionsStream, getProject, updatePageOutline, deletePage,
} from '@/api/endpoints'

function projectWithPage(id: string): Project {
  return {
    id, project_id: id, status: 'DRAFT', idea_prompt: id, created_at: '', updated_at: '',
    pages: [{
      id: id + '-1', page_id: id + '-1', order_index: 0, status: 'DRAFT',
      outline_content: { title: id, points: [] },
    }],
  }
}

describe('useProjectStore', () => {
  beforeEach(() => {
    // 重置store状态
    const { result } = renderHook(() => useProjectStore())
    act(() => {
      result.current.setCurrentProject(null)
      result.current.setError(null)
      result.current.setGlobalLoading(false)
      useProjectStore.setState({ templateAssets: [] })
    })
  })

  describe('初始状态', () => {
    it('should initialize with default state', () => {
      const { result } = renderHook(() => useProjectStore())
      
      expect(result.current.currentProject).toBeNull()
      expect(result.current.isGlobalLoading).toBe(false)
      expect(result.current.error).toBeNull()
      expect(result.current.activeTaskId).toBeNull()
    })
  })

  describe('基础Setters', () => {
    it('should set current project correctly', () => {
      const { result } = renderHook(() => useProjectStore())
      const mockProject = { 
        id: '123', 
        status: 'DRAFT',
        pages: [],
        created_at: new Date().toISOString()
      }
      
      act(() => {
        result.current.setCurrentProject(mockProject as any)
      })
      
      expect(result.current.currentProject).toEqual(mockProject)
    })

    it('should set global loading state', () => {
      const { result } = renderHook(() => useProjectStore())
      
      act(() => {
        result.current.setGlobalLoading(true)
      })
      
      expect(result.current.isGlobalLoading).toBe(true)
      
      act(() => {
        result.current.setGlobalLoading(false)
      })
      
      expect(result.current.isGlobalLoading).toBe(false)
    })

    it('should set error correctly', () => {
      const { result } = renderHook(() => useProjectStore())
      
      act(() => {
        result.current.setError('Test error')
      })
      
      expect(result.current.error).toBe('Test error')
      
      act(() => {
        result.current.setError(null)
      })
      
      expect(result.current.error).toBeNull()
    })
  })

  describe('本地页面更新', () => {
    it('should update page locally (optimistic update)', () => {
      const { result } = renderHook(() => useProjectStore())
      
      // 先设置项目
      const mockProject = {
        id: 'proj-123',
        status: 'DRAFT',
        pages: [
          { id: 'page-1', outline_content: { title: 'Page 1', points: [] } },
          { id: 'page-2', outline_content: { title: 'Page 2', points: [] } },
        ]
      }
      
      act(() => {
        result.current.setCurrentProject(mockProject as any)
      })
      
      // 更新页面
      act(() => {
        result.current.updatePageLocal('page-1', { 
          outline_content: { title: 'Updated Page 1', points: ['new point'] }
        })
      })
      
      // 验证乐观更新
      const updatedPage = result.current.currentProject?.pages.find(p => p.id === 'page-1')
      expect(updatedPage?.outline_content?.title).toBe('Updated Page 1')
    })
  })

  it('keeps persisted pages usable after an outline stream ends without a snapshot', async () => {
    const store = useProjectStore.getState()
    const project = projectWithPage('persisted')
    store.setCurrentProject(project)
    vi.mocked(generateOutlineStream).mockImplementationOnce(async (_, callbacks) => {
      callbacks.onPage({ index: 0, title: 'Preview', points: [] })
      await Promise.resolve()
      expect(useProjectStore.getState().currentProject?.pages).toEqual(project.pages)
    })

    await expect(store.generateOutlineStream()).resolves.toEqual({ complete: false, active: true })
    expect(useProjectStore.getState().currentProject?.pages).toEqual(project.pages)
    expect(useProjectStore.getState().outlineStreamingProjectIds).toEqual([])
  })

  it('refreshes a reopened empty project instead of applying the previous visit’s stream', async () => {
    const store = useProjectStore.getState()
    const first = { ...projectWithPage('a'), pages: [] }
    let finish!: () => void
    vi.mocked(generateOutlineStream).mockImplementationOnce((_, callbacks) => new Promise(resolve => {
      finish = () => {
        callbacks.onDone({ total: 1, pages: projectWithPage('stale').pages, complete: true })
        resolve()
      }
    }))
    store.setCurrentProject(first)
    const pending = store.generateOutlineStream()
    store.setCurrentProject(projectWithPage('other'))
    store.setCurrentProject(first)
    vi.mocked(getProject).mockResolvedValueOnce({ data: projectWithPage('a') })
    finish()
    await pending
    expect(useProjectStore.getState().currentProject?.pages[0]?.page_id).toBe('a-1')
  })

  it('discards just the deleted page while preserving other pending edits', async () => {
    const store = useProjectStore.getState()
    const project = projectWithPage('kept')
    const removed = projectWithPage('removed').pages[0]
    store.setCurrentProject({ ...project, pages: [removed, ...project.pages] })
    const outline = { title: 'Latest title', points: [] }
    store.updatePageLocal('removed-1', { outline_content: outline })
    store.updatePageLocal('kept-1', { outline_content: outline })
    vi.mocked(deletePage).mockResolvedValueOnce({ success: true })
    vi.mocked(getProject).mockResolvedValueOnce({ data: project })
    vi.mocked(updatePageOutline).mockClear().mockResolvedValueOnce({ success: true })
    await store.deletePageById('removed-1')
    expect(useProjectStore.getState().currentProject?.pages[0].outline_content).toEqual(outline)
    vi.mocked(getProject).mockResolvedValueOnce({ data: project })
    await expect(store.saveAllPages()).resolves.toBe(true)
    expect(updatePageOutline).toHaveBeenCalledTimes(1)
    expect(updatePageOutline).toHaveBeenCalledWith('kept', 'kept-1', outline)
  })

  it('ignores a late save failure for a successfully deleted page', async () => {
    const store = useProjectStore.getState()
    const project = projectWithPage('deleting')
    store.setCurrentProject(project)
    let rejectSave!: () => void
    vi.mocked(updatePageOutline).mockImplementationOnce(() => new Promise((_, reject) => {
      rejectSave = () => reject(new Error('Page no longer exists'))
    }))
    store.updatePageLocal('deleting-1', { outline_content: { title: 'Draft', points: [] } })
    const saving = store.saveAllPages()
    vi.mocked(deletePage).mockResolvedValueOnce({ success: true })
    const empty = { data: { ...project, pages: [] } }
    vi.mocked(getProject).mockResolvedValueOnce(empty).mockResolvedValueOnce(empty)
    await store.deletePageById('deleting-1')
    rejectSave()
    await expect(saving).resolves.toBe(true)
    expect(useProjectStore.getState().pageSaveFailed).toBe(false)
    expect(useProjectStore.getState().currentProject?.pages).toHaveLength(0)
  })

  it('keeps the incoming project load ahead of an outgoing autosave refresh', async () => {
    const store = useProjectStore.getState()
    store.setCurrentProject(projectWithPage('old'))
    vi.mocked(updatePageOutline).mockResolvedValueOnce({ success: true })
    store.updatePageLocal('old-1', { outline_content: { title: 'Saved title', points: [] } })
    const save = store.saveAllPages('old')
    let release!: () => void
    vi.mocked(getProject).mockClear().mockImplementationOnce(() => new Promise(resolve => {
      release = () => resolve({ data: projectWithPage('next') })
    }))
    const load = store.syncProject('next')
    await expect(save).resolves.toBe(true)
    release()
    await load
    expect(getProject).toHaveBeenCalledTimes(1)
    expect(useProjectStore.getState().currentProject?.id).toBe('next')
    expect(localStorage.getItem('currentProjectId')).toBe('next')
  })

  it('ignores a late response for an abandoned project route', async () => {
    const store = useProjectStore.getState()
    store.setCurrentProject(projectWithPage('open'))
    const controller = new AbortController()
    vi.mocked(getProject).mockResolvedValueOnce({ data: projectWithPage('abandoned') })
    const pending = store.syncProject('abandoned', controller.signal)
    controller.abort()
    await pending
    expect(useProjectStore.getState().currentProject?.id).toBe('open')
  })

  it('keeps streamed descriptions and busy state with the originating project', async () => {
    const store = useProjectStore.getState()
    const finish: Record<string, () => void> = {}
    sessionStorage.setItem('banana-settings', JSON.stringify({ description_generation_mode: 'streaming' }))
    vi.mocked(generateDescriptionsStream).mockImplementation((id, callbacks) => new Promise(resolve => {
      finish[id] = () => {
        const page = projectWithPage(id).pages[0]
        callbacks.onDescription({ page_id: page.page_id, page_index: 0, text: id })
        callbacks.onDone({ total: 1, pages: [{ ...page, description_content: { text: id } }] })
        resolve()
      }
    }))
    store.setCurrentProject(projectWithPage('first'))
    const first = store.generateDescriptions()
    store.setCurrentProject(projectWithPage('second'))
    expect(useProjectStore.getState().isGeneratingDescriptions).toBe(false)
    const second = store.generateDescriptions()
    finish.first()
    await first
    expect(useProjectStore.getState().currentProject?.pages[0].page_id).toBe('second-1')
    expect(useProjectStore.getState().isGeneratingDescriptions).toBe(true)
    finish.second()
    await second
    expect(useProjectStore.getState().currentProject?.pages[0].description_content).toEqual({ text: 'second' })
    expect(useProjectStore.getState().isGeneratingDescriptions).toBe(false)
  })

  it('keeps only the current project library when an earlier refresh finishes late', async () => {
    const store = useProjectStore.getState()
    const library = (id: string) => ({
      data: { assets: [{ id }], retained_pdfs: [{ source_pdf_id: id, mtime: 1 }] },
    })
    let finish!: () => void
    vi.mocked(listTemplateAssets)
      .mockResolvedValueOnce(library('a') as any)
      .mockImplementationOnce(() => new Promise(resolve => {
        finish = () => resolve(library('a') as any)
      }))
      .mockResolvedValueOnce(library('b') as any)
    store.setCurrentProject({ id: 'a', pages: [] } as any)
    await store.loadTemplateAssets('a')
    const pending = store.loadTemplateAssets('a')
    store.setCurrentProject({ id: 'b', pages: [] } as any)
    const duringSwitch = useProjectStore.getState()
    await store.loadTemplateAssets('b')
    finish()
    await pending
    expect(useProjectStore.getState().templateAssets).toEqual([{ id: 'b' }])
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual(library('b').data.retained_pdfs)
    expect(duringSwitch.templateAssets).toEqual([])
    expect(duringSwitch.retainedTemplatePdfs).toEqual([])
  })

  it('keeps the new library if a pre-split poll returns last', async () => {
    const store = useProjectStore.getState()
    store.setCurrentProject({ id: 'a', pages: [] } as any)
    let finishPoll!: () => void
    vi.mocked(listTemplateAssets)
      .mockImplementationOnce(() => new Promise(resolve => {
        finishPoll = () => resolve({ success: true, data: { assets: [], retained_pdfs: [] } })
      }))
      .mockResolvedValueOnce({
        success: true,
        data: { assets: [], retained_pdfs: [{ source_pdf_id: 'new', mtime: 1 }] },
      })
    const pending = store.loadTemplateAssets('a')
    await store.loadTemplateAssets('a')
    finishPoll()
    await pending
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual([{ source_pdf_id: 'new', mtime: 1 }])
  })

  it('does not reopen an old project when its template mode switch finishes late', async () => {
    const store = useProjectStore.getState()
    const first = projectWithPage('first')
    store.setCurrentProject(first)
    const reads = vi.mocked(getProject).mock.calls.length
    let finish!: () => void
    vi.mocked(switchTemplateMode).mockImplementationOnce(() => new Promise(resolve => {
      finish = () => resolve({ success: true, data: { project: first } })
    }))
    const pending = store.switchTemplateMode('first', { mode: 'multi' })
    store.setCurrentProject(projectWithPage('second'))
    finish()
    await pending
    expect(getProject).toHaveBeenCalledTimes(reads)
    expect(useProjectStore.getState().currentProject?.id).toBe('second')
  })

  it('refreshes a list read before a deletion so that the deleted image stays gone and the PDF remains', async () => {
    const store = useProjectStore.getState()
    store.setCurrentProject(projectWithPage('slides'))
    const before = {
      id: 'cover', image_url: '/cover.webp', thumb_url: null, user_label: null, sort_order: 0,
      analysis_status: 'completed', analysis_json: null, analysis_notes: null, analysis_error: null,
      source: 'pdf_split', source_pdf_id: 'document', user_edited_analysis: false,
    } as const
    const pdf = { source_pdf_id: 'document', mtime: 1 }
    useProjectStore.setState({ templateAssets: [before], retainedTemplatePdfs: [pdf] })
    let finish!: () => void
    vi.mocked(listTemplateAssets)
      .mockImplementationOnce(() => new Promise(resolve => {
        finish = () => resolve({ success: true, data: { assets: [before], retained_pdfs: [] } })
      }))
      .mockResolvedValueOnce({ success: true, data: { assets: [], retained_pdfs: [pdf] } })
    vi.mocked(deleteTemplateAsset).mockResolvedValueOnce({
      success: true, data: { deleted: true, cleared_page_ids: [] },
    })

    const pending = store.loadTemplateAssets('slides')
    await store.deleteTemplateAsset('slides', 'cover')
    finish()
    await pending
    expect(useProjectStore.getState().templateAssets).toEqual([])
    expect(useProjectStore.getState().retainedTemplatePdfs).toEqual([pdf])
  })

  describe('模板资产删除', () => {
    it('should bind uploaded template by page_id and clear stale match metadata', async () => {
      vi.mocked(uploadTemplateAsset).mockResolvedValue({
        data: {
          asset: { id: 'asset-1', project_id: 'proj-123', image_path: 'a.png' },
          analyze_task_id: null,
        },
      } as any)
      const { result } = renderHook(() => useProjectStore())

      act(() => {
        result.current.setCurrentProject({
          id: 'proj-123',
          status: 'DRAFT',
          pages: [{
            page_id: 'page-1',
            template_asset_id: 'old-asset',
            template_selection_source: 'auto_match',
            template_match_reason: 'stale',
            template_match_confidence: 0.91,
          }],
        } as any)
      })

      await act(async () => {
        await result.current.uploadTemplateAsset(
          'proj-123',
          new File(['x'], 'a.png', { type: 'image/png' }),
          { bindToPageId: 'page-1' }
        )
      })

      const page = result.current.currentProject?.pages[0]
      expect(page?.template_asset_id).toBe('asset-1')
      expect(page?.template_selection_source).toBe('manual')
      expect(page?.template_match_reason).toBeNull()
      expect(page?.template_match_confidence).toBeNull()
    })

    it('should clear optimistic template match metadata for affected pages', async () => {
      vi.mocked(deleteTemplateAsset).mockResolvedValue({
        data: { cleared_page_ids: ['page-1'] },
      } as any)
      const { result } = renderHook(() => useProjectStore())

      act(() => {
        result.current.setCurrentProject({
          id: 'proj-123',
          status: 'DRAFT',
          pages: [
            {
              id: 'page-1',
              template_asset_id: 'asset-1',
              template_selection_source: 'auto_match',
              template_match_reason: 'fits',
              template_match_confidence: 0.92,
            },
            {
              id: 'page-2',
              template_asset_id: 'asset-2',
              template_selection_source: 'manual',
              template_match_reason: 'keep',
              template_match_confidence: 0.8,
            },
          ],
        } as any)
        useProjectStore.setState({
          templateAssets: [
          { id: 'asset-1', project_id: 'proj-123', image_path: 'a.png' },
          { id: 'asset-2', project_id: 'proj-123', image_path: 'b.png' },
          ] as any,
        })
      })

      await act(async () => {
        await result.current.deleteTemplateAsset('proj-123', 'asset-1')
      })

      expect(result.current.templateAssets.map((a) => a.id)).toEqual(['asset-2'])
      const clearedPage = result.current.currentProject?.pages[0]
      expect(clearedPage?.template_asset_id).toBeNull()
      expect(clearedPage?.template_selection_source).toBeNull()
      expect(clearedPage?.template_match_reason).toBeNull()
      expect(clearedPage?.template_match_confidence).toBeNull()
      expect(result.current.currentProject?.pages[1].template_match_reason).toBe('keep')
    })
  })

  describe('清除状态', () => {
    it('should clear project by setting null', () => {
      const { result } = renderHook(() => useProjectStore())
      
      // 先设置项目
      act(() => {
        result.current.setCurrentProject({ id: '123', pages: [] } as any)
      })
      
      expect(result.current.currentProject).not.toBeNull()
      
      // 清除
      act(() => {
        result.current.setCurrentProject(null)
      })
      
      expect(result.current.currentProject).toBeNull()
    })
  })
})

describe('useProjectStore 流式大纲项目隔离', () => {
  const projectA = { id: 'proj-a', status: 'DRAFT', pages: [], created_at: '2026-01-01T00:00:00' }
  const projectB = { id: 'proj-b', status: 'DRAFT', pages: [], created_at: '2026-01-01T00:00:00' }

  beforeEach(() => {
    vi.mocked(generateOutlineStream).mockReset()
    useProjectStore.setState({
      currentProject: null,
      error: null,
      isOutlineStreaming: false,
      outlineStreamingProjectIds: [],
    })
  })

  it('离开项目后，该项目的流式失败不设置错误、不抛出并返回 active=false', async () => {
    const { result } = renderHook(() => useProjectStore())
    let rejectStream!: (err: Error) => void
    vi.mocked(generateOutlineStream).mockImplementationOnce(
      () => new Promise<void>((_, reject) => { rejectStream = reject })
    )

    act(() => { result.current.setCurrentProject(projectA as any) })

    let pending!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pending = result.current.generateOutlineStream() })

    // 流未结束时切到另一个项目
    act(() => { result.current.setCurrentProject(projectB as any) })

    await act(async () => {
      rejectStream(new Error('Failed to fetch'))
      await expect(pending).resolves.toEqual({ complete: false, active: false })
    })

    expect(result.current.error).toBeNull()
    expect(result.current.isOutlineStreaming).toBe(false)
    expect(result.current.outlineStreamingProjectIds).toEqual([])
    expect(result.current.currentProject?.id).toBe('proj-b')
  })

  it('流进行中切到其他项目时，页面与完成回调不写入当前项目', async () => {
    const { result } = renderHook(() => useProjectStore())
    let emitPage!: (page: any) => void
    let emitDone!: (data: any) => void
    let resolveStream!: () => void
    vi.mocked(generateOutlineStream).mockImplementationOnce(
      ((_projectId: string, callbacks: any) => new Promise<void>((resolve) => {
        emitPage = callbacks.onPage
        emitDone = callbacks.onDone
        resolveStream = resolve
      })) as any
    )

    act(() => { result.current.setCurrentProject(projectA as any) })
    let pending!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pending = result.current.generateOutlineStream() })

    // 流未结束时切到另一个项目
    act(() => { result.current.setCurrentProject(projectB as any) })

    await act(async () => {
      // 页面事件与完成事件现在才到达，且当前项目是 B
      emitPage({ index: 0, title: 'Source page', points: ['p'] })
      emitDone({ total: 1, complete: true, pages: [{ id: 'real-1', order_index: 0, outline_content: { title: 'Source page', points: ['p'] } }] })
      resolveStream()
      await expect(pending).resolves.toEqual({ complete: true, active: false })
    })

    // B 的页面保持不变，错误状态保持为空
    expect(result.current.currentProject?.id).toBe('proj-b')
    expect(result.current.currentProject?.pages).toHaveLength(0)
    expect(result.current.error).toBeNull()
    expect(result.current.isOutlineStreaming).toBe(false)
  })

  it('SSE error 事件在切走项目后到达时不设置错误、不抛出', async () => {
    const { result } = renderHook(() => useProjectStore())
    let emitError!: (message: string) => void
    let resolveStream!: () => void
    vi.mocked(generateOutlineStream).mockImplementationOnce(
      ((_projectId: string, callbacks: any) => new Promise<void>((resolve) => {
        emitError = callbacks.onError
        resolveStream = resolve
      })) as any
    )

    act(() => { result.current.setCurrentProject(projectA as any) })
    let pending!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pending = result.current.generateOutlineStream() })

    // 流未结束时切到另一个项目
    act(() => { result.current.setCurrentProject(projectB as any) })

    await act(async () => {
      emitError('AI service unavailable')
      resolveStream()
      await expect(pending).resolves.toEqual({ complete: false, active: false })
    })

    expect(result.current.error).toBeNull()
    expect(result.current.currentProject?.id).toBe('proj-b')
    expect(result.current.currentProject?.pages).toHaveLength(0)
  })

  it('两个项目可同时流式生成，A 结束后 B 仍保持 streaming', async () => {
    const { result } = renderHook(() => useProjectStore())
    const resolvers: Array<() => void> = []
    vi.mocked(generateOutlineStream).mockImplementation(
      () => new Promise<void>((resolve) => { resolvers.push(resolve) })
    )

    act(() => { result.current.setCurrentProject(projectA as any) })
    let pendingA!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pendingA = result.current.generateOutlineStream() })
    expect(result.current.outlineStreamingProjectIds).toEqual(['proj-a'])
    expect(result.current.isOutlineStreaming).toBe(true)

    act(() => { result.current.setCurrentProject(projectB as any) })
    let pendingB!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pendingB = result.current.generateOutlineStream() })
    expect([...result.current.outlineStreamingProjectIds].sort()).toEqual(['proj-a', 'proj-b'])
    expect(result.current.isOutlineStreaming).toBe(true)

    // A 先完成：只清理 A，B 仍在流式
    await act(async () => { resolvers[0](); await pendingA })
    expect(result.current.outlineStreamingProjectIds).toEqual(['proj-b'])
    expect(result.current.isOutlineStreaming).toBe(true)

    // B 完成：全部清理
    await act(async () => { resolvers[1](); await pendingB })
    expect(result.current.outlineStreamingProjectIds).toEqual([])
    expect(result.current.isOutlineStreaming).toBe(false)
  })

  it('停留在发起项目时，流式失败仍设置错误并抛出', async () => {
    const { result } = renderHook(() => useProjectStore())
    let rejectStream!: (err: Error) => void
    vi.mocked(generateOutlineStream).mockImplementationOnce(
      () => new Promise<void>((_, reject) => { rejectStream = reject })
    )

    act(() => { result.current.setCurrentProject(projectA as any) })

    let pending!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { pending = result.current.generateOutlineStream() })

    await act(async () => {
      rejectStream(new Error('boom'))
      await expect(pending).rejects.toThrow('boom')
    })

    expect(result.current.error).toBe('boom')
    expect(result.current.isOutlineStreaming).toBe(false)
  })

  it('同项目已有流式任务时，重复调用直接返回', async () => {
    const { result } = renderHook(() => useProjectStore())
    let resolveStream!: () => void
    vi.mocked(generateOutlineStream).mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolveStream = resolve })
    )

    act(() => { result.current.setCurrentProject(projectA as any) })
    let first!: Promise<{ complete: boolean; active: boolean } | undefined>
    act(() => { first = result.current.generateOutlineStream() })
    const second = await act(async () => result.current.generateOutlineStream())
    expect(second).toBeUndefined()
    expect(vi.mocked(generateOutlineStream)).toHaveBeenCalledTimes(1)

    // 收尾后状态复位
    resolveStream()
    await act(async () => { await first })
    expect(result.current.isOutlineStreaming).toBe(false)
  })
})
