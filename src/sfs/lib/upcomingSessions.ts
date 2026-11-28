import dayjs from 'dayjs'
import { academySkillOf, type AcademySkill } from '@/lib/courseCategories'
import type { StudentTraining } from '@/pages/Training'

/** A session on the home page: an Our Academy course with its programme. */
export type UpcomingSession = StudentTraining & { academySkill: AcademySkill }

/** Our Academy sessions that have not ended, soonest first, each with its programme. */
export function toUpcomingSessions(list: StudentTraining[], today = dayjs()): UpcomingSession[] {
  const startOfToday = today.startOf('day')
  return list
    .map((t) => ({ ...t, academySkill: academySkillOf(t) }))
    .filter((t): t is UpcomingSession => t.academySkill !== null)
    .filter((t) => t.startDate && dayjs(t.startDate).isValid() && !dayjs(t.endDate || t.startDate).isBefore(startOfToday))
    .sort((a, b) => dayjs(a.startDate).valueOf() - dayjs(b.startDate).valueOf())
}
