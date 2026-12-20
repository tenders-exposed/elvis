import { Physics, ELVIS_PHYSICS, type PhysicsOptions } from './physics'

/** vis's stabilization, then its live simulation at one step per frame, until the network is
 *  stable or its time (maxMs) or frames (maxFrames) are up; then it stops, and says whether the network came to rest. */
export type LayoutRequest = {
  x: Float64Array, y: Float64Array, links: Uint32Array, iterations: number,
  options?: Partial<PhysicsOptions>, maxFrames?: number,
  /** wall-clock limit for the live phase, in milliseconds */
  maxMs?: number,
}
export type LayoutMessage =
  | { kind: 'progress', done: number, total: number }
  | { kind: 'stabilized', x: Float64Array, y: Float64Array, iterations: number, ms: number, stable: boolean }
  | { kind: 'frame', x: Float64Array, y: Float64Array }
  | { kind: 'done', x: Float64Array, y: Float64Array, stable: boolean }

export function layout(request: LayoutRequest, post: (m: LayoutMessage) => void, later: (f: () => void) => void) {
  const started = performance.now()
  const physics = new Physics(request.x, request.y, request.links, { ...ELVIS_PHYSICS, ...request.options })
  const total = request.iterations, maxFrames = request.maxFrames ?? Infinity, maxMs = request.maxMs ?? 30000
  const finish = () => post({ kind: 'done', x: physics.x.slice(), y: physics.y.slice(), stable: physics.stabilized })
  let done = 0
  // stabilizationProgress, in batches like vis's updateInterval
  while (!physics.stabilized && done < total) {
    physics.tick()
    done++
    if (done % 25 === 0) post({ kind: 'progress', done, total })
  }
  post({ kind: 'stabilized', x: physics.x.slice(), y: physics.y.slice(), iterations: done, ms: Math.ceil(performance.now() - started), stable: physics.stabilized })
  if (physics.stabilized) return finish()
  let frames = 0
  const live = performance.now()
  const frame = () => {
    physics.tick()
    if (physics.stabilized || frames >= maxFrames || performance.now() - live >= maxMs) return finish()
    frames++
    post({ kind: 'frame', x: physics.x.slice(), y: physics.y.slice() })
    later(frame)
  }
  later(frame)
}
