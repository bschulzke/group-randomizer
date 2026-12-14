/**
 * Drives the real app, started through `src/main.ts`, the way a teacher would.
 *
 * UI CONTRACT (data-testid attributes; all controls are native elements).
 * Everything for the open class is on one screen. The class list is either on that screen or
 * behind a `back-to-classes` button.
 *
 * Classes:     input `new-class-name`, button `add-class`; per class `class-item` containing
 *              `class-name` and button `open-class`.
 * Students:    input `new-student-name`, button `add-student`; per student `student-row` containing
 *              `student-name`, its `attribute-label`s, and one control per attribute with
 *              data-attribute="<name>": checkbox `student-tag`, or select `student-choice`
 *              (first option value "" = none, then one option per value, text = value).
 * Attributes:  input `new-attribute-name`, select `new-attribute-type` (values "tag", "choice"),
 *              input `new-attribute-values` (comma separated, for "choice"), button `add-attribute`.
 * Generating:  select `group-mode` (values "size", "count"), input `group-number`, button `generate`,
 *              `generate-message` (only present when generation is refused).
 * Constraints: select `constraint-type` (values: each-group-has, at-least, at-most, exactly,
 *              spread-evenly, share, differ, together, apart, requires),
 *              select `constraint-attribute` (option text = attribute name),
 *              select `constraint-value` (choice attributes: first option value "" = any value,
 *              then option text = value), input `constraint-count` (at-least/at-most/exactly),
 *              selects `constraint-attribute-2` and `constraint-value-2` (the Y in "requires"),
 *              selects `constraint-student-a` / `constraint-student-b` (option text = student name),
 *              button `add-constraint`; per added constraint `constraint` containing
 *              button `remove-constraint` and checkbox `constraint-strict` (unchecked at first).
 *              Each `constraint` shows text naming its attribute, value or students. They are
 *              listed highest priority first, a new one at the bottom.
 * Reordering:  each `constraint` element has draggable="true" and is reordered with native HTML
 *              drag and drop events (dragstart, dragenter, dragover, drop, dragend). Dropping on
 *              another `constraint` moves the dragged one to that one's position.
 * Flags:       `constraint-flag`, one per broken constraint per exception group, inside that
 *              `group`; its text (or title) names the constraint's attribute, value or students.
 *              For spread-evenly it may be anywhere. None exist when nothing is broken, or in
 *              the share view.
 * Groups:      per group `group` containing input `group-name` and per member `member` containing
 *              `member-name`, `attribute-label`s and select `move-to` (option text = group name).
 * Share:       button `screen-share`; then per group `share-group` containing `share-group-name`
 *              and `share-member`s; button `exit-share`.
 * Saved:       input `save-name`, button `save-grouping`, `save-message` (only when refused);
 *              per saved grouping of the open class `saved-item` containing `saved-name` and
 *              button `open-saved`.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

export async function settle() {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flushPromises()
}

function unmount() {
  const el = document.querySelector('#app') as
    | (Element & { __vue_app__?: { unmount(): void } })
    | null
  el?.__vue_app__?.unmount()
  document.body.innerHTML = ''
}

async function start() {
  window.history.replaceState(null, '', '/')
  document.body.innerHTML = '<div id="app"></div>'
  vi.resetModules()
  await import('../../src/main')
  await settle()
}

/** Like closing the tab and coming back: only what the browser stored survives. */
export async function reload() {
  window.dispatchEvent(new Event('beforeunload'))
  window.dispatchEvent(new Event('pagehide'))
  await new Promise((resolve) => setTimeout(resolve, 50))
  unmount()
  sessionStorage.clear()
  await start()
}

/**
 * Like the browser crashing right now: no unload events run, and nothing that the app would only
 * write later reaches storage.
 */
export async function crash() {
  const stored = Array.from({ length: localStorage.length }, (_, i) => {
    const key = localStorage.key(i)!
    return [key, localStorage.getItem(key)!] as const
  })
  unmount()
  localStorage.clear()
  sessionStorage.clear()
  for (const [key, value] of stored) localStorage.setItem(key, value)
  await start()
}

