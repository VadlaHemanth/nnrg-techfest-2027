// Prefer the browser revisions pinned by Playwright. Offline users can point to an existing binary.
export const PW_CHROMIUM_PATH = process.env.PW_CHROMIUM_PATH
export const PW_FIREFOX_PATH = process.env.PW_FIREFOX_PATH

export function chromiumLaunchOptions(extraArgs = []) {
  return {
    executablePath: PW_CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', ...extraArgs],
  }
}
