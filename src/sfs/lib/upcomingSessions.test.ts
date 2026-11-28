import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import type { StudentTraining } from '@/pages/Training'
import { toUpcomingSessions } from './upcomingSessions'

const today = dayjs('2026-12-01T09:00:00')
let n = 0
const course = (over: Partial<StudentTraining>): StudentTraining =>
  ({
    id: `c${++n}`,
    title: 'Course',
    startDate: '2026-12-10T10:00:00Z',
    endDate: '2026-12-10T12:00:00Z',
    courseType: 'Skill Development',
    category: 'Industry Skills',
    ...over,
  }) as StudentTraining

describe('toUpcomingSessions', () => {
  it('keeps Our Academy courses and labels each with its programme', () => {
    const out = toUpcomingSessions(
      [
        course({ category: 'Industry Skills' }),
        course({ category: 'Professional Skills' }),
        course({ courseType: 'Finishing School', category: 'Undergraduate' }),
      ],
      today,
    )
    expect(out.map((c) => c.academySkill)).toEqual(['Industry Skills', 'Professional Skills', 'Finishing School'])
  })

  it('leaves out older courses whose category is not an Our Academy one', () => {
    const out = toUpcomingSessions(
      [course({ category: 'Technology' }), course({ courseType: undefined, category: 'Undergraduate' }), course({})],
      today,
    )
    expect(out).toHaveLength(1)
  })

  it('trusts the programme the API sends', () => {
    const out = toUpcomingSessions([course({ courseType: undefined, category: 'Undergraduate', academySkill: 'Finishing School' })], today)
    expect(out[0].academySkill).toBe('Finishing School')
  })

  it('drops ended sessions and sorts the rest soonest first', () => {
    const out = toUpcomingSessions(
      [
        course({ id: 'late', startDate: '2027-01-05T10:00:00Z', endDate: '2027-01-05T12:00:00Z' }),
        course({ id: 'ended', startDate: '2026-11-01T10:00:00Z', endDate: '2026-11-02T10:00:00Z' }),
        course({ id: 'soon', startDate: '2026-12-03T10:00:00Z', endDate: '2026-12-03T12:00:00Z' }),
        // Started already but still running: still upcoming for the visitor.
        course({ id: 'running', startDate: '2026-11-20T10:00:00Z', endDate: '2026-12-20T10:00:00Z' }),
      ],
      today,
    )
    expect(out.map((c) => c.id)).toEqual(['running', 'soon', 'late'])
  })
})
