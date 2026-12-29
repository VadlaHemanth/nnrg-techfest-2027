export const CHROME_PATH = '/usr/bin/google-chrome'
export const PW_CHROMIUM_PATH = '/home/ubuntu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'
export const PW_FIREFOX_PATH = '/home/ubuntu/.cache/ms-playwright/firefox-1555/firefox/firefox'
export const PW_WEBKIT_DIR = '/home/ubuntu/.cache/ms-playwright/webkit-2370'

export function chromiumLaunchOptions(extraArgs = []) {
  return {
    executablePath: PW_CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', ...extraArgs],
  }
}
