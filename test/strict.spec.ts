import { describe, expect, it } from 'vitest'
import {
  addChoice, addConstraint, addTag, all, click, dragConstraint, flaggedGroups, flags, generate,
  generateMany, get, newClass, removeConstraints, setChoice, setRule, setStrict, setTag, strictBox,
  text, useApp,
} from './support/app'

useApp()

const TWELVE = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jon', 'Kit', 'Lou']

const counts = (groups: string[][], who: string[]) =>
  groups.map((g) => g.filter((s) => who.includes(s)).length)

const together = (groups: string[][], a: string, b: string) =>
  groups.some((g) => g.includes(a) && g.includes(b))

async function tagged(tag: string, who: string[]) {
  await addTag(tag)
  await setTag(tag, who)
}

async function expectRefused() {
  await click('generate')
  expect(text(get('generate-message'))).not.toBe('')
  expect(all('group')).toHaveLength(0)
  expect(flags()).toHaveLength(0)
}

describe('strict constraints', () => {
  it('[CON-12] is an option on each constraint, off by default', async () => {
    await newClass(TWELVE)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben' })
    await addConstraint({ type: 'apart', a: 'Cleo', b: 'Dev' })
    expect(strictBox(0).checked).toBe(false)
    expect(strictBox(1).checked).toBe(false)
    await setStrict(1, true)
    expect(strictBox(0).checked).toBe(false)
    await addConstraint({ type: 'apart', a: 'Eli', b: 'Fay' })
    expect(strictBox(1).checked).toBe(true)
    expect(strictBox(2).checked).toBe(false)
    await setStrict(1, false)
  })

  it('[CON-12] reports contradicting strict constraints, then recovers', async () => {
    await newClass(TWELVE)
    await setRule('count', 4)
    await generate()
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben', strict: true })
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben', strict: true })
    await expectRefused()

    // Turning strict off on one is enough.
    await setStrict(0, false)
    const groups = await generate()
    expect(together(groups, 'Ada', 'Ben')).toBe(false)
    expect(all('generate-message')).toHaveLength(0)
    expect(flags().length).toBeGreaterThan(0)

    await removeConstraints()
    await generate()
    expect(flags()).toHaveLength(0)
  })

  it('[CON-12] reports a chain of strict together pairs that does not fit in a group', async () => {
    await newClass(TWELVE.slice(0, 6))
    await setRule('count', 3)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben', strict: true })
    await addConstraint({ type: 'together', a: 'Ben', b: 'Cleo', strict: true })
    await expectRefused()
  })

  it.each([
    ['each-group-has', 2, { type: 'each-group-has', attribute: 'leader' }],
    ['at-least', 5, { type: 'at-least', attribute: 'leader', count: 2 }],
    ['at-most', 5, { type: 'at-most', attribute: 'leader', count: 1 }],
    ['exactly', 5, { type: 'exactly', attribute: 'leader', count: 1 }],
    ['differ', 5, { type: 'differ', attribute: 'leader' }],
    ['share', 5, { type: 'share', attribute: 'leader' }],
  ])('[CON-12] reports an impossible strict "%s" constraint', async (_, leaders, constraint) => {
    await newClass(TWELVE)
    await tagged('leader', TWELVE.slice(0, leaders))
    await setRule('count', 3)
    await addConstraint({ ...constraint, strict: true })
    await expectRefused()

    await setStrict(0, false)
    await generate()
    expect(all('generate-message')).toHaveLength(0)
    expect(flags().length).toBeGreaterThan(0)
  })

  it('[CON-12] reports an impossible strict "spread-evenly" constraint', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo', 'Dev']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 2)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben', strict: true })
    await addConstraint({ type: 'together', a: 'Ben', b: 'Cleo', strict: true })
    await addConstraint({ type: 'spread-evenly', attribute: 'leader', strict: true })
    await expectRefused()
  })

  it('[CON-12] reports strict "X needs Y" when nobody has Y', async () => {
    await newClass(TWELVE)
    await tagged('shy', ['Ada'])
    await addTag('mentor')
    await setRule('count', 3)
    await addConstraint({ type: 'requires', attribute: 'shy', attribute2: 'mentor', strict: true })
    await expectRefused()
  })

  it('[CON-12] beats a higher priority constraint, wherever it is listed', async () => {
    await newClass(TWELVE.slice(0, 6))
    await setRule('count', 3)
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben' })
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben', strict: true })
    const check = (groups: string[][]) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(false)
      expect(flaggedGroups()).toHaveLength(2)
    }
    await generateMany(15, check)
    await dragConstraint(1, 0)
    await generateMany(15, check)
    await dragConstraint(0, 1)
    await generateMany(15, check)
  })

  it('[CON-12] beats a higher priority attribute constraint', async () => {
    const male = TWELVE.slice(0, 6)
    await newClass(TWELVE)
    await addChoice('Gender', ['Male', 'Female'])
    await setChoice('Gender', 'Male', male)
    await setChoice('Gender', 'Female', TWELVE.slice(6))
    await setRule('size', 2)
    await addConstraint({ type: 'share', attribute: 'Gender' })
    await addConstraint({ type: 'differ', attribute: 'Gender', strict: true })
    await generateMany(15, (groups) => expect(counts(groups, male)).toEqual([1, 1, 1, 1, 1, 1]))
  })

  it('[CON-12] holds while other constraints come as close as they can', async () => {
    const leaders = ['Ada', 'Ben', 'Cleo']
    await newClass(TWELVE)
    await tagged('leader', leaders)
    await setRule('count', 3)
    await addConstraint({ type: 'exactly', attribute: 'leader', count: 1 })
    await addConstraint({ type: 'together', a: 'Ada', b: 'Ben', strict: true })
    const seen = await generateMany(25, (groups) => {
      expect(together(groups, 'Ada', 'Ben')).toBe(true)
      expect(counts(groups, leaders).sort()).toEqual([0, 1, 2])
      expect(all('generate-message')).toHaveLength(0)
    })
    expect(seen.size).toBeGreaterThan(1)
  })
})
