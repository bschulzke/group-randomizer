import { describe, expect, it } from 'vitest'
import {
  addChoice, addConstraint, addTag, all, click, flaggedGroups, flags, generateMany, members,
  newClass, removeConstraints, setChoice, setRule, setStrict, setTag, signature, sizes, strictBox,
  text, useApp,
} from './support/app'

useApp()

const TWELVE = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jon', 'Kit', 'Lou']

/** How many members of each group are in `who`. */
const counts = (groups: string[][], who: string[]) =>
  groups.map((g) => g.filter((s) => who.includes(s)).length)

const together = (groups: string[][], a: string, b: string) =>
  groups.some((g) => g.includes(a) && g.includes(b))

async function tagged(tag: string, who: string[]) {
  await addTag(tag)
  await setTag(tag, who)
}

/** Gender: each value given to the listed students. */
async function genders(by: Record<string, string[]>) {
  await addChoice('Gender', ['Male', 'Female', 'Non-binary', 'Other'])
  for (const [value, who] of Object.entries(by)) await setChoice('Gender', value, who)
}

describe('attribute constraints', () => {
  it('[CON-1] gives every group a tagged student', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'each-group-has', attribute: 'leader' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, leaders)).toEqual([1, 1, 1])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-1] works for a multiple choice value', async () => {
    const female = ['Ada', 'Ben', 'Cleo', 'Dev']
    await newClass(TWELVE)
    await genders({ Female: female, Male: TWELVE.slice(4) })
    await setRule('count', 4)
    await addConstraint({ type: 'each-group-has', attribute: 'Gender', value: 'Female' })
    await generateMany(25, (groups) => expect(counts(groups, female)).toEqual([1, 1, 1, 1]))
  })

  it('[CON-1] covers as many groups as it can when there are too few', async () => {
    const leaders = ['Ada', 'Ben']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'each-group-has', attribute: 'leader' })
    await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, leaders).sort()).toEqual([0, 1, 1])
      expect(flaggedGroups()).toEqual([counts(members(), leaders).indexOf(0)])
    })
    expect(all('generate-message')).toHaveLength(0)
  })

  it('[CON-2] keeps at least N tagged students in every group', async () => {
    const leaders = TWELVE.slice(0, 6)
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'at-least', attribute: 'leader', count: 2 })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, leaders)).toEqual([2, 2, 2])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-2] allows more than N, for a multiple choice value', async () => {
    const female = TWELVE.slice(0, 5)
    await newClass(TWELVE)
    await genders({ Female: female, Male: TWELVE.slice(5) })
    await setRule('count', 3)
    await addConstraint({ type: 'at-least', attribute: 'Gender', value: 'Female', count: 1 })
    const found = new Set<number>()
    await generateMany(60, (groups) => {
      for (const n of counts(groups, female)) {
        expect(n).toBeGreaterThanOrEqual(1)
        found.add(n)
      }
    })
    expect(found.has(3)).toBe(true)
  })

  it('[CON-3] never puts more than N tagged students together', async () => {
    const noisy = ['Ada', 'Ben', 'Cleo', 'Dev']
    await newClass(TWELVE)
    await tagged('disruptive', noisy)
    await setRule('count', 4)
    await addConstraint({ type: 'at-most', attribute: 'disruptive', count: 1 })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([3, 3, 3, 3])
      expect(counts(groups, noisy)).toEqual([1, 1, 1, 1])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-3] allows fewer than N, for a multiple choice value', async () => {
    const male = TWELVE.slice(0, 5)
    await newClass(TWELVE)
    await genders({ Male: male, Female: TWELVE.slice(5) })
    await setRule('count', 4)
    await addConstraint({ type: 'at-most', attribute: 'Gender', value: 'Male', count: 2 })
    const found = new Set<number>()
    await generateMany(60, (groups) => {
      for (const n of counts(groups, male)) {
        expect(n).toBeLessThanOrEqual(2)
        found.add(n)
      }
    })
    expect(found.has(0)).toBe(true)
    expect(found.has(2)).toBe(true)
  })

  it('[CON-4] puts exactly N students with a value in every group', async () => {
    const female = TWELVE.slice(0, 6)
    await newClass(TWELVE)
    await genders({ Female: female, Male: TWELVE.slice(6) })
    await setRule('count', 3)
    await addConstraint({ type: 'exactly', attribute: 'Gender', value: 'Female', count: 2 })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, female)).toEqual([2, 2, 2])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-4] puts exactly N tagged students in every group', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('size', 4)
    await addConstraint({ type: 'exactly', attribute: 'leader', count: 1 })
    await generateMany(25, (groups) => expect(counts(groups, leaders)).toEqual([1, 1, 1]))
  })

  it('[CON-5] spreads a tag evenly', async () => {
    const leaders = TWELVE.slice(0, 5)
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'spread-evenly', attribute: 'leader' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, leaders).sort()).toEqual([1, 2, 2])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-5] spreads every value of an attribute, or just the picked one', async () => {
    const female = TWELVE.slice(0, 6)
    const male = TWELVE.slice(6, 10)
    const other = TWELVE.slice(10)
    await newClass(TWELVE)
    await genders({ Female: female, Male: male, Other: other })
    await setRule('count', 3)
    await addConstraint({ type: 'spread-evenly', attribute: 'Gender' })
    await generateMany(25, (groups) => {
      expect(counts(groups, female)).toEqual([2, 2, 2])
      expect(counts(groups, male).sort()).toEqual([1, 1, 2])
      expect(counts(groups, other).sort()).toEqual([0, 1, 1])
    })

    await removeConstraints()
    await addConstraint({ type: 'spread-evenly', attribute: 'Gender', value: 'Male' })
    const femaleCounts = new Set<number>()
    await generateMany(40, (groups) => {
      expect(counts(groups, male).sort()).toEqual([1, 1, 2])
      for (const n of counts(groups, female)) femaleCounts.add(n)
    })
    expect(femaleCounts.size).toBeGreaterThan(1)
  })

  it('[CON-6] groups students who share an attribute value', async () => {
    const male = TWELVE.slice(0, 6)
    const female = TWELVE.slice(6)
    await newClass(TWELVE)
    await genders({ Male: male, Female: female })
    await setRule('size', 3)
    await addConstraint({ type: 'share', attribute: 'Gender' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([3, 3, 3, 3])
      for (const n of counts(groups, male)) expect([0, 3]).toContain(n)
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-6] keeps students without a value together', async () => {
    const male = TWELVE.slice(0, 4)
    const female = TWELVE.slice(4, 8)
    const none = TWELVE.slice(8)
    await newClass(TWELVE)
    await genders({ Male: male, Female: female })
    await setRule('count', 3)
    await addConstraint({ type: 'share', attribute: 'Gender' })
    const expected = signature([male, female, none].map((g) => [...g].sort()))
    await generateMany(10, (groups) => expect(signature(groups)).toBe(expected))
  })

  it('[CON-6] for one tag or value, groups all have it or all lack it', async () => {
    const female = TWELVE.slice(0, 4)
    const leaders = TWELVE.slice(4, 8)
    await newClass(TWELVE)
    await genders({ Female: female, Male: TWELVE.slice(4, 8), 'Non-binary': TWELVE.slice(8) })
    await setRule('count', 3)
    await addConstraint({ type: 'share', attribute: 'Gender', value: 'Female' })
    const seen = await generateMany(25, (groups) => {
      for (const n of counts(groups, female)) expect([0, 4]).toContain(n)
    })
    expect(seen.size).toBeGreaterThan(1)

    await removeConstraints()
    await tagged('leader', leaders)
    await addConstraint({ type: 'share', attribute: 'leader' })
    await generateMany(25, (groups) => {
      for (const n of counts(groups, leaders)) expect([0, 4]).toContain(n)
    })
  })

  it('[CON-7] gives group members different values', async () => {
    const byValue = [TWELVE.slice(0, 4), TWELVE.slice(4, 8), TWELVE.slice(8)]
    await newClass(TWELVE)
    await genders({ Male: byValue[0]!, Female: byValue[1]!, 'Non-binary': byValue[2]! })
    await setRule('size', 3)
    await addConstraint({ type: 'differ', attribute: 'Gender' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([3, 3, 3, 3])
      for (const who of byValue) expect(counts(groups, who)).toEqual([1, 1, 1, 1])
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-7] never puts two with the same tag or picked value together', async () => {
    const noisy = ['Ada', 'Ben', 'Cleo', 'Dev']
    const male = ['Eli', 'Fay', 'Gus']
    await newClass(TWELVE)
    await tagged('disruptive', noisy)
    await genders({ Male: male, Female: TWELVE.filter((s) => !male.includes(s)) })
    await setRule('count', 4)
    await addConstraint({ type: 'differ', attribute: 'disruptive' })
    await generateMany(25, (groups) => expect(counts(groups, noisy)).toEqual([1, 1, 1, 1]))

    await removeConstraints()
    await addConstraint({ type: 'differ', attribute: 'Gender', value: 'Male' })
    await generateMany(25, (groups) => {
      for (const n of counts(groups, male)) expect(n).toBeLessThanOrEqual(1)
    })
  })

  it('[CON-10] a group with X always has Y, but Y does not need X', async () => {
    const shy = ['Ada', 'Ben', 'Cleo']
    const mentors = ['Dev', 'Eli', 'Fay']
    await newClass(TWELVE)
    await tagged('shy', shy)
    await tagged('mentor', mentors)
    await setRule('count', 4)
    await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor' })
    const seen = await generateMany(30, (groups) => {
      expect(sizes(groups)).toEqual([3, 3, 3, 3])
      for (const g of groups) {
        if (g.some((s) => shy.includes(s))) expect(g.some((s) => mentors.includes(s))).toBe(true)
      }
    })
    expect(seen.size).toBeGreaterThan(1)

    // One shy student and six mentors: some mentor groups have nobody shy, and that is fine.
    await setTag('shy', ['Ben', 'Cleo'], false)
    await setTag('mentor', ['Gus', 'Hal', 'Ivy'])
    const sixMentors = TWELVE.slice(3, 9)
    await generateMany(30, (groups) => {
      const withShy = groups.find((g) => g.includes('Ada'))!
      expect(withShy.some((s) => sixMentors.includes(s))).toBe(true)
    })
  })

  it('[CON-10] works with multiple choice values', async () => {
    const female = ['Ada', 'Ben', 'Cleo']
    const male = ['Dev', 'Eli', 'Fay']
    await newClass(TWELVE)
    await genders({ Female: female, Male: male, Other: TWELVE.slice(6) })
    await setRule('count', 4)
    await addConstraint({
      type: 'requires',
      attribute: 'Gender',
      value: 'Female',
      attribute2: 'Gender',
      value2: 'Male',
    })
    await generateMany(30, (groups) => {
      for (const g of groups) {
        if (g.some((s) => female.includes(s))) expect(g.some((s) => male.includes(s))).toBe(true)
      }
    })
  })
})

