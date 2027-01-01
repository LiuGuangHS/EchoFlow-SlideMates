import { test, expect, type Page } from '@playwright/test'
import type { Project } from '../src/types'
import { addPage, createProject, getProject } from './helpers/seed-template-project'

const PROJECT_ID = 'queued-status-mock'
const PAGE_IDS = ['p-1', 'p-2', 'p-3', 'p-4']

/** Page status badges rendered by the left slide rail (the properties drawer also has one). */
const sidebarBadges = (page: Page) =>
  page.locator('aside').first().locator('[data-testid="status-badge"]')

function makePage(id: string, idx: number, status: string, hasImage: boolean) {
  return {
    page_id: id,
    order_index: idx,
    outline_content: { title: `Slide ${idx + 1}`, points: ['pt'] },
    description_content: { text: `Desc ${idx + 1}` },
    generated_image_url: hasImage ? `/files/${PROJECT_ID}/pages/${id}_v1.jpg` : null,
    status,
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-01T00:00:00',
  }
}

function projectJson(pages: ReturnType<typeof makePage>[], projectStatus = 'COMPLETED') {
  return {
    success: true,
    data: {
      id: PROJECT_ID,
      creation_type: 'idea',
      idea_prompt: 'test',
      status: projectStatus,
      template_style: 'default',
      image_aspect_ratio: '16:9',
      pages,
      created_at: '2026-01-01T00:00:00',
      updated_at: '2026-01-01T00:00:00',
    },
  }
}

