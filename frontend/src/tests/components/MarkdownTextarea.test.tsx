/**
 * MarkdownTextarea 拖放行为测试
 *
 * 覆盖 onDocumentFiles prop 的文件拆分逻辑：图片 vs 非图片。
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { MarkdownTextarea } from '@/components/shared/MarkdownTextarea'
import { getMarkdownImages, persistedMarkdown } from '@/utils/markdownImages'

// 工具：创建一个带指定 name + MIME 类型的 File
const makeFile = (name: string, type: string) => new File(['dummy'], name, { type })

it('keeps escaped material captions and removes only the selected occurrence of a repeated URL', () => {
  const image = '![第 \\[1\\] 版](/files/materials/sample.png)'
  const value = image + '\n![第二版](/files/materials/sample.png)'
  const onChange = vi.fn()
  render(<MarkdownTextarea value={value} onChange={onChange} />)
  expect(screen.getByRole('img', { name: '第 [1] 版' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /第二版/ }))
  expect(onChange).toHaveBeenCalledWith(image)

  const saved = persistedMarkdown(image.replace('](/files', '](resolving:/files') + '![临时](uploading:blob:pending)')
  expect(saved).toBe(image)
  expect(getMarkdownImages(saved)).toEqual([{ alt: '第 [1] 版', url: '/files/materials/sample.png', raw: image }])
})

// 工具：向目标派发合成 drop 事件，携带 dataTransfer.files。
// 因为 jsdom 的 DataTransfer 不会自动填充 files，这里显式挂载 file list。
const dropFiles = async (target: HTMLElement, files: File[]) => {
  const dataTransfer = {
    files,
    items: files.map(f => ({ kind: 'file' as const, type: f.type, getAsFile: () => f })),
    types: ['Files'],
  }
  // react-dropzone resolves files from DataTransfer items asynchronously.
  await act(async () => { fireEvent.drop(target, { dataTransfer }) })
}

describe('MarkdownTextarea drop handling', () => {
  it('when onDocumentFiles is provided, images go to onFiles and non-images go to onDocumentFiles', async () => {
    const onFiles = vi.fn()
    const onDocumentFiles = vi.fn()
    render(
      <MarkdownTextarea
        value=""
        onChange={() => {}}
        onFiles={onFiles}
        onDocumentFiles={onDocumentFiles}
      />
    )

    const editor = screen.getByRole('textbox')
    const img = makeFile('cat.png', 'image/png')
    const pdf = makeFile('report.pdf', 'application/pdf')
    await dropFiles(editor, [img, pdf])

    expect(onFiles).toHaveBeenCalledTimes(1)
    expect(onFiles).toHaveBeenCalledWith([img])
    expect(onDocumentFiles).toHaveBeenCalledTimes(1)
    expect(onDocumentFiles).toHaveBeenCalledWith([pdf])
  })

  it('when onDocumentFiles is NOT provided, all dropped files go to onFiles (legacy)', async () => {
    const onFiles = vi.fn()
    render(
      <MarkdownTextarea
        value=""
        onChange={() => {}}
        onFiles={onFiles}
      />
    )

    const editor = screen.getByRole('textbox')
    const img = makeFile('cat.png', 'image/png')
    const pdf = makeFile('report.pdf', 'application/pdf')
    await dropFiles(editor, [img, pdf])

    expect(onFiles).toHaveBeenCalledTimes(1)
    expect(onFiles).toHaveBeenCalledWith([img, pdf])
  })

  it('does not call onFiles when dropped files contain only documents', async () => {
    const onFiles = vi.fn()
    const onDocumentFiles = vi.fn()
    render(
      <MarkdownTextarea
        value=""
        onChange={() => {}}
        onFiles={onFiles}
        onDocumentFiles={onDocumentFiles}
      />
    )

    const editor = screen.getByRole('textbox')
    const pdf = makeFile('report.pdf', 'application/pdf')
    const docx = makeFile(
      'notes.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
    await dropFiles(editor, [pdf, docx])

    expect(onFiles).not.toHaveBeenCalled()
    expect(onDocumentFiles).toHaveBeenCalledWith([pdf, docx])
  })

  it('does not call onDocumentFiles when dropped files contain only images', async () => {
    const onFiles = vi.fn()
    const onDocumentFiles = vi.fn()
    render(
      <MarkdownTextarea
        value=""
        onChange={() => {}}
        onFiles={onFiles}
        onDocumentFiles={onDocumentFiles}
      />
    )

    const editor = screen.getByRole('textbox')
    const png = makeFile('a.png', 'image/png')
    const jpg = makeFile('b.jpg', 'image/jpeg')
    await dropFiles(editor, [png, jpg])

    expect(onDocumentFiles).not.toHaveBeenCalled()
    expect(onFiles).toHaveBeenCalledWith([png, jpg])
  })
})