describe('one student with both X and Y', () => {
  it.each([false, true])(
    '[CON-10] counts as a group that has Y (strict: %s)',
    async (strict) => {
      const both = ['Ada', 'Ben']
      await newClass(TWELVE)
      await tagged('shy', both)
      await tagged('mentor', both)
      await setRule('count', 4)
      await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor', strict })
      let apart = false
      await generateMany(30, (groups) => {
        if (!together(groups, 'Ada', 'Ben')) apart = true
        expect(flags()).toHaveLength(0)
        expect(all('generate-message')).toHaveLength(0)
      })
      expect(apart).toBe(true)
    },
  )
})

describe('student constraints', () => {
  it('[CON-8] keeps two students together', async () => {
    await newClass(TWELVE)
    await setRule('count', 4)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Lou' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([3, 3, 3, 3])
      expect(together(groups, 'Ada', 'Lou')).toBe(true)
    })
    expect(seen.size).toBeGreaterThan(1)
  })

  it('[CON-9] keeps two students apart', async () => {
    await newClass(TWELVE.slice(0, 6))
    await setRule('count', 2)
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    const seen = await generateMany(30, (groups) =>
      expect(together(groups, 'Ada', 'Ben')).toBe(false),
    )
    expect(seen.size).toBeGreaterThan(1)
  })
})

