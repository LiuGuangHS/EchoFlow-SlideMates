import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Page as ProjectPage } from '../src/types'
import { downloadPptx } from './helpers/download-pptx'
import type { Locator } from '@playwright/test'
import { mockApi } from './helpers/mock-api'

const projectId = 'mock-project-123'
const api = '/api/projects/' + projectId
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const editor = `/project/${projectId}`
const idea = '创建一份关于人工智能基础的简短PPT，包含3页：什么是AI、AI的应用、AI的未来'
const titles = ['什么是AI', 'AI的应用', 'AI的未来']
const draftTitles = titles.map(title => `初稿：${title}`)
const descriptions = titles.map(title => `模拟描述：${title}`)
const filename = 'mock-presentation.pptx'
// Chromium can bypass page.route for same-origin <a download> requests.
// A separate mock origin lets the attachment header trigger the browser download.
const downloadUrl = `http://files.localhost/files/${projectId}/exports/${filename}`
const attachment = Buffer.from('SlideMates mock PPTX attachment\n')

async function mockFullFlow(page: Page) {
  const project = {
    project_id: projectId, creation_type: 'idea', idea_prompt: idea, template_style: '',
    status: 'DRAFT', pages: [] as ProjectPage[],
  }
  const taskId = 'mock-image-task'

  await page.route('https://api.github.com/repos/**', route =>
    route.fulfill({ json: { stargazers_count: 0, forks_count: 0 } }))
  for (const index of titles.keys()) {
    const file = `slide_${index + 1}.jpg`
    await page.route(url => url.pathname === `/files/${projectId}/pages/${file}`, route =>
      route.fulfill({ contentType: 'image/jpeg', path: `e2e/fixtures/${file}` }))
  }
  await page.route(downloadUrl, route => route.fulfill({
    contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    headers: { 'Content-Disposition': `attachment; filename="${filename}"` },
    body: attachment,
  }))

  await mockApi(page, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const endpoint = `${request.method()} ${url.pathname}`
    const reply = (data: unknown, status = 200) => route.fulfill({ status, json: { success: true, data } })
    const { pages } = project

    function stream(event: 'page' | 'description', items: unknown[]) {
      const done = { total: project.pages.length, complete: true, pages: project.pages }
      const frames = items.map(item => `event: ${event}\ndata: ${JSON.stringify(item)}\n\n`)
      return route.fulfill({
        contentType: 'text/event-stream',
        body: frames.join('') + `event: done\ndata: ${JSON.stringify(done)}\n\n`,
      })
    }

    switch (endpoint) {
      case 'GET /api/settings':
        return reply({ description_generation_mode: 'streaming', image_resolution: '2K' })
      case 'GET /api/output-language':
        return reply({ language: 'zh' })
      case 'GET /api/user-templates':
      case 'GET /api/user-style-templates':
        return reply({ templates: [] })
      case 'POST /api/projects': {
        const input = request.postDataJSON()
        expect(input).toMatchObject({ creation_type: 'idea', idea_prompt: idea, template_style: expect.stringMatching(/\S/) })
        project.template_style = input.template_style
        return reply({ project_id: projectId, status: project.status }, 201)
      }
      case `GET ${api}`:
        return reply(project)
      case `GET ${api}/materials`:
        return reply({ materials: [] })
      case `GET /api/reference-files/project/${projectId}`:
        return reply({ files: [] })
      case `POST ${api}/generate/outline/stream`: {
        const outline = pages.length ? titles : draftTitles
        project.status = 'OUTLINE_GENERATED'
        project.pages = outline.map((title, index) => ({
          page_id: `page-${index + 1}`, order_index: index,
          status: 'DRAFT', outline_content: { title, points: [`要点 ${index + 1}`] },
        }))
        return stream('page', project.pages.map(p => ({ index: p.order_index, ...p.outline_content })))
      }
      case `POST ${api}/generate/descriptions/stream`:
        project.status = 'DESCRIPTIONS_GENERATED'
        project.pages = pages.map(p => ({
          ...p, status: 'DESCRIPTION_GENERATED', description_content: { text: descriptions[p.order_index] },
        }))
        return stream('description', project.pages.map(p => ({
          page_index: p.order_index, page_id: p.page_id, ...p.description_content,
        })))
      case `GET ${api}/pages/page-1/image-versions`:
        return reply({ versions: [] })
      case `POST ${api}/generate/images`:
        project.status = 'GENERATING_IMAGES'
        project.pages = pages.map(p => ({ ...p, status: 'QUEUED' }))
        return reply({ task_id: taskId, status: project.status, total_pages: pages.length }, 202)
      case `GET ${api}/tasks/${taskId}`:
        expect(project.status).toBe('GENERATING_IMAGES')
        project.status = 'IMAGES_GENERATED'
        project.pages = pages.map(p => ({
          ...p, status: 'COMPLETED',
          generated_image_url: `/files/${projectId}/pages/slide_${p.order_index + 1}.jpg`,
        }))
        return reply({
          task_id: taskId, status: 'COMPLETED', progress: { total: pages.length, completed: pages.length, failed: 0 },
        })
      case `GET ${api}/export/pptx`:
        return reply({ download_url_absolute: downloadUrl })
      default:
        throw new Error(`Unexpected API request: ${endpoint}`)
    }
  })
}

test.describe('UI-driven E2E test (Mocked Backend)', () => {
  test.setTimeout(2 * 60 * 1000) // 2 minutes max

  test('User Full Flow: Create and export PPT with mocked API', async ({ page }, testInfo) => {
    await mockFullFlow(page)
    await page.goto('/')
    await expect(page).toHaveTitle(/EchoFlow SlideMates/i)
    await button(page, '一句话生成').click()
    await page.getByRole('textbox').fill(idea)
    await page.getByText('使用文字描述风格', { exact: true }).click()
    await page.getByPlaceholder(/描述您想要的 PPT 风格/).fill('简约商务')
    await button(page, '下一步').click()

    await expect(page).toHaveURL(`${editor}/outline`)
    const headings = page.getByRole('main').getByRole('heading', { level: 4 })
    await expect(headings).toHaveText(draftTitles)
    await button(page, '重新生成大纲').click()
    await button(page.getByRole('dialog', { name: '确认重新生成' }), '确定').click()
    await expect(headings).toHaveText(titles)
    await button(page, '下一步').click()

    await expect(page).toHaveURL(`${editor}/detail`)
    await expect(button(page, '批量生成描述')).toBeEnabled()
    await button(page, '批量生成描述').click()
    await expect(page.getByTestId('description-card-content')).toHaveText(descriptions)
    await button(page, '生成图片').click()

    await expect(page).toHaveURL(`${editor}/preview`)
    await button(page, `批量生成图片 (${titles.length})`).click()
    for (const index of titles.keys()) {
      const images = page.getByRole('img', { name: `Slide ${index + 1}`, exact: true })
      await expect.poll(() => images.evaluateAll(nodes =>
        nodes.length > 0 && nodes.every(node => node instanceof HTMLImageElement && node.naturalWidth > 0)
      ), { message: `Slide ${index + 1} should load its fixture image` }).toBe(true)
    }

    const download = await downloadPptx(page)
    const output = testInfo.outputPath(filename)
    await download.saveAs(output)
    expect(await download.failure()).toBeNull()
    expect(download.url()).toBe(downloadUrl)
    expect(download.suggestedFilename()).toBe(filename)
    expect(await readFile(output)).toEqual(attachment)
  })
})
