import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { loadShot } from './ParticlePortrait.jsx'
import story from './story.txt?raw'

const files = import.meta.glob('./assets/*.{jpg,jpeg,png,webp,mp4,webm,JPG,JPEG,PNG,MP4}',
  { eager: true, query: '?url', import: 'default' })
const BG = './assets/background_scroll_triggered.mp4'
const media = Object.keys(files).filter((n) => n !== BG)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const silent = { current: null }
const NIGHT = [16, 38, 52], WINE = [58, 24, 34]
const paragraphs = story.trim().split(/\n\s*\n/)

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

const Words = ({ text }) => text.split(' ').map((word, i) => {
  const [before, after] = word.split('Shao')
  return (
    <span key={i}>
      <span className="word" style={{ '--i': i }}>
        {after === undefined ? word : <>{before}<mark>Shao</mark>{after}</>}
      </span>{' '}
    </span>
  )
})

function Story() {
  const [shots, setShots] = useState(null)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef(), video = useRef(), shade = useRef()
  const target = useRef(0)
  const down = useRef(0)

  const scroll = () => {
    const el = page.current, vh = el.clientHeight
    const end = gallery.current.offsetTop - vh * 0.4
    const k = Math.min(1, Math.max(0, el.scrollTop / end))
    target.current = k
    shade.current.style.backgroundColor = `rgb(${NIGHT.map((c, i) => Math.round(c + (WINE[i] - c) * k))})`
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.querySelectorAll('p').forEach((p) => {
      const v = (vh * 0.95 - p.getBoundingClientRect().top) / (vh * 0.5)
      p.style.setProperty('--p', still ? 1 : Math.min(1, Math.max(0, v)))
    })
  }

  useEffect(() => {
    scroll()
    document.fonts.ready.then(() => page.current && scroll())
    const list = media.length ? media : [null, null, null]
    Promise.all(list.map((n, i) => loadShot(files[n], n, i))).then(setShots)
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 0.6] })
    io.observe(gallery.current)

    // ease the video toward the scroll position
    let frame
    const tick = () => {
      const v = video.current
      if (v && v.duration && !v.seeking) {
        const diff = target.current * (v.duration - 0.05) - v.currentTime
        if (Math.abs(diff) > 0.03) v.currentTime += diff * 0.35
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => { io.disconnect(); cancelAnimationFrame(frame) }
  }, [])

  useEffect(() => {
    shots?.forEach((s, i) => s.video && (i === index && seen ? s.video.play() : s.video.pause()))
  }, [shots, index, seen])

  const swipe = (e) => {
    const dx = e.clientX - down.current
    if (shots && Math.abs(dx) >= 40) setIndex((i) => (i + (dx < 0 ? 1 : -1) + shots.length) % shots.length)
  }

  return (
    <div className={files[BG] ? 'wrap has-video' : 'wrap'}>
      {files[BG] && <video ref={video} className="bg" src={files[BG]} muted playsInline preload="auto" />}
      <div className="shade" ref={shade} />
      <main className="page" ref={page} onScroll={scroll}>
        <article>
          {paragraphs.map((text, i) => (
            <p key={i} className={i === paragraphs.length - 1 ? 'blur' : ''}
              style={{ '--n': text.split(' ').length }}>
              <Words text={text} />
            </p>
          ))}
        </article>
        <section ref={gallery} onPointerDown={(e) => { down.current = e.clientX }} onPointerUp={swipe}>
          <Canvas flat dpr={[1, 2]} frameloop={seen ? 'always' : 'never'} camera={{ fov: 40, position: [0, 0, 10] }}>
            {shots && <ParticlePortrait shots={shots} index={index} started={seen} audio={silent} />}
          </Canvas>
        </section>
      </main>
    </div>
  )
}

export default function App() {
  const [yes, setYes] = useState(false)
  return yes ? <Story /> : <Ask onYes={() => setYes(true)} />
}
