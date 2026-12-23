import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ParticlePortrait, { loadShot } from './ParticlePortrait.jsx'
import { startFlowers } from './flowers.js'
import story from './story.txt?raw'

const photoFiles = import.meta.glob(['./assets/*.{jpg,jpeg,png,webp}', '!./assets/ask_bg.jpg'], { eager: true, query: '?url', import: 'default' })
const photos = Object.keys(photoFiles).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((k) => photoFiles[k])
const askBg = Object.values(import.meta.glob('./assets/ask_bg.jpg', { eager: true, query: '?url', import: 'default' }))[0]
const frameFiles = import.meta.glob('./assets/frames/*.jpg', { eager: true, query: '?url', import: 'default' })
const frames = Object.keys(frameFiles).sort().map((k) => frameFiles[k])
const paragraphs = story.trim().split(/\n\s*\n/)
const bgStyle = askBg ? { backgroundImage: `url(${askBg})` } : undefined

const loadImage = (src) => new Promise((done) => {
  const img = new Image()
  img.onload = () => img.decode().catch(() => {}).then(() => done(img)); img.onerror = () => done(img)
  img.src = src
})

const Gift = () => (
  <svg className="gift" viewBox="0 0 100 100" aria-hidden="true">
    <rect x="18" y="44" width="64" height="44" rx="4" fill="#B72238" />
    <rect x="12" y="33" width="76" height="15" rx="4" fill="#CC2D44" />
    <rect x="44" y="33" width="12" height="55" fill="#E6C27A" />
    <path d="M50 33C36 10 18 18 30 29Q38 34 50 33C64 10 82 18 70 29Q62 34 50 33Z" fill="none" stroke="#E6C27A" strokeWidth="5" strokeLinejoin="round" />
  </svg>
)

function Loading({ onDone }) {
  const [percent, setPercent] = useState(0)
  useEffect(() => {
    let done = 0
    const total = frames.length + photos.length + 2
    const track = (job) => job.catch(() => null).then((v) => { setPercent(Math.round(++done / total * 100)); return v })
    const fonts = Promise.race([
      Promise.all([document.fonts.load('400 20px "Playfair Display"'), document.fonts.load('400 18px Literata')]),
      new Promise((r) => setTimeout(r, 5000)),
    ])
    const jobs = [track(fonts), track(askBg ? loadImage(askBg) : Promise.resolve())]
    Promise.all([
      Promise.all(frames.map((f) => track(loadImage(f)))),
      Promise.all(photos.map((p) => track(loadShot(p)))),
      ...jobs, new Promise((r) => setTimeout(r, 1500)),
    ]).then(([images, shots]) => onDone({ images, shots: shots.filter(Boolean) }))
  }, [])
  return (
    <main className="ask loading" style={bgStyle}>
      <Gift />
      <p className="kicker">Wrapping your gift… {percent}%</p>
      <div className="meter"><i style={{ width: `${percent}%` }} /></div>
    </main>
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
    } while (left < y.right + 12 && left + w > y.left - 12 && top < y.bottom + 12 && top + h > y.top - 12)
    setSpot({ position: 'fixed', left, top })
  }
  return (
    <main className="ask" style={bgStyle}>
      <Gift />
      <p className="kicker">A special question for you</p>
      <h1>Do you want to open my gift?</h1>
      <div className="choices">
        <button ref={yes} className="yes" onClick={onYes}>Yes</button>
        <button style={spot || undefined} onClick={run}>No</button>
      </div>
    </main>
  )
}

function Flowers() {
  const canvas = useRef()
  useEffect(() => startFlowers(canvas.current), [])
  return <div className="flowers"><canvas ref={canvas} /></div>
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

function Story({ images, shots }) {
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef(), bg = useRef()
  const down = useRef(0)
  const flowers = index === shots.length

  const reveal = () => {
    const vh = page.current.clientHeight
    page.current.querySelectorAll('article p').forEach((p) => {
      const v = (vh * 0.95 - p.getBoundingClientRect().top) / (vh * 0.5)
      p.style.setProperty('--p', Math.min(1, Math.max(0, v)))
    })
  }

  useEffect(() => {
    reveal()
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 0.6] })
    io.observe(gallery.current)
    let raf, drawn = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const c = bg.current, el = page.current
      if (!images.length) return
      const end = gallery.current.offsetTop - el.clientHeight * 0.4
      const k = Math.min(1, Math.max(0, el.scrollTop / end))
      const img = images[Math.round(k * (images.length - 1))]
      if (!img.naturalWidth) return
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

  const swipe = (e) => {
    const dx = e.clientX - down.current
    if (Math.abs(dx) >= 40) setIndex((i) => Math.max(0, Math.min(shots.length, i + (dx < 0 ? 1 : -1))))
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
          {shots.length > 0 && (
            <Canvas flat dpr={[1, 2]} frameloop={seen && !flowers ? 'always' : 'never'} camera={{ fov: 40, position: [0, 0, 10] }}>
              <ParticlePortrait shot={shots[Math.min(index, shots.length - 1)]} active={seen} />
            </Canvas>
          )}
          {flowers && seen && <Flowers />}
        </section>
      </main>
    </div>
  )
}

export default function App() {
  const [assets, setAssets] = useState(null)
  const [yes, setYes] = useState(false)
  if (!assets) return <Loading onDone={setAssets} />
  return yes ? <Story {...assets} /> : <Ask onYes={() => setYes(true)} />
}
