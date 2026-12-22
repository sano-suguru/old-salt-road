// ブラウザの出力先だけを替えて、ゲームのミキサーを通ったステレオPCMを残す。
export function record(seconds: number) {
  let played = 0
  const ctx = new OfflineAudioContext(2, seconds * 24000, 24000)
  Object.assign(window, {
    AudioContext: function () {
      return ctx
    },
  })
  ctx.createStereoPanner = () => {
    played++
    return BaseAudioContext.prototype.createStereoPanner.call(ctx)
  }
  return { ctx, count: () => played }
}

export function encode(buffer: AudioBuffer) {
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1)
  const bytes = new Int16Array(2 * buffer.length)
  for (let i = 0; i < buffer.length; i++) {
    bytes[2 * i] = Math.round(left[i]! * 32767)
    bytes[2 * i + 1] = Math.round(right[i]! * 32767)
  }
  let binary = ''
  const data = new Uint8Array(bytes.buffer)
  for (let i = 0; i < data.length; i += 8192)
    binary += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(binary)
}
