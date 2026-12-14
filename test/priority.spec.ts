import { describe, expect, it } from 'vitest'
import {
  abandonDrag, addChoice, addConstraint, addTag, all, dragConstraint, flaggedGroups, flags,
  generate, generateMany, newClass, setChoice, setRule, setStrict, setTag, sizes, strictBox, text,
  useApp,
} from './support/app'

useApp()

const TWELVE = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jon', 'Kit', 'Lou']
const SIX = TWELVE.slice(0, 6)

const counts = (groups: string[][], who: string[]) =>
  groups.map((g) => g.filter((s) => who.includes(s)).length)

const together = (groups: string[][], a: string, b: string) =>
  groups.some((g) => g.includes(a) && g.includes(b))

async function tagged(tag: string, who: string[]) {
  await addTag(tag)
  await setTag(tag, who)
}

async function genders(male: string[], female: string[]) {
  await addChoice('Gender', ['Male', 'Female', 'Non-binary'])
  await setChoice('Gender', 'Male', male)
  await setChoice('Gender', 'Female', female)
}

/** The listed constraints, each identified by the one key its text mentions. */
const order = (keys: string[]) =>
  all('constraint').map((c) => keys.filter((k) => text(c).includes(k)).join('+'))

const pair = (a: string, b: string) => ({ type: 'together', a, b })

describe('priority order', () => {
  it.each([
    ['together', 'apart', true],
    ['apart', 'together', false],
  ])('[CON-14] "%s" added before "%s" wins', async (first, second, expected) => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint({ type: first, a: 'Ada', b: 'Ben' })
    await addConstraint({ type: second, a: 'Ada', b: 'Ben' })
    await generateMany(15, (groups) => expect(together(groups, 'Ada', 'Ben')).toBe(expected))
  })

  it.each([
    ['share', 'differ', [0, 0, 0, 2, 2, 2]],
    ['differ', 'share', [1, 1, 1, 1, 1, 1]],
  ])('[CON-14] attribute constraints: "%s" ahead of "%s"', async (first, second, expected) => {
    const male = TWELVE.slice(0, 6)
    await newClass(TWELVE)
    await genders(male, TWELVE.slice(6))
    await setRule('size', 2)
    await addConstraint({ type: first, attribute: 'Gender' })
    await addConstraint({ type: second, attribute: 'Gender' })
    await generateMany(15, (groups) => expect(counts(groups, male).sort()).toEqual(expected))
  })

  it('[CON-14] keeps a lower constraint that does not clash with higher ones', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Ben', 'Cleo'))
    await addConstraint(pair('Cleo', 'Dev'))
    await generateMany(15, (groups) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(true)
      expect(together(groups, 'Cleo', 'Dev')).toBe(true)
    })
  })

  it('[CON-14] does not trade a higher constraint for two lower ones', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Ada', 'Cleo'))
    await addConstraint(pair('Ben', 'Dev'))
    await generateMany(15, (groups) => expect(together(groups, 'Ada', 'Ben')).toBe(true))
  })

  it('[CON-14] protects a higher constraint even when it can only be partly met', async () => {
    const leaders = TWELVE.slice(0, 5)
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'at-least', attribute: 'leader', count: 2 })
    await addConstraint({ type: 'share', attribute: 'leader' })
    await generateMany(20, (groups) => expect(counts(groups, leaders).sort()).toEqual([1, 2, 2]))
  })

  it('[CON-14] still works toward a lower constraint it can only partly meet', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint({ type: 'exactly', attribute: 'leader', count: 1 })
    const seen = await generateMany(25, (groups) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(true)
      expect(counts(groups, leaders).sort()).toEqual([0, 1, 2])
    })
    expect(seen.size).toBeGreaterThan(1)
  })
})