export function useApp() {
  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    await start()
  })
  afterEach(() => unmount())
}

// ---------- element access ----------

export function all<T extends Element = HTMLElement>(id: string, root: ParentNode = document): T[] {
  return Array.from(root.querySelectorAll<T>(`[data-testid="${id}"]`))
}

export function get<T extends Element = HTMLElement>(id: string, root: ParentNode = document): T {
  const found = all<T>(id, root)
  expect(found.length, `expected an element with data-testid="${id}"`).toBeGreaterThan(0)
  return found[0]!
}

export const text = (el: Element) => (el.textContent ?? '').trim()

export async function click(id: string, root: ParentNode = document) {
  get(id, root).click()
  await settle()
}

export async function typeInto(el: HTMLInputElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  await settle()
}

export const type = (id: string, value: string, root: ParentNode = document) =>
  typeInto(get<HTMLInputElement>(id, root), value)

async function pick(el: HTMLSelectElement, match: (o: HTMLOptionElement) => boolean, what: string) {
  const index = Array.from(el.options).findIndex(match)
  expect(index, `expected an option ${what} in ${el.dataset.testid}`).toBeGreaterThanOrEqual(0)
  el.selectedIndex = index
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  await settle()
}

export const selectValue = (id: string, value: string, root: ParentNode = document) =>
  pick(get<HTMLSelectElement>(id, root), (o) => o.value === value, `with value "${value}"`)

export const selectText = (id: string, label: string, root: ParentNode = document) =>
  pick(get<HTMLSelectElement>(id, root), (o) => text(o) === label, `with text "${label}"`)

// ---------- classes, students, attributes ----------

async function showClassList() {
  if (!all('new-class-name').length && all('back-to-classes').length) await click('back-to-classes')
}

export async function addClass(name: string) {
  await showClassList()
  await type('new-class-name', name)
  await click('add-class')
}

export async function classNames() {
  await showClassList()
  return all('class-item').map((item) => text(get('class-name', item)))
}

export async function openClass(name: string) {
  await showClassList()
  const item = all('class-item').find((i) => text(get('class-name', i)) === name)
  expect(item, `expected class "${name}" to be listed`).toBeDefined()
  await click('open-class', item!)
}

export async function addStudents(...names: string[]) {
  for (const name of names) {
    await type('new-student-name', name)
    await click('add-student')
  }
}

export const studentNames = () => all('student-row').map((row) => text(get('student-name', row)))

export function studentRow(name: string): HTMLElement {
  const row = all('student-row').find((r) => text(get('student-name', r)) === name)
  expect(row, `expected student "${name}" to be listed`).toBeDefined()
  return row!
}

export const labelsIn = (el: ParentNode) => all('attribute-label', el).map(text)

export async function newClass(students: string[], name = 'Period 1') {
  await addClass(name)
  await openClass(name)
  await addStudents(...students)
  expect(studentNames()).toEqual(expect.arrayContaining(students))
}

export async function addTag(name: string) {
  await type('new-attribute-name', name)
  await selectValue('new-attribute-type', 'tag')
  await click('add-attribute')
}

export async function addChoice(name: string, values: string[]) {
  await type('new-attribute-name', name)
  await selectValue('new-attribute-type', 'choice')
  await type('new-attribute-values', values.join(', '))
  await click('add-attribute')
}

function control<T extends HTMLElement>(id: string, student: string, attribute: string): T {
  const el = all<T>(id, studentRow(student)).find((c) => c.dataset.attribute === attribute)
  expect(el, `expected ${id} for "${attribute}" on ${student}`).toBeDefined()
  return el!
}

export async function setTag(tag: string, students: string[], on = true) {
  for (const student of students) {
    const box = control<HTMLInputElement>('student-tag', student, tag)
    if (box.checked !== on) box.click()
    await settle()
    expect(control<HTMLInputElement>('student-tag', student, tag).checked).toBe(on)
  }
}

