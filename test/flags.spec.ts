import { describe, expect, it } from 'vitest'
import {
  addChoice, addConstraint, addTag, all, click, flaggedGroups, flags, flagTexts, generate,
  generateMany, grouping, members, move, newClass, openSaved, removeConstraints, save, screenText,
  setChoice, setRule, setTag, useApp,
} from './support/app'

useApp()

const TWELVE = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jon', 'Kit', 'Lou']
const LEADERS = ['Ada', 'Ben', 'Cleo']

const groupOf = (student: string) => members().findIndex((g) => g.includes(student))
const name = (index: number) => `Group ${index + 1}`
const indexesWhere = (test: (g: string[]) => boolean) =>
  members().flatMap((g, i) => (test(g) ? [i] : []))

async function tagged(tag: string, who: string[]) {
  await addTag(tag)
  await setTag(tag, who)
}

/** Checks that exactly these groups are flagged, once each, naming every word. */
function expectFlags(groups: number[], ...words: string[]) {
  expect(flaggedGroups()).toEqual([...groups].sort((a, b) => a - b))
  for (const i of groups) {
    expect(flagTexts(i)).toHaveLength(1)
    for (const word of words) expect(flagTexts(i)[0]).toContain(word.toLowerCase())
  }
}

/** Ada is a leader; moves her into another leader's group. */
async function moveLeader() {
  const from = groupOf('Ada')
  const to = groupOf('Ben')
  expect(from).not.toBe(to)
  await move('Ada', name(to))
  return { from, to }
}

describe('flags after manual moves', () => {
  it.each([
    ['each-group-has', undefined, ['from'], false],
    ['at-least', 1, ['from'], false],
    ['at-most', 1, ['to'], false],
    ['exactly', 1, ['from', 'to'], false],
    ['differ', undefined, ['to'], false],
    ['at-most', 1, ['to'], true],
  ] as const)(
    '[CON-13] "%s" flags the exception after a move and clears when it is moved back',
    async (type, count, which, strict) => {
      await newClass(TWELVE)
      await tagged('leader', LEADERS)
      await setRule('count', 3)
      await addConstraint({ type, attribute: 'leader', count, strict })
      await generate()
      expect(flags()).toHaveLength(0)
      const moved = await moveLeader()
      expectFlags(
        which.map((w) => moved[w]),
        'leader',
      )
      await move('Ada', name(moved.from))
      expect(flags()).toHaveLength(0)
    },
  )

  it('[CON-13] flags a lost "spread evenly" and clears it when fixed', async () => {
    await newClass(TWELVE)
    await tagged('leader', LEADERS)
    await setRule('count', 3)
    await addConstraint({ type: 'spread-evenly', attribute: 'leader' })
    await generate()
    expect(flags()).toHaveLength(0)
    const { from } = await moveLeader()
    expect(flags().length).toBeGreaterThan(0)
    for (const f of flags()) expect(screenText(f)).toContain('leader')
    await move('Ada', name(from))
    expect(flags()).toHaveLength(0)
  })

  it('[CON-13] flags the mixed group for "in common", naming the value', async () => {
    const female = TWELVE.slice(0, 6)
    await newClass(TWELVE)
    await addChoice('Gender', ['Male', 'Female'])
    await setChoice('Gender', 'Female', female)
    await setChoice('Gender', 'Male', TWELVE.slice(6))
    await setRule('count', 4)
    await addConstraint({ type: 'share', attribute: 'Gender' })
    await generate()
    expect(flags()).toHaveLength(0)
    const from = groupOf('Ada')
    const to = groupOf('Gus')
    await move('Ada', name(to))
    expectFlags([to], 'Gender')
    await move('Ada', name(from))
    expect(flags()).toHaveLength(0)

    await removeConstraints()
    await addConstraint({ type: 'share', attribute: 'Gender', value: 'Female' })
    await generate()
    expect(flags()).toHaveLength(0)
    const target = groupOf('Gus')
    await move('Ada', name(target))
    expectFlags([target], 'Female')
  })

  it('[CON-13] flags both groups of a separated "together" pair', async () => {
    await newClass(TWELVE)
    await setRule('count', 3)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Lou' })
    await generate()
    expect(flags()).toHaveLength(0)
    const home = groupOf('Ada')
    const away = (home + 1) % 3
    await move('Lou', name(away))
    expectFlags([home, away], 'Ada', 'Lou')
    await move('Lou', name(home))
    expect(flags()).toHaveLength(0)
  })

  it('[CON-13] flags the group holding both of an "apart" pair', async () => {
    await newClass(TWELVE)
    await setRule('count', 3)
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()
    expect(flags()).toHaveLength(0)
    const from = groupOf('Ada')
    const to = groupOf('Ben')
    await move('Ada', name(to))
    expectFlags([to], 'Ada', 'Ben')
    await move('Ada', name(from))
    expect(flags()).toHaveLength(0)
  })

  it('[CON-13] flags a group with X that lost its Y', async () => {
    const mentors = ['Dev', 'Eli', 'Fay']
    await newClass(TWELVE)
    await tagged('shy', ['Ada'])
    await tagged('mentor', mentors)
    await setRule('count', 3)
    await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor' })
    await generate()
    expect(flags()).toHaveLength(0)
    const home = groupOf('Ada')
    const gone = members()[home]!.filter((s) => mentors.includes(s))
    for (const s of gone) await move(s, name((home + 1) % 3))
    expectFlags([home], 'shy', 'mentor')
    await move(gone[0]!, name(home))
    expect(flags()).toHaveLength(0)
  })
})

