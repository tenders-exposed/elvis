/// <reference lib="webworker" />
import { layout, type LayoutRequest } from './layout'

/** Lays a large network out off the main thread; see layout.ts. Frames are paced like animation frames. */
onmessage = ({ data }: MessageEvent<LayoutRequest>) => layout(data, m => postMessage(m), f => setTimeout(f, 16))
