import { ArrowUpRight, CalendarBlank, Clock, CurrencyInr } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import React from "react";
import { Link } from "react-router-dom";
import { COURSE_IMAGE_FALLBACK, handleCourseImageError } from "@/lib/courseImage";
import { istBadge, istDate, timeRange, type SessionStatus } from "@/lib/sessionTime";

interface EventCardProps {
  title: string;
  /** Formatted start date, used when the raw date is missing. */
  date: string;
  /** ISO start and end. When present they give the date badge, the dates and the time range (all in IST). */
  startIso?: string;
  endIso?: string;
  location?: string;
  mode?: "ONLINE" | "OFFLINE" | "HYBRID";
  id: string;
  posterUrl: string;
  price: string;
  isEnrolled: boolean;
  isExpired?: boolean;
  category?: string;
  description?: string;
  /** Where the row leads. Defaults to the session page, /training/:id. */
  href?: string;
  /** "ongoing" greys the row out and labels it as in progress. */
  status?: SessionStatus;
}

const MODE_LABEL = { ONLINE: "Online", OFFLINE: "Offline", HYBRID: "Hybrid" } as const;

/**
 * Session row for the seminars list: a date badge, the poster, the details and a round arrow into the session.
 * The whole row is one link; the arrow is its own link on top, so it works on touch screens too.
 */
const EventCard: React.FC<EventCardProps> = ({ title, date, startIso, endIso, location, mode, id, posterUrl, price, isEnrolled, category, description, href, status }) => {
  const badge = istBadge(startIso);
  const startDay = istDate(startIso);
  const endDay = istDate(endIso);
  const modeKey = mode ?? (location ? "OFFLINE" : "ONLINE");
  const time = timeRange(startIso, endIso);
  const free = !Number(price);
  const ongoing = status === "ongoing";
  const to = href ?? `/training/${id}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`card group relative flex flex-col gap-4 p-3 transition-[box-shadow,border-color,background-color] duration-300 hover:shadow-raised sm:flex-row sm:items-stretch sm:gap-5 sm:p-4 ${
        ongoing ? "!border-zinc-300 !bg-zinc-100 hover:!border-zinc-400" : "hover:border-brand"
      }`}
    >
      <div className="flex w-full shrink-0 items-center gap-4 sm:w-auto sm:items-stretch">
        <div
          className={`grid h-20 w-20 shrink-0 place-content-center rounded-card text-center text-white transition-transform duration-500 group-hover:-rotate-3 sm:h-auto sm:w-24 motion-reduce:transition-none ${
            ongoing ? "bg-zinc-500" : "bg-deep"
          }`}
          aria-hidden={!badge}
        >
          {badge ? (
            <>
              <span className="text-sm font-medium text-white/80">{badge.month}</span>
              <span className="text-3xl leading-none font-semibold sm:text-4xl">{badge.day}</span>
            </>
          ) : (
            <span className="px-2 text-xs font-medium text-white/80">Date to be announced</span>
          )}
        </div>
        <div className="aspect-[16/10] min-w-0 flex-1 overflow-hidden rounded-card bg-surface sm:w-60 sm:flex-none lg:w-72">
          <img
            src={posterUrl || COURSE_IMAGE_FALLBACK}
            alt=""
            loading="lazy"
            className={`size-full object-cover transition-[transform,filter] duration-500 group-hover:scale-[1.03] ${ongoing ? "grayscale" : ""}`}
            onError={handleCourseImageError}
          />
        </div>
      </div>

      <div className={`flex min-w-0 flex-1 flex-col gap-3 sm:py-1 ${ongoing ? "text-ink/70" : ""}`}>
        <div className="flex flex-wrap items-center gap-2 pr-14 sm:pr-0">
          {ongoing && (
            <span className="chip !bg-zinc-600 !text-white">
              <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" />
              In progress · registration closed
            </span>
          )}
          <span className="chip text-deep">{category || "Uncategorized"}</span>
          <span className="chip text-ink/80">
            <span aria-hidden="true" className={`size-2 rounded-full ${modeKey === "OFFLINE" ? "bg-ink/40" : "bg-emerald-500"}`} />
            {MODE_LABEL[modeKey]}
          </span>
          {isEnrolled && <span className="chip !bg-emerald-50 text-emerald-800">Registered</span>}
        </div>

        <h3 className="t-heading line-clamp-2">
          <Link to={to} className="outline-offset-4 after:absolute after:inset-0 after:content-['']">
            {title}
            {ongoing && <span className="sr-only"> (in progress)</span>}
          </Link>
        </h3>

        <p className="t-small line-clamp-1 text-ink/70">{location || description || date}</p>

        <p className="t-small flex flex-wrap items-center gap-x-2 gap-y-1 text-ink/80">
          <CalendarBlank size={16} aria-hidden="true" className="shrink-0 text-brand" />
          {startDay ? (
            endDay && endDay !== startDay ? (
              <>
                <span>
                  <span className="text-ink/60">Starts</span> <span className="font-medium text-ink">{startDay}</span>
                </span>
                <span aria-hidden="true" className="text-ink/40">→</span>
                <span>
                  <span className="text-ink/60">Ends</span> <span className="font-medium text-ink">{endDay}</span>
                </span>
              </>
            ) : (
              <span className="font-medium text-ink">{startDay}</span>
            )
          ) : (
            <span>{date}</span>
          )}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-2">
          <span className="chip !px-4 !py-2 text-sm text-ink">
            <CurrencyInr size={16} aria-hidden="true" />
            {free ? "Free" : Number(price).toLocaleString("en-IN")}
          </span>
          {time && (
            <span className="chip !px-4 !py-2 text-sm text-ink">
              <Clock size={16} aria-hidden="true" />
              {time}
            </span>
          )}
        </div>
      </div>

      {/* Its own link, stacked above the row's stretched link, so a tap on the arrow always opens the session. */}
      <Link
        to={to}
        aria-label={`Open ${title}`}
        tabIndex={-1}
        className={`absolute top-4 right-4 z-10 grid size-11 shrink-0 place-items-center rounded-full text-white shadow-raised transition-[transform,background-color] duration-300 hover:scale-110 sm:static sm:size-14 sm:self-center motion-reduce:transition-none ${
          ongoing ? "bg-zinc-500 group-hover:bg-zinc-600" : "bg-deep group-hover:bg-brand"
        }`}
      >
        <ArrowUpRight
          size={22}
          aria-hidden="true"
          className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-45 motion-reduce:transition-none"
        />
      </Link>
    </motion.article>
  );
};

export default EventCard;
