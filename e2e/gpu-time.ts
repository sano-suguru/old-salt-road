// 対応機器だけでGPU区間を記録する。結果が確定するまでCPUを止めず、未着のときは次回へ送る。
export function gpuTime(gl: WebGL2RenderingContext) {
  const ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = gl.getExtension(
    'EXT_disjoint_timer_query_webgl2',
  )
  if (!ext) return undefined
  const target = ext.TIME_ELAPSED_EXT
  const waiting: WebGLQuery[] = [],
    free: WebGLQuery[] = [],
    samples: number[] = []
  let current: WebGLQuery | null = null,
    dropped = 0
  return {
    start() {
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        dropped += waiting.length
        while (waiting.length) gl.deleteQuery(waiting.pop()!)
      }
      while (waiting.length && gl.getQueryParameter(waiting[0]!, gl.QUERY_RESULT_AVAILABLE)) {
        const old = waiting.shift()!
        samples.push(Number(gl.getQueryParameter(old, gl.QUERY_RESULT)) / 1e6)
        free.push(old)
      }
      if (waiting.length >= 24) {
        dropped++
        return
      }
      current = free.pop() ?? gl.createQuery()
      if (current) gl.beginQuery(target, current)
    },
    end() {
      if (!current) return
      gl.endQuery(target)
      waiting.push(current)
      current = null
    },
    finish() {
      for (const q of [...free, ...waiting]) gl.deleteQuery(q)
      return { samples, missed: dropped + waiting.length }
    },
  }
}