async function mockCommonRoutes(page: Page) {
  await page.route('**/api/access-code/check', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{"enabled":false}}' }))
  await page.route('**/api/user-templates', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{"templates":[]}}' }))
  await page.route('**/api/projects/*/pages/*/image-versions', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{"versions":[]}}' }))
  await page.route('**/files/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from([0xff, 0xd8, 0xff, 0xe0]) }))
}

// ─── Mock tests ───

test.describe('QUEUED status during batch image generation (mock)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('hasSeenHelpModal', 'true'))
  })

  test('badges show QUEUED status for pages waiting in queue', async ({ page }) => {
    await mockCommonRoutes(page)

    // Mix of statuses: 1 generating, 3 queued (simulating batch generation with concurrency limit)
    const pages = [
      makePage('p-1', 0, 'GENERATING', false),
      makePage('p-2', 1, 'QUEUED', false),
      makePage('p-3', 2, 'QUEUED', false),
      makePage('p-4', 3, 'QUEUED', false),
    ]
    await page.route(`**/api/projects/${PROJECT_ID}`, (r) => {
      if (r.request().method() === 'GET') {
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(projectJson(pages, 'GENERATING_IMAGES')) })
      }
      return r.continue()
    })

    await page.goto(`/project/${PROJECT_ID}/preview`)
    const badges = sidebarBadges(page)
    await expect(badges.first()).toBeVisible({ timeout: 10000 })

    // First page should be GENERATING
    await expect(badges.nth(0)).toHaveAttribute('data-status', 'GENERATING')
    // Remaining pages should be QUEUED
    for (let i = 1; i < 4; i++) {
      await expect(badges.nth(i)).toHaveAttribute('data-status', 'QUEUED')
    }
  })

  test('badges transition from QUEUED → GENERATING → COMPLETED', async ({ page }) => {
    await mockCommonRoutes(page)

    // Phase 1: all pages QUEUED
    // Phase 2: 2 generating, 2 queued
    // Phase 3: all completed
    let phase: 'queued' | 'partial' | 'completed' = 'queued'

    await page.route(`**/api/projects/${PROJECT_ID}`, (r) => {
      if (r.request().method() !== 'GET') return r.continue()
      if (phase === 'queued') {
        const pages = PAGE_IDS.map((id, i) => makePage(id, i, 'QUEUED', false))
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(projectJson(pages, 'GENERATING_IMAGES')) })
      }
      if (phase === 'partial') {
        const pages = [
          makePage('p-1', 0, 'GENERATING', false),
          makePage('p-2', 1, 'GENERATING', false),
          makePage('p-3', 2, 'QUEUED', false),
          makePage('p-4', 3, 'QUEUED', false),
        ]
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(projectJson(pages, 'GENERATING_IMAGES')) })
      }
      const pages = PAGE_IDS.map((id, i) => makePage(id, i, 'COMPLETED', true))
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(projectJson(pages)) })
    })

    await page.goto(`/project/${PROJECT_ID}/preview`)
    const badges = sidebarBadges(page)
    await expect(badges.first()).toBeVisible({ timeout: 10000 })

    // Phase 1: all QUEUED
    for (let i = 0; i < 4; i++) {
      await expect(badges.nth(i)).toHaveAttribute('data-status', 'QUEUED')
    }

    // Phase 2: partial progress
    phase = 'partial'
    await page.evaluate(() => location.reload())
    await expect(badges.first()).toBeVisible({ timeout: 10000 })
    await expect(badges.nth(0)).toHaveAttribute('data-status', 'GENERATING')
    await expect(badges.nth(1)).toHaveAttribute('data-status', 'GENERATING')
    await expect(badges.nth(2)).toHaveAttribute('data-status', 'QUEUED')
    await expect(badges.nth(3)).toHaveAttribute('data-status', 'QUEUED')

    // After a reload there are no local task IDs. The open preview must
    // continue updating on its own as the server finishes the remaining pages.
    phase = 'completed'
    for (let i = 0; i < 4; i++) {
      await expect(badges.nth(i)).toHaveAttribute('data-status', 'COMPLETED', { timeout: 10000 })
    }
  })

  test('QUEUED pages show skeleton in slide cards', async ({ page }) => {
    await mockCommonRoutes(page)

    const pages = [
      makePage('p-1', 0, 'QUEUED', false),
      makePage('p-2', 1, 'QUEUED', false),
    ]
    await page.route(`**/api/projects/${PROJECT_ID}`, (r) => {
      if (r.request().method() === 'GET') {
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(projectJson(pages, 'GENERATING_IMAGES')) })
      }
      return r.continue()
    })

    await page.goto(`/project/${PROJECT_ID}/preview`)

    // Skeleton elements (animate-shimmer) should be visible for QUEUED pages
    const skeletons = page.locator('.animate-shimmer')
    await expect(skeletons.first()).toBeVisible({ timeout: 10000 })
    const count = await skeletons.count()
    expect(count).toBeGreaterThanOrEqual(2)
  })
})

// ─── Integration test (real backend) ───

test.describe('QUEUED status (integration)', () => {
  test('batch generate sets pages to QUEUED status in backend', async ({ baseURL, request }) => {
    const backend = baseURL || 'http://localhost:3011'
    // Idea creation leaves the outline empty until the editor opens. Seed real
    // pages here so the queue is exercised even with no outline generation.
    const id = await createProject(backend)
    for (let i = 0; i < 3; i++) {
      await addPage(backend, id, i, { title: 'Slide ' + (i + 1), description: 'Queue test ' + (i + 1) })
    }
    const response = await request.post(backend + '/api/projects/' + id + '/generate/images', {
      data: { max_workers: 1 },
    })
    if (response.status() !== 202) {
      const reason = await response.text()
      test.skip(/api.?key|credentials|not configured|未配置/i.test(reason), 'No image provider configured')
      expect(response.status()).toBe(202)
    }

    const { pages }: Project = await getProject(backend, id)
    expect(pages).toHaveLength(3)
    for (const page of pages) expect(['QUEUED', 'GENERATING']).toContain(page.status)
    expect(pages.filter(page => page.status === 'GENERATING').length).toBeLessThanOrEqual(1)
    expect(pages.filter(page => page.status === 'QUEUED').length).toBeGreaterThanOrEqual(2)
  })
})
