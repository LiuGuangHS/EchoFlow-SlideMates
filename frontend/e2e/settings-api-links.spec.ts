import { test, expect } from '@playwright/test';

test.describe('Settings page API key labels and links', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
  });

  test('Baidu section title should not contain OCR', async ({ page }) => {
    const baiduSection = page.locator('h2').filter({ hasText: /百度配置|Baidu Configuration/ });
    await expect(baiduSection).toBeVisible();
    await expect(page.locator('h2').filter({ hasText: /百度 OCR 配置|Baidu OCR Configuration/ })).not.toBeVisible();
  });

  test('Baidu API Key label should not contain OCR', async ({ page }) => {
    const baiduLabel = page.locator('label').filter({ hasText: /百度 API Key|Baidu API Key/ });
    await expect(baiduLabel).toBeVisible();
    await expect(page.locator('label:has-text("百度 OCR API Key")')).not.toBeVisible();
  });

  test('MinerU Token field has application link', async ({ page }) => {
    const mineruLink = page.locator('a[href="https://mineru.net/apiManage/token"]');
    await expect(mineruLink).toBeVisible();
    await expect(mineruLink).toHaveAttribute('target', '_blank');
  });

  test('Baidu API Key field has application link', async ({ page }) => {
    const baiduLink = page.locator('a[href="https://console.bce.baidu.com/iam/#/iam/apikey/list"]');
    await expect(baiduLink).toBeVisible();
    await expect(baiduLink).toHaveAttribute('target', '_blank');
  });

  test('both key setup links point to EchoFlowAPI', async ({ page }) => {
    const targetUrl = 'https://api.echoflow.cn/';
    const legacyUrl = 'https://api.inferera.com/';
    const blockedHost = ['aihubmix', 'com'].join('.');

    const links = page.getByRole('link', { name: /EchoFlowAPI/ });
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', targetUrl);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await expect(page.locator(`a[href^="${legacyUrl}"]`)).toHaveCount(0);
    await expect(page.locator(`a[href*="${blockedHost}"]`)).toHaveCount(0);
  });

  test('EchoFlowAPI setup guide covers wallet, token and key entry', async ({ page }) => {
    await expect(page.locator('li').filter({ hasText: /Console.*钱包.*充值|Console.*top-up.*Wallet/ })).toBeVisible();
    await expect(page.locator('li').filter({ hasText: /充值后.*API令牌.*智能自动|After topping up.*API Tokens.*Smart Auto/ })).toBeVisible();
    await expect(page.locator('li').filter({ hasText: /复制API Keys|Copy API Keys/ })).toBeVisible();
  });
});
