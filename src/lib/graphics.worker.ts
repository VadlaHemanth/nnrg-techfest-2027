import { probeGraphics } from './graphicsProbe'

self.postMessage(probeGraphics(new OffscreenCanvas(1, 1)))
