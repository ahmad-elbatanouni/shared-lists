export interface List {
  id: string
  name: string
  created_at: string
  /**
   * Local-only: a default list shown before the server has been reached.
   * It is queued for insert the first time the user changes it.
   */
  placeholder?: boolean
}

export interface Item {
  id: string
  list_id: string
  name: string
  quantity: number
  is_checked: boolean
  updated_at: string
  created_at: string
  /** Push endpoint of the device that added it, which is not notified. */
  sender_endpoint?: string
}

export type Table = 'lists' | 'list_items'
export type OpType = 'INSERT' | 'UPDATE' | 'DELETE'
export type Row = Partial<List> & Partial<Item>

export interface QueueOp {
  opId: string
  table: Table
  type: OpType
  /** Primary key of the record this op changes. */
  id: string
  payload?: Row
  /** Bumped whenever another change is merged into this op. */
  rev: number
  /** True once sending has started, so the server may already have the record. */
  attempted?: boolean
  /** INSERT only: leave the server row alone if it already exists. */
  keepExisting?: boolean
}

/** Same id in supabase/schema.sql, so every device agrees on the default list. */
export const DEFAULT_LIST_ID = '00000000-0000-4000-8000-000000000001'
export const DEFAULT_LIST_NAME = 'Grocery List'
