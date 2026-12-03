import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";
import dayjs from "dayjs";
import { CaretLeft, MagnifyingGlass, Rows, SquaresFour } from "@phosphor-icons/react";
import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Errorbox from "../components/Errorbox";
import EventCard from "../components/EventCard";
import FinishingSchoolCard from "../components1/FinishingSchoolCard";
import { api } from "../lib/api";
import { withDevPreview } from "@/preview/devPreview";
import {
  ACADEMY_SKILLS,
  type AcademySkill,
  academyCoursePath,
  academySkillOf,
  finishingSchoolLevelOf,
  isAcademySkill,
  PROGRAMME_PARAM,
} from "../lib/courseCategories";
import { GenericError, GenericResponse } from "../lib/types";
import { calculateDuration, formatDate } from "../lib/utils";
import { istMonthYear, sessionStatus } from "@/lib/sessionTime";
import { useNow } from "@/hooks/useNow";
import { programs } from "@/sfs/data/content";
import { PageFrame, PageHero } from "@/sfs/components/page/PageFrame";
import { headerImages } from "@/sfs/data/headerImages";
import { PageLoading } from "@/sfs/components/page/PageStatus";
import { Reveal } from "@/sfs/components/ui/Reveal";

export type StudentTraining = {
  id: string;
  title: string;
  coverImg: string;
  startDate: string;
  endDate: string;
  description: string;
  createdAt: string;
  category?: string;
  /** "Skill Development" | "Finishing School" (newer API responses). */
  courseType?: string;
  /** Our Academy programme, derived by the API from courseType + category; null for older courses. */
  academySkill?: string | null;
  instructor: {
    firstName: string;
    lastName?: string;
    institutionName?: string;
  };
  link?: string;
  cost: string;
  location?: string;
  isEnrolled: boolean;
  displayFeedback: boolean;
  ratings: {
    feedback: string;
    rating: number;
    completedOn: string;
  }[];
  enrolments: {
    id: string;
    userId: string;
    trainingId: string;
    completedOn: string | null;
    createdAt: string;
    updatedAt?: string;
    certificateNo?: string;
    certificate?: string;
    transactions?: {
      amount: string;
      status: string;
    }[];
  }[];
  type: "ONLINE" | "OFFLINE" | "HYBRID";
  lessons: {
    id: string;
    createdAt: Date | null;
    updatedAt: Date | null;
    title: string;
    location: string | null;
    type: "ONLINE" | "OFFLINE";
    trainingId: string | null;
    content: string | null;
    video: string | null;
    lastDate: Date | null;
  }[];
};

/** A course on this page, with its Our Academy programme (null only for an older course a student is enrolled in). */
type Session = StudentTraining & { academySkill: AcademySkill | null };

/**
 * Container: the Our Academy course cards (the look of the former Skill Development and Finishing School pages).
 * List: the session rows grouped by month, earliest first (the look of the former Training page).
 */
const VIEWS = ["container", "list"] as const;
type View = (typeof VIEWS)[number];

const isRegistered = (t: StudentTraining) =>
  (t.enrolments ?? []).some((enr) => enr.transactions?.some((tr) => tr.status === "success"));

function useSessions() {
  return useQuery<Session[], AxiosError<GenericError>>({
    // Not ["trainings"]: Courses.tsx caches the same URL under that key as a
    // month-grouped object, and sharing it would hand this page the wrong shape.
    queryKey: ["trainings", "sessions"],
    queryFn: async () => {
      const raw = (
        await withDevPreview(() => api().get<GenericResponse<StudentTraining[]>>("/trainings"), "trainings")
      ).data;
      return (raw?.data ?? []).map((t) => ({ ...t, academySkill: academySkillOf(t) }));
    },
    staleTime: 1000 * 60 * 10,
  });
}

const byStartDate = (a: Session, b: Session) => {
  const av = a.startDate && dayjs(a.startDate).isValid() ? dayjs(a.startDate).valueOf() : Infinity;
  const bv = b.startDate && dayjs(b.startDate).isValid() ? dayjs(b.startDate).valueOf() : Infinity;
  return av - bv;
};

