import { expect, test } from '@playwright/test'

const place = 'https://www.google.com/maps/place/Nalla+Narasimha+Reddy+Education+Society%E2%80%99s+Group+of+Institutions/@17.4022569,78.6506075,18.5z/data=!4m6!3m5!1s0x3bcb90cedb836e63:0xae409c5cd6f1ce0c!8m2!3d17.4025142!4d78.6526669!16s%2Fm%2F0zrq8db?hl=en-IN&entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D'

test('one lazy NNRG map keeps its size and shares the directions pin', async ({ page }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => { release = resolve })
  const requests: string[] = []
  await page.route('https://www.google.com/maps/**', async (route) => {
    requests.push(decodeURIComponent(route.request().url()))
    await pending
    await route.fulfill({ contentType: 'text/html', body: '<main>Campus map</main>' })
  })
  await page.goto('/?fx=lite')
  const arrival = page.locator('#arrive')
  const frame = arrival.locator('iframe')
  const placeholder = arrival.getByText('Loading campus map…')
  await expect(arrival.getByRole('radiogroup')).toHaveCount(0)
  await expect(arrival.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute('href', place)
  await expect(frame).toHaveCount(0)
  expect(requests).toEqual([])
  // Before scrolling, the wrapped directions controls still need their full
  // height so the footer home link never shares their touch target.
  const footerGap = await arrival.evaluate(el => {
    const last = el.querySelector('button')!.getBoundingClientRect()
    return document.querySelector('footer a[href="/"]')!.getBoundingClientRect().top - last.bottom
  })
  expect(footerGap).toBeGreaterThanOrEqual(24)

  await arrival.scrollIntoViewIfNeeded()
  await expect.poll(() => requests.length).toBe(1)
  expect(requests[0]).toContain('/maps/embed?pb=')
  expect(requests[0]).toContain('!2d78.6526669!3d17.4025142')
  expect(requests[0]).toContain('0x3bcb90cedb836e63:0xae409c5cd6f1ce0c')
  await expect(placeholder).toBeVisible()
  const before = await placeholder.boundingBox()
  release()
  await expect(frame).toBeVisible()
  await expect(placeholder).toHaveCount(0)
  const after = await frame.boundingBox()
  expect(after?.width).toBe(before?.width)
  expect(after?.height).toBe(before?.height)

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({ coords: { latitude: 12, longitude: 34 } } as GeolocationPosition),
      },
    })
    window.open = (url) => {
      document.body.dataset.directions = String(url)
      return null
    }
  })
  await arrival.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.locator('body')).toHaveAttribute(
    'data-directions', 'https://www.google.com/maps/dir/?api=1&origin=12,34&destination=17.4025142,78.6526669',
  )
})
