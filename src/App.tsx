import { useEffect, useState } from 'react'
import { useData } from './store'
import Landing from './components/Landing'
import Dashboard from './components/Dashboard'

export default function App() {
  const { settings } = useData()
  const [inApp, setInApp] = useState(() => {
    try { return localStorage.getItem('mindchuk.entered') === '1' || location.hash === '#/app' } catch { return false }
  })
  useEffect(() => {
    const r = document.documentElement
    r.dataset.theme = inApp ? settings.theme : 'black'
    r.dataset.shade = settings.inkShade
  }, [inApp, settings.theme, settings.inkShade])

  const enter = () => {
    try { localStorage.setItem('mindchuk.entered', '1') } catch { /* ignore */ }
    location.hash = '#/app'
    setInApp(true)
  }
  return inApp ? <Dashboard /> : <Landing onEnter={enter} />
}
