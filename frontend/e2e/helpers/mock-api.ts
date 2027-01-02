import type { Page, Route } from '@playwright/test'

/** An isolated API fixture must answer the same startup check as a server with no access code. */
export async function mockApi(page: Page, respond: (route: Route) => Promise<void>) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    if (new URL(route.request().url()).pathname === '/api/access-code/check') {
      return route.fulfill({ json: { success: true, data: { enabled: false } } })
    }
    return respond(route)
  })
}
