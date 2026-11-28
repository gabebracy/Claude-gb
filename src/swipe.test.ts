import { describe, it, expect } from 'vitest'
import { classifySwipe, edgeZone } from './swipe'

const W = 390
const sw = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 })

describe('drawer swipe', () => {
  it('zone is a fifth of the screen, clamped to 40-80px', () => {
    expect(edgeZone(390)).toBe(78); expect(edgeZone(200)).toBe(40); expect(edgeZone(900)).toBe(80)
  })
  it('opens on a rightward swipe that starts in the left zone', () => {
    expect(classifySwipe(sw(10, 400, 120, 410), false, W)).toBe('open')
    expect(classifySwipe(sw(70, 400, 140, 400), false, W)).toBe('open')
  })
  it('ignores swipes that start outside the zone', () => {
    expect(classifySwipe(sw(200, 400, 330, 400), false, W)).toBeNull()
  })
  it('ignores short swipes and mostly-vertical drags (scrolling)', () => {
    expect(classifySwipe(sw(10, 400, 40, 400), false, W)).toBeNull()
    expect(classifySwipe(sw(10, 300, 100, 500), false, W)).toBeNull()
  })
  it('ignores a leftward swipe when closed', () => {
    expect(classifySwipe(sw(60, 400, 0, 400), false, W)).toBeNull()
  })
  it('closes on a leftward swipe when open, from anywhere', () => {
    expect(classifySwipe(sw(300, 400, 200, 410), true, W)).toBe('close')
    expect(classifySwipe(sw(100, 400, 20, 400), true, W)).toBe('close')
  })
  it('does not re-open or react to rightward swipes when open', () => {
    expect(classifySwipe(sw(10, 400, 150, 400), true, W)).toBeNull()
  })
})
