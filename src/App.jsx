import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { loadShot } from './ParticlePortrait.jsx'
import story from './story.txt?raw'

const files = import.meta.glob('./assets/*.{jpg,jpeg,png,webp,mp4,webm,JPG,JPEG,PNG,MP4}',
  { eager: true, query: '?url', import: 'default' })
const media = Object.keys(files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const silent = { current: null }
const NIGHT = [16, 38, 52], WINE = [58, 24, 34]

function Lights() {
  return (
    <svg className="lights" viewBox="0 0 360 70" aria-hidden="true">
      <path d="M-5 8 Q90 62 180 22 T365 14" fill="none" stroke="#6F8791" />
      {[[30,25],[70,37],[115,37],[215,13],[255,11],[300,15],[340,16]].map(([x, y]) =>
        <ellipse key={x} cx={x} cy={y + 8} rx="4" ry="6" fill="#F0C27B" />)}
    </svg>
  )
}

function Ask({ onYes }) {
  const [spot, setSpot] = useState(null)
  const yes = useRef()
  const run = (e) => {
    const { offsetWidth: w, offsetHeight: h } = e.currentTarget
    const y = yes.current.getBoundingClientRect()
    let left, top
    do {
      left = 16 + Math.random() * (window.innerWidth - w - 32)
      top = 16 + Math.random() * (window.innerHeight - h - 32)
    } while (left < y.right && left + w > y.left && top < y.bottom && top + h > y.top)
    setSpot({ position: 'fixed', left, top })
  }
  return (
    <main className="ask">
      <Lights />
      <h1>Can you be my Christmas?</h1>
      <div>
        <button ref={yes} className="yes" onClick={onYes}>Yes</button>
        <button style={spot || undefined} onClick={run}>No</button>
      </div>
    </main>
  )
}

function Story() {
  const [shots, setShots] = useState(null)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef()
  const down = useRef(0)

  const scroll = () => {
    const el = page.current
    const end = gallery.current.offsetTop - el.clientHeight
    const k = Math.min(1, Math.max(0, el.scrollTop / end))
    el.style.backgroundColor = `rgb(${NIGHT.map((c, i) => Math.round(c + (WINE[i] - c) * k))})`
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const mid = el.scrollTop + el.clientHeight / 2
    el.querySelectorAll('p').forEach((p) => {
      const d = p.offsetTop + p.offsetHeight / 2 - mid
      p.style.transform = `translate3d(0, ${d * 0.09}px, 0)`
    })
  }

  useEffect(() => {
    scroll()
    document.fonts.ready.then(() => page.current && scroll())
    const list = media.length ? media : [null, null, null]
    Promise.all(list.map((n, i) => loadShot(files[n], n, i))).then(setShots)
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 0.6] })
    io.observe(gallery.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    shots?.forEach((s, i) => s.video && (i === index && seen ? s.video.play() : s.video.pause()))
  }, [shots, index, seen])

  const swipe = (e) => {
    const dx = e.clientX - down.current
    if (shots && Math.abs(dx) >= 40) setIndex((i) => (i + (dx < 0 ? 1 : -1) + shots.length) % shots.length)
  }

  return (
    <main className="page" ref={page} onScroll={scroll}>
      <article>
        {story.trim().split(/\n\s*\n/).map((text, i) => (
          <p key={i} className={text.includes('name was Shao') ? 'name' : text.length < 90 ? 'turn' : ''}>{text}</p>
        ))}
      </article>
      <section ref={gallery} onPointerDown={(e) => { down.current = e.clientX }} onPointerUp={swipe}>
        <Canvas flat dpr={[1, 2]} frameloop={seen ? 'always' : 'never'} camera={{ fov: 40, position: [0, 0, 10] }}>
          {shots && <ParticlePortrait shots={shots} index={index} started={seen} audio={silent} />}
        </Canvas>
      </section>
    </main>
  )
}

export default function App() {
  const [yes, setYes] = useState(false)
  return yes ? <Story /> : <Ask onYes={() => setYes(true)} />
}
