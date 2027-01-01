import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateImages, getProject, getTaskStatus } from '@/api/endpoints'
import { useProjectStore } from '@/store/useProjectStore'
import type { ApiResponse, Project, Task } from '@/types'

vi.mock('@/api/endpoints', () => ({
  getProject: vi.fn(),
  getTaskStatus: vi.fn(),
  generateImages: vi.fn(),
}))

const progress = { total: 3, completed: 1 }

function project(id: string, pages: Project['pages'] = []): Project {
  return {
    id,
    project_id: id,
    idea_prompt: '',
    created_at: '',
    updated_at: '',
    status: 'DRAFT',
    pages,
  }
}

// The backend or a proxy can return null even though the expected payload is a task.
const emptyTask = { success: true, data: null } as unknown as ApiResponse<Task>

function deferredTask() {
  let resolve!: (response: ApiResponse<Task>) => void
  const response = new Promise<ApiResponse<Task>>(settle => { resolve = settle })
  vi.mocked(getTaskStatus).mockReturnValueOnce(response)
  return resolve
}

describe('useProjectStore task polling', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useProjectStore.setState({
      currentProject: project('project-a'),
      activeTaskId: 'task-a',
      isGlobalLoading: true,
      taskProgress: progress,
      pageGeneratingTasks: {},
      error: null,
      warningMessage: null,
    })
  })

  afterEach(() => { vi.useRealTimers() })

  it('clears the active task if its project is gone', async () => {
    useProjectStore.setState({ currentProject: null })

    await useProjectStore.getState().pollTask('task-a')

    expect(getTaskStatus).not.toHaveBeenCalled()
    expect(useProjectStore.getState()).toMatchObject({
      activeTaskId: null,
      taskProgress: null,
      isGlobalLoading: false,
    })
  })

  it('clears the active task on a successful response with no task', async () => {
    vi.mocked(getTaskStatus).mockResolvedValueOnce(emptyTask)

    await useProjectStore.getState().pollTask('task-a')

    expect(getTaskStatus).toHaveBeenCalledWith('project-a', 'task-a')
    expect(useProjectStore.getState()).toMatchObject({
      activeTaskId: null,
      taskProgress: null,
      isGlobalLoading: false,
    })
  })

  it.each(['project-a', 'project-b'])(
    'keeps a newer active task in %s when an old response arrives',
    async projectId => {
      const resolve = deferredTask()
      const polling = useProjectStore.getState().pollTask('task-a')
      useProjectStore.setState({ currentProject: project(projectId), activeTaskId: 'task-b' })

      resolve(emptyTask)
      await polling

      expect(useProjectStore.getState()).toMatchObject({
        activeTaskId: 'task-b',
        taskProgress: progress,
        isGlobalLoading: true,
      })
    },
  )

  it('stops applying progress when the polled project is no longer open', async () => {
    const resolve = deferredTask()
    const polling = useProjectStore.getState().pollTask('task-a')
    const nextProject = project('project-b')
    useProjectStore.setState({ currentProject: nextProject })

    resolve({ data: { task_id: 'task-a', status: 'COMPLETED', progress } })
    await polling

    expect(getProject).not.toHaveBeenCalled()
    expect(useProjectStore.getState()).toMatchObject({
      currentProject: nextProject,
      activeTaskId: null,
      taskProgress: null,
      isGlobalLoading: false,
    })
  })

  it('continues polling a pending task until it completes and refreshes its project', async () => {
    vi.useFakeTimers()
    vi.mocked(getTaskStatus)
      .mockResolvedValueOnce({ data: { task_id: 'task-a', status: 'PENDING', progress } })
      .mockResolvedValueOnce({ data: { task_id: 'task-a', status: 'COMPLETED', progress } })
    vi.mocked(getProject).mockResolvedValueOnce({ data: project('project-a') })

    await useProjectStore.getState().pollTask('task-a')
    expect(useProjectStore.getState().isGlobalLoading).toBe(true)
    await vi.advanceTimersByTimeAsync(2000)

    expect(getTaskStatus).toHaveBeenCalledTimes(2)
    expect(getProject).toHaveBeenCalledWith('project-a')
    expect(useProjectStore.getState()).toMatchObject({
      activeTaskId: null,
      taskProgress: null,
      isGlobalLoading: false,
    })
  })

  it('clears only the image page markers owned by a task with no current project', async () => {
    useProjectStore.setState({
      currentProject: null,
      pageGeneratingTasks: { 'page-a': 'task-a', 'page-b': 'task-b' },
    })

    await useProjectStore.getState().pollImageTask('task-a', ['page-a', 'page-b'])

    expect(getTaskStatus).not.toHaveBeenCalled()
    expect(useProjectStore.getState().pageGeneratingTasks).toEqual({ 'page-b': 'task-b' })
  })

  it('submits only idle slides and reserves them while the batch request is still pending', async () => {
    const currentProject = project('project-a', [
      { page_id: 'page-a', order_index: 0, outline_content: null, status: 'COMPLETED' },
      { page_id: 'page-b', order_index: 1, outline_content: null, status: 'QUEUED' },
      { page_id: 'page-c', order_index: 2, outline_content: null, status: 'DESCRIPTION_GENERATED' },
    ])
    useProjectStore.setState({ currentProject, pageGeneratingTasks: { 'page-a': 'task-a' } })
    vi.mocked(generateImages).mockResolvedValueOnce({ data: { task_id: 'task-c' } })
    vi.mocked(getProject).mockResolvedValueOnce({ data: currentProject })
    vi.mocked(getTaskStatus).mockResolvedValueOnce(emptyTask)
    const store = useProjectStore.getState()
    await Promise.all([store.generateImages(), store.generateImages(['page-c'])])
    expect(generateImages).toHaveBeenCalledTimes(1)
    expect(generateImages).toHaveBeenCalledWith('project-a', undefined, ['page-c'])
    await vi.waitFor(() => expect(useProjectStore.getState().pageGeneratingTasks).toEqual({ 'page-a': 'task-a' }))
  })

  it('discards late image task errors and warnings after a project switch', async () => {
    const resolve = deferredTask()
    useProjectStore.setState({ pageGeneratingTasks: { 'page-a': 'task-a' } })
    const store = useProjectStore.getState()
    store.pollImageTask('task-a', ['page-a'])
    store.setCurrentProject(project('project-b'))
    resolve({ data: { task_id: 'task-a', status: 'FAILED', error_message: 'old failure', progress: { ...progress, warning_message: 'old warning' } } })
    await Promise.resolve()
    expect(useProjectStore.getState()).toMatchObject({
      currentProject: { id: 'project-b' }, pageGeneratingTasks: {}, error: null, warningMessage: null,
    })
    expect(getProject).not.toHaveBeenCalled()
  })

  it('reads the final batch warning even when the last image is committed before the task finishes', async () => {
    vi.useFakeTimers()
    const slide = {
      page_id: 'page-a', order_index: 0, outline_content: null,
      status: 'COMPLETED', generated_image_path: '/slides/a.png',
    } as const
    useProjectStore.setState({ pageGeneratingTasks: { 'page-a': 'task-a' } })
    vi.mocked(getProject).mockResolvedValue({ data: project('project-a', [slide]) })
    vi.mocked(getTaskStatus)
      .mockResolvedValueOnce({ data: { task_id: 'task-a', status: 'PROCESSING' } })
      .mockResolvedValueOnce({ data: {
        task_id: 'task-a', status: 'COMPLETED',
        progress: { total: 1, completed: 1, warning_message: 'Different resolution' },
      } })

    useProjectStore.getState().pollImageTask('task-a', ['page-a'])
    await vi.advanceTimersByTimeAsync(4000)

    expect(getTaskStatus).toHaveBeenCalledTimes(2)
    expect(useProjectStore.getState()).toMatchObject({
      pageGeneratingTasks: {}, warningMessage: 'Different resolution',
    })
  })

  it('clears only markers still owned by an image task when its response is empty', async () => {
    const resolve = deferredTask()
    useProjectStore.setState({
      pageGeneratingTasks: { 'page-a': 'task-a', 'page-b': 'task-a' },
    })
    useProjectStore.getState().pollImageTask('task-a', ['page-a', 'page-b'])
    useProjectStore.setState({
      currentProject: project('project-b'),
      pageGeneratingTasks: { 'page-a': 'task-a', 'page-b': 'task-b', 'page-c': 'task-c' },
    })

    resolve(emptyTask)

    expect(getTaskStatus).toHaveBeenCalledWith('project-a', 'task-a')
    await vi.waitFor(() => expect(useProjectStore.getState().pageGeneratingTasks).toEqual({
      'page-b': 'task-b',
      'page-c': 'task-c',
    }))
  })

  it('keeps other image tasks active when a normal image generation completes', async () => {
    useProjectStore.setState({
      pageGeneratingTasks: { 'page-a': 'task-a', 'page-b': 'task-b' },
    })
    vi.mocked(getTaskStatus).mockResolvedValueOnce({
      data: { task_id: 'task-a', status: 'COMPLETED', progress },
    })
    vi.mocked(getProject).mockResolvedValueOnce({
      data: project('project-a', [{
        page_id: 'page-a',
        order_index: 0,
        outline_content: null,
        status: 'COMPLETED',
        generated_image_path: 'project-a/page-a.png',
      }]),
    })

    await useProjectStore.getState().pollImageTask('task-a', ['page-a'])

    await vi.waitFor(() => expect(useProjectStore.getState().currentProject?.pages[0]?.generated_image_path)
      .toBe('project-a/page-a.png'))
    expect(useProjectStore.getState().pageGeneratingTasks).toEqual({ 'page-b': 'task-b' })
  })
})
