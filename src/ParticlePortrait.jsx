import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const N = 60000

export function makeShot(source, sw, sh, { glow = false, fillW = 0.96, fillH = 0.88 } = {}) {
  // size the grid by the visible part of the picture, so no dot is wasted on empty space
  let cover = 1
  if (!glow) {
    const t = document.createElement('canvas')
    t.width = t.height = 100
    const tx = t.getContext('2d', { willReadFrequently: true })
    tx.drawImage(source, 0, 0, 100, 100)
    const td = tx.getImageData(0, 0, 100, 100).data
    let seen = 0
    for (let i = 3; i < td.length; i += 4) if (td[i] >= 40) seen++
    cover = Math.max(0.7, seen / 10000)
  }
  const area = N * 0.98 / cover
  const gw = Math.floor(Math.sqrt(area * sw / sh))
  const gh = Math.floor(area / gw)
  const c = document.createElement('canvas')
  c.width = gw; c.height = gh
  const x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(source, 0, 0, gw, gh)
  const d = x.getImageData(0, 0, gw, gh).data
  const pos = new Float32Array(N * 2), col = new Uint8Array(N * 4)
  let n = 0
  for (let p = 0; p < gw * gh && n < N; p++) {
    let r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2], a = d[p * 4 + 3]
    if (glow) {
      // black becomes transparent for the flowers
      const m = Math.max(r, g, b, 1)
      a = Math.min(255, m * 2)
      r = r * 255 / m; g = g * 255 / m; b = b * 255 / m
    }
    if (a < 40) continue
    // shift every other row half a step so dots nest into each other
    pos[n * 2] = (p % gw + (Math.floor(p / gw) % 2 ? 0.75 : 0.25)) / gw - 0.5
    pos[n * 2 + 1] = 0.5 - (Math.floor(p / gw) + 0.5) / gh
    col[n * 4] = r; col[n * 4 + 1] = g; col[n * 4 + 2] = b; col[n * 4 + 3] = a
    n++
  }
  for (let i = n; i < N; i++) {
    const s = Math.floor(Math.random() * Math.max(n, 1))
    pos[i * 2] = pos[s * 2]; pos[i * 2 + 1] = pos[s * 2 + 1]
  }
  return { gw, gh, pos, col, fillW, fillH }
}

export async function loadShot(url) {
  const img = new Image()
  img.src = url
  await img.decode()
  return { ...makeShot(img, img.naturalWidth, img.naturalHeight), url }
}

const vertex = `
attribute vec2 aFrom, aTo;
attribute vec4 cFrom, cTo;
attribute vec3 seed;
uniform vec2 sFrom, sTo;
uniform float uT, uSize, uTime, uCell, uScale, uShade, uForm, uPush;
uniform vec2 uFinger;
varying vec4 vColor;
void main() {
  float e = smoothstep(0.0, 1.0, clamp(uT * 1.5 - seed.x * 0.5, 0.0, 1.0));
  vec2 p = mix(aFrom * sFrom, aTo * sTo, e); p += (seed.zy - 0.5) * uCell * 0.3;
  p += (seed.yz - 0.5) * sin(e * 3.14159) * 1.6;
  p += vec2(sin(uTime + seed.x * 40.0), cos(uTime * 0.8 + seed.y * 40.0)) * uCell * 0.06;
  vColor = mix(cFrom, cTo, e); vColor.rgb *= uShade * (0.94 + seed.z * 0.2);
  // uForm 0 = loose dust, 1 = the picture
  float k = smoothstep(0.0, 1.0, clamp(uForm * 1.5 - seed.x * 0.5, 0.0, 1.0));
  p += (vec2(seed.z, fract(seed.x * 7.31)) - 0.5) * vec2(8.0, 11.0) * (1.0 - k);
  vColor.a *= mix(uShade < 1.0 ? 0.0 : 0.2, 1.0, k);
  // dots move away from the finger
  vec2 away = p - uFinger;
  float near = 1.0 - smoothstep(0.0, 1.1, length(away));
  p += normalize(away + (seed.xy - 0.5) * 0.3 + 0.0001) * near * uPush * (0.5 + seed.z * 0.7);
  gl_PointSize = uSize * uScale * (0.85 + seed.y * 0.3);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`

