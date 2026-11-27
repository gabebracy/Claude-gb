import type { Tag } from './types'
import { actions } from './store'
import { parseCapture } from './parse'

/** If the app was opened by the OS share sheet (?title=&text=&url=), save it as a note. */
export function consumeShare(tags: Tag[]): boolean {
  const q = new URLSearchParams(location.search)
  const parts = [q.get('title'), q.get('text'), q.get('url')].map((s) => s?.trim()).filter(Boolean) as string[]
  if (!parts.length) return false
  // Many apps put the URL inside text too; don't save it twice.
  const text = [...new Set(parts)].filter((p, _, a) => !a.some((o) => o !== p && o.includes(p))).join('\n')
  const p = parseCapture(text, tags)
  if (p.text) actions.addNote(p)
  history.replaceState(null, '', location.pathname + '#/app')
  return !!p.text
}
