import { useEffect, useRef, useState } from 'react'
import { loadShot } from './ParticlePortrait.jsx'

const load = (img, src) => new Promise((done) => {
  img.onload = () => img.decode().catch(() => {}).then(done)
  img.onerror = done
  img.src = src
})

export default function Loading({ frames, photos, askBg, gift, onDone }) {
  const real = useRef(0)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setShown((s) => real.current - s < 1 ? real.current : s + (real.current - s) * 0.15), 30)
    const images = frames.map(() => new Image())
    const first = frames.map((_, i) => i).filter((i) => i % 3 === 0)
    let done = 0
    const total = first.length + photos.length + 1
    const track = (job) => job.catch(() => null).then((v) => { real.current = ++done / total * 100; return v })

    Promise.all([
      Promise.all(photos.map((p) => track(loadShot(p)))),
      track(askBg ? load(new Image(), askBg) : Promise.resolve()),
      ...first.map((i) => track(load(images[i], frames[i]))),
    ]).then(([shots]) => {
      frames.forEach((src, i) => { if (i % 3) images[i].src = src })
      setTimeout(() => onDone({ images, shots: shots.filter(Boolean) }), 900)
    })
    return () => clearInterval(timer)
  }, [])

  return (
    <main className="ask loading" style={askBg ? { backgroundImage: `url(${askBg})` } : undefined}>
      {gift}
      <p className="kicker" style={{ fontVariantNumeric: 'tabular-nums' }}>Wrapping your gift… {shown.toFixed(2)}%</p>
      <div className="meter"><i style={{ width: `${shown}%` }} /></div>
    </main>
  )
}
