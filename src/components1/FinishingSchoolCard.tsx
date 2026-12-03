import { ArrowRight, CalendarBlank, Clock, CurrencyInr, MapPin, Timer } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { COURSE_IMAGE_FALLBACK, handleCourseImageError } from "@/lib/courseImage";
import { istDate, timeRange, type SessionStatus } from "@/lib/sessionTime";

interface FinishingSchoolCardProps {
  courseId: string;
  image: string;
  universityLogo?: string;
  universityName?: string;
  badge: string;
  title: string;
  description: string;
  duration: string;
  mode: string;
  modeDescription: string;
  /** ISO start and end; shown as dates and a time range, always in IST. */
  startIso?: string;
  endIso?: string;
  /** Course fee in rupees; 0 or empty shows "Free". */
  price?: string | number | null;
  /** Course page. Defaults to /academy-detail/:courseId. */
  href?: string;
  /** "ongoing" greys the card out and labels it as in progress. */
  status?: SessionStatus;
}

/**
 * Programme card in the SFS style: 16:10 picture, category label, title, schedule in IST, fee and one action.
 * The whole card opens the course page (the title is a stretched link), and the button is a real link too.
 */
const FinishingSchoolCard = ({
  courseId,
  image,
  universityLogo,
  universityName,
  badge,
  title,
  description,
  duration,
  mode,
  modeDescription,
  startIso,
  endIso,
  price,
  href,
  status,
}: FinishingSchoolCardProps) => {
  const to = href ?? `/academy-detail/${courseId}`;
  const ongoing = status === "ongoing";
  const startDay = istDate(startIso);
  const endDay = istDate(endIso);
  const time = timeRange(startIso, endIso);
  const fee = Number(price);
  const feeLabel = !price || !Number.isFinite(fee) || fee <= 0 ? "Free" : `₹${fee.toLocaleString("en-IN")}`;

  const facts = [
    { Icon: Timer, label: "Duration", value: duration },
    { Icon: MapPin, label: mode, value: modeDescription },
    { Icon: CurrencyInr, label: "Fee", value: feeLabel },
  ];

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`card group relative flex h-full flex-col overflow-hidden transition-[box-shadow,border-color,background-color] duration-300 hover:shadow-raised ${
        ongoing ? "!border-zinc-300 !bg-zinc-100 hover:!border-zinc-400" : "hover:border-brand"
      }`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface">
        <img
          src={image || COURSE_IMAGE_FALLBACK}
          alt={title}
          loading="lazy"
          className={`size-full object-cover transition-[transform,filter] duration-500 group-hover:scale-[1.03] ${ongoing ? "grayscale" : ""}`}
          onError={handleCourseImageError}
        />
        <span className={`t-label absolute top-4 left-4 rounded-control px-2.5 py-1 text-white ${ongoing ? "bg-zinc-600" : "bg-deep"}`}>{badge}</span>
        {ongoing && (
          <span className="t-label absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-control bg-zinc-800/90 px-2.5 py-1 text-white">
            <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" />
            In progress · registration closed
          </span>
        )}
        <span className="t-label absolute bottom-4 left-4 rounded-control bg-white/95 px-2.5 py-1 text-ink shadow-raised">{feeLabel}</span>
      </div>

      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${ongoing ? "text-ink/70" : ""}`}>
        {(universityLogo || universityName) && (
          <div className="mb-3 flex items-center gap-2">
            {universityLogo && <img src={universityLogo} alt="" className="h-7 w-auto object-contain" />}
            {universityName && <span className="t-small truncate font-medium text-ink/75">{universityName}</span>}
          </div>
        )}

        <h3 className="t-heading line-clamp-2">
          <Link to={to} className="outline-offset-4 after:absolute after:inset-0 after:content-['']">
            {title}
            {ongoing && <span className="sr-only"> (in progress)</span>}
          </Link>
        </h3>
        <p className="t-body mt-2 line-clamp-3 text-ink/70">{description}</p>

        {/* Schedule: start and end dates, and the session time, all in IST. */}
        <div className={`mt-5 grid gap-2.5 rounded-card p-4 ${ongoing ? "bg-zinc-200/70" : "bg-surface"}`}>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <CalendarBlank size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-ink/60">Start date</p>
                <p className="t-small font-medium text-ink">{startDay ?? "To be announced"}</p>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-2">
              <CalendarBlank size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-ink/60">End date</p>
                <p className="t-small font-medium text-ink">{endDay ?? startDay ?? "To be announced"}</p>
              </div>
            </div>
          </div>
          {time && (
            <p className="t-small flex items-center gap-2 font-medium text-ink">
              <Clock size={18} className="shrink-0 text-brand" aria-hidden="true" />
              {time}
            </p>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-tint pt-5 sm:grid-cols-3">
          {facts.map(({ Icon, label, value }) => (
            <div key={label} className="flex min-w-0 items-start gap-2.5">
              <Icon size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="truncate text-xs text-ink/60">{label}</dt>
                <dd className="t-small font-medium">{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="mt-auto pt-6">
          {/* A real link stacked above the card's stretched link, so it always opens the course. */}
          <Link
            to={to}
            tabIndex={-1}
            className={`btn nudge relative z-10 w-full sm:w-auto ${ongoing ? "!bg-zinc-600 !text-white hover:!bg-zinc-700" : "btn-primary"}`}
          >
            {ongoing ? "View details" : "Explore more"}
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-full bg-white/20 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-[360deg] motion-reduce:transition-none"
            >
              <ArrowRight size={14} />
            </span>
          </Link>
        </div>
      </div>
    </motion.article>
  );
};

export default FinishingSchoolCard;
