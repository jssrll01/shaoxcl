const F = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 }
const SONG = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2'

export function createAudio(url) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  ctx.resume()
  const an = ctx.createAnalyser()
  an.fftSize = 256
  an.connect(ctx.destination)
  const bins = new Uint8Array(an.frequencyBinCount)
  let timer, stopped = false

  const tone = (freq, at, dur, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(an)
    o.start(at)
    o.stop(at + dur)
  }
  const synth = () => {
    if (stopped) return
    let t = ctx.currentTime + 0.1
    const start = t
    for (const n of SONG.split(' ')) {
      tone(F[n[0]], t, 1.2, 0.16)
      tone(t % 2 < 1 ? 130.81 : 98, t, 0.5, 0.12)
      t += Number(n.slice(1)) * 0.45
    }
    timer = setTimeout(synth, (t - start + 1) * 1000)
  }
  const file = async () => {
    try {
      const data = await (await fetch(url)).arrayBuffer()
      const src = ctx.createBufferSource()
      src.buffer = await ctx.decodeAudioData(data)
      if (stopped) return
      src.loop = true
      src.connect(an)
      src.start()
    } catch { synth() }
  }
  url ? file() : synth()

  const avg = (a, b) => {
    let s = 0
    for (let i = a; i < b; i++) s += bins[i]
    return s / (b - a) / 255
  }
  return {
    chime() { [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, ctx.currentTime + i * 0.05, 1.2, 0.05)) },
    levels() {
      an.getByteFrequencyData(bins)
      return { bass: avg(0, 2), high: avg(5, 40) }
    },
    stop() { stopped = true; clearTimeout(timer); ctx.close() },
  }
}
