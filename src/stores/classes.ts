import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

export interface Attribute {
  id: string
  name: string
  /** The values of a multiple choice attribute; a tag has none. */
  values?: string[]
}

export interface Student {
  id: string
  name: string
  tags: string[]
  /** Attribute id to chosen value. */
  choices: Record<string, string>
}

export interface Group {
  name: string
  /** Student ids. */
  members: string[]
}

export interface SavedGrouping {
  id: string
  name: string
  groups: Group[]
}

export interface SchoolClass {
  id: string
  name: string
  students: Student[]
  attributes: Attribute[]
  saved: SavedGrouping[]
}

export type ConstraintType =
  | 'each-group-has'
  | 'at-least'
  | 'at-most'
  | 'exactly'
  | 'spread-evenly'
  | 'share'
  | 'differ'
  | 'together'
  | 'apart'
  | 'requires'

/** A tag, or one value of a multiple choice attribute ('' for no particular value). */
export interface Target {
  attribute: string
  value: string
}

export interface Constraint {
  id: string
  type: ConstraintType
  strict: boolean
  x?: Target
  y?: Target
  count?: number
  /** Student ids, for "together" and "apart". */
  a?: string
  b?: string
}

const STORAGE_KEY = 'group-randomizer'

export const newId = () => Math.random().toString(36).slice(2)

export const useClassesStore = defineStore('classes', () => {
  const classes = ref<SchoolClass[]>(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
  watch(classes, (value) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value)), {
    deep: true,
    flush: 'sync',
  })

  /** Constraints by class id, highest priority first. They last as long as the page does. */
  const constraints = ref<Record<string, Constraint[]>>({})
  const constraintsOf = (classId: string) => (constraints.value[classId] ??= [])

  return { classes, constraintsOf }
})
