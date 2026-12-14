import type { Constraint, SchoolClass, Student, Target } from '@/stores/classes'

/** Groups of student indexes, in the order of the class's student list. */
export type Arrangement = number[][]

export interface Measure {
  /** How far the constraint is from being met; 0 when it is met. */
  miss: number
  /** Only guides the search between arrangements that miss by the same amount. */
  guide: number
}

export interface Rule {
  strict: boolean
  /** The two students a "together" rule is about. */
  pair?: [number, number]
  measure: (groups: Arrangement) => Measure
  /** Indexes of the groups that are the exception; empty when the constraint is met. */
  exceptions: (groups: Arrangement) => number[]
}

/** For each student, whether they have something. */
type Feature = boolean[]

const count = (group: number[], feature: Feature) => {
  let total = 0
  for (const student of group) if (feature[student]) total++
  return total
}

function hasTarget(student: Student, target: Target) {
  return target.value === ''
    ? student.tags.includes(target.attribute)
    : student.choices[target.attribute] === target.value
}

/** The indexes of the groups for which `broken` holds. */
const where = (groups: Arrangement, broken: (group: number[]) => boolean) =>
  groups.flatMap((group, i) => (broken(group) ? [i] : []))

/** A rule whose miss is added up group by group. */
function perGroup(strict: boolean, missIn: (group: number[]) => number): Rule {
  return {
    strict,
    measure: (groups) => ({
      miss: groups.reduce((total, group) => total + missIn(group), 0),
      guide: 0,
    }),
    exceptions: (groups) => where(groups, (group) => missIn(group) > 0),
  }
}

export function toRule(constraint: Constraint, schoolClass: SchoolClass): Rule {
  const { type, strict } = constraint
  const { students } = schoolClass
  const feature = (target: Target): Feature => students.map((s) => hasTarget(s, target))

  if (type === 'together' || type === 'apart') {
    const a = students.findIndex((s) => s.id === constraint.a)
    const b = students.findIndex((s) => s.id === constraint.b)
    const together = (groups: Arrangement) => groups.some((g) => g.includes(a) && g.includes(b))
    const broken = (groups: Arrangement) => together(groups) !== (type === 'together')
    return {
      strict,
      pair: type === 'together' ? [a, b] : undefined,
      measure: (groups) => ({ miss: broken(groups) ? 1 : 0, guide: 0 }),
      exceptions: (groups) => {
        if (!broken(groups)) return []
        return where(groups, (g) => g.includes(a) || g.includes(b))
      },
    }
  }

  const x = constraint.x!
  const attribute = schoolClass.attributes.find((item) => item.id === x.attribute)!
  const everyValue = attribute.values !== undefined && x.value === ''
  /** One feature per value when no value is picked, otherwise just the tag or value. */
  const features = everyValue
    ? attribute.values!.map((value) => feature({ attribute: attribute.id, value }))
    : [feature(x)]
  const has = features[0]!
  const n = constraint.count ?? 0

  switch (type) {
    case 'each-group-has':
      return perGroup(strict, (g) => (count(g, has) === 0 ? 1 : 0))
    case 'at-least':
      return perGroup(strict, (g) => Math.max(0, n - count(g, has)))
    case 'at-most':
      return perGroup(strict, (g) => Math.max(0, count(g, has) - n))
    case 'exactly':
      return perGroup(strict, (g) => Math.abs(count(g, has) - n))
    case 'differ':
      return perGroup(strict, (g) =>
        features.reduce((total, f) => total + Math.max(0, count(g, f) - 1), 0),
      )
    case 'share': {
      // Students with no value, or without the tag, count as one more kind.
      const rest = students.map((_, i) => !features.some((f) => f[i]))
      const kinds = [...features, rest]
      const mixed = (g: number[]) => g.length > 0 && !kinds.some((f) => count(g, f) === g.length)
      return {
        strict,
        measure: (groups) => {
          const miss = groups.filter(mixed).length
          let guide = 0
          if (miss > 0) {
            for (const g of groups) {
              guide += g.length ** 2
              for (const f of kinds) guide -= count(g, f) ** 2
            }
          }
          return { miss, guide }
        },
        exceptions: (groups) => where(groups, mixed),
      }
    }
    case 'spread-evenly': {
      const gap = (counts: number[]) => Math.max(...counts) - Math.min(...counts)
      return {
        strict,
        measure: (groups) => {
          let miss = 0
          let squares = 0
          for (const f of features) {
            const counts = groups.map((g) => count(g, f))
            miss += Math.max(0, gap(counts) - 1)
            for (const c of counts) squares += c * c
          }
          return { miss, guide: miss > 0 ? squares : 0 }
        },
        exceptions: (groups) => {
          for (const f of features) {
            const counts = groups.map((g) => count(g, f))
            if (gap(counts) <= 1) continue
            const most = where(groups, (g) => count(g, f) === Math.max(...counts))
            const fewest = where(groups, (g) => count(g, f) === Math.min(...counts))
            return most.length <= fewest.length ? most : fewest
          }
          return []
        },
      }
    }
    case 'requires': {
      const needed = feature(constraint.y!)
      const broken = (g: number[]) => count(g, has) > 0 && count(g, needed) === 0
      return {
        strict,
        measure: (groups) => {
          const miss = groups.filter(broken).length
          // Gathering the students with X leaves fewer groups that need a Y.
          let guide = 0
          if (miss > 0) for (const g of groups) guide -= count(g, has) ** 2
          return { miss, guide }
        },
        exceptions: (groups) => where(groups, broken),
      }
    }
  }
}

/** What a constraint says, naming its attribute, value or students. */
export function describe(constraint: Constraint, schoolClass: SchoolClass): string {
  const student = (id?: string) => schoolClass.students.find((s) => s.id === id)?.name
  const target = ({ attribute, value }: Target) => {
    const name = schoolClass.attributes.find((item) => item.id === attribute)?.name
    return value === '' ? `${name}` : `${name} = ${value}`
  }
  const { type, x, y, count: n, a, b } = constraint
  switch (type) {
    case 'together':
      return `${student(a)} and ${student(b)} together`
    case 'apart':
      return `${student(a)} and ${student(b)} apart`
    case 'each-group-has':
      return `Every group has ${target(x!)}`
    case 'at-least':
      return `No fewer than ${n} with ${target(x!)}`
    case 'at-most':
      return `No more than ${n} with ${target(x!)}`
    case 'exactly':
      return `Exactly ${n} with ${target(x!)}`
    case 'spread-evenly':
      return `Spread ${target(x!)} evenly`
    case 'share':
      return `Group members have ${target(x!)} in common`
    case 'differ':
      return `Group members do not have ${target(x!)} in common`
    case 'requires':
      return `A group with ${target(x!)} must also have ${target(y!)}`
  }
}
