export interface Tag {
  id: string
  name: string
  /** Word that, when it starts a note (or is written #word), files the note here. */
  keyword: string
  color: string
  parentId?: string | null
  updatedAt?: number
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

export interface SyncMeta {
  /** Account the local data was last synced with; a different login re-uploads everything. */
  userId: string | null
  /** Highest server `synced_at` already pulled, per table. */
  cursorNotes: string | null
  cursorTags: string | null
  /** Records changed locally and not yet pushed. */
  dirty: Record<string, 'note' | 'tag'>
  /** Records deleted locally and not yet pushed (soft-deleted remotely). */
  deleted: Record<string, { kind: 'note' | 'tag'; at: number }>
}

export interface Data {
  notes: Note[]
  tags: Tag[]
  settings: Settings
  sync: SyncMeta
  /** Column order for each kanban board, keyed by sorted tag ids. */
  boards: Record<string, Record<string, string[]>>
}
