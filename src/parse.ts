import * as chrono from 'chrono-node'
import type { Repeat, Tag } from './types'

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export const norm = (s: string) => s.trim().toLowerCase().replace(/^#/, '')

/** "every Monday", "every day", "every month on the 11th" -> Repeat. */
export function parseRepeat(text: string): Repeat | null {
  const t = text.toLowerCase()
  if (/\bevery\s+(day|night|morning)\b|\bdaily\b/.test(t)) return { kind: 'daily' }
  const wd = t.match(/\bevery\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
  if (wd) return { kind: 'weekly', weekday: WEEKDAYS.indexOf(wd[1]) }
  if (/\bweekly\b|\bevery\s+week\b/.test(t)) return { kind: 'weekly', weekday: -1 } // resolved against first date
  const m = t.match(/\bevery\s+month(?:\s+on\s+the)?\s+(\d{1,2})(?:st|nd|rd|th)?\b/)
  if (m) return { kind: 'monthly', day: Math.min(31, Math.max(1, +m[1])) }
  if (/\bmonthly\b|\bevery\s+month\b/.test(t)) return { kind: 'monthly', day: -1 }
  return null
}

export function nextOccurrence(from: number, repeat: Repeat): number {
  const d = new Date(from)
  if (repeat.kind === 'daily') d.setDate(d.getDate() + 1)
  else if (repeat.kind === 'weekly') d.setDate(d.getDate() + 7)
  else {
    const day = repeat.day === -1 ? d.getDate() : repeat.day
    d.setDate(1)
    d.setMonth(d.getMonth() + 1)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    d.setDate(Math.min(day, last))
  }
  return d.getTime()
}

export interface ParsedCapture {
  text: string
  tagIds: string[]
  remindAt: number | null
  repeat: Repeat | null
  /** Set when a time was recognised but is already past. */
  pastTime: boolean
}

/**
 * Turns raw capture text into a note:
 *  - a leading tag keyword ("ideas build a thing") or any #keyword files the note
 *    under that tag, and the keyword is stripped from the text
 *  - "remind me ...", or "reminder: ...", reads a time out of the text
 *  - "every Monday" etc. make it repeat
 */
export function parseCapture(raw: string, tags: Tag[], now = Date.now()): ParsedCapture {
  let text = raw.trim()
  const tagIds = new Set<string>()
  const byKeyword = new Map(tags.map((t) => [norm(t.keyword || t.name), t]))

  // #hashtags anywhere
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (m, sp: string, word: string) => {
    const t = byKeyword.get(norm(word))
    if (!t) return m
    tagIds.add(t.id)
    return sp
  })
  // leading keyword (only when something follows it)
  const lead = text.match(/^([\p{L}\p{N}_-]+)[\s:,-]+(\S[\s\S]*)$/u)
  if (lead) {
    const t = byKeyword.get(norm(lead[1]))
    if (t) {
      tagIds.add(t.id)
      text = lead[2]
    }
  }
  text = text.replace(/[ \t]{2,}/g, ' ').trim()

  let remindAt: number | null = null
  let repeat: Repeat | null = null
  let pastTime = false
  if (/^(remind me|reminder\b)|\bremind me\b/i.test(text)) {
    const found = chrono.parse(text, new Date(now), { forwardDate: true })[0]
    if (found) {
      const ts = found.start.date().getTime()
      if (ts > now) remindAt = ts
      else pastTime = true
    }
    repeat = parseRepeat(text)
    if (repeat && remindAt === null && !pastTime) {
      // "remind me every Monday" with no explicit time -> next such day at 9am
      const d = new Date(now)
      d.setHours(9, 0, 0, 0)
      if (repeat.kind === 'weekly' && repeat.weekday >= 0) {
        d.setDate(d.getDate() + ((repeat.weekday - d.getDay() + 7) % 7 || 7))
      } else if (d.getTime() <= now) d.setDate(d.getDate() + 1)
      remindAt = d.getTime()
    }
    if (repeat?.kind === 'weekly' && repeat.weekday === -1 && remindAt) {
      repeat = { kind: 'weekly', weekday: new Date(remindAt).getDay() }
    }
    if (!remindAt) repeat = null
  }
  return { text, tagIds: [...tagIds], remindAt, repeat, pastTime }
}

export const URL_RE = /https?:\/\/[^\s<>"')]+/g
export const extractUrls = (s: string) => s.match(URL_RE) ?? []

export function describeRepeat(r?: Repeat | null): string {
  if (!r) return ''
  if (r.kind === 'daily') return 'every day'
  if (r.kind === 'weekly') return `every ${WEEKDAYS[r.weekday] ?? 'week'}`
  return r.day === -1 ? 'every month' : `monthly on the ${r.day}`
}