const fragment = `
varying vec4 vColor;
void main() {
  float a = vColor.a * smoothstep(0.5, 0.4, length(gl_PointCoord - 0.5));
  if (a < 0.02) discard;
  gl_FragColor = vec4(vColor.rgb, a);
}`

export default function ParticlePortrait({ shot, active, finger, caption }) {
  const t = useRef(0), last = useRef(null), form = useRef(0)
  const { geometry, material, under } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const attr = (name, array, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(array, size, norm))
    attr('position', new Float32Array(N * 3), 3)
    attr('aFrom', Float32Array.from({ length: N * 2 }, () => (Math.random() - 0.5) * 1.8), 2)
    attr('aTo', new Float32Array(N * 2), 2)
    attr('cFrom', new Uint8Array(N * 4), 4, true)
    attr('cTo', new Uint8Array(N * 4), 4, true)
    attr('seed', Float32Array.from({ length: N * 3 }, Math.random), 3)
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false,
      uniforms: { sFrom: { value: new THREE.Vector2(5, 7) }, sTo: { value: new THREE.Vector2(5, 7) },
        uT: { value: 0 }, uSize: { value: 3 }, uTime: { value: 0 }, uCell: { value: 0.01 },
        uScale: { value: 1 }, uShade: { value: 1 }, uForm: { value: 0 },
        uPush: { value: 0 }, uFinger: { value: new THREE.Vector2() } },
    })
    // bigger, slightly darker dots behind the main ones fill every gap
    const u = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false,
      uniforms: { ...m.uniforms, uScale: { value: 1.9 }, uShade: { value: 0.66 } },
    })
    return { geometry: g, material: m, under: u }
  }, [])

  useEffect(() => {
    const a = geometry.attributes
    if (last.current) {
      a.aFrom.array.set(a.aTo.array)
      a.cFrom.array.set(a.cTo.array)
      material.uniforms.sFrom.value.copy(material.uniforms.sTo.value)
    }
    a.aTo.array.set(shot.pos)
    a.cTo.array.set(shot.col)
    for (const k of ['aFrom', 'aTo', 'cFrom', 'cTo']) a[k].needsUpdate = true
    last.current = shot
    t.current = 0
  }, [shot])

  useFrame(({ size, viewport, clock }, delta) => {
    const H = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(20))
    const W = H * size.width / size.height
    const cell = Math.min((W * shot.fillW) / shot.gw, (H * shot.fillH) / shot.gh)
    const u = material.uniforms
    u.sTo.value.set(shot.gw * cell, shot.gh * cell)
    if (active) t.current = Math.min(1, t.current + Math.min(delta, 0.05) / 1.5)
    u.uT.value = t.current
    form.current = THREE.MathUtils.clamp(form.current + (active ? 1 : -1) * Math.min(delta, 0.05) / 1.5, 0, 1)
    u.uForm.value = form.current
    // the caption follows the dust, so both finish on the same frame
    if (last.current === shot) {
      const done = THREE.MathUtils.smoothstep(Math.min(t.current, form.current), 0, 1)
      caption.current?.style.setProperty('--p', done.toFixed(4))
    }
    const f = finger.current
    if (f.on) u.uFinger.value.set((f.x - 0.5) * W, (0.5 - f.y) * H)
    u.uPush.value += ((f.on ? 1 : 0) - u.uPush.value) * Math.min(1, delta * 7)
    u.uTime.value = clock.elapsedTime
    u.uCell.value = cell
    u.uSize.value = Math.max(1.5, (cell / H) * size.height * viewport.dpr * 1.2)
  })

  return <>
    <points geometry={geometry} material={under} frustumCulled={false} renderOrder={0} />
    <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />
  </>
}
