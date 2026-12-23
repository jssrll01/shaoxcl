import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
// no pinch zoom, long-press menu or copying
const block = (e) => e.preventDefault()
for (const type of ['contextmenu', 'copy', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(type, block)
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
createRoot(document.getElementById('root')).render(<App />)
