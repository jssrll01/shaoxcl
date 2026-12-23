import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { loadShot } from './ParticlePortrait.jsx'
import { createAudio } from './audioEngine.js'
import story from './story.txt?raw'

const files = import.meta.glob('./assets/*', { eager: true, query: '?url', import: 'default' })
const names = Object.keys(files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const media = names.filter((n) => /\.(jpe?g|png|webp|mp4|webm)$/i.test(n))
const song = files[names.find((n) => /\.(mp3|m4a)$/i.test(n))]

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
      <h1>Can you be my Christmas?</h1>
      <div>
        <button ref={yes} className="yes" onClick={onYes}>Yes</button>
        <button style={spot || undefined} onClick={run}>No</button>
      </div>
    </main>
  )
}

function Story({ audio }) {
  const [shots, setShots] = useState(null)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef()
  const down = useRef(0)

  const parallax = () => {
    const p = page.current
    const mid = p.scrollTop + p.clientHeight / 2
    p.querySelectorAll('p').forEach((el) => {
      const d = el.offsetTop + el.offsetHeight / 2 - mid
      el.style.transform = `translate3d(0, ${d * (el.className ? 0.16 : 0.1)}px, 0)`
    })
  }

  useEffect(() => {
    parallax()
    document.fonts.ready.then(() => page.current && parallax())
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
    if (!shots || Math.abs(dx) < 40) return
    setIndex((i) => (i + (dx < 0 ? 1 : -1) + shots.length) % shots.length)
    audio.current?.chime()
  }

  return (
    <main className="page" ref={page} onScroll={parallax}>
      <article>
        {story.trim().split(/\n\s*\n/).map((text, i) => (
          <p key={i} className={text.length < 90 ? 'line' : ''}>{text}</p>
        ))}
      </article>
      <section ref={gallery} onPointerDown={(e) => { down.current = e.clientX }} onPointerUp={swipe}>
        <Canvas flat dpr={[1, 2]} frameloop={seen ? 'always' : 'never'} camera={{ fov: 40, position: [0, 0, 10] }}>
          {shots && <ParticlePortrait shots={shots} index={index} started={seen} audio={audio} />}
        </Canvas>
      </section>
    </main>
  )
}

export default function App() {
  const [yes, setYes] = useState(false)
  const audio = useRef(null)
  const accept = () => { audio.current = createAudio(song); setYes(true) }
  return yes ? <Story audio={audio} /> : <Ask onYes={accept} />
}
