import { defineConfig } from '@playwright/test'
import { PW_CHROMIUM_PATH, PW_FIREFOX_PATH } from './scripts/browser-launch.mjs'

export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        browserName: 'chromium',
        launchOptions: {
          executablePath: PW_CHROMIUM_PATH,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
          ],
        },
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'iphone-16-pro-max',
      use: {
        browserName: 'chromium',
        launchOptions: {
          executablePath: PW_CHROMIUM_PATH,
          args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
        viewport: { width: 440, height: 956 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'galaxy-s25-ultra',
      use: {
        browserName: 'chromium',
        launchOptions: {
          executablePath: PW_CHROMIUM_PATH,
          args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
        viewport: { width: 384, height: 832 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'pixel-9-pro',
      use: {
        browserName: 'chromium',
        launchOptions: {
          executablePath: PW_CHROMIUM_PATH,
          args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'iphone-13-mini',
      use: {
        browserName: 'chromium',
        launchOptions: {
          executablePath: PW_CHROMIUM_PATH,
          args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'firefox-desktop',
      use: {
        browserName: 'firefox',
        launchOptions: { executablePath: PW_FIREFOX_PATH },
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
})
