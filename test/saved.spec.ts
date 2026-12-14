import { describe, expect, it } from 'vitest'
import {
  addChoice, addClass, addConstraint, addStudents, addTag, all, click, crash, flags, generate, get,
  grouping, labelsIn, memberEl, move, newClass, openClass, openSaved, reload, rename, save,
  savedNames, screenText, setChoice, setRule, setTag, shared, text, useApp,
} from './support/app'

useApp()

const SIX = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay']

async function makeTwoSaved() {
  await newClass(SIX)
  await setRule('count', 2)
  await generate()
  await rename(0, 'Owls')
  const lab = grouping()
  await save('Lab partners')
  await setRule('count', 3)
  await generate()
  await rename(0, 'Foxes')
  const project = grouping()
  await save('Project')
  return { lab, project }
}

describe('saving groupings', () => {
  it('[SAVE-1] keeps several named groupings per class across reloads', async () => {
    const { lab, project } = await makeTwoSaved()
    expect(savedNames()).toEqual(['Lab partners', 'Project'])
    await openSaved('Lab partners')
    expect(grouping()).toEqual(lab)
    await openSaved('Project')
    expect(grouping()).toEqual(project)

    await addClass('Period 2')
    await openClass('Period 2')
    expect(savedNames()).toEqual([])
    expect(all('group')).toHaveLength(0)

    await reload()
    await openClass('Period 2')
    expect(savedNames()).toEqual([])
    await openClass('Period 1')
    expect(savedNames()).toEqual(['Lab partners', 'Project'])
    await openSaved('Lab partners')
    expect(grouping()).toEqual(lab)
    await openSaved('Project')
    expect(grouping()).toEqual(project)
  })

  it('[SAVE-1] shows labels in an opened saved grouping', async () => {
    await newClass(SIX)
    await addTag('leader')
    await setTag('leader', ['Ada'])
    await setRule('count', 2)
    await generate()
    await save('Lab partners')
    await reload()
    await openClass('Period 1')
    await openSaved('Lab partners')
    expect(labelsIn(memberEl('Ada'))).toEqual(['leader'])
  })

  it('[SAVE-1] refuses to save without a name', async () => {
    await newClass(SIX)
    await setRule('count', 2)
    await generate()
    for (const name of ['', '   ']) {
      await save(name)
      expect(text(get('save-message'))).not.toBe('')
      expect(all('saved-item')).toHaveLength(0)
    }
    await save('Lab partners')
    expect(savedNames()).toEqual(['Lab partners'])
    expect(all('save-message')).toHaveLength(0)
  })

  it('[SAVE-1] generating again leaves saved groupings alone', async () => {
    const { lab, project } = await makeTwoSaved()
    await openSaved('Lab partners')
    await setRule('count', 6)
    await generate()
    await rename(0, 'Scratch')
    await move(grouping()[0]!.members[0]!, 'Group 2')
    await reload()
    await openClass('Period 1')
    expect(savedNames()).toEqual(['Lab partners', 'Project'])
    await openSaved('Lab partners')
    expect(grouping()).toEqual(lab)
    await openSaved('Project')
    expect(grouping()).toEqual(project)
  })
})

describe('editing saved groupings', () => {
  it('[SAVE-2] stores moves and renames made to an opened saved grouping', async () => {
    const { lab, project } = await makeTwoSaved()
    await reload()
    await openClass('Period 1')
    await openSaved('Lab partners')
    const student = lab[0]!.members[0]!
    await move(student, lab[1]!.name)
    await rename(1, 'Hawks')
    const edited = grouping()
    expect(edited[1]!.name).toBe('Hawks')
    expect(edited[1]!.members).toContain(student)
    expect(edited[0]!.members).not.toContain(student)

    await click('screen-share')
    expect(shared()).toEqual(edited)
    await click('exit-share')

    // Switching to the other grouping and back, without reloading.
    await openSaved('Project')
    expect(grouping()).toEqual(project)
    await openSaved('Lab partners')
    expect(grouping()).toEqual(edited)

    await reload()
    await openClass('Period 1')
    expect(savedNames()).toEqual(['Lab partners', 'Project'])
    await openSaved('Lab partners')
    expect(grouping()).toEqual(edited)
    await openSaved('Project')
    expect(grouping()).toEqual(project)
  })

  it('[SAVE-2] stores edits made right after saving', async () => {
    await newClass(SIX)
    await setRule('count', 2)
    await generate()
    await save('Lab partners')
    const student = grouping()[0]!.members[0]!
    await move(student, 'Group 2')
    await rename(0, 'Owls')
    const edited = grouping()
    await reload()
    await openClass('Period 1')
    expect(savedNames()).toEqual(['Lab partners'])
    await openSaved('Lab partners')
    expect(grouping()).toEqual(edited)
  })
})

