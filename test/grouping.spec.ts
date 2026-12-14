import { describe, expect, it } from 'vitest'
import {
  all, click, generate, generateMany, get, newClass, setRule, sizes, text, useApp,
} from './support/app'

useApp()

const students = (n: number) =>
  Array.from({ length: n }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)

describe('group sizes', () => {
  it.each([
    [18, 5, [5, 5, 4, 4]],
    [20, 5, [5, 5, 5, 5]],
    [21, 5, [6, 5, 5, 5]],
    [23, 5, [5, 5, 5, 4, 4]],
    [13, 3, [4, 3, 3, 3]],
    [11, 4, [4, 4, 3]],
    [3, 5, [3]],
    // The closest average is not always the one that rounding students / X would give.
    [7, 5, [4, 3]],
    [10, 4, [4, 3, 3]],
    [11, 8, [6, 5]],
  ])('[GRP-1] %i students in groups of about %i', async (n, x, expected) => {
    await newClass(students(n))
    await setRule('size', x)
    await generateMany(5, (groups) => expect(sizes(groups)).toEqual(expected))
  })

  it.each([
    [18, 4, [5, 5, 4, 4]],
    [18, 3, [6, 6, 6]],
    [11, 4, [3, 3, 3, 2]],
    [7, 7, [1, 1, 1, 1, 1, 1, 1]],
    [5, 1, [5]],
  ])('[GRP-2] %i students split into %i groups', async (n, y, expected) => {
    await newClass(students(n))
    await setRule('count', y)
    await generateMany(5, (groups) => expect(sizes(groups)).toEqual(expected))
  })

  it.each([
    ['count', '4'],
    ['count', '0'],
    ['count', ''],
    ['size', '0'],
    ['size', ''],
  ] as const)('[GRP-2] refuses %s "%s" for 3 students with a message', async (mode, n) => {
    await newClass(students(3))
    await setRule('count', 2)
    await generate()
    await setRule(mode, n)
    await click('generate')
    expect(text(get('generate-message'))).not.toBe('')
    expect(all('group')).toHaveLength(0)

    await setRule('count', 3)
    await generate()
    expect(all('generate-message')).toHaveLength(0)
  })

  it('[GRP-3] produces every possible arrangement over many runs', async () => {
    await newClass(students(6))
    await setRule('count', 2)
    const seen = await generateMany(220, (groups) => expect(sizes(groups)).toEqual([3, 3]))
    expect(seen.size).toBe(10)
  })

  it('[GRP-3] mixes up a large class thoroughly', async () => {
    const list = students(100)
    const position = (s: string) => list.indexOf(s)
    await newClass(list)

    // Two random halves share about 25 of the first 50 students; 40 or more is next to impossible.
    for (const [mode, n] of [['count', 2], ['size', 50]] as const) {
      await setRule(mode, n)
      await generateMany(5, (groups) => {
        for (const g of groups) expect(g.filter((s) => position(s) < 50).length).toBeLessThan(40)
      })
    }

    // In random pairs, about one of the 50 joins two neighbours on the class list.
    await setRule('count', 50)
    await generateMany(5, (groups) => {
      const neighbours = groups.filter(([a, b]) => Math.abs(position(a!) - position(b!)) === 1)
      expect(neighbours.length).toBeLessThan(10)
    })
  })

  it('[GRP-3] also varies who ends up in the smaller group', async () => {
    await newClass(students(5))
    await setRule('count', 2)
    const small = new Set<string>()
    const seen = await generateMany(220, (groups) => {
      for (const s of groups.find((g) => g.length === 2)!) small.add(s)
    })
    expect(small.size).toBe(5)
    expect(seen.size).toBe(10)
  })
})