export const choiceSelect = (attribute: string, student: string) =>
  control<HTMLSelectElement>('student-choice', student, attribute)

export async function setChoice(attribute: string, value: string, students: string[]) {
  for (const student of students) {
    await pick(
      choiceSelect(attribute, student),
      (o) => (value === '' ? o.value === '' : text(o) === value),
      `"${value}"`,
    )
  }
}

// ---------- constraints ----------

export interface Constraint {
  type: string
  attribute?: string
  value?: string
  count?: number
  attribute2?: string
  value2?: string
  a?: string
  b?: string
  strict?: boolean
}

async function pickAttribute(suffix: string, attribute: string, value?: string) {
  await selectText(`constraint-attribute${suffix}`, attribute)
  if (value !== undefined) await selectText(`constraint-value${suffix}`, value)
  else if (all(`constraint-value${suffix}`).length)
    await selectValue(`constraint-value${suffix}`, '')
}

export async function addConstraint(c: Constraint) {
  const before = all('constraint').length
  await selectValue('constraint-type', c.type)
  if (c.attribute) await pickAttribute('', c.attribute, c.value)
  if (c.count !== undefined) await type('constraint-count', String(c.count))
  if (c.attribute2) await pickAttribute('-2', c.attribute2, c.value2)
  if (c.a) await selectText('constraint-student-a', c.a)
  if (c.b) await selectText('constraint-student-b', c.b)
  await click('add-constraint')
  expect(all('constraint').length, 'the constraint is listed').toBe(before + 1)
  if (c.strict) await setStrict(before, true)
}

export function strictBox(index: number): HTMLInputElement {
  const item = all('constraint')[index]
  expect(item, `expected constraint number ${index + 1}`).toBeDefined()
  return get<HTMLInputElement>('constraint-strict', item!)
}

export async function setStrict(index: number, on: boolean) {
  if (strictBox(index).checked !== on) strictBox(index).click()
  await settle()
  expect(strictBox(index).checked).toBe(on)
}

