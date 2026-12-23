import Finale from './Finale.jsx'
import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { loadShot } from './ParticlePortrait.jsx'
import story from './story.txt?raw'

const files = import.meta.glob(['./assets/*.{jpg,jpeg,png,webp,mp4,webm,JPG,JPEG,PNG,MP4}',
  '!./assets/ask_bg.jpg', '!./assets/background_scroll_triggered.mp4'],
  { eager: true, query: '?url', import: 'default' })
const askBg = Object.values(import.meta.glob('./assets/ask_bg.jpg', { eager: true, query: '?url', import: 'default' }))[0]
const frameFiles = import.meta.glob('./assets/frames/*.jpg', { eager: true, query: '?url', import: 'default' })
const frames = Object.keys(frameFiles).sort().map((k) => frameFiles[k])
const media = Object.keys(files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const silent = { current: null }
const paragraphs = story.trim().split(/\n\s*\n/)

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
    } while (left < y.right + 12 && left + w > y.left - 12 && top < y.bottom + 12 && top + h > y.top - 12)
    setSpot({ position: 'fixed', left, top })
  }
  return (
    <main className="ask" style={askBg ? { backgroundImage: `url(${askBg})` } : undefined}>
      <svg className="gift" viewBox="0 0 100 100" aria-hidden="true">
        <rect x="18" y="44" width="64" height="44" rx="4" fill="#B72238" />
        <rect x="12" y="33" width="76" height="15" rx="4" fill="#CC2D44" />
        <rect x="44" y="33" width="12" height="55" fill="#E6C27A" />
        <path d="M50 33C36 10 18 18 30 29Q38 34 50 33C64 10 82 18 70 29Q62 34 50 33Z" fill="none" stroke="#E6C27A" strokeWidth="5" strokeLinejoin="round" />
      </svg>
      <p className="kicker">A special question for you</p>
      <h1>Do you want to open my gift?</h1>
      <div className="choices">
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

function Story({ onDone }) {
  const [shots, setShots] = useState(null)
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef(), bg = useRef()
  const down = useRef(0)

  const reveal = () => {
    const vh = page.current.clientHeight
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    page.current.querySelectorAll('article p').forEach((p) => {
      const v = (vh * 0.95 - p.getBoundingClientRect().top) / (vh * 0.5)
      p.style.setProperty('--p', still ? 1 : Math.min(1, Math.max(0, v)))
    })
  }

  useEffect(() => {
    reveal()
    document.fonts.ready.then(() => page.current && reveal())
    const list = media.length ? media : [null, null, null]
    Promise.all(list.map((n, i) => loadShot(files[n], n, i))).then(setShots)
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 0.6] })
    io.observe(gallery.current)

    const images = frames.map((src) => Object.assign(new Image(), { src }))
    let raf, drawn = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const c = bg.current, el = page.current
      if (!c || !images.length) return
      const end = gallery.current.offsetTop - el.clientHeight * 0.4
      const k = Math.min(1, Math.max(0, el.scrollTop / end))
      const img = images[Math.round(k * (images.length - 1))]
      if (!img.complete || !img.naturalWidth) return
      const w = c.clientWidth, h = c.clientHeight
      const key = img.src + w + 'x' + h
      if (key === drawn) return
      drawn = key
      c.width = w; c.height = h
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
      c.getContext('2d').drawImage(img, (w - img.naturalWidth * s) / 2, (h - img.naturalHeight * s) / 2,
        img.naturalWidth * s, img.naturalHeight * s)
    }
    tick()
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => {
    shots?.forEach((s, i) => s.video && (i === index && seen ? s.video.play() : s.video.pause()))
  }, [shots, index, seen])

  const swipe = (e) => {
    const dx = e.clientX - down.current
    if (shots && Math.abs(dx) >= 40) { if (dx < 0 && index === shots.length - 1) onDone(); else setIndex((i) => Math.max(0, Math.min(shots.length - 1, i + (dx < 0 ? 1 : -1)))) }
  }

  return (
    <div className="wrap">
      <canvas ref={bg} className="bg" />
      <div className="shade" />
      <main className="page" ref={page} onScroll={reveal}>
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
  const [view, setView] = useState('ask')
  if (view === 'ask') return <Ask onYes={() => setView('story')} />
  if (view === 'story') return <Story onDone={() => setView('finale')} />
  return <Finale />
}