describe('saved groupings, further', () => {
  async function reopen(className: string, saved: string) {
    await openClass(className)
    await openSaved(saved)
  }

  it('[SAVE-1] lets two classes use the same name', async () => {
    await newClass(SIX)
    await setRule('count', 2)
    await generate()
    await save('Lab partners')
    const first = grouping()

    await addClass('Period 2')
    await openClass('Period 2')
    await addStudents('Gus', 'Hal')
    await setRule('count', 1)
    await generate()
    await save('Lab partners')
    await rename(0, 'Owls')
    const second = grouping()

    await reload()
    await reopen('Period 1', 'Lab partners')
    expect(savedNames()).toEqual(['Lab partners'])
    expect(grouping()).toEqual(first)
    await reopen('Period 2', 'Lab partners')
    expect(savedNames()).toEqual(['Lab partners'])
    expect(grouping()).toEqual(second)
  })

  it('[SAVE-1] shows tags and multiple choice values in an opened grouping', async () => {
    await newClass(SIX)
    await addTag('leader')
    await addChoice('Gender', ['Male', 'Female'])
    await addChoice('Grade', ['Ninth', 'Tenth'])
    await setTag('leader', ['Ada'])
    await setChoice('Gender', 'Female', ['Ada'])
    await setChoice('Grade', 'Tenth', ['Ada'])
    await setRule('count', 2)
    await generate()
    await save('Lab partners')
    await reload()
    await reopen('Period 1', 'Lab partners')
    const labels = labelsIn(memberEl('Ada'))
    expect(labels).toHaveLength(3)
    for (const value of ['leader', 'Female', 'Tenth']) {
      expect(labels.filter((l) => l.includes(value))).toHaveLength(1)
    }
    expect(labelsIn(memberEl('Ben'))).toEqual([])
  })

  it('[SHARE-1] shows only names when a saved grouping is shared', async () => {
    const expectOnlyNames = async () => {
      const before = grouping()
      await click('screen-share')
      expect(shared()).toEqual(before)
      expect(all('attribute-label')).toHaveLength(0)
      expect(flags()).toHaveLength(0)
      const visible = screenText().toLowerCase()
      for (const hidden of ['disruptive', 'gender', 'male', 'female']) {
        expect(visible).not.toContain(hidden)
      }
      await click('exit-share')
      expect(grouping()).toEqual(before)
    }
    await newClass(SIX)
    await addTag('disruptive')
    await addChoice('Gender', ['Male', 'Female'])
    await setTag('disruptive', ['Ada', 'Ben'])
    await setChoice('Gender', 'Female', ['Ada', 'Cleo', 'Eli'])
    await setChoice('Gender', 'Male', ['Ben', 'Dev', 'Fay'])
    await setRule('count', 1)
    await addConstraint({ type: 'apart', a: 'Ada', b: 'Ben' })
    await generate()
    await save('Lab partners')
    await expectOnlyNames()

    await reload()
    await reopen('Period 1', 'Lab partners')
    expect(labelsIn(memberEl('Ada')).join(' ')).toContain('disruptive')
    await expectOnlyNames()
  })

  it('[SAVE-2] stores saves, moves and renames at once, so a crash loses nothing', async () => {
    await newClass(SIX)
    await setRule('count', 2)
    await generate()
    await save('Lab partners')
    let expected = grouping()
    const check = async () => {
      await crash()
      await openClass('Period 1')
      expect(savedNames()).toEqual(['Lab partners'])
      await openSaved('Lab partners')
      expect(grouping()).toEqual(expected)
    }
    await check()

    await move(expected[0]!.members[0]!, 'Group 2')
    expected = grouping()
    await check()

    await rename(0, 'Owls')
    expected = grouping()
    expect(expected[0]!.name).toBe('Owls')
    await check()
  })

  it('[SAVE-2] keeps one grouping saved under two names independent', async () => {
    await newClass(SIX)
    await setRule('count', 2)
    await generate()
    await save('First')
    await save('Second')
    const original = grouping()

    // Edits now go to the one just saved.
    await rename(0, 'Owls')
    const second = grouping()
    await openSaved('First')
    expect(grouping()).toEqual(original)

    await move(original[0]!.members[0]!, 'Group 2')
    const first = grouping()
    await openSaved('Second')
    expect(grouping()).toEqual(second)

    // A copy made from an opened grouping is separate as well.
    await save('Third')
    await rename(1, 'Hawks')
    const third = grouping()

    await reload()
    await openClass('Period 1')
    expect(savedNames()).toEqual(['First', 'Second', 'Third'])
    for (const [saved, groups] of [['First', first], ['Second', second], ['Third', third]] as const) {
      await openSaved(saved)
      expect(grouping()).toEqual(groups)
    }
  })
})