describe('combined constraints', () => {
  it('[CON-11] satisfies several at once, and drops removed ones', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo']
    const noisy = ['Dev', 'Eli', 'Fay']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await tagged('disruptive', noisy)
    await setRule('count', 3)
    await addConstraint({ type: 'exactly', attribute: 'leader', count: 1 })
    await addConstraint({ type: 'spread-evenly', attribute: 'disruptive' })
    await addConstraint({ type: 'together', a: 'Ada', b: 'Dev' })
    await addConstraint({ type: 'apart', a: 'Gus', b: 'Hal' })
    const seen = await generateMany(25, (groups) => {
      expect(sizes(groups)).toEqual([4, 4, 4])
      expect(counts(groups, leaders)).toEqual([1, 1, 1])
      expect(counts(groups, noisy)).toEqual([1, 1, 1])
      expect(together(groups, 'Ada', 'Dev')).toBe(true)
      expect(together(groups, 'Gus', 'Hal')).toBe(false)
    })
    expect(seen.size).toBeGreaterThan(1)

    await removeConstraints()
    let adaApartFromDev = false
    await generateMany(40, (groups) => {
      if (!together(groups, 'Ada', 'Dev')) adaApartFromDev = true
    })
    expect(adaApartFromDev).toBe(true)
  })

  it('[CON-11] removes exactly the constraint whose button is clicked', async () => {
    const keys = ['Ada', 'Cleo', 'Eli', 'Gus']
    const listed = () =>
      all('constraint').map((c) => keys.filter((k) => text(c).includes(k)).join('+'))
    const remove = (index: number) => click('remove-constraint', all('constraint')[index]!)

    await newClass(TWELVE)
    await setRule('count', 4)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben' })
    await addConstraint({ type: 'together', a: 'Cleo', b: 'Dev' })
    await addConstraint({ type: 'together', a: 'Eli', b: 'Fay', strict: true })
    await addConstraint({ type: 'together', a: 'Gus', b: 'Hal' })

    await remove(1)
    expect(listed()).toEqual(['Ada', 'Eli', 'Gus'])
    expect([0, 1, 2].map((i) => strictBox(i).checked)).toEqual([false, true, false])
    let cleoApart = false
    await generateMany(20, (groups) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(true)
      expect(together(groups, 'Eli', 'Fay')).toBe(true)
      expect(together(groups, 'Gus', 'Hal')).toBe(true)
      if (!together(groups, 'Cleo', 'Dev')) cleoApart = true
    })
    expect(cleoApart).toBe(true)

    await setStrict(1, false)
    await remove(0)
    expect(listed()).toEqual(['Eli', 'Gus'])
    let adaApart = false
    await generateMany(20, (groups) => {
      expect(together(groups, 'Eli', 'Fay')).toBe(true)
      expect(together(groups, 'Gus', 'Hal')).toBe(true)
      if (!together(groups, 'Ada', 'Ben')) adaApart = true
    })
    expect(adaApart).toBe(true)
  })

  it('[CON-11] finds an arrangement that luck would almost never hit', async () => {
    const students = Array.from({ length: 30 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)
    const captains = students.slice(0, 10)
    await newClass(students)
    await tagged('captain', captains)
    await setRule('count', 10)
    await addConstraint({ type: 'exactly', attribute: 'captain', count: 1 })
    for (let i = 0; i < 5; i++) {
      await addConstraint({ type: 'together', a: students[i]!, b: students[10 + i]! })
    }
    await generateMany(3, (groups) => {
      expect(sizes(groups)).toEqual(Array(10).fill(3))
      expect(counts(groups, captains)).toEqual(Array(10).fill(1))
      for (let i = 0; i < 5; i++) {
        expect(together(groups, students[i]!, students[10 + i]!)).toBe(true)
      }
    })
  })
})
