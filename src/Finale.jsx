import { useEffect, useRef } from 'react'
import { startFlowers } from './flowers.js'

const files = import.meta.glob('./assets/row_*.webp', { eager: true, query: '?url', import: 'default' })
const photos = Object.keys(files).sort().map((k) => files[k])
const rows = [photos.slice(0, 5), photos.slice(5, 10), photos.slice(10, 15)]

export default function Finale() {
  const panel = useRef(), canvas = useRef()

  useEffect(() => {
    let stop
    const io = new IntersectionObserver(([e]) => {
      const visible = e.intersectionRatio > 0.1
      if (visible && !stop) stop = startFlowers(canvas.current)
      if (!visible && stop) { stop(); stop = null }
    }, { threshold: [0, 0.2] })
    io.observe(panel.current)
    return () => { io.disconnect(); stop?.() }
  }, [])

  return (
    <main className="finale">
      <div className="panel gallery">
        {rows.map((row, r) => (
          <div className="row" key={r}>
            <div className={r === 1 ? 'track left' : 'track right'}>
              {[...row, ...row, ...row, ...row].map((src, i) => <img key={i} src={src} alt="" />)}
            </div>
          </div>
        ))}
        <p className="hint">There’s one more. Slide <span>→</span></p>
      </div>
      <div className="panel flowers" ref={panel}><canvas ref={canvas} /></div>
    </main>
  )
}
