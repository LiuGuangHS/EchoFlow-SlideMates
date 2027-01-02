import { expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'

/** Export through the real UI and capture the browser's attachment download. */
export async function downloadPptx(page: Page) {
  const exportButton = page.getByRole('button', { name: '导出', exact: true })
  await expect(exportButton).toBeEnabled()
  await exportButton.click()
  await page.getByRole('button', { name: '导出为 PPTX', exact: true }).click()
  await expect(page.getByText('PPTX 导出设置')).toBeVisible()

  // Downloads belong to Page, not BrowserContext. Arm the listener before the
  // click so even an immediately available export cannot race past it.
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: '开始导出', exact: true }).click(),
  ])
  return download
}

/** Use the standard library so standalone Docker tests can inspect the saved bytes. */
export function readSlideSettings(file: string): {
  width: number
  height: number
  transitions: string[][]
} {
  const python = process.env.P0_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
  const result = execFileSync(python, ['-I', '-c', `
import json
import sys
from xml.etree import ElementTree
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as archive:
    presentation = ElementTree.fromstring(archive.read('ppt/presentation.xml'))
    size = presentation.find('{*}sldSz')
    slides = presentation.findall('{*}sldIdLst/{*}sldId')
    effects = []
    for number in range(1, len(slides) + 1):
        slide = ElementTree.fromstring(archive.read(f'ppt/slides/slide{number}.xml'))
        effects.append([e.tag.split('}')[-1] for e in slide.findall('{*}transition/*')])
    print(json.dumps(dict(width=int(size.get('cx')), height=int(size.get('cy')), transitions=effects)))
`, file], { encoding: 'utf8' })
  return JSON.parse(result)
}
