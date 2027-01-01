import { test, expect } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:3011';

test.use({ locale: 'en-US' });

/**
 * Mock test: Verify disabled button tooltips and i18n strings
 * via page.route() without hitting a real backend.
 */
test.describe('UX Polish – disabled button tooltips (mock)', () => {
  test('export button shows tooltip when images are missing', async ({ page }) => {
    // Mock project with pages that have NO generated images
    const mockProject = {
      data: {
        id: 'proj-1',
        project_id: 'proj-1',
        creation_type: 'idea',
        idea_prompt: 'Test',
        pages: [
          { id: 'p1', order_index: 0, outline_content: { title: 'Page 1', points: [] }, description_content: { text: 'desc' } },
          { id: 'p2', order_index: 1, outline_content: { title: 'Page 2', points: [] }, description_content: { text: 'desc' } },
        ],
      },
    };

    await page.route('**/api/projects/proj-1', (route) => {
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockProject) });
    });

    await page.goto(`${BASE}/project/proj-1/preview`);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const exportBtn = page.getByRole('button', { name: 'Export as PPTX', exact: true });
    await expect(exportBtn).toBeDisabled();
    await expect(exportBtn).toHaveAttribute('title', /2 page.*no images yet/);
  });

  test('next button shows tooltip when descriptions are missing in detail editor', async ({ page }) => {
    const mockProject = {
      data: {
        id: 'proj-2',
        project_id: 'proj-2',
        creation_type: 'idea',
        idea_prompt: 'Test',
        pages: [
          { id: 'p1', order_index: 0, outline_content: { title: 'Page 1', points: [] } },
          { id: 'p2', order_index: 1, outline_content: { title: 'Page 2', points: [] }, description_content: { text: 'has desc' } },
        ],
      },
    };

    await page.route('**/api/projects/proj-2', (route) => {
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockProject) });
    });

    await page.goto(`${BASE}/project/proj-2/detail`);
    const nextBtn = page.getByRole('button', { name: 'Generate Images', exact: true });
    await expect(nextBtn).toBeDisabled();
    await expect(nextBtn).toHaveAttribute('title', /missing descriptions.*1/);
  });
});

test.describe('UX Polish – i18n strings (mock)', () => {
  test('project status text uses i18n (not hardcoded Chinese)', async ({ page }) => {
    const mockProjects = {
      data: {
        projects: [
          {
            id: 'proj-en-1',
            project_id: 'proj-en-1',
            creation_type: 'idea',
            idea_prompt: 'English test',
            pages: [
              { id: 'p1', page_id: 'p1', order_index: 0, outline_content: { title: 'Slide 1', points: [] }, description_content: { text: 'desc' }, generated_image_url: '/img.png' },
            ],
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ],
        total: 1,
      },
    };

    await page.route('**/api/projects**', (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockProjects) });
      } else {
        route.continue();
      }
    });

    await page.goto(`${BASE}/history`);
    await expect(page.getByRole('heading', { name: 'Slide 1' })).toBeVisible({ timeout: 5000 });

    // The status badge should show English text, not Chinese
    const pageContent = await page.textContent('body');
    // In English mode, status should be "Completed" not "已完成"
    expect(pageContent).toContain('Completed');
    expect(pageContent).not.toContain('已完成');
  });

  test('settings page error messages use i18n', async ({ page }) => {
    // Mock settings endpoint to fail
    await page.route('**/api/settings', (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Server error' } }) });
      } else {
        route.continue();
      }
    });

    await page.goto(`${BASE}/settings`);
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveText('Failed to load settings');
    await expect(page.locator('body')).not.toContainText('加载设置失败');
    await expect(page.getByRole('button', { name: 'Save Settings' })).toHaveCount(0);

    await page.unroute('**/api/settings');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('button', { name: 'Save Settings' })).toBeVisible();
  });
});

/**
 * Integration test: Verify i18n works with real backend
 */
test.describe('UX Polish – integration', () => {
  test('settings page loads without hardcoded Chinese in English mode', async ({ page }) => {
    await page.goto(`${BASE}/settings`);
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 5000 });

    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Save/ }).first()).toBeVisible();
  });
});
