export interface Tag {
  id: string
  name: string
  /** Word that, when it starts a note (or is written #word), files the note here. */
  keyword: string
  color: string
  parentId?: string | null
}

export type Repeat =
  | { kind: 'daily' }
  | { kind: 'weekly'; weekday: number } // 0 = Sunday
  | { kind: 'monthly'; day: number }

export interface Note {
  id: string
  text: string
  createdAt: number
  updatedAt: number
  tagIds: string[]
  pinned: boolean
  archived: boolean
  done: boolean
  remindAt?: number | null
  repeat?: Repeat | null
  /** Set once the in-app notification for the current remindAt has fired. */
  notified?: boolean
}

export interface Settings {
  theme: 'black' | 'ink'
  inkShade: 'light' | 'dark'
  swipeLeft: 'archive' | 'delete'
}

export interface Data {
  notes: Note[]
  tags: Tag[]
  settings: Settings
  /** Column order for each kanban board, keyed by sorted tag ids. */
  boards: Record<string, Record<string, string[]>>
}
