import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { makeShot } from './ParticlePortrait.jsx'
import { startFlowers } from './flowers.js'

// gradient for each picture: [center, edge]
const COLORS = {
  1: ['#3b4f72', '#141a2e'], 2: ['#27566b', '#0f1f2e'], 3: ['#5a3f66', '#1c1430'],
  4: ['#3d3f80', '#14122e'], 5: ['#7a3f4d', '#24121c'],
  row_01: ['#8a5a6a', '#231826'], row_02: ['#5c7a62', '#14231e'], row_03: ['#8a6a52', '#251a18'],
  row_04: ['#4f6f8f', '#121e30'], row_05: ['#5b5f8a', '#17162c'], row_06: ['#47706f', '#10222a'],
  row_07: ['#9a6650', '#2a1720'], row_08: ['#6b5a85', '#1b1530'], row_09: ['#99475f', '#2a1122'],
  row_10: ['#3f6a85', '#0f1c2c'], row_11: ['#7c5a8e', '#20142e'], row_12: ['#a0724a', '#2b1a1a'],
  row_13: ['#4a6c78', '#121f28'], row_14: ['#4d7a5e', '#11231f'], row_15: ['#5277a0', '#141f38'],
  flowers: ['#3a1848', '#07040c'],
}

export default function Gallery({ shots, seen }) {
  const [index, setIndex] = useState(0)
  const [flower, setFlower] = useState(null)
  const [live, setLive] = useState(false)
  const canvas = useRef(), down = useRef(0)
  const atEnd = index === shots.length

  useEffect(() => {
    if (!atEnd || !seen) { setFlower(null); setLive(false); return }
    const el = canvas.current
    const stop = startFlowers(el)
    const form = setTimeout(() => setFlower(makeShot(el, el.width, el.height, { glow: true, fillW: 1, fillH: 1 })), 250)
    const show = setTimeout(() => setLive(true), 2100)
    return () => { clearTimeout(form); clearTimeout(show); stop() }
  }, [atEnd, seen])

  const swipe = (e) => {
    const dx = e.clientX - down.current
    if (Math.abs(dx) >= 40) setIndex((i) => Math.max(0, Math.min(shots.length, i + (dx < 0 ? 1 : -1))))
  }

  const shot = flower || shots[Math.min(index, shots.length - 1)]
  const name = atEnd ? 'flowers' : shot?.url?.split('/').pop().split(/[-.]/)[0]
  const [center, edge] = COLORS[name] || COLORS[1]

  return (
    <div className="stage" onPointerDown={(e) => { down.current = e.clientX }} onPointerUp={swipe}>
      <div className="grad" style={{ '--g1': center, '--g2': edge }} />
      <div className="dust" style={{ opacity: live ? 0 : 1 }}>
        {shot && (
          <Canvas flat dpr={[1, 3]} gl={{ antialias: false }} frameloop={seen && !live ? 'always' : 'never'}
            camera={{ fov: 40, position: [0, 0, 10] }}>
            <ParticlePortrait shot={shot} active={seen} />
          </Canvas>
        )}
      </div>
      <div className="flowers" style={{ opacity: live ? 1 : 0 }}><canvas ref={canvas} /></div>
    </div>
  )
}
