import { describe, expect, it, vi } from 'vitest'
import {
  addChoice, addClass, addStudents, addTag, all, choiceSelect, classNames, crash, labelsIn,
  newClass, openClass, reload, setChoice, setTag, studentNames, studentRow, text, useApp,
} from './support/app'

useApp()

describe('classes', () => {
  it('[CLS-1] creates several classes, each with its own students', async () => {
    await addClass('Period 1')
    await addClass('Period 2')
    expect(await classNames()).toEqual(['Period 1', 'Period 2'])
    await openClass('Period 1')
    await addStudents('Ada', 'Ben')
    await openClass('Period 2')
    expect(studentNames()).toEqual([])
    await addStudents('Cleo')
    expect(studentNames()).toEqual(['Cleo'])
    await openClass('Period 1')
    expect(studentNames().sort()).toEqual(['Ada', 'Ben'])
  })

  it('[CLS-1] ignores blank class and student names', async () => {
    await addClass('Period 1')
    await addClass('')
    await addClass('   ')
    expect(await classNames()).toEqual(['Period 1'])
    await openClass('Period 1')
    await addStudents('', '   ', 'Ada')
    expect(studentNames()).toEqual(['Ada'])
  })

  it('[CLS-1] keeps same-named students in different classes separate', async () => {
    await newClass(['Ada'])
    await addTag('leader')
    await addChoice('Gender', ['Male', 'Female'])
    await setTag('leader', ['Ada'])
    await setChoice('Gender', 'Female', ['Ada'])

    await addClass('Period 2')
    await openClass('Period 2')
    await addStudents('Ada')
    expect(labelsIn(studentRow('Ada'))).toEqual([])
    // Attributes may be shared by all classes or belong to one; create them here if they belong.
    const has = (id: string, attribute: string) =>
      all(id, studentRow('Ada')).some((c) => c.dataset.attribute === attribute)
    if (!has('student-tag', 'leader')) await addTag('leader')
    if (!has('student-choice', 'Gender')) await addChoice('Gender', ['Male', 'Female'])
    await setChoice('Gender', 'Male', ['Ada'])
    await setTag('leader', ['Ada'])
    await setTag('leader', ['Ada'], false)

    const check = async () => {
      await openClass('Period 1')
      expect(labelsIn(studentRow('Ada')).join(' ')).toContain('leader')
      expect(labelsIn(studentRow('Ada')).join(' ')).toContain('Female')
      await openClass('Period 2')
      expect(labelsIn(studentRow('Ada'))).toHaveLength(1)
      expect(labelsIn(studentRow('Ada'))[0]).toContain('Male')
    }
    await check()
    await reload()
    await check()
  })

  it('[CLS-2] saves a choice set back to none', async () => {
    await newClass(['Ada'])
    await addChoice('Gender', ['Male', 'Female'])
    await setChoice('Gender', 'Female', ['Ada'])
    await reload()
    await openClass('Period 1')
    await setChoice('Gender', '', ['Ada'])
    await reload()
    await openClass('Period 1')
    expect(labelsIn(studentRow('Ada'))).toEqual([])
    expect(choiceSelect('Gender', 'Ada').value).toBe('')
  })

  it('[CLS-2] stores each change at once, so a crash loses nothing', async () => {
    const restart = async () => {
      await crash()
      await openClass('Period 1')
    }
    await addClass('Period 1')
    await crash()
    expect(await classNames()).toEqual(['Period 1'])
    await openClass('Period 1')

    await addStudents('Ada')
    await restart()
    expect(studentNames()).toEqual(['Ada'])

    await addTag('leader')
    await restart()
    await setTag('leader', ['Ada'])
    await restart()
    expect(labelsIn(studentRow('Ada'))).toEqual(['leader'])
    await setTag('leader', ['Ada'], false)
    await restart()
    expect(labelsIn(studentRow('Ada'))).toEqual([])

    await addChoice('Gender', ['Male', 'Female'])
    await restart()
    await setChoice('Gender', 'Female', ['Ada'])
    await restart()
    expect(labelsIn(studentRow('Ada')).join(' ')).toContain('Female')
    await setChoice('Gender', '', ['Ada'])
    await restart()
    expect(labelsIn(studentRow('Ada'))).toEqual([])
  })

  it('[CLS-2] keeps everything after a reload, in local storage, without a network', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('no network')))
    vi.stubGlobal('fetch', fetchSpy)
    const xhr = vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(() => {})
    try {
      await newClass(['Ada', 'Ben'])
      await addTag('leader')
      await addChoice('Gender', ['Male', 'Female'])
      await setTag('leader', ['Ada'])
      await setChoice('Gender', 'Female', ['Ada'])
      await addClass('Period 2')
      await openClass('Period 2')
      await addStudents('Cleo')

      await reload()
      const stored = Array.from({ length: localStorage.length }, (_, i) =>
        localStorage.getItem(localStorage.key(i)!),
      )
      expect(stored.join(' ')).toContain('Ada')
      expect(await classNames()).toEqual(['Period 1', 'Period 2'])
      await openClass('Period 1')
      expect(studentNames().sort()).toEqual(['Ada', 'Ben'])
      expect(labelsIn(studentRow('Ada')).join(' ')).toContain('leader')
      expect(labelsIn(studentRow('Ada')).join(' ')).toContain('Female')
      expect(labelsIn(studentRow('Ben'))).toEqual([])
      expect(text(choiceSelect('Gender', 'Ada').selectedOptions[0]!)).toBe('Female')

      // The attributes themselves survived too, and later changes are saved as well.
      await setTag('leader', ['Ben'])
      await setChoice('Gender', 'Male', ['Ben'])
      await setTag('leader', ['Ada'], false)
      await reload()
      await openClass('Period 1')
      expect(labelsIn(studentRow('Ben')).join(' ')).toContain('leader')
      expect(labelsIn(studentRow('Ben')).join(' ')).toContain('Male')
      expect(labelsIn(studentRow('Ada')).join(' ')).not.toContain('leader')
      await openClass('Period 2')
      expect(studentNames()).toEqual(['Cleo'])

      expect(fetchSpy).not.toHaveBeenCalled()
      expect(xhr).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
      xhr.mockRestore()
    }
  })
})
