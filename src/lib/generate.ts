import type { Arrangement, Rule } from './constraints'

export type SizeMode = 'size' | 'count'

/** The number of groups the size rule asks for, or null when it cannot be followed. */
export function groupCount(students: number, mode: SizeMode, n: number): number | null {
  if (!Number.isInteger(n) || n < 1 || students < 1) return null
  if (mode === 'count') return n <= students ? n : null
  const distance = (groups: number) => Math.abs(students / groups - n)
  let best = 1
  for (let groups = 2; groups <= students; groups++) {
    if (distance(groups) < distance(best)) best = groups
  }
  return best
}

const randomBelow = (n: number) => Math.floor(Math.random() * n)

function shuffled<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/** Students who move as one, because strict constraints keep them together. */
function toUnits(students: number, rules: Rule[]): number[][] {
  const unit = Array.from({ length: students }, (_, i) => [i])
  for (const { strict, pair } of rules) {
    if (!strict || !pair) continue
    const [a, b] = pair
    if (unit[a] === unit[b]) continue
    const merged = [...unit[a]!, ...unit[b]!]
    for (const student of merged) unit[student] = merged
  }
  return [...new Set(unit)]
}

/** A random way to fit the units into groups of these sizes, or null if none is found. */
function pack(units: number[][], sizes: number[]): number[][][] | null {
  const free = shuffled(sizes)
  const groups: number[][][] = free.map(() => [])
  const large = shuffled(units.filter((u) => u.length > 1)).sort((a, b) => b.length - a.length)
  let attempts = 10_000

  function place(index: number): boolean {
    const unit = large[index]
    if (!unit) return true
    const triedEmpty = new Set<number>()
    for (const g of shuffled(free.map((_, i) => i))) {
      if (free[g]! < unit.length || attempts-- <= 0) continue
      // Empty groups of the same size are interchangeable.
      if (groups[g]!.length === 0) {
        if (triedEmpty.has(free[g]!)) continue
        triedEmpty.add(free[g]!)
      }
      groups[g]!.push(unit)
      free[g]! -= unit.length
      if (place(index + 1)) return true
      groups[g]!.pop()
      free[g]! += unit.length
    }
    return false
  }

  if (!place(0)) return null
  const singles = shuffled(units.filter((u) => u.length === 1))
  let next = 0
  return groups.map((group, g) => [...group, ...singles.slice(next, (next += free[g]!))])
}

/** The students in a group of units. (Much faster than `flat`, and the search does this a lot.) */
function studentsIn(group: number[][]) {
  const students: number[] = []
  for (const unit of group) for (const student of unit) students.push(student)
  return students
}

/**
 * Exchanges a unit with others of another group, keeping the set of group sizes. Returns a function
 * that undoes it, or null if nothing changed.
 */
function exchange(groups: number[][][], arrangement: Arrangement): (() => void) | null {
  if (groups.length < 2) return null
  const a = randomBelow(groups.length)
  const b = (a + 1 + randomBelow(groups.length - 1)) % groups.length
  const from = groups[a]!
  const to = groups[b]!
  if (from.length === 0) return null
  const unit = from[randomBelow(from.length)]!
  const [fromStudents, toStudents] = [arrangement[a]!, arrangement[b]!]
  const difference = fromStudents.length - toStudents.length

  // Either both groups keep their size, or the two swap sizes.
  let wanted = difference !== 0 && Math.random() < 0.5 ? unit.length - difference : unit.length
  if (wanted < 0) return null
  const back: number[][] = []
  for (const other of shuffled(to)) {
    if (other.length > wanted) continue
    back.push(other)
    wanted -= other.length
  }
  if (wanted !== 0) return null

  groups[a] = [...from.filter((u) => u !== unit), ...back]
  groups[b] = [...to.filter((u) => !back.includes(u)), unit]
  arrangement[a] = studentsIn(groups[a])
  arrangement[b] = studentsIn(groups[b])
  return () => {
    groups[a] = from
    groups[b] = to
    arrangement[a] = fromStudents
    arrangement[b] = toStudents
  }
}

function compare(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! - b[i]!
  }
  return 0
}

/**
 * Picks a random arrangement that meets every strict rule and comes as close as possible to the
 * others, in the order given. Returns null when it finds none that meets the strict rules.
 *
 * This is a randomised local search with restarts: it stops early once every rule is met, and
 * otherwise keeps the best arrangement found within its budget.
 */
export function generate(students: number, groupTotal: number, rules: Rule[]): Arrangement | null {
  const small = Math.floor(students / groupTotal)
  const sizes = Array.from({ length: groupTotal }, (_, i) =>
    i < students % groupTotal ? small + 1 : small,
  )
  const units = toUnits(students, rules)
  const strict = rules.filter((r) => r.strict)
  const soft = rules.filter((r) => !r.strict)

  /** The misses (strict ones first, as one), and a guide for each. */
  function score(arrangement: Arrangement) {
    const misses = [0]
    const guides = [0]
    for (const rule of strict) {
      const { miss, guide } = rule.measure(arrangement)
      misses[0]! += miss
      guides[0]! += guide
    }
    for (const rule of soft) {
      const { miss, guide } = rule.measure(arrangement)
      misses.push(miss)
      guides.push(guide)
    }
    return { misses, guides }
  }

  const budget = Math.max(20_000, 3_000 * students)
  const patience = Math.max(2_000, 100 * students)
  interface Found {
    misses: number[]
    arrangement: Arrangement
  }
  // Asserted, because TypeScript does not follow the assignment made inside `remember`.
  let best = null as Found | null
  let used = 0

  for (let restart = 0; ; restart++) {
    const groups = pack(units, sizes)
    if (!groups) break

    // Restarts alternate between letting a guide outrank lower rules and only breaking ties.
    const keyOf = ({ misses, guides }: ReturnType<typeof score>) =>
      restart % 2 === 0 ? misses.flatMap((miss, i) => [miss, guides[i]!]) : [...misses, ...guides]

    const arrangement = groups.map(studentsIn)
    const remember = (misses: number[]) => {
      if (best && compare(misses, best.misses) >= 0) return
      best = { misses, arrangement: [...arrangement] }
    }

    let current = score(arrangement)
    let key = keyOf(current)
    remember(current.misses)

    let stale = 0
    // Until the strict rules are met, search harder before giving up.
    const limit = () => (best!.misses[0] === 0 ? budget : 3 * budget)
    while (stale < patience && used < limit() && best!.misses.some((miss) => miss > 0)) {
      used++
      stale++
      // Sometimes make several exchanges at once, to get past dead ends.
      const roll = Math.random()
      const undo: (() => void)[] = []
      for (let i = roll < 0.7 ? 1 : roll < 0.9 ? 2 : 3; i > 0; i--) {
        const step = exchange(groups, arrangement)
        if (step) undo.push(step)
      }
      if (!undo.length) continue

      const candidate = score(arrangement)
      const candidateKey = keyOf(candidate)
      const difference = compare(candidateKey, key)
      if (difference > 0) {
        while (undo.length) undo.pop()!()
        continue
      }
      if (difference < 0) stale = 0
      current = candidate
      key = candidateKey
      remember(current.misses)
    }

    used++
    if (used >= limit() || best!.misses.every((miss) => miss === 0)) break
  }

  return best && best.misses[0] === 0 ? best.arrangement : null
}