describe('priority against large misses', () => {
  it('[CON-14] is not outweighed by how badly lower constraints are missed', async () => {
    const students = Array.from({ length: 40 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)
    const leaders = students.slice(0, 20)
    await newClass(students)
    await tagged('leader', leaders)
    await setRule('count', 2)
    await addConstraint({ type: 'share', attribute: 'leader' })
    // Keeping the one above costs these two 10 students and a gap of 20.
    await addConstraint({ type: 'at-most', attribute: 'leader', count: 10 })
    await addConstraint({ type: 'spread-evenly', attribute: 'leader' })
    await generateMany(5, (groups) => expect(counts(groups, leaders).sort()).toEqual([0, 20]))

    await dragConstraint(2, 0)
    await generateMany(5, (groups) => expect(counts(groups, leaders)).toEqual([10, 10]))
  })
})

describe('reordering by dragging', () => {
  const KEYS = ['Ada', 'Cleo', 'Eli']

  async function threePairs() {
    await newClass(SIX)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Cleo', 'Dev'))
    await addConstraint(pair('Eli', 'Fay'))
    expect(order(KEYS)).toEqual(['Ada', 'Cleo', 'Eli'])
  }

  it('[CON-15] moves the dragged constraint to where it is dropped', async () => {
    await threePairs()
    await dragConstraint(2, 0)
    expect(order(KEYS)).toEqual(['Eli', 'Ada', 'Cleo'])
    await dragConstraint(0, 2)
    expect(order(KEYS)).toEqual(['Ada', 'Cleo', 'Eli'])
    await dragConstraint(0, 1)
    expect(order(KEYS)).toEqual(['Cleo', 'Ada', 'Eli'])
    await dragConstraint(2, 1)
    expect(order(KEYS)).toEqual(['Cleo', 'Eli', 'Ada'])
    await abandonDrag(0)
    expect(order(KEYS)).toEqual(['Cleo', 'Eli', 'Ada'])
  })

  it('[CON-15] keeps strict settings with their constraints', async () => {
    await threePairs()
    await setStrict(2, true)
    await dragConstraint(2, 0)
    expect(order(KEYS)).toEqual(['Eli', 'Ada', 'Cleo'])
    expect([0, 1, 2].map((i) => strictBox(i).checked)).toEqual([true, false, false])
    await dragConstraint(1, 2)
    expect([0, 1, 2].map((i) => strictBox(i).checked)).toEqual([true, false, false])
    await dragConstraint(0, 2)
    expect([0, 1, 2].map((i) => strictBox(i).checked)).toEqual([false, false, true])
  })

  it('[CON-15] the next generation uses the new order', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()
    await dragConstraint(1, 0)
    await generateMany(15, (groups) => expect(together(groups, 'Ada', 'Ben')).toBe(false))
    await dragConstraint(1, 0)
    await generateMany(15, (groups) => expect(together(groups, 'Ada', 'Ben')).toBe(true))
  })

  it('[CON-15] changes which of several clashing constraints gives way', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Ben', 'Cleo'))
    await addConstraint(pair('Cleo', 'Dev'))
    await dragConstraint(1, 0)
    await generateMany(15, (groups) => expect(together(groups, 'Ben', 'Cleo')).toBe(true))
    await dragConstraint(0, 2)
    await generateMany(15, (groups) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(true)
      expect(together(groups, 'Cleo', 'Dev')).toBe(true)
    })
  })
})

