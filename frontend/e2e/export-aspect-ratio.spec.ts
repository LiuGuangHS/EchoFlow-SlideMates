import { test as base, expect, type Download, type Page } from '@playwright/test'
import { seedProjectWithImages } from './helpers/seed-project'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { downloadPptx, readSlideSettings } from './helpers/download-pptx'

const test = base.extend<{ preview: Page }>({
  preview: async ({ page, request, baseURL }, use) => {
    const { projectId } = await seedProjectWithImages(baseURL!, 1)
    const projectUrl = `/api/projects/${projectId}`
    try {
      // Keep the source image at 16:9 so only the project's canvas can supply 4:3.
      const updated = await request.put(projectUrl, { data: { image_aspect_ratio: '4:3' } })
      await expect(updated).toBeOK()
      expect((await updated.json()).data.image_aspect_ratio).toBe('4:3')
      await page.goto(`/project/${projectId}/preview`)
      await use(page)
    } finally {
      await expect(await request.delete(projectUrl)).toBeOK()
      expect((await request.get(projectUrl)).status()).toBe(404)
    }
  },
})

async function saveDownload(download: Download, file: string) {
  await download.saveAs(file)
  expect(await download.failure()).toBeNull()
  expect(extname(download.suggestedFilename()).toLowerCase()).toBe(extname(file))
}

function expectFourByThree(width: number, height: number) {
  expect(width).toBeGreaterThan(0)
  expect(height).toBeGreaterThan(0)
  expect(width / height).toBeCloseTo(4 / 3, 4)
}

test.describe('Export aspect ratio', () => {
  test('PDF export uses 4:3 page dimensions', async ({ preview }, testInfo) => {
    await preview.getByRole('button', { name: '导出', exact: true }).click()
    const [download] = await Promise.all([
      preview.waitForEvent('download'),
      preview.getByRole('button', { name: '导出为 PDF', exact: true }).click(),
    ])
    const file = testInfo.outputPath('aspect-4-3.pdf')
    await saveDownload(download, file)

    const pdf = readFileSync(file, 'latin1')
    expect(pdf.slice(0, 5)).toBe('%PDF-')
    const mediaBoxes = [...pdf.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)]
    expect(mediaBoxes).toHaveLength(1)
    const bounds = mediaBoxes[0][1].trim().split(/\s+/).map(Number)
    expect(bounds).toHaveLength(4)
    const [left, bottom, right, top] = bounds
    expectFourByThree(right - left, top - bottom)
  })

  test('PPTX export uses 4:3 slide dimensions', async ({ preview }, testInfo) => {
    const file = testInfo.outputPath('aspect-4-3.pptx')
    await saveDownload(await downloadPptx(preview), file)

    const { width, height, transitions } = readSlideSettings(file)
    expect(transitions).toEqual([[]])
    expectFourByThree(width, height)
  })
})
