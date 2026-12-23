import { useEffect, useRef, useState } from 'react'
import Loading from './Loading.jsx'
import Gallery from './Gallery.jsx'
import story from './story.txt?raw'

const files = import.meta.glob(['./assets/*.{jpg,jpeg,png,webp}', '!./assets/ask_bg.jpg'], { eager: true, query: '?url', import: 'default' })
const names = Object.keys(files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const rows = names.filter((n) => n.includes('/row_'))
const main = names.filter((n) => !n.includes('/row_'))
const photos = [...main.slice(0, 1), ...rows, ...main.slice(1)].map((n) => files[n])
const askBg = Object.values(import.meta.glob('./assets/ask_bg.jpg', { eager: true, query: '?url', import: 'default' }))[0]
const frameFiles = import.meta.glob('./assets/frames/*.jpg', { eager: true, query: '?url', import: 'default' })
const frames = Object.keys(frameFiles).sort().map((k) => frameFiles[k])
const paragraphs = story.trim().split(/\n\s*\n/)

const Gift = () => (
  <svg className="gift" viewBox="0 0 100 100" aria-hidden="true">
    <rect x="18" y="44" width="64" height="44" rx="4" fill="#B72238" />
    <rect x="12" y="33" width="76" height="15" rx="4" fill="#CC2D44" />
    <rect x="44" y="33" width="12" height="55" fill="#E6C27A" />
    <path d="M50 33C36 10 18 18 30 29Q38 34 50 33C64 10 82 18 70 29Q62 34 50 33Z" fill="none" stroke="#E6C27A" strokeWidth="5" strokeLinejoin="round" />
  </svg>
)

function Ask({ onYes, leaving }) {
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
    <main className={leaving ? 'ask leaving' : 'ask'} style={askBg ? { backgroundImage: `url(${askBg})` } : undefined}>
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
  const [seen, setSeen] = useState(false)
  const page = useRef(), gallery = useRef(), bg = useRef()

  const reveal = () => {
    const vh = page.current.clientHeight
    page.current.querySelectorAll('article p').forEach((p) => {
      const v = (vh * 0.95 - p.getBoundingClientRect().top) / (vh * 0.5)
      p.style.setProperty('--p', Math.min(1, Math.max(0, v)))
    })
  }

  useEffect(() => {
    reveal()
    const io = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio >= 0.75), { threshold: [0, 0.75] })
    io.observe(gallery.current)
    let raf, drawn = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const c = bg.current, el = page.current
      if (!images.length) return
      const end = gallery.current.offsetTop - el.clientHeight * 0.4
      const k = Math.min(1, Math.max(0, el.scrollTop / end))
      const at = Math.round(k * (images.length - 1))
      const img = images[at].naturalWidth ? images[at] : images[at - at % 3]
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
        <section ref={gallery}><Gallery shots={shots} seen={seen} /></section>
      </main>
    </div>
  )
}

export default function App() {
  const [assets, setAssets] = useState(null)
  const [yes, setYes] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const open = () => {
    if (leaving) return
    setLeaving(true)
    setTimeout(() => setYes(true), 700)
  }
  if (!assets) return <Loading onDone={setAssets} frames={frames} photos={photos} askBg={askBg} gift={<Gift />} />
  return yes ? <Story {...assets} /> : <Ask onYes={open} leaving={leaving} />
}