/** jsdom has no drag events, so these carry a stand-in `dataTransfer`. */
function dragger() {
  const data = new Map<string, string>()
  const dataTransfer = {
    effectAllowed: 'all',
    dropEffect: 'move',
    files: [],
    items: [],
    get types() {
      return [...data.keys()]
    },
    setData: (type: string, value: string) => void data.set(type, String(value)),
    getData: (type: string) => data.get(type) ?? '',
    clearData: (type?: string) => void (type ? data.delete(type) : data.clear()),
    setDragImage: () => {},
  }
  return async (el: Element, name: string) => {
    const event = new MouseEvent(name, { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    el.dispatchEvent(event)
    await settle()
    return event
  }
}

function draggableConstraint(index: number): HTMLElement {
  const item = all('constraint')[index]
  expect(item, `expected constraint number ${index + 1}`).toBeDefined()
  expect(item!.getAttribute('draggable'), 'constraints are draggable').toBe('true')
  return item!
}

/** Drags the constraint at position `from` and drops it on the one at position `to`. */
export async function dragConstraint(from: number, to: number) {
  const source = draggableConstraint(from)
  const target = draggableConstraint(to)
  const fire = dragger()
  await fire(source, 'dragstart')
  await fire(target, 'dragenter')
  const over = await fire(target, 'dragover')
  expect(over.defaultPrevented, 'a browser only allows a drop if dragover is cancelled').toBe(true)
  await fire(target, 'drop')
  await fire(source, 'dragend')
}

/** Picks a constraint up and lets go without dropping it anywhere. */
export async function abandonDrag(from: number) {
  const source = draggableConstraint(from)
  const fire = dragger()
  await fire(source, 'dragstart')
  await fire(source, 'dragend')
}

export async function removeConstraints() {
  while (all('constraint').length) {
    const before = all('constraint').length
    await click('remove-constraint', all('constraint')[0]!)
    expect(all('constraint').length).toBe(before - 1)
  }
}

// ---------- flags ----------

export const flags = () => all('constraint-flag')

/** Indexes of the groups that show at least one flag. */
export const flaggedGroups = () =>
  all('group').flatMap((g, i) => (all('constraint-flag', g).length ? [i] : []))

/** What each flag in group `index` says, lower-cased, tooltip included. */
export const flagTexts = (index: number) =>
  all('constraint-flag', all('group')[index]!).map((f) => screenText(f).toLowerCase())

// ---------- groups ----------

export async function setRule(mode: 'size' | 'count', n: number | string) {
  await selectValue('group-mode', mode)
  await type('group-number', String(n))
}

export const groupNameInputs = () =>
  all('group').map((g) => get<HTMLInputElement>('group-name', g))

export const grouping = () =>
  all('group').map((g) => ({
    name: get<HTMLInputElement>('group-name', g).value,
    members: all('member', g)
      .map((m) => text(get('member-name', m)))
      .sort(),
  }))

export const members = () => grouping().map((g) => g.members)

/** The same arrangement regardless of group order. */
export const signature = (groups: string[][]) =>
  groups
    .map((g) => g.join('+'))
    .sort()
    .join(' | ')

/** Clicks generate and checks that every student is in exactly one group. */
export async function generate(): Promise<string[][]> {
  const students = studentNames().sort()
  await click('generate')
  const groups = members()
  expect(groups.length, 'groups were generated').toBeGreaterThan(0)
  expect(groups.flat().sort()).toEqual(students)
  return groups
}

export const sizes = (groups: string[][]) => groups.map((g) => g.length).sort((a, b) => b - a)

/** Generates repeatedly, running `check` on every result. Returns the distinct arrangements. */
export async function generateMany(times: number, check: (groups: string[][]) => void) {
  const seen = new Set<string>()
  for (let i = 0; i < times; i++) {
    const groups = await generate()
    check(groups)
    seen.add(signature(groups))
  }
  return seen
}

export function memberEl(name: string): HTMLElement {
  const el = all('member').find((m) => text(get('member-name', m)) === name)
  expect(el, `expected ${name} to be in a group`).toBeDefined()
  return el!
}

export const move = (student: string, groupName: string) =>
  selectText('move-to', groupName, memberEl(student))

export async function rename(index: number, name: string) {
  const input = groupNameInputs()[index]
  expect(input, `expected group number ${index + 1}`).toBeDefined()
  await typeInto(input!, name)
}

export const shared = () =>
  all('share-group').map((g) => ({
    name: text(get('share-group-name', g)),
    members: all('share-member', g).map(text).sort(),
  }))

/** Everything a person could read on screen, including form fields and tooltips. */
export function screenText(node: Node = document.body): string {
  if (node.nodeType === Node.TEXT_NODE) return ` ${node.textContent} `
  if (!(node instanceof HTMLElement || node instanceof SVGElement)) return ''
  if (node.style.display === 'none' || node.style.visibility === 'hidden') return ''
  if (node.hasAttribute('hidden') || ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(node.tagName))
    return ''
  let out = ` ${node.getAttribute('title') ?? ''} `
  if (node instanceof HTMLInputElement && !['hidden', 'checkbox', 'radio'].includes(node.type)) {
    out += ` ${node.value} ${node.placeholder} `
  }
  for (const child of Array.from(node.childNodes)) out += screenText(child)
  return out
}

// ---------- saved groupings ----------

export async function save(name: string) {
  await type('save-name', name)
  await click('save-grouping')
}

export const savedNames = () => all('saved-item').map((i) => text(get('saved-name', i)))

export async function openSaved(name: string) {
  const item = all('saved-item').find((i) => text(get('saved-name', i)) === name)
  expect(item, `expected saved grouping "${name}"`).toBeDefined()
  await click('open-saved', item!)
}
