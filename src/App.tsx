import { useEffect, useState } from 'react'
import { useData } from './store'
import { consumeShare } from './share'
import Landing from './components/Landing'
import Dashboard from './components/Dashboard'
import QuickCapture from './components/QuickCapture'

// ('mindchuk.entered' keeps its original name for the same reason as the store key.)
const QUICK = new URLSearchParams(location.search).get('quick') === '1'

export default function App() {
  const { settings } = useData()
  const { tags } = useData()
  const [inApp, setInApp] = useState(() => {
    if (QUICK) return true
    if (consumeShare(tags)) { try { localStorage.setItem('mindchuk.entered', '1') } catch { /* ignore */ } return true }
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
  if (QUICK) return <QuickCapture />
  return inApp ? <Dashboard /> : <Landing onEnter={enter} />
}
