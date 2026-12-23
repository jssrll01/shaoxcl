import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const N = 120000 // lower to 70000 if your phone lags

export async function loadShot(url) {
  const img = new Image()
  img.src = url
  await img.decode()
  const aspect = img.naturalWidth / img.naturalHeight
  const gw = Math.floor(Math.sqrt(N * aspect))
  const gh = Math.floor(N / gw)
  const c = document.createElement('canvas')
  c.width = gw; c.height = gh
  const x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, 0, 0, gw, gh)
  const d = x.getImageData(0, 0, gw, gh).data
  const pos = new Float32Array(N * 2), col = new Uint8Array(N * 4)
  let n = 0
  for (let p = 0; p < gw * gh; p++) {
    if (d[p * 4 + 3] < 100) continue
    pos[n * 2] = (p % gw + 0.5) / gw - 0.5
    pos[n * 2 + 1] = 0.5 - (Math.floor(p / gw) + 0.5) / gh
    col.set(d.subarray(p * 4, p * 4 + 4), n * 4)
    n++
  }
  for (let i = n; i < N; i++) {
    const s = Math.floor(Math.random() * Math.max(n, 1))
    pos[i * 2] = pos[s * 2]; pos[i * 2 + 1] = pos[s * 2 + 1]
  }
  return { gw, gh, pos, col }
}

const vertex = `
attribute vec2 aFrom, aTo;
attribute vec4 cFrom, cTo;
attribute vec3 seed;
uniform vec2 sFrom, sTo;
uniform float uT, uSize, uTime, uCell;
varying vec4 vColor;
void main() {
  float e = smoothstep(0.0, 1.0, clamp(uT * 1.5 - seed.x * 0.5, 0.0, 1.0));
  vec2 p = mix(aFrom * sFrom, aTo * sTo, e);
  p += (seed.yz - 0.5) * sin(e * 3.14159) * 1.6;
  p += vec2(sin(uTime + seed.x * 40.0), cos(uTime * 0.8 + seed.y * 40.0)) * uCell * 0.12;
  vColor = mix(cFrom, cTo, e);
  gl_PointSize = uSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`

const fragment = `
varying vec4 vColor;
void main() {
  float a = vColor.a * smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5));
  if (a < 0.02) discard;
  gl_FragColor = vec4(vColor.rgb, a);
}`

export default function ParticlePortrait({ shot, active }) {
  const t = useRef(0)
  const { geometry, material } = useMemo(() => {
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
        uT: { value: 0 }, uSize: { value: 3 }, uTime: { value: 0 }, uCell: { value: 0.01 } },
    })
    return { geometry: g, material: m }
  }, [])

  const last = useRef(null)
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
    const cell = Math.min((W * 0.96) / shot.gw, (H * 0.88) / shot.gh)
    const u = material.uniforms
    u.sTo.value.set(shot.gw * cell, shot.gh * cell)
    if (active) t.current = Math.min(1, t.current + Math.min(delta, 0.05) / 1.5)
    u.uT.value = t.current
    u.uTime.value = clock.elapsedTime
    u.uCell.value = cell
    u.uSize.value = Math.max(1.5, (cell / H) * size.height * viewport.dpr * 1.35)
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
