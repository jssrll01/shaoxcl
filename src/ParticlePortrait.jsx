import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const N = 12000          // lower to 5000 if your phone lags
const REMOVE_BG = false  // removes PLAIN backgrounds; set false if it eats your subject
const TOLERANCE = 60    // higher removes more

function placeholder(i) {
  const c = document.createElement('canvas')
  c.width = 400; c.height = 500
  const x = c.getContext('2d')
  x.fillStyle = ['#ffffff', '#2563EB', '#d9e4ff'][i % 3]
  x.beginPath(); x.moveTo(200, 20); x.lineTo(390, 420); x.lineTo(10, 420); x.fill()
  x.fillRect(175, 420, 50, 70)
  return c
}

function removeBackground(d, keep, w, h) {
  const seen = new Uint8Array(w * h), stack = []
  for (let x = 0; x < w; x++) stack.push([x, x])
  for (let y = 0; y < h * 0.8; y++) stack.push([y * w, y * w], [y * w + w - 1, y * w + w - 1])
  let removed = 0
  const gone = []
  while (stack.length) {
    const [p, s] = stack.pop()
    if (seen[p]) continue
    const diff = Math.abs(d[p*4] - d[s*4]) + Math.abs(d[p*4+1] - d[s*4+1]) + Math.abs(d[p*4+2] - d[s*4+2])
    if (diff > TOLERANCE) continue
    seen[p] = 1; gone.push(p); removed++
    const x = p % w
    if (x > 0) stack.push([p - 1, s])
    if (x < w - 1) stack.push([p + 1, s])
    if (p >= w) stack.push([p - w, s])
    if (p < w * (h - 1)) stack.push([p + w, s])
  }
  if (removed < w * h * 0.9) gone.forEach((p) => { keep[p] = 0 })
}

export async function loadShot(url, name, i) {
  let el
  if (url && /\.(mp4|webm)$/i.test(name)) {
    el = document.createElement('video')
    Object.assign(el, { src: url, muted: true, loop: true, playsInline: true, preload: 'auto' })
    await new Promise((ok) => { el.onloadeddata = el.onerror = ok; el.load() })
    if (!el.videoWidth) el = placeholder(i)
  } else if (url) {
    el = new Image()
    el.src = url
    try { await el.decode() } catch { el = placeholder(i) }
  } else el = placeholder(i)

  const video = el.tagName === 'VIDEO' ? el : null
  const aspect = (el.videoWidth || el.naturalWidth || el.width) / (el.videoHeight || el.naturalHeight || el.height)
  const gw = Math.max(1, Math.floor(Math.sqrt(N * aspect)))
  const gh = Math.max(1, Math.min(Math.floor(N / gw), Math.round(gw / aspect)))
  const c = document.createElement('canvas')
  c.width = gw; c.height = gh
  const x = c.getContext('2d', { willReadFrequently: true })
  const col = new Float32Array(N * 3), lum = new Float32Array(N), keep = new Uint8Array(N)
  const tmp = new THREE.Color()
  const update = () => {
    x.clearRect(0, 0, gw, gh)
    x.drawImage(el, 0, 0, gw, gh)
    const d = x.getImageData(0, 0, gw, gh).data
    for (let p = 0; p < gw * gh; p++) {
      const r = d[p*4] / 255, g = d[p*4+1] / 255, b = d[p*4+2] / 255
      tmp.setRGB(r, g, b, THREE.SRGBColorSpace).toArray(col, p * 3)
      lum[p] = 0.21 * r + 0.72 * g + 0.07 * b
      keep[p] = d[p*4+3] > 128 ? 1 : 0
    }
    if (REMOVE_BG && !video) removeBackground(d, keep, gw, gh)
  }
  update()
  return { gw, gh, col, lum, keep, update, video }
}

