import { ArrowDownLeft, ArrowRight, CalendarBlank, MapPin, UserCircle } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import dayjs from 'dayjs'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { timeRange } from '@/lib/sessionTime'
import { withDevPreview } from '@/preview/devPreview'
import type { StudentTraining } from '@/pages/Training'
import { ACADEMY_SKILLS, finishingSchoolLevelOf, programmePath } from '@/lib/courseCategories'
import { toUpcomingSessions, type UpcomingSession } from '../../lib/upcomingSessions'
import { Reveal } from '../ui/Reveal'

/**
 * What is coming up in Our Academy. Every session belongs to one of its three programmes - Industry Skills, Professional
 * Skills or Finishing School - and is shown under it.
 */
export const upcomingEventsIntro = {
  title: 'Upcoming Training & Events',
  description:
    'Upcoming courses and sessions from Our Academy: Industry Skills, Professional Skills and Finishing School, led by experts and partner institutions.',
} as const

const MODE = { ONLINE: 'Online', OFFLINE: 'Offline', HYBRID: 'Hybrid' } as const

const ordinal = (n: number) => {
  const v = n % 100
  if (v >= 11 && v <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}
const startsOn = (iso: string) => {
  const d = dayjs(iso)
  return `Starts ${ordinal(d.date())} ${d.format('MMM')}’${d.format('YY')}`
}

function useUpcoming() {
  return useQuery<UpcomingSession[]>({
    queryKey: ['trainings', 'upcoming'],
    queryFn: async () => {
      const res = await withDevPreview(async () => {
        try {
          return await api().get<{ data?: StudentTraining[] }>('/trainings/upcoming', { params: { limit: 50 } })
        } catch (error) {
          // An API without the upcoming route: read the full list and keep the Our Academy courses here.
          if (isAxiosError(error) && error.response?.status === 404) return api().get<{ data?: StudentTraining[] }>('/trainings')
          throw error
        }
      }, 'upcoming')
      return toUpcomingSessions(res.data?.data ?? [])
    },
    staleTime: 1000 * 60 * 5,
  })
}

/** The thin rule between two sessions, with a small diamond where it meets the details column. */
function Rule() {
  return (
    <div aria-hidden="true" className={`grid ${COLUMNS}`}>
      <span />
      <div className="relative h-px bg-white/60">
        <span className="absolute top-1/2 -left-1.5 size-2.5 -translate-y-1/2 rotate-45 bg-white max-lg:hidden" />
      </div>
    </div>
  )
}
const COLUMNS = 'lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)] lg:gap-14'

function Row({ e }: { e: UpcomingSession }) {
  const time = timeRange(e.startDate, e.endDate)
  const mode = MODE[e.type] ?? 'Online'
  const registered = e.isEnrolled || e.enrolments?.some((x) => x.transactions?.some((t) => t.status === 'success'))
  const host = [e.instructor?.firstName, e.instructor?.lastName].filter(Boolean).join(' ')
  const partner = host || e.instructor?.institutionName
  const level = finishingSchoolLevelOf(e)
  return (
    <article className={`group relative grid gap-4 py-8 ${COLUMNS} lg:items-center`}>
      <div>
        <p className="text-[1.5rem] leading-tight font-semibold text-tint sm:text-[1.75rem]">{startsOn(e.startDate)}</p>
        {time && <p className="t-small !mt-1 text-white/75">{time}</p>}
      </div>

      <div className="relative pr-16">
        <h3 className="t-heading !text-white">
          <Link to={programmePath(e.academySkill)} aria-label={`${e.title}: see ${e.academySkill} courses`} className="outline-offset-4 after:absolute after:-inset-y-8 after:inset-x-0 after:content-['']">
            {e.title}
          </Link>
        </h3>
        <p className="t-small !mt-2 line-clamp-2 text-white/80">{e.description}</p>
        <ul className="t-small mt-4 grid gap-2 p-0 font-medium text-white" aria-label="Details">
          <li className="flex list-none items-center gap-2.5">
            <MapPin size={20} weight="fill" className="shrink-0 text-tint" aria-hidden="true" />
            {e.location ? `${mode} at ${e.location}` : mode}
          </li>
          {partner && (
            <li className="flex list-none items-center gap-2.5">
              <UserCircle size={20} weight="fill" className="shrink-0 text-tint" aria-hidden="true" />
              In collaboration with {partner}
            </li>
          )}
          <li className="flex list-none flex-wrap items-center gap-x-4 gap-y-1 text-white/75">
            <span className="rounded-full bg-white/10 px-3 py-0.5 font-semibold text-tint">{e.academySkill}</span>
            {level && <span>For {level}</span>}
            {registered && <span className="text-tint">You are registered</span>}
          </li>
        </ul>
        <ArrowDownLeft
          size={44}
          weight="light"
          aria-hidden="true"
          className="absolute top-1/2 right-0 -translate-y-1/2 text-tint transition-transform duration-300 group-hover:-translate-x-1 group-hover:translate-y-[-40%] motion-reduce:transition-none"
        />
      </div>
    </article>
  )
}

/**
 * The next few Our Academy sessions across all three programmes. Each session, and each programme button, opens Upcoming
 * Training & Events filtered to that programme - the same page the Our Academy menu and programme cards lead to.
 */
export function UpcomingEvents({ limit = 3, id = 'events' }: { limit?: number; id?: string }) {
  const { data, isPending, isError, refetch } = useUpcoming()
  const shown = (data ?? []).slice(0, limit)

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="section bg-surface">
      <div className="container-x">
        <Reveal className="on-dark rounded-panel bg-deep px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-14">
          <h2 id={`${id}-title`} className="text-[1.75rem] leading-tight !font-bold tracking-tight !text-tint uppercase sm:text-[2.5rem]">
            {upcomingEventsIntro.title}
          </h2>
          <p className="t-body !mt-4 max-w-2xl text-white/80">{upcomingEventsIntro.description}</p>

          <nav aria-label="Our Academy programmes" className="mt-6 flex flex-wrap gap-2">
            {ACADEMY_SKILLS.map((s) => (
              <Link
                key={s}
                to={programmePath(s)}
                className="t-small rounded-full border border-white/40 px-4 py-1.5 font-semibold text-white transition-colors hover:border-tint hover:bg-tint hover:text-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tint"
              >
                {s}
              </Link>
            ))}
          </nav>

          <div className="mt-8">
            {isPending ? (
              <div aria-busy="true" aria-label="Loading sessions" className="grid gap-6">
                {Array.from({ length: limit }, (_, i) => (
                  <div key={i} aria-hidden="true" className="h-24 animate-pulse rounded-card bg-white/10" />
                ))}
              </div>
            ) : isError ? (
              <div role="status" className="py-8">
                <p className="t-heading !text-white">We could not load sessions right now</p>
                <p className="t-body !mt-2 text-white/80">Please check your connection and try again.</p>
                <button type="button" onClick={() => refetch()} className="btn btn-inverse mt-5">
                  Try again
                </button>
              </div>
            ) : shown.length > 0 ? (
              <ul className="p-0">
                {shown.map((e, i) => (
                  <li key={e.id} className="list-none">
                    {i > 0 && <Rule />}
                    <Row e={e} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-start gap-3 py-8">
                <CalendarBlank size={32} className="text-tint" aria-hidden="true" />
                <p className="t-heading !text-white">New training programmes and events will be announced soon</p>
                <p className="t-body max-w-xl text-white/80">
                  Follow our community channels or check back shortly for upcoming Industry Skills, Professional Skills and Finishing School sessions.
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 flex justify-end">
            <Link
              to={programmePath()}
              className="t-label nudge inline-flex items-center gap-2 text-tint underline decoration-tint/40 decoration-2 underline-offset-4 hover:decoration-tint"
            >
              View all training and events
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
