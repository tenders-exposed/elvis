/// <reference lib="webworker" />
import { Physics, ELVIS_PHYSICS } from './physics'

/** Runs vis's stabilization off the main thread, then keeps simulating one step per frame,
 *  as vis does live, until the network is stable. */
export type LayoutRequest = { x: Float64Array, y: Float64Array, links: Uint32Array, iterations: number }
export type LayoutMessage =
  | { kind: 'progress', done: number, total: number }
  | { kind: 'stabilized', x: Float64Array, y: Float64Array, iterations: number, ms: number, stable: boolean }
  | { kind: 'frame', x: Float64Array, y: Float64Array }
  | { kind: 'done', x: Float64Array, y: Float64Array }

const post = (message: LayoutMessage) => postMessage(message)

onmessage = ({ data }: MessageEvent<LayoutRequest>) => {
  const started = performance.now()
  const physics = new Physics(data.x, data.y, data.links, ELVIS_PHYSICS)
  const total = data.iterations
  let done = 0
  // stabilizationProgress, in batches like vis's updateInterval
  while (!physics.stabilized && done < total) {
    physics.tick()
    done++
    if (done % 25 === 0) post({ kind: 'progress', done, total })
  }
  post({ kind: 'stabilized', x: physics.x.slice(), y: physics.y.slice(), iterations: done, ms: Math.ceil(performance.now() - started), stable: physics.stabilized })
  if (physics.stabilized) return post({ kind: 'done', x: physics.x.slice(), y: physics.y.slice() })
  // vis's live simulation: one tick per animation frame, for at most a minute
  let frames = 0
  const frame = () => {
    physics.tick()
    if (physics.stabilized || ++frames > 3600) post({ kind: 'done', x: physics.x.slice(), y: physics.y.slice() })
    else {
      post({ kind: 'frame', x: physics.x.slice(), y: physics.y.slice() })
      setTimeout(frame, 16)
    }
  }
  frame()
}
