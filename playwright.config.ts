import { defineConfig } from '@playwright/test'
import { chromiumLaunchOptions, PW_FIREFOX_PATH } from './scripts/browser-launch.mjs'

const chromium = {
  browserName: 'chromium' as const,
  launchOptions: chromiumLaunchOptions([
    '--disable-gpu-compositing',
    '--disable-gpu-rasterization',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ]),
}
const viewport = { width: 1440, height: 900 }
const phone = (name: string, width: number, height: number, model: string, ios = false) => ({
  name,
  use: {
    ...chromium,
    viewport: { width, height },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: ios
      ? `Mozilla/5.0 (iPhone; CPU iPhone OS ${model} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1`
      : `Mozilla/5.0 (Linux; Android 15; ${model}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Mobile Safari/537.36`,
  },
})

export default defineConfig({
  testDir: './e2e',
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4187',
    trace: 'off',
  },
  projects: [
    { name: 'chromium-desktop', use: { ...chromium, viewport } },
    phone('iphone-16-pro-max', 440, 956, '18_0', true),
    phone('galaxy-s25-ultra', 384, 832, 'SM-S938B'),
    phone('pixel-9-pro', 412, 915, 'Pixel 9 Pro'),
    phone('iphone-13-mini', 375, 812, '18_0', true),
    { name: 'webkit-desktop', use: { browserName: 'webkit', viewport } },
    {
      name: 'firefox-desktop',
      use: { browserName: 'firefox', launchOptions: { executablePath: PW_FIREFOX_PATH }, viewport },
    },
  ],
})
