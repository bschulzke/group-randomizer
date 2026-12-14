import { describe, expect, it } from 'vitest'
import {
  addChoice, addTag, choiceSelect, generate, labelsIn, memberEl, newClass, openClass, reload,
  setChoice, setRule, setTag, studentRow, text, useApp,
} from './support/app'

useApp()

describe('attributes', () => {
  it('[ATTR-1] attaches and removes tags, shown by name', async () => {
    await newClass(['Ada', 'Ben'])
    await addTag('disruptive')
    await addTag('natural leader')
    expect(labelsIn(studentRow('Ada'))).toEqual([])
    await setTag('disruptive', ['Ada'])
    await setTag('natural leader', ['Ada'])
    expect(labelsIn(studentRow('Ada')).sort()).toEqual(['disruptive', 'natural leader'])
    expect(labelsIn(studentRow('Ben'))).toEqual([])

    await setRule('count', 1)
    await generate()
    expect(labelsIn(memberEl('Ada')).sort()).toEqual(['disruptive', 'natural leader'])
    expect(labelsIn(memberEl('Ben'))).toEqual([])

    await setTag('disruptive', ['Ada'], false)
    expect(labelsIn(studentRow('Ada'))).toEqual(['natural leader'])
  })

  it('[ATTR-2] offers only the listed values and shows the chosen one', async () => {
    await newClass(['Ada', 'Ben'])
    await addChoice('Gender', ['Male', 'Female', 'Non-binary', 'Other'])
    const options = Array.from(choiceSelect('Gender', 'Ada').options)
    expect(options[0]!.value).toBe('')
    expect(options.slice(1).map(text)).toEqual(['Male', 'Female', 'Non-binary', 'Other'])
    expect(labelsIn(studentRow('Ada'))).toEqual([])

    await setChoice('Gender', 'Female', ['Ada'])
    expect(labelsIn(studentRow('Ada'))).toHaveLength(1)
    expect(labelsIn(studentRow('Ada'))[0]).toContain('Female')
    expect(labelsIn(studentRow('Ben'))).toEqual([])

    await setRule('count', 1)
    await generate()
    expect(labelsIn(memberEl('Ada'))).toHaveLength(1)
    expect(labelsIn(memberEl('Ada'))[0]).toContain('Female')
    expect(labelsIn(memberEl('Ben'))).toEqual([])

    await setChoice('Gender', 'Non-binary', ['Ada'])
    expect(labelsIn(studentRow('Ada'))).toHaveLength(1)
    expect(labelsIn(studentRow('Ada'))[0]).toContain('Non-binary')
    expect(labelsIn(studentRow('Ada'))[0]).not.toContain('Female')

    await setChoice('Gender', '', ['Ada'])
    expect(labelsIn(studentRow('Ada'))).toEqual([])
  })
})

describe('labels in groups that are already generated', () => {
  const shown = (name: string) => [labelsIn(studentRow(name)), labelsIn(memberEl(name))]

  it('[ATTR-1] follow tags that are added or removed afterwards', async () => {
    await newClass(['Ada', 'Ben'])
    await addTag('disruptive')
    await setTag('disruptive', ['Ada'])
    await setRule('count', 1)
    await generate()

    await setTag('disruptive', ['Ada'], false)
    for (const labels of shown('Ada')) expect(labels).toEqual([])
    await setTag('disruptive', ['Ben'])
    for (const labels of shown('Ben')) expect(labels).toEqual(['disruptive'])

    await addTag('leader')
    await setTag('leader', ['Ada'])
    for (const labels of shown('Ada')) expect(labels).toEqual(['leader'])
  })

  it('[ATTR-2] follow values that are picked, changed or cleared afterwards', async () => {
    await newClass(['Ada', 'Ben'])
    await addChoice('Gender', ['Male', 'Female', 'Other'])
    await setRule('count', 1)
    await generate()

    for (const value of ['Female', 'Other']) {
      await setChoice('Gender', value, ['Ada'])
      for (const labels of shown('Ada')) {
        expect(labels).toHaveLength(1)
        expect(labels[0]).toContain(value)
      }
    }
    await setChoice('Gender', '', ['Ada'])
    for (const labels of shown('Ada')) expect(labels).toEqual([])
  })

  it('[ATTR-2] keeps a separate value for each multiple choice attribute', async () => {
    const expectValues = (labels: string[], values: string[]) => {
      expect(labels).toHaveLength(values.length)
      for (const value of values) expect(labels.filter((l) => l.includes(value))).toHaveLength(1)
    }
    await newClass(['Ada', 'Ben'])
    await addChoice('Gender', ['Male', 'Female'])
    await addChoice('Grade', ['Ninth', 'Tenth'])
    await setChoice('Gender', 'Female', ['Ada'])
    await setChoice('Grade', 'Tenth', ['Ada'])
    expectValues(labelsIn(studentRow('Ada')), ['Female', 'Tenth'])
    expect(text(choiceSelect('Gender', 'Ada').selectedOptions[0]!)).toBe('Female')
    expect(text(choiceSelect('Grade', 'Ada').selectedOptions[0]!)).toBe('Tenth')

    await setRule('count', 1)
    await generate()
    expectValues(labelsIn(memberEl('Ada')), ['Female', 'Tenth'])

    await setChoice('Grade', 'Ninth', ['Ada'])
    for (const labels of shown('Ada')) expectValues(labels, ['Female', 'Ninth'])
    await reload()
    await openClass('Period 1')
    expectValues(labelsIn(studentRow('Ada')), ['Female', 'Ninth'])

    await setChoice('Gender', '', ['Ada'])
    expectValues(labelsIn(studentRow('Ada')), ['Ninth'])
    expect(text(choiceSelect('Grade', 'Ada').selectedOptions[0]!)).toBe('Ninth')
  })
})
