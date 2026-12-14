import { describe, expect, it } from 'vitest'
import {
  addChoice, addConstraint, addTag, all, click, flaggedGroups, flags, generate, grouping,
  groupNameInputs, labelsIn, memberEl, move, newClass, rename, screenText, setChoice, setRule,
  setTag, shared, useApp,
} from './support/app'

useApp()

const SIX = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay']

/** What the grouping should be after moving `student` into group `to`. */
function moved(before: ReturnType<typeof grouping>, student: string, to: number) {
  return before.map((g, i) => ({
    name: g.name,
    members: [...g.members.filter((m) => m !== student), ...(i === to ? [student] : [])].sort(),
  }))
}

describe('moving students', () => {
  it('[MOVE-1] moves only that student, with labels, even against the rules', async () => {
    await newClass(SIX)
    await addTag('leader')
    await setTag('leader', ['Ada', 'Ben'])
    await setRule('count', 2)
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()

    const before = grouping()
    const to = before.findIndex((g) => g.members.includes('Ben'))
    await move('Ada', before[to]!.name)
    expect(grouping()).toEqual(moved(before, 'Ada', to))
    expect(labelsIn(memberEl('Ada'))).toEqual(['leader'])
  })

  it('[MOVE-1] can empty a group and fill it again', async () => {
    await newClass(['Ada', 'Ben'])
    await setRule('count', 2)
    await generate()
    const first = grouping()[0]!.members[0]!
    await move(first, 'Group 2')
    expect(grouping().map((g) => g.members)).toEqual([[], ['Ada', 'Ben']])
    await move('Ada', 'Group 1')
    expect(grouping().map((g) => g.members)).toEqual([['Ada'], ['Ben']])
  })
})

describe('group names', () => {
  it('[NAME-1] defaults to numbered names, keeps edits, resets on a new generation', async () => {
    await newClass(SIX)
    await setRule('count', 3)
    await generate()
    expect(groupNameInputs().map((i) => i.value)).toEqual(['Group 1', 'Group 2', 'Group 3'])

    await rename(1, 'Red Pandas')
    expect(groupNameInputs().map((i) => i.value)).toEqual(['Group 1', 'Red Pandas', 'Group 3'])

    const student = grouping()[0]!.members[0]!
    await move(student, 'Red Pandas')
    expect(groupNameInputs().map((i) => i.value)).toEqual(['Group 1', 'Red Pandas', 'Group 3'])
    expect(grouping()[1]!.members).toContain(student)

    await generate()
    expect(groupNameInputs().map((i) => i.value)).toEqual(['Group 1', 'Group 2', 'Group 3'])
  })
})

describe('screen share', () => {
  it('[SHARE-1] shows only group and student names, then returns', async () => {
    await newClass(SIX)
    await addTag('disruptive')
    await addChoice('Gender', ['Male', 'Female', 'Non-binary'])
    await setTag('disruptive', ['Ada', 'Ben'])
    await setChoice('Gender', 'Female', ['Ada', 'Cleo'])
    await setChoice('Gender', 'Male', ['Ben', 'Dev'])
    await setChoice('Gender', 'Non-binary', ['Eli'])
    await setRule('count', 2)
    await addConstraint({ type: 'at-least', attribute: 'disruptive', count: 1 })
    await generate()
    await rename(0, 'Red Pandas')
    await move(grouping()[1]!.members[0]!, 'Red Pandas')
    const before = grouping()

    await click('screen-share')
    expect(shared()).toEqual(before)
    expect(all('attribute-label')).toHaveLength(0)
    const visible = screenText().toLowerCase()
    for (const hidden of ['disruptive', 'gender', 'male', 'female', 'non-binary']) {
      expect(visible).not.toContain(hidden)
    }
    expect(visible).toContain('red pandas')
    expect(visible).toContain('ada')

    await click('exit-share')
    expect(all('share-group')).toHaveLength(0)
    expect(grouping()).toEqual(before)
    expect(labelsIn(memberEl('Ada')).join(' ')).toContain('disruptive')
    expect(labelsIn(memberEl('Ada')).join(' ')).toContain('Female')
  })

  it('[SHARE-1] hides broken-constraint flags, then shows them again', async () => {
    await newClass(SIX)
    await addTag('disruptive')
    await setTag('disruptive', ['Ada', 'Ben', 'Cleo'])
    await setRule('count', 2)
    await addConstraint({ type: 'at-most', attribute: 'disruptive', count: 1 })
    await addConstraint({ type: 'apart', a: 'Dev', b: 'Eli', strict: true })
    await generate()
    // Also break the strict one by hand.
    await move('Dev', grouping().find((g) => g.members.includes('Eli'))!.name)
    const before = grouping()
    const flagged = flaggedGroups()
    const count = flags().length
    expect(count).toBeGreaterThanOrEqual(2)

    await click('screen-share')
    expect(shared()).toEqual(before)
    expect(flags()).toHaveLength(0)
    const visible = screenText().toLowerCase()
    for (const hidden of ['disruptive', 'strict', 'constraint', 'priority']) {
      expect(visible).not.toContain(hidden)
    }

    await click('exit-share')
    expect(grouping()).toEqual(before)
    expect(flaggedGroups()).toEqual(flagged)
    expect(flags()).toHaveLength(count)
  })

  it('[SHARE-1] looks exactly the same with flags as without', async () => {
    /** Every element, attribute and text on screen, ignoring the order students are listed in. */
    const markup = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent!.trim()
      if (!(node instanceof Element)) return ''
      const attributes = Array.from(node.attributes, (a) => `${a.name}="${a.value}"`).sort()
      const children = Array.from(node.childNodes, markup).filter(Boolean).sort()
      return `<${node.tagName} ${attributes.join(' ')}>${children.join('')}</>`
    }
    const shareView = async () => {
      await click('screen-share')
      const view = markup(document.body)
      expect(shared()).toHaveLength(1)
      await click('exit-share')
      return view
    }
    await newClass(SIX)
    await setRule('count', 1)
    await generate()
    expect(flags()).toHaveLength(0)
    const clean = await shareView()

    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()
    expect(flaggedGroups()).toEqual([0])
    expect(await shareView()).toBe(clean)
  })
})
