import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { downloadPptx } from './helpers/download-pptx'
import type { Page as Slide, Project } from '../src/types'

const nightly = process.env.NIGHTLY_E2E === '1'
const idea = nightly
  ? '创建恰好2页的人工智能基础PPT。第1页介绍什么是AI，第2页介绍AI的应用。每页一个简短要点。这两页是全部页面，封面和结语也计入总页数。'
  : '创建一份关于人工智能基础的简短PPT，包含3页：什么是AI、AI的应用、AI的未来'

async function createFromIdea(page: Page, prompt: string) {
  await page.addInitScript(() => localStorage.setItem('hasSeenHelpModal', 'true'))
  await page.goto('/')
  await expect(page).toHaveTitle(/EchoFlow SlideMates/i)
  const composer = page.getByRole('region', { name: '创建演示文稿' })
  await composer.getByRole('button', { name: '一句话生成' }).click()
  await composer.getByRole('textbox').fill(prompt)
  const created = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/projects'
  )
  await composer.getByRole('button', { name: '下一步', exact: true }).click()
  const response = await created
  expect(response.ok()).toBeTruthy()
  const { data } = await response.json()
  await expect(page).toHaveURL(new RegExp('/project/' + data.project_id + '/outline$'))
}

test('User Full Flow: Create and export PPT in browser', async ({ page }, testInfo) => {
  test.setTimeout(25 * 60 * 1000)
  await createFromIdea(page, idea)
  const outlineItems = page.getByTestId('outline-card')
  await expect(outlineItems.first()).toBeVisible({ timeout: 300000 })
  await expect(page.getByRole('button', { name: '重新生成大纲', exact: true })).toBeEnabled({ timeout: 300000 })

  if (nightly) {
    // A model may add a cover or conclusion despite the requested page count.
    const projectId = new URL(page.url()).pathname.split('/')[2]
    const projectUrl = `/api/projects/${projectId}`
    const project = await page.request.get(projectUrl)
    await expect(project).toBeOK()
    const { data: { pages } } = await project.json() as { data: Pick<Project, 'pages'> }
    const surplusPages = pages.slice(2)
    if (pages.length === 2) {
      // Always exercise the trimming path, even when the model follows the requested page count.
      const extra = await page.request.post(`${projectUrl}/pages`, {
        data: { order_index: 2, outline_content: { title: 'Nightly cleanup fixture', points: [] } },
      })
      await expect(extra).toBeOK()
      const { data: extraPage } = await extra.json() as { data: Slide }
      surplusPages.push(extraPage)
    }
    for (const { page_id } of surplusPages) {
      expect(page_id, 'Surplus page ID from the project API').toBeTruthy()
      await expect(await page.request.delete(`${projectUrl}/pages/${page_id}`)).toBeOK()
    }
    if (surplusPages.length > 0) {
      console.log(`✓ Removed ${surplusPages.length} surplus outline page(s)`)
      await page.reload()
    }
    await expect(outlineItems).toHaveCount(2)
  }
  const pageCount = await outlineItems.count()
  expect(pageCount).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('e2e-outline-generated.png') })
  await page.getByRole('button', { name: '下一步', exact: true }).click()
  await expect(page).toHaveURL(/\/project\/[^/]+\/detail$/)
  await page.getByRole('button', { name: '批量生成描述' }).click()
  const preview = page.getByRole('button', { name: '生成图片', exact: true })
  await expect(preview).toBeEnabled({ timeout: 300000 })
  const cards = page.getByTestId('description-card')
  await expect(cards).toHaveCount(pageCount)
  await page.screenshot({ path: testInfo.outputPath('e2e-descriptions-generated.png') })

  const retry = cards.first().getByRole('button', { name: '重新生成', exact: true })
  await retry.click()
  const dialog = page.getByRole('dialog', { name: '确认重新生成' })
  const regenerated = page.waitForResponse('**/pages/*/generate/description', { timeout: 120000 })
  await dialog.getByRole('button', { name: '确定', exact: true }).click()
  expect((await regenerated).ok()).toBeTruthy()
  await expect(dialog).toBeHidden()
  await expect(retry).toBeEnabled({ timeout: 120000 })
  await page.screenshot({ path: testInfo.outputPath('e2e-single-card-retry.png') })

  await preview.click()
  await expect(page).toHaveURL(/\/project\/[^/]+\/preview$/)
  await page.getByTestId('template-menu').click()
  await page.getByRole('button', { name: '更换模板', exact: true }).click()
  const picker = page.getByRole('dialog', { name: '更换模板' })
  const uploaded = page.waitForResponse(response =>
    response.request().method() === 'POST' && response.url().endsWith('/template')
  )
  await picker.getByRole('button', { name: '商务建筑', exact: true }).click()
  expect((await uploaded).ok()).toBeTruthy()
  await expect(picker).toBeHidden()

  const imageJob = page.waitForResponse('**/generate/images', { timeout: 60000 })
  await page.getByRole('button', { name: /批量生成图片/ }).click()
  const warning = page.getByRole('dialog', { name: '1K分辨率警告' })
  // The resolution check reads settings asynchronously before it can open the dialog.
  const needsConfirmation = await Promise.race([
    warning.waitFor({ state: 'visible', timeout: 60000 }).then(() => true),
    imageJob.then(() => false),
  ])
  if (nightly) expect(needsConfirmation).toBe(true)
  if (needsConfirmation) {
    await warning.getByRole('button', { name: '仍然生成', exact: true }).click()
  }
  expect((await imageJob).ok()).toBeTruthy()

  // Count only the filmstrip. The active slide also appears on the main canvas.
  const thumbnails = page.locator('aside').filter({ has: page.getByRole('button', { name: /批量生成图片/ }) })
  await expect(thumbnails.locator('[data-status="COMPLETED"]')).toHaveCount(pageCount, { timeout: 900000 })
  await expect(thumbnails.getByRole('img', { name: /^Slide \d+$/ })).toHaveCount(pageCount)
  await expect(page.getByRole('main').getByRole('img', { name: 'Slide 1', exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('e2e-images-generated.png') })

  const download = await downloadPptx(page)
  expect(download.suggestedFilename()).toMatch(/\.pptx$/i)
  // nightly.yml reads this path from the host before checking the deck in Docker.
  const output = nightly ? 'test-results/nightly.pptx' : testInfo.outputPath('presentation.pptx')
  await download.saveAs(output)
  expect(await download.failure()).toBeNull()
  const bytes = await readFile(output)
  expect(bytes.length).toBeGreaterThan(1000)
  expect(bytes.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  for (let number = 1; number <= pageCount; number++) {
    expect(bytes.includes(Buffer.from(`ppt/slides/slide${number}.xml`))).toBe(true)
  }
  await page.screenshot({ path: testInfo.outputPath('e2e-final.png'), fullPage: true })
})

test('User flow verification: Only verify UI interactions, do not wait for AI generation', async ({ page }) => {
  await createFromIdea(page, 'E2E test project')
  await expect(page.getByRole('heading', { name: '编辑大纲' })).toBeVisible()
})
