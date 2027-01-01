import { test, expect, type Page } from '@playwright/test';

/** 首页的装饰性 emoji 已换成 lucide 图标 / 直接去掉，避免不同平台字形不一致。 */

async function openHome(page: Page) {
  await page.addInitScript(() => localStorage.setItem('hasSeenHelpModal', 'true'));
  await page.goto('/');
  await expect(page.getByRole('region', { name: /创建演示文稿|Create a presentation/ })).toBeVisible();
}

/** 上传一个假的 pptx，只为触发本地状态，不会发网络请求 */
async function attachFakePptx(page: Page) {
  await page.getByRole('button', { name: /点击或拖拽上传|Click or drop/ }).locator('input[type=file]').setInputFiles({
    name: 'demo.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: Buffer.from('fake pptx for e2e'),
  });
}

test('tagline 不再包含 🍌', async ({ page }) => {
  await openHome(page);
  const tagline = page.getByRole('heading', { level: 1 });
  await expect(tagline).toBeVisible();
  expect(await tagline.textContent()).not.toContain('🍌');
});

test('上传 pptx 的提示 toast 不带 💡 前缀', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /PPT 翻新|PPT Renovation/ }).first().click();

  await attachFakePptx(page);

  const toast = page.getByText(/上传 PDF 可以减少格式转换的时间|Upload a PDF to skip the conversion step/i);
  await expect(toast).toBeVisible({ timeout: 10000 });
  expect(await toast.textContent()).not.toContain('💡');
});

test('已选文件的移除按钮是 lucide 图标而不是 ✕ 字符', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /PPT 翻新|PPT Renovation/ }).first().click();

  await attachFakePptx(page);

  const chip = page.getByText('demo.pptx').first();
  await expect(chip).toBeVisible({ timeout: 10000 });

  const removeBtn = page.getByRole('button', { name: /移除文件|Remove file/ });
  await expect(removeBtn).toBeVisible();
  await expect(removeBtn.locator('svg.lucide-x')).toBeVisible();
  expect(await removeBtn.textContent()).not.toContain('✕');

  // 点一下应当真的能移除
  await removeBtn.click();
  await expect(page.getByText('demo.pptx')).toHaveCount(0);
});