const MODE_DESCRIPTION = { ONLINE: "Live Online Sessions", HYBRID: "Online + Offline", OFFLINE: "In-Person" } as const;

/** Chronological: grouped by month, earliest first; sessions without a date go last. */
function groupByMonth(list: Session[]): [string, Session[]][] {
  const groups = new Map<string, Session[]>();
  for (const t of [...list].sort(byStartDate)) {
    const key = istMonthYear(t.startDate) ?? "Date to be announced";
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.entries()];
}

function programmeLabel(t: Session): string | undefined {
  if (!t.academySkill) return t.category;
  const level = finishingSchoolLevelOf(t);
  return level ? `${t.academySkill} · ${level}` : t.academySkill;
}

/** The course page; the container cards and the list rows open the same one. */
const sessionHref = (t: Session) => academyCoursePath(t.id);

const Training: React.FC = () => {
  const { data: sessions, isLoading, error } = useSessions();
  /**
   * Read from the router, so a link from the home page, the Our Academy menu or
   * a programme card (including one clicked while already on this page) always
   * updates the heading and the filter.
   */
  const [params, setParams] = useSearchParams();
  const rawProgramme = params.get(PROGRAMME_PARAM);
  const programme: AcademySkill | null = isAcademySkill(rawProgramme) ? rawProgramme : null;
  const view: View = params.get("view") === "list" ? "list" : "container";
  const filterByMe = params.get("me") === "true";
  const [search, setSearch] = useState<string>("");
  /** Ticks every minute, so a session greys out as "In progress" the moment it starts. */
  const now = useNow();

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: key === "view" },
    );

  /**
   * Every Our Academy course that has not ended, in the chosen programme. "My
   * trainings" instead shows everything the student is registered for, past
   * courses and older non-Academy ones included, so nothing they paid for goes
   * missing.
   */
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (sessions ?? []).filter((t) => {
      if (filterByMe) {
        if (!isRegistered(t)) return false;
      } else {
        if (!t.academySkill) return false;
        // Gone from Our Academy the moment it ends; enrolled students still find it under My Courses.
        if (sessionStatus(t.startDate, t.endDate, now) === "ended") return false;
      }
      if (programme && t.academySkill !== programme) return false;
      if (term && !`${t.title} ${t.description ?? ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [sessions, filterByMe, programme, search, now]);

  if (isLoading) {
    return <PageLoading label="Loading training and events…" />;
  }

  if (error) {
    return (
      <PageFrame tone="surface">
        <div className="container-x pt-32 pb-16">
          <Errorbox message={error.message} />
        </div>
      </PageFrame>
    );
  }

  const chipBase =
    "t-small inline-flex min-h-9 items-center rounded-full border px-4 py-1.5 font-medium transition-colors duration-200";
  const programmeInfo = programme ? programs.find((p) => p.title === programme) : undefined;
  const ordered = [...shown].sort(byStartDate);

  return (
    <PageFrame tone="surface">
      <PageHero
        background={programmeInfo?.image ?? headerImages.academy}
        kicker={programme ? "Our Academy" : undefined}
        title={filterByMe ? "My Training & Events" : (programme ?? "Upcoming Training & Events")}
        description={
          programmeInfo?.summary ??
          "Upcoming courses and sessions from Our Academy: Industry Skills, Professional Skills and Finishing School, led by experts and partner institutions."
        }
      />

      <section className="section" aria-label="Upcoming training and events">
        <div className="container-x">
          <div className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterByMe && (
                <button type="button" className="btn btn-secondary nudge mr-2" onClick={() => setParam("me", null)}>
                  <CaretLeft size={16} aria-hidden="true" />
                  Show all
                </button>
              )}
              <div role="group" aria-label="Our Academy programme" className="flex flex-wrap items-center gap-2">
                {([null, ...ACADEMY_SKILLS] as const).map((skill) => {
                  const active = programme === skill;
                  return (
                    <button
                      type="button"
                      key={skill ?? "all"}
                      aria-pressed={active}
                      className={`${chipBase} ${
                        active ? "border-deep bg-deep text-white" : "border-tint bg-white text-deep hover:border-brand"
                      }`}
                      onClick={() => setParam(PROGRAMME_PARAM, skill)}
                    >
                      {skill ?? "All programmes"}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div role="group" aria-label="Layout" className="inline-flex rounded-full border border-tint bg-white p-1">
                {VIEWS.map((v) => {
                  const active = view === v;
                  const Icon = v === "container" ? SquaresFour : Rows;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setParam("view", v === "container" ? null : v)}
                      className={`t-small inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                        active ? "bg-deep text-white" : "text-deep hover:bg-surface"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      {v === "container" ? "Container" : "List"}
                    </button>
                  );
                })}
              </div>
              <div className="relative w-full sm:w-72">
                <label htmlFor="training-search" className="sr-only">
                  Search for training
                </label>
                <MagnifyingGlass size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink/50" aria-hidden="true" />
                <input
                  id="training-search"
                  type="search"
                  className="!pl-10"
                  placeholder="Search for training..."
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                />
              </div>
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="card mx-auto max-w-xl px-6 py-14 text-center t-lead text-ink/70">
              {search.trim()
                ? "No search results found!"
                : programme
                  ? `New ${programme} sessions will be announced soon.`
                  : "New training programmes and events will be announced soon."}
            </p>
          ) : (
            <>
              <p className="t-body mb-6 text-ink/70" aria-live="polite">
                Showing <span className="font-semibold text-ink">{ordered.length}</span> {ordered.length === 1 ? "course" : "courses"}
              </p>
              {view === "list" ? (
                <div className="grid gap-12">
                  {groupByMonth(ordered).map(([month, list]) => (
                    <section key={month} aria-label={month} className="grid gap-6">
                      <Reveal className="flex items-center gap-5">
                        <h2 className="t-title shrink-0">{month}</h2>
                        <span aria-hidden="true" className="h-px flex-1 bg-tint" />
                        <span className="t-small shrink-0 text-ink/60">
                          {list.length} session{list.length === 1 ? "" : "s"}
                        </span>
                      </Reveal>
                      <div className="grid gap-5">
                        {list.map((event, i) => (
                          <Reveal key={event.id} delay={Math.min(i, 3) * 0.06}>
                            <EventCard
                              id={event.id}
                              href={sessionHref(event)}
                              title={event.title}
                              date={formatDate(event.startDate)}
                              startIso={event.startDate}
                              endIso={event.endDate}
                              mode={event.type}
                              description={event.description}
                              location={event.location}
                              posterUrl={event.coverImg}
                              price={event.cost}
                              category={programmeLabel(event)}
                              isEnrolled={isRegistered(event)}
                              status={sessionStatus(event.startDate, event.endDate, now)}
                            />
                          </Reveal>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <ul className="grid grid-cols-1 gap-6 p-0 md:grid-cols-2">
                  {ordered.map((course, i) => (
                    <Reveal as="li" key={course.id} delay={(i % 2) * 0.08} className="list-none">
                      <FinishingSchoolCard
                        courseId={course.id}
                        image={course.coverImg}
                        universityName={
                          course.instructor?.institutionName ||
                          `${course.instructor?.firstName || ""} ${course.instructor?.lastName || ""}`.trim()
                        }
                        badge={programmeLabel(course) || "Course"}
                        title={course.title}
                        description={course.description}
                        duration={calculateDuration(course.startDate, course.endDate)}
                        mode={course.type}
                        modeDescription={MODE_DESCRIPTION[course.type] ?? "Live Online Sessions"}
                        startIso={course.startDate}
                        endIso={course.endDate}
                        price={course.cost}
                        href={sessionHref(course)}
                        status={sessionStatus(course.startDate, course.endDate, now)}
                      />
                    </Reveal>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    </PageFrame>
  );
};

export default Training;