describe('flags after generating', () => {
  it.each([
    ['at-least', 2, 5, 3, (n: number) => n < 2],
    ['at-most', 1, 5, 4, (n: number) => n > 1],
    ['exactly', 2, 7, 3, (n: number) => n !== 2],
    ['each-group-has', undefined, 2, 3, (n: number) => n < 1],
    ['differ', undefined, 5, 4, (n: number) => n > 1],
  ])(
    '[CON-13] "%s" %s flags only the groups that are exceptions',
    async (type, count, n, groupCount, broken) => {
      const leaders = TWELVE.slice(0, n)
      await newClass(TWELVE)
      await tagged('leader', leaders)
      await setRule('count', groupCount)
      await addConstraint({ type, attribute: 'leader', count })
      await generateMany(8, () => {
        const exceptions = indexesWhere((g) => broken(g.filter((s) => leaders.includes(s)).length))
        expect(exceptions).toHaveLength(1)
        expectFlags(exceptions, 'leader')
        expect(all('generate-message')).toHaveLength(0)
      })
    },
  )

  it('[CON-13] gives a group one flag for each constraint it breaks', async () => {
    await newClass(TWELVE)
    await tagged('leader', LEADERS)
    await setRule('count', 1)
    await addConstraint({ type: 'at-most', attribute: 'leader', count: 1 })
    await addConstraint({ type: 'apart', a: 'Gus', b: 'Hal' })
    await addConstraint({ type: 'together', a: 'Ivy', b: 'Jon' })
    await generate()
    const texts = flagTexts(0)
    expect(texts).toHaveLength(2)
    expect(texts.filter((t) => t.includes('leader'))).toHaveLength(1)
    expect(texts.filter((t) => t.includes('gus') && t.includes('hal'))).toHaveLength(1)

    await removeConstraints()
    await generate()
    expect(flags()).toHaveLength(0)
  })
})

describe('flags on the groups already on screen', () => {
  const SIX = TWELVE.slice(0, 6)
  const remove = (index: number) => click('remove-constraint', all('constraint')[index]!)

  it('[CON-13] follow constraints added or removed after generating', async () => {
    await newClass(SIX)
    await tagged('leader', ['Ada', 'Ben'])
    await setRule('count', 1)
    await generate()
    const before = grouping()

    await addConstraint({ type: 'apart', a: 'Cleo', b: 'Dev' })
    expectFlags([0], 'Cleo', 'Dev')
    await addConstraint({ type: 'at-most', attribute: 'leader', count: 1 })
    expect(flagTexts(0)).toHaveLength(2)
    await remove(0)
    expectFlags([0], 'leader')
    await remove(0)
    expect(flags()).toHaveLength(0)
    await addConstraint({ type: 'apart', a: 'Eli', b: 'Fay', strict: true })
    expectFlags([0], 'Eli', 'Fay')
    expect(grouping()).toEqual(before)
  })

  it('[CON-13] follow tags and values changed after generating', async () => {
    await newClass(SIX)
    await tagged('leader', ['Ada'])
    await addChoice('Gender', ['Male', 'Female'])
    await setRule('count', 1)
    await addConstraint({ type: 'at-most', attribute: 'leader', count: 1 })
    await addConstraint({ type: 'at-most', attribute: 'Gender', value: 'Female', count: 1 })
    await generate()
    expect(flags()).toHaveLength(0)

    await setTag('leader', ['Ben'])
    expectFlags([0], 'leader')
    await setTag('leader', ['Ben'], false)
    expect(flags()).toHaveLength(0)
    await setChoice('Gender', 'Female', ['Ada', 'Ben'])
    expectFlags([0], 'Female')
    await setChoice('Gender', 'Male', ['Ben'])
    expect(flags()).toHaveLength(0)
  })

  it('[CON-13] show on just-saved and opened groupings', async () => {
    await newClass(SIX)
    await setRule('count', 1)
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()
    await save('Everyone')
    expectFlags([0], 'Ada', 'Ben')

    await setRule('count', 2)
    await generate()
    await save('Pairs')
    expect(flags()).toHaveLength(0)

    await openSaved('Everyone')
    expectFlags([0], 'Ada', 'Ben')
    await openSaved('Pairs')
    expect(flags()).toHaveLength(0)

    const home = grouping().findIndex((g) => g.members.includes('Ada'))
    await move('Ada', name(1 - home))
    expectFlags([1 - home], 'Ada', 'Ben')
    await move('Ada', name(home))
    expect(flags()).toHaveLength(0)

    // A constraint added since the grouping was saved counts too.
    await remove(0)
    await openSaved('Everyone')
    expect(flags()).toHaveLength(0)
    await addConstraint({ type: 'apart', a: 'Cleo', b: 'Dev' })
    await openSaved('Pairs')
    await openSaved('Everyone')
    expectFlags([0], 'Cleo', 'Dev')
  })
})