describe('coming as close as possible', () => {
  it.each([
    ['at-least', 2, 5, 3, [1, 2, 2]],
    ['at-most', 1, 5, 4, [1, 1, 1, 2]],
    ['exactly', 2, 5, 3, [1, 2, 2]],
    ['exactly', 2, 7, 3, [2, 2, 3]],
    ['differ', undefined, 5, 4, [1, 1, 1, 2]],
  ])(
    '[CON-16] "%s" %s with %i leaders in %i groups',
    async (type, count, n, groupCount, expected) => {
      const leaders = TWELVE.slice(0, n)
      await newClass(TWELVE)
      await tagged('leader', leaders)
      await setRule('count', groupCount)
      await addConstraint({ type, attribute: 'leader', count })
      const seen = await generateMany(25, (groups) => {
        expect(sizes(groups)).toEqual(Array(groupCount).fill(12 / groupCount))
        expect(counts(groups, leaders).sort()).toEqual(expected)
        expect(all('generate-message')).toHaveLength(0)
      })
      expect(seen.size).toBeGreaterThan(1)
    },
  )

  it('[CON-16] "not in common" for every value leaves as few extras as possible', async () => {
    const byValue = [TWELVE.slice(0, 6), TWELVE.slice(6, 9), TWELVE.slice(9)]
    await newClass(TWELVE)
    await genders(byValue[0]!, byValue[1]!)
    await setChoice('Gender', 'Non-binary', byValue[2]!)
    await setRule('size', 3)
    await addConstraint({ type: 'differ', attribute: 'Gender' })
    await generateMany(20, (groups) => {
      const extras = byValue
        .flatMap((who) => counts(groups, who))
        .reduce((sum, n) => sum + Math.max(0, n - 1), 0)
      expect(extras).toBe(2)
    })
  })

  it('[CON-16] "in common" mixes as few groups as possible', async () => {
    const male = TWELVE.slice(0, 5)
    await newClass(TWELVE)
    await genders(male, TWELVE.slice(5))
    await setRule('size', 3)
    await addConstraint({ type: 'share', attribute: 'Gender' })
    const seen = await generateMany(20, (groups) =>
      expect(counts(groups, male).filter((n) => n !== 0 && n !== 3)).toHaveLength(1),
    )
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-16] "spread evenly" narrows the gap as far as higher constraints allow', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo', 'Dev']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 2)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Ben', 'Cleo'))
    await addConstraint({ type: 'spread-evenly', attribute: 'leader' })
    await generateMany(20, (groups) => expect(counts(groups, leaders).sort()).toEqual([1, 3]))
  })

  it('[CON-16] "spread evenly" measures the gap, not the distance from an even share', async () => {
    const students = Array.from({ length: 24 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)
    // Strict "together" blocks, as [leaders, others]. With them, four groups can hold the six
    // leaders only as 3,3,0,0 (gap 3), 4,1,1,0 or 4,2,0,0 (both gap 4). 4,1,1,0 is the nearest to
    // an even share when distances are added up.
    const blocks = [[0, 6], [3, 1], [0, 3], [0, 3], [1, 1], [1, 1], [1, 1], [0, 1], [0, 1]]
    let next = 0
    const leaders: string[] = []
    const chains = blocks.map(([lead, others]) => {
      const who = students.slice(next, (next += lead! + others!))
      leaders.push(...who.slice(0, lead))
      return who
    })
    await newClass(students)
    await tagged('leader', leaders)
    await setRule('count', 4)
    for (const who of chains) {
      for (let i = 1; i < who.length; i++) {
        await addConstraint({ type: 'together', a: who[i - 1]!, b: who[i]!, strict: true })
      }
    }
    await addConstraint({ type: 'spread-evenly', attribute: 'leader' })
    await generateMany(10, (groups) => {
      expect(sizes(groups)).toEqual([6, 6, 6, 6])
      expect(counts(groups, leaders).sort()).toEqual([0, 0, 3, 3])
    })
  })

  it.each([
    [6, 1],
    [8, 1],
    [6, 0],
  ])(
    '[CON-16] "X needs Y" counts broken groups, not students (%i shy, %i mentors)',
    async (shyCount, mentorCount) => {
      const shy = TWELVE.slice(0, shyCount)
      const mentors = TWELVE.slice(11, 11 + mentorCount)
      await newClass(TWELVE)
      await tagged('shy', shy)
      await tagged('mentor', mentors)
      await setRule('count', 4)
      await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor' })
      await generateMany(20, (groups) => {
        const broken = groups.filter(
          (g) => g.some((s) => shy.includes(s)) && !g.some((s) => mentors.includes(s)),
        )
        expect(broken).toHaveLength(2)
        expect(flaggedGroups()).toHaveLength(2)
        expect(flags()).toHaveLength(2)
      })
    },
  )

  it('[CON-16] "X needs Y" leaves as few groups without Y as possible', async () => {
    const shy = ['Ada', 'Ben', 'Cleo']
    await newClass(TWELVE)
    await tagged('shy', shy)
    await tagged('mentor', ['Dev'])
    await setRule('count', 4)
    await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor' })
    await generateMany(20, (groups) => {
      const broken = groups.filter((g) => g.some((s) => shy.includes(s)) && !g.includes('Dev'))
      expect(broken).toHaveLength(1)
    })
  })

  it('[CON-16] lets every equally close arrangement come up', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await addConstraint(pair('Ada', 'Ben'))
    await addConstraint(pair('Ben', 'Cleo'))
    const seen = await generateMany(60, (groups) =>
      expect(together(groups, 'Ada', 'Ben')).toBe(true),
    )
    expect(seen.size).toBe(3)
  })
})
