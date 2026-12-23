import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { makeShot } from './ParticlePortrait.jsx'
import { startFlowers } from './flowers.js'

// gradient for each picture: [center, edge]
const COLORS = {
  1: ['#3b4f72', '#141a2e'], 2: ['#27566b', '#0f1f2e'], 3: ['#5a3f66', '#1c1430'],
  4: ['#3d3f80', '#14122e'], 5: ['#7a3f4d', '#24121c'],
  row_01: ['#8a5a6a', '#231826'], row_02: ['#5c7a62', '#14231e'], row_07: ['#9a6650', '#2a1720'],
  row_09: ['#99475f', '#2a1122'], row_11: ['#7c5a8e', '#20142e'], row_13: ['#4a6c78', '#121f28'],
  flowers: ['#3a1848', '#07040c'],
}
const CAPTIONS = [
  'The smile that made me smile for real.',
  'One "Hi," and I forgot what to do.',
  'Small things felt special with you.',
  'You made the long days feel lighter.',
  "You cared, even when you didn't have to.",
  'My favorite face in that place.',
  'You had to go before I was ready.',
  'With you, I never noticed the time.',
  "I could've done it myself. You did it anyway.",
  'You sang "Alone," and I didn\'t feel alone.',
  'Next time, let me be the one caring for you.',
  'Thank you, Shao.',
]

function Fireflies({ count }) {
  const [flies] = useState(() => Array.from({ length: count }, () => {
    const r = (a, b) => a + Math.random() * (b - a)
    return { left: `${r(2, 96)}%`, top: `${r(4, 92)}%`, '--s': `${r(2, 4.5)}px`,
      '--x': `${r(-60, 60)}px`, '--y': `${r(-90, 50)}px`,
      '--d': `${r(6, 12)}s`, '--g': `${r(1.2, 3)}s`, '--w': `${-r(0, 12)}s` }
  }))
  return <div className="fireflies" aria-hidden="true">{flies.map((style, i) => <i key={i} style={style} />)}</div>
}

const nameOf = (shot) => shot.url.split('/').pop().split(/[-.]/)[0]

export default function Gallery({ shots, seen }) {
  const [index, setIndex] = useState(0)
  const [flower, setFlower] = useState(null)
  const [live, setLive] = useState(false)
  const [running, setRunning] = useState(false)
  const canvas = useRef(), down = useRef(0)
  const stage = useRef(), caption = useRef(), hold = useRef(), finger = useRef({ x: 0, y: 0, on: false })
  const total = shots.length + 1
  const [swiped, setSwiped] = useState(false)
  useEffect(() => { if (index) setSwiped(true) }, [index])
  const atEnd = index === shots.length

  // keep drawing for a moment after leaving, so the picture can fall apart into dust
  useEffect(() => {
    if (seen) { setRunning(true); return }
    const rest = setTimeout(() => setRunning(false), 2000)
    return () => clearTimeout(rest)
  }, [seen])

  // prepare the flower dust early so the last swipe stays smooth
  useEffect(() => {
    let stop, grab
    const wait = setTimeout(() => {
      const el = canvas.current
      stop = startFlowers(el)
      grab = setTimeout(() => {
        setFlower(makeShot(el, el.width, el.height, { glow: true, fillW: 1, fillH: 1 }))
        stop(); stop = null
      }, 150)
    }, 400)
    return () => { clearTimeout(wait); clearTimeout(grab); stop?.() }
  }, [])

  // run the flowers only after the dust has formed
  useEffect(() => {
    if (!atEnd || !seen || !flower) { setLive(false); return }
    let stop
    const show = setTimeout(() => { stop = startFlowers(canvas.current); setLive(true) }, 1600)
    return () => { clearTimeout(show); stop?.() }
  }, [atEnd, seen, flower])

  // quick swipe changes the picture, hold then drag scatters the dots
  const place = (e) => {
    const box = stage.current.getBoundingClientRect()
    finger.current.x = (e.clientX - box.left) / box.width
    finger.current.y = (e.clientY - box.top) / box.height
  }
  const start = (e) => {
    if (!e.isPrimary) return
    down.current = e.clientX
    const from = { x: e.clientX, y: e.clientY }
    place(e)
    clearTimeout(hold.current?.timer)
    hold.current = { from, timer: setTimeout(() => { finger.current.on = true }, 220) }
  }
  const move = (e) => {
    if (!e.isPrimary || !hold.current) return
    if (finger.current.on) return place(e)
    const { from, timer } = hold.current
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) clearTimeout(timer)
  }
  const end = (e) => {
    if (!e.isPrimary) return
    const held = finger.current.on
    clearTimeout(hold.current?.timer)
    hold.current = null
    finger.current.on = false
    const dx = e.clientX - down.current
    if (e.type === 'pointerup' && !held && Math.abs(dx) >= 40) {
      setIndex((i) => Math.max(0, Math.min(total - 1, i + (dx < 0 ? 1 : -1))))
    }
  }

  // stop the page from scrolling while the dots are being dragged
  useEffect(() => {
    const el = stage.current
    const stay = (e) => { if (finger.current.on) e.preventDefault() }
    el.addEventListener('touchmove', stay, { passive: false })
    return () => { el.removeEventListener('touchmove', stay); clearTimeout(hold.current?.timer) }
  }, [])

  const shot = atEnd && flower ? flower : shots[Math.min(index, shots.length - 1)]
  const current = atEnd || !shot ? 'flowers' : nameOf(shot)

  return (
    <div className="stage" ref={stage} onPointerDown={start} onPointerMove={move}
      onPointerUp={end} onPointerCancel={end}>
      {[...shots.map(nameOf), 'flowers'].map((name) => {
        const [center, edge] = COLORS[name] || COLORS[1]
        return <div key={name} className="grad" style={{ opacity: name === current ? 1 : 0,
          background: `radial-gradient(120% 70% at 50% 40%, ${center}, ${edge} 78%)` }} />
      })}
      <Fireflies count={16} />
      <div className="dust" style={{ opacity: live ? 0 : 1 }}>
        {shot && (
          <Canvas flat dpr={[1, 3]} gl={{ antialias: false }} frameloop={running && !live ? 'always' : 'never'}
            camera={{ fov: 40, position: [0, 0, 10] }}>
            <ParticlePortrait shot={shot} active={seen} finger={finger} caption={caption} />
          </Canvas>
        )}
      </div>
      <div className="flowers" style={{ opacity: live ? 1 : 0 }}><canvas ref={canvas} /></div>
      <Fireflies count={10} />
      <p key={index} ref={caption} className={live ? 'caption done' : 'caption'}>{CAPTIONS[index]}</p>
      {seen && <p className={swiped ? 'hint gone' : 'hint'}>Swipe for more · Hold and drag to play</p>}
      <div className="dots" aria-label={`Slide ${index + 1} of ${total}`}>
        {Array.from({ length: total }, (_, i) => <i key={i} className={i === index ? 'on' : ''} />)}
      </div>
    </div>
  )
}
