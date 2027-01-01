/**
 * Position-based Page Merge - Mock E2E Tests
 *
 * Verifies that regenerating/refining outline preserves descriptions and images
 * by page position, and that trailing pages are deleted when the new outline is shorter.
 */
import { test, expect, type Page } from '@playwright/test'

const BASE = process.env.BASE_URL || 'http://localhost:3011'
const PROJECT_ID = 'mock-merge-proj'

const INITIAL_PAGES = [
  {
    page_id: 'page-0',
    order_index: 0,
    part: null,
    outline_content: { title: 'Introduction', points: ['overview'] },
    description_content: { text: 'Intro description' },
    generated_image_url: '/files/mock/pages/img-0.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-1',
    order_index: 1,
    part: null,
    outline_content: { title: 'Details', points: ['detail1'] },
    description_content: { text: 'Details description' },
    generated_image_url: '/files/mock/pages/img-1.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-2',
    order_index: 2,
    part: null,
    outline_content: { title: 'Conclusion', points: ['summary'] },
    description_content: { text: 'Conclusion description' },
    generated_image_url: '/files/mock/pages/img-2.jpg',
    status: 'IMAGE_GENERATED',
  },
]

// After refine with fewer pages: positions 0,1 preserved, position 2 deleted
const REFINED_FEWER_PAGES = [
  {
    page_id: 'page-0',
    order_index: 0,
    part: null,
    outline_content: { title: 'New Intro Title', points: ['updated'] },
    description_content: { text: 'Intro description' },
    generated_image_url: '/files/mock/pages/img-0.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-1',
    order_index: 1,
    part: null,
    outline_content: { title: 'New Details Title', points: ['updated'] },
    description_content: { text: 'Details description' },
    generated_image_url: '/files/mock/pages/img-1.jpg',
    status: 'IMAGE_GENERATED',
  },
]

// After refine with more pages: positions 0,1,2 preserved, position 3 new
const REFINED_MORE_PAGES = [
  {
    page_id: 'page-0',
    order_index: 0,
    part: null,
    outline_content: { title: 'Intro Refined', points: ['new'] },
    description_content: { text: 'Intro description' },
    generated_image_url: '/files/mock/pages/img-0.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-1',
    order_index: 1,
    part: null,
    outline_content: { title: 'Details Refined', points: ['new'] },
    description_content: { text: 'Details description' },
    generated_image_url: '/files/mock/pages/img-1.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-2',
    order_index: 2,
    part: null,
    outline_content: { title: 'Conclusion Refined', points: ['new'] },
    description_content: { text: 'Conclusion description' },
    generated_image_url: '/files/mock/pages/img-2.jpg',
    status: 'IMAGE_GENERATED',
  },
  {
    page_id: 'page-3',
    order_index: 3,
    part: null,
    outline_content: { title: 'New Extra Page', points: ['extra'] },
    description_content: null,
    generated_image_url: null,
    status: 'DRAFT',
  },
]

type OutlinePage = typeof INITIAL_PAGES[number] | typeof REFINED_MORE_PAGES[number]

function setupMocks(page: Page, pagesRef: { current: OutlinePage[] }) {
  return Promise.all([
    page.route(`**/api/reference-files/project/${PROJECT_ID}`, route =>
      route.fulfill({ json: { success: true, data: { files: [] } } })
    ),
    page.route(`**/api/projects/${PROJECT_ID}`, async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              project_id: PROJECT_ID,
              creation_type: 'idea',
              idea_prompt: 'test presentation',
              status: 'OUTLINE_GENERATED',
              pages: pagesRef.current,
            },
          }),
        })
      } else {
        await route.continue()
      }
    }),
    page.route('**/files/mock/pages/**', async (route) => {
      const pixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
        'base64'
      )
      await route.fulfill({ status: 200, contentType: 'image/png', body: pixel })
    }),
  ])
}

test.describe('Position-based Page Merge (Mocked)', () => {
  for (const scenario of [
    { name: 'fewer pages remove trailing slides', instruction: '删除最后一页', result: REFINED_FEWER_PAGES },
    { name: 'more pages append a draft', instruction: '增加一页额外内容', result: REFINED_MORE_PAGES },
  ]) {
    test(scenario.name, async ({ page }) => {
      const pagesRef: { current: OutlinePage[] } = { current: INITIAL_PAGES }
      await setupMocks(page, pagesRef)
      await page.route(`**/api/projects/${PROJECT_ID}/refine/outline`, async route => {
        pagesRef.current = scenario.result
        await route.fulfill({ json: { success: true, data: { pages: scenario.result, message: '大纲修改成功' } } })
      })

      await page.goto(`${BASE}/project/${PROJECT_ID}/outline`)
      const titles = page.getByTestId('outline-card').getByRole('heading')
      await expect(titles).toHaveText(INITIAL_PAGES.map(slide => slide.outline_content.title))

      const input = page.getByRole('textbox', { name: /让 AI 修改大纲|Ask AI to edit your outline/ })
      await input.fill(scenario.instruction)
      const updated = page.waitForResponse(response => response.url().endsWith('/refine/outline'))
      await input.press('Control+Enter')
      const response = await updated
      expect(response.ok()).toBeTruthy()
      await expect(titles).toHaveText(scenario.result.map(slide => slide.outline_content.title))
    })
  }

  test('regenerate shows warning dialog mentioning page deletion', async ({ page }) => {
    await setupMocks(page, { current: INITIAL_PAGES })
    await page.goto(`${BASE}/project/${PROJECT_ID}/outline`)
    await expect(page.getByRole('heading', { name: 'Introduction' })).toBeVisible()
    await page.getByRole('button', { name: /重新生成大纲|Regenerate Outline/ }).click()
    const dialog = page.getByRole('dialog', { name: /确认重新生成|Confirm Regeneration/ })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(/删除|removed|deleted/i)
  })
})
