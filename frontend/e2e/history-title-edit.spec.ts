import { test, expect } from '@playwright/test'

test.describe('History title editing', () => {
  test('mock: editing title keeps dark theme input readable and updates displayed title', async ({ page }) => {
    const projectId = 'history-edit-mock'
    let projects = [
      {
        id: projectId,
        project_id: projectId,
        project_title: '显式项目标题',
        idea_prompt: '旧项目标题',
        status: 'DRAFT',
        created_at: '2026-05-05T10:00:00.000Z',
        updated_at: '2026-05-05T10:00:00.000Z',
        pages: [
          {
            id: 'page-1',
            page_id: 'page-1',
            order_index: 0,
            status: 'DRAFT',
            outline_content: { title: 'Slide 01 - 封面', points: [] },
          },
        ],
      },
    ]

    await page.addInitScript(() => {
      localStorage.setItem('banana-slides-theme', 'dark')
    })

    await page.route('**/api/access-code/check', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { enabled: false } }),
      })
    })

    await page.route('**/api/projects?**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            projects,
            total: projects.length,
            limit: 5,
            offset: 0,
          },
        }),
      })
    })

    await page.route(`**/api/projects/${projectId}/pages/page-1/outline`, async (route) => {
      const body = route.request().postDataJSON() as { outline_content: { title: string, points: string[] } }
      projects = projects.map((project) => ({
        ...project,
        pages: project.pages.map((pageItem) => (
          pageItem.page_id === 'page-1'
            ? {
                ...pageItem,
                outline_content: {
                  ...pageItem.outline_content,
                  title: body.outline_content.title,
                },
              }
            : pageItem
        )),
      }))

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: projects[0].pages[0],
        }),
      })
    })

    await page.goto('/history')
    await expect(page.getByRole('heading', { name: '显式项目标题', exact: true })).toBeVisible()

    await page.getByRole('heading', { name: '显式项目标题', exact: true }).click()
    const input = page.locator('input[type="text"]').first()
    await expect(input).toBeVisible()
    await expect(page.locator('html')).toHaveClass(/dark/)
    const contrast = await input.evaluate(element => {
      function luminance(color: string) {
        const [red, green, blue] = (color.match(/\d+/g) ?? []).map(value => {
          const channel = Number(value) / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue
      }
      const style = getComputedStyle(element)
      return (luminance(style.color) + 0.05) / (luminance(style.backgroundColor) + 0.05)
    })
    expect(contrast).toBeGreaterThanOrEqual(4.5)

    await page.route(`**/api/projects/${projectId}`, async (route) => {
      const body = route.request().postDataJSON() as { project_title: string }
      projects = projects.map((project) => ({
        ...project,
        project_title: body.project_title,
      }))

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: projects[0],
        }),
      })
    })

    await input.fill('新的封面标题')
    await input.press('Enter')

    await expect(page.getByRole('heading', { name: '新的封面标题', exact: true })).toBeVisible()
  })

  test('integration: editing untitled project title persists after reload', async ({ page }) => {
    const frontendUrl = process.env.BASE_URL || 'http://localhost:3011'
    const frontendPort = parseInt(new URL(frontendUrl).port || '3011', 10)
    const backendUrl = `http://localhost:${frontendPort + 2000}`

    const createResponse = await fetch(`${backendUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_type: 'idea',
        idea_prompt: '未命名项目',
      }),
    })
    const created = await createResponse.json()
    const projectId = created.data?.project_id as string
    expect(projectId).toBeTruthy()

    try {
      // The pagination suite can create eight newer projects while this page reloads.
      await page.addInitScript(() => localStorage.setItem('history_page_size', '24'))
      await page.goto('/history')
      const card = page.locator(`article[data-project-id="${projectId}"]`)
      await card.getByRole('heading', { name: '未命名项目', exact: true }).click()
      const input = card.getByRole('textbox', { name: '修改项目名称' })
      await input.fill('真实持久化后的标题')
      await input.press('Enter')

      await expect(card.getByRole('heading', { name: '真实持久化后的标题', exact: true })).toBeVisible()

      await page.reload()
      await expect(card.getByRole('heading', { name: '真实持久化后的标题', exact: true })).toBeVisible()
    } finally {
      await fetch(`${backendUrl}/api/projects/${projectId}`, { method: 'DELETE' })
    }
  })
})