export default function ParticlePortrait({ shots, index, started, audio }) {
  const mesh = useRef()
  const clock = useRef({ since: 0, index: -1, video: 0 })
  const sim = useMemo(() => {
    const seed = Float32Array.from({ length: N * 4 }, () => Math.random())
    const pos = new Float32Array(N * 3), size = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i*3] = (seed[i*4] - 0.5) * 8
      pos[i*3+1] = (seed[i*4+1] - 0.5) * 8
    }
    return { seed, pos, size, color: new Float32Array(N * 3).fill(0.7) }
  }, [])

  useLayoutEffect(() => {
    const m = mesh.current, a = m.instanceMatrix.array
    a.fill(0)
    for (let i = 0; i < N; i++) a[i * 16 + 15] = 1
    m.instanceColor = new THREE.InstancedBufferAttribute(sim.color, 3)
    m.material.needsUpdate = true
  }, [sim])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05), t = state.clock.elapsedTime
    const c = clock.current
    if (c.index !== index) { c.index = index; c.since = t }
    const data = shots[index]
    if (data.video && t - c.video > 1 / 15) { data.update(); c.video = t }
    const { bass, high } = audio.current ? audio.current.levels() : { bass: 0, high: 0 }

    // visible area at depth 0, so it adapts to every screen ratio
    const H = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(20))
    const W = H * state.size.width / state.size.height
    const { gw, gh } = data
    const cell = Math.min((W * 0.96) / gw, (H * 0.88) / gh)
    const burst = !started || t - c.since < 0.6

    const m = mesh.current.instanceMatrix.array
    const { seed, pos, size, color } = sim
    const colorK = 1 - Math.exp(-dt * 5)

    for (let i = 0; i < N; i++) {
      const j = i * 3, r = seed[i*4+3]
      const used = i < gw * gh && data.keep[i]
      const l = data.lum[i]
      let x, y, z, s
      if (burst) {
        x = (seed[i*4] - 0.5) * W * 1.2 + Math.sin(t + r * 20) * 0.1
        y = (seed[i*4+1] - 0.5) * H * 1.2 + Math.cos(t + r * 30) * 0.1
        z = (seed[i*4+2] - 0.5) * 4
        s = i % 3 ? 0 : 0.025
      } else if (used) {
        const u = (i % gw + 0.5) / gw, v = (Math.floor(i / gw) + 0.5) / gh
        x = (u - 0.5) * gw * cell
        y = (0.5 - v) * gh * cell
        z = l * 0.25 + Math.sin(Math.hypot(x, y) * 4 - t * 4) * bass * 0.15
        const edge = Math.min(u, 1 - u, v, 1 - v)
        s = cell * 0.95 * Math.min(1, 0.3 + edge * 10)
      } else {
        x = pos[j]; y = pos[j+1]; z = pos[j+2]; s = 0
      }
      const k = 1 - Math.exp(-dt * (3 + r * 5))
      pos[j] += (x - pos[j]) * k
      pos[j+1] += (y - pos[j+1]) * k
      pos[j+2] += (z - pos[j+2]) * k
      size[i] += (s - size[i]) * k

      const glint = r > 0.96 && l > 0.45 ? high : 0
      const o = i * 16
      m[o] = m[o+5] = m[o+10] = size[i] * (1 + glint * 1.5)
      m[o+12] = pos[j]; m[o+13] = pos[j+1]; m[o+14] = pos[j+2]
      for (let n = 0; n < 3; n++) {
        const v = started && used ? data.col[j+n] : 0.7
        color[j+n] += (v - color[j+n]) * colorK
      }
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor.needsUpdate = true

    state.camera.position.set(Math.sin(t * 0.4) * 0.15, Math.cos(t * 0.3) * 0.08, 10 - bass * 0.25)
    state.camera.lookAt(0, 0, 0)
  })

  return (
    <instancedMesh ref={mesh} args={[null, null, N]} frustumCulled={false}>
      <circleGeometry args={[0.55, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}
