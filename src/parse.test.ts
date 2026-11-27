import { describe, it, expect } from 'vitest'
import { parseCapture, parseRepeat, nextOccurrence, extractUrls } from './parse'
import type { Tag } from './types'

const tags: Tag[] = [
  { id: 'a', name: 'Ideas', keyword: 'ideas', color: '#fbbf24' },
  { id: 'b', name: 'Groceries', keyword: 'grocery', color: '#34c759' },
]
const now = new Date(2026, 10, 27, 10, 0).getTime() // Fri Nov 27 2026 10:00

describe('parseCapture', () => {
  it('files a note by leading keyword and strips it', () => {
    const r = parseCapture('ideas an app for notes', tags, now)
    expect(r.tagIds).toEqual(['a'])
    expect(r.text).toBe('an app for notes')
  })
  it('files by #hashtag and strips it', () => {
    const r = parseCapture('buy milk #grocery', tags, now)
    expect(r.tagIds).toEqual(['b'])
    expect(r.text).toBe('buy milk')
  })
  it('leaves unknown hashtags alone', () => {
    expect(parseCapture('hello #nope', tags, now).text).toBe('hello #nope')
  })
  it('does not eat a note that is only the keyword', () => {
    const r = parseCapture('ideas', tags, now)
    expect(r.tagIds).toEqual([])
    expect(r.text).toBe('ideas')
  })
  it('reads a reminder time', () => {
    const r = parseCapture('remind me to call the vet tomorrow at 3pm', tags, now)
    expect(new Date(r.remindAt!).getDate()).toBe(28)
    expect(new Date(r.remindAt!).getHours()).toBe(15)
  })
  it('flags past times and keeps it a note', () => {
    const r = parseCapture('remind me to x yesterday at 9am', tags, now)
    expect(r.remindAt).toBeNull()
    expect(r.pastTime).toBe(true)
  })
  it('repeats weekly', () => {
    const r = parseCapture('remind me to take out bins every Monday', tags, now)
    expect(r.repeat).toEqual({ kind: 'weekly', weekday: 1 })
    expect(new Date(r.remindAt!).getDay()).toBe(1)
  })
  it('plain notes have no reminder', () => {
    expect(parseCapture('see you tomorrow', tags, now).remindAt).toBeNull()
  })
})

describe('repeat', () => {
  it('parses monthly day', () => {
    expect(parseRepeat('every month on the 11th')).toEqual({ kind: 'monthly', day: 11 })
  })
  it('clamps monthly to short months', () => {
    const jan31 = new Date(2027, 0, 31, 9).getTime()
    expect(new Date(nextOccurrence(jan31, { kind: 'monthly', day: 31 })).getDate()).toBe(28)
  })
})

it('extracts urls', () => {
  expect(extractUrls('see https://a.com/x and http://b.org')).toHaveLength(2)
})
