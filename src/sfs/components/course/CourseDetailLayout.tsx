import {
  ArrowRight,
  CalendarBlank,
  Certificate,
  ChalkboardTeacher,
  ChatCircleText,
  CheckCircle,
  Clock,
  Desktop,
  EnvelopeSimple,
  FileText,
  Headset,
  Lock,
  MapPin,
  Phone,
  Translate,
  UserCircle,
  UsersThree,
  BookOpenText,
  VideoCamera,
  type Icon,
} from "@phosphor-icons/react";
import { motion, MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { COURSE_IMAGE_FALLBACK, handleCourseImageError } from "@/lib/courseImage";
import { istDate, istTime, timeRange, type SessionStatus } from "@/lib/sessionTime";
import { contact } from "@/sfs/data/content";
import { Navbar } from "@/sfs/components/Navbar";
import { Reveal } from "@/sfs/components/ui/Reveal";

export type CourseMode = "ONLINE" | "OFFLINE" | "HYBRID";

const MODE_TEXT: Record<CourseMode, { short: string; long: string; note: string }> = {
  ONLINE: { short: "Online (Live)", long: "Online Live Session", note: "Link will be shared after registration" },
  OFFLINE: { short: "In person", long: "In-person Session", note: "Venue details are shared after registration" },
  HYBRID: { short: "Online + In person", long: "Hybrid Session", note: "Join online or attend at the venue" },
};

const ease = [0.16, 1, 0.3, 1] as const;
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease },
});

/** Hours between start and end on the same day, e.g. "(2 hours)"; null for multi-day or unknown. */
function sameDayLength(startIso?: string, endIso?: string): string | null {
  if (!startIso || !endIso) return null;
  if (istDate(startIso) !== istDate(endIso)) return null;
  const mins = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000);
  if (!(mins > 0)) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `(${h ? `${h} hour${h === 1 ? "" : "s"}` : ""}${h && m ? " " : ""}${m ? `${m} min` : ""})`;
}

function IconTile({ Icon: I, tone = "brand" }: { Icon: Icon; tone?: "brand" | "muted" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tone === "muted" ? "bg-zinc-100 text-zinc-500" : "bg-surface text-deep"}`}
    >
      <I size={24} />
    </span>
  );
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 grid gap-3.5 p-0">
      {items.map((item, i) => (
        <li key={i} className="flex list-none items-start gap-3">
          <CheckCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          <span className="t-body text-ink/80">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function PanelTitle({ Icon: I, children, id }: { Icon: Icon; children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="t-heading flex items-center gap-3">
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-surface text-deep">
        <I size={22} />
      </span>
      {children}
    </h2>
  );
}

export interface CourseDetailLayoutProps {
  title: string;
  /** One or two sentences under the title. */
  summary?: string;
  /** Programme or category shown above the title, e.g. "Professional Skills". */
  category?: string;
  coverImg?: string;
  /** Back link or share buttons shown above the hero text. */
  topActions?: ReactNode;
  status: SessionStatus;
  startIso?: string;
  endIso?: string;
  mode?: CourseMode;
  /** Venue for in-person or hybrid sessions. */
  location?: string;
  language?: string;
  description?: string;
  instructor?: { name?: string; institution?: string };
  whoIsItFor?: string[];
  whatYouLearn?: string[];
  /** Extra sections in the main column, below the two lists (course content, lessons). */
  extra?: ReactNode;
  terms?: [string, string][];
  /** The registration panel (or the enrolled panel) in the right column. */
  sidebar: ReactNode;
  /** Dialogs and other content rendered at the end of the page. */
  children?: ReactNode;
}

/**
 * Course page layout shared by the academy, course and training detail pages: a light hero with the course cover,
 * a key-facts strip (date, time in IST, mode, certificate), the details with a sticky registration panel,
 * then terms, access details and who to contact.
 */
export function CourseDetailLayout({
  title,
  summary,
  category,
  coverImg,
  topActions,
  status,
  startIso,
  endIso,
  mode = "ONLINE",
  location,
  language = "English",
  description,
  instructor,
  whoIsItFor,
  whatYouLearn,
  extra,
  terms,
  sidebar,
  children,
}: CourseDetailLayoutProps) {
  const ongoing = status === "ongoing";
  const ended = status === "ended";
  const modeText = MODE_TEXT[mode] ?? MODE_TEXT.ONLINE;
  const startDay = istDate(startIso);
  const endDay = istDate(endIso);
  const multiDay = !!endDay && endDay !== startDay;
  const time = timeRange(startIso, endIso);
  const instructorName = instructor?.name?.trim();
  const host = instructor?.institution?.trim() || instructorName;

  const kicker = ongoing
    ? { label: "In progress", dot: "bg-white animate-pulse", cls: "bg-zinc-600 text-white" }
    : ended
      ? { label: "Session ended", dot: "bg-ink/40", cls: "bg-zinc-200 text-ink/70" }
      : { label: mode === "OFFLINE" ? "Upcoming session" : "Live session", dot: "bg-emerald-500 animate-pulse", cls: "bg-white text-deep shadow-raised" };

  const facts: { Icon: Icon; label: string; value: string; note?: string | null }[] = [
    {
      Icon: CalendarBlank,
      label: multiDay ? "Dates" : "Date",
      value: startDay ? (multiDay ? `${startDay.slice(5)} – ${endDay!.slice(5)}` : startDay.slice(5)) : "To be announced",
      note: startDay ? (multiDay ? `Starts ${startDay.slice(0, 3)} · ends ${endDay!.slice(0, 3)}` : startDay.slice(0, 3)) : null,
    },
    {
      Icon: Clock,
      label: "Time (IST)",
      value: time ? time.replace(" to ", " – ") : "To be announced",
      note: sameDayLength(startIso, endIso) ?? (multiDay && time ? "Each session day" : null),
    },
    { Icon: Desktop, label: "Mode", value: modeText.long, note: mode === "ONLINE" ? modeText.note : location || modeText.note },
    { Icon: Certificate, label: "Certificate", value: "E-certificate provided", note: "On successful completion" },
  ];

  const access =
    mode === "OFFLINE"
      ? { Icon: MapPin, title: location || "Venue to be announced", text: "Full venue details and timings are emailed after registration." }
      : mode === "HYBRID"
        ? { Icon: VideoCamera, title: `Online + ${location || "venue to be announced"}`, text: "The meeting link and venue details are emailed before the session." }
        : { Icon: VideoCamera, title: "Online live session", text: "The meeting link is emailed and shown under My Courses before the session." };

  return (
    <MotionConfig reducedMotion="user">
      <div className="sfs-ui sfs-skin sfs-page bg-surface">
        <a href="#main" className="btn btn-primary fixed top-3 left-3 z-[70] -translate-y-20 transition-transform focus:translate-y-0">
          Skip to content
        </a>
        <Navbar />
        <main id="main">
          {/* Hero: text on the left, the course cover fading in from the right */}
          <section aria-labelledby="course-title" className="relative isolate overflow-hidden bg-white pt-28 lg:pt-32">
            <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-[58%] lg:block">
              <img
                src={coverImg || COURSE_IMAGE_FALLBACK}
                alt=""
                onError={handleCourseImageError}
                className={`size-full object-cover ${ongoing || ended ? "grayscale" : ""}`}
                style={{ maskImage: "linear-gradient(to right, transparent 0%, black 38%)", WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 38%)" }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white/70 via-transparent to-transparent" />
            </div>
            <div aria-hidden="true" className="absolute -top-24 -left-24 -z-10 size-[28rem] rounded-full bg-tint/40 blur-3xl" />

            <div className="container-x relative pb-20 lg:pb-28">
              <div className="max-w-2xl lg:max-w-[46%]">
                {topActions && <motion.div {...rise(0)} className="t-small mb-5 flex flex-wrap items-center gap-4 text-ink/70">{topActions}</motion.div>}
                <motion.div {...rise(0.02)} className="flex flex-wrap items-center gap-2">
                  <span className={`t-label inline-flex items-center gap-2 rounded-full px-3 py-1 uppercase ${kicker.cls}`}>
                    <span aria-hidden="true" className={`size-2 rounded-full motion-reduce:animate-none ${kicker.dot}`} />
                    {kicker.label}
                  </span>
                  {category && <span className="t-label rounded-full bg-surface px-3 py-1 text-deep uppercase">{category}</span>}
                </motion.div>
                <motion.h1 id="course-title" {...rise(0.06)} className="t-display mt-5 !text-deep">
                  {title}
                </motion.h1>
                {summary && (
                  <motion.p {...rise(0.12)} className="t-lead mt-5 line-clamp-3 text-ink/75">
                    {summary}
                  </motion.p>
                )}
                <motion.ul {...rise(0.18)} className="mt-7 flex flex-wrap gap-2.5 p-0" aria-label="Course highlights">
                  {[
                    { I: Translate, label: language },
                    { I: mode === "OFFLINE" ? MapPin : VideoCamera, label: modeText.short },
                    { I: ChalkboardTeacher, label: instructorName ? `With ${instructorName}` : "With expert instructor" },
                  ].map(({ I, label }) => (
                    <li key={label} className="t-small inline-flex list-none items-center gap-2 rounded-full border border-tint bg-white/90 px-4 py-2 font-medium text-deep shadow-sm backdrop-blur">
                      <I size={18} aria-hidden="true" />
                      {label}
                    </li>
                  ))}
                </motion.ul>
              </div>

              {/* Phones and tablets: the cover as a picture under the text */}
              <motion.div {...rise(0.2)} className="mt-8 overflow-hidden rounded-panel shadow-overlay lg:hidden">
                <img
                  src={coverImg || COURSE_IMAGE_FALLBACK}
                  alt=""
                  onError={handleCourseImageError}
                  className={`aspect-[16/9] w-full object-cover ${ongoing || ended ? "grayscale" : ""}`}
                />
              </motion.div>
            </div>
          </section>

          {/* Key facts, overlapping the hero */}
          <div className="container-x relative z-10 -mt-12 lg:-mt-14">
            <Reveal>
              <dl className="card grid gap-px overflow-hidden bg-tint/50 p-0 shadow-raised sm:grid-cols-2 lg:grid-cols-4">
                {facts.map(({ Icon: I, label, value, note }) => (
                  <div key={label} className="flex items-start gap-4 bg-white p-5 sm:p-6">
                    <IconTile Icon={I} tone={ongoing || ended ? "muted" : "brand"} />
                    <div className="min-w-0">
                      <dt className="t-small font-medium text-brand">{label}</dt>
                      <dd className="mt-0.5">
                        <span className="t-body block font-semibold text-ink">{value}</span>
                        {note && <span className="t-small block text-ink/60">{note}</span>}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          {/* Details and registration */}
          <section className="pt-10 pb-6 sm:pt-12" aria-label="Course details">
            <div className="container-x grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8">
              <div className="grid min-w-0 content-start gap-6">
                <Reveal className="card relative overflow-hidden p-6 sm:p-8">
                  <PanelTitle Icon={BookOpenText}>About this session</PanelTitle>
                  <p className="t-body mt-4 whitespace-pre-line text-ink/75">{description || summary || "Details will be shared soon."}</p>

                  {(instructorName || instructor?.institution) && (
                    <div className="mt-6 flex flex-wrap items-center gap-4 rounded-card border border-tint bg-surface/60 p-4 sm:p-5">
                      <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-deep text-lg font-semibold text-white">
                        {(instructorName || instructor?.institution || "?")
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase())
                          .join("")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="t-small text-ink/60">Your instructor</p>
                        <p className="t-heading">{instructorName || instructor?.institution}</p>
                        {instructorName && instructor?.institution && <p className="t-small text-ink/70">{instructor.institution}</p>}
                      </div>
                    </div>
                  )}
                </Reveal>

                {(whoIsItFor?.length || whatYouLearn?.length) && (
                  <div className="grid gap-6 md:grid-cols-2">
                    {!!whoIsItFor?.length && (
                      <Reveal className="card p-6 sm:p-7">
                        <PanelTitle Icon={UsersThree}>Who is it for?</PanelTitle>
                        <CheckList items={whoIsItFor} />
                      </Reveal>
                    )}
                    {!!whatYouLearn?.length && (
                      <Reveal delay={0.06} className="card p-6 sm:p-7">
                        <PanelTitle Icon={BookOpenText}>What you'll learn</PanelTitle>
                        <CheckList items={whatYouLearn} />
                      </Reveal>
                    )}
                  </div>
                )}

                {extra}
              </div>

              <aside aria-label="Registration" className="grid content-start gap-5 max-lg:order-first lg:sticky lg:top-28 lg:self-start">
                {sidebar}
              </aside>
            </div>
          </section>

          {/* Terms and access */}
          <section className="pb-12 sm:pb-16" aria-label="Terms and access">
            <div className="container-x grid gap-6 lg:grid-cols-2">
              {!!terms?.length && (
                <Reveal className="card p-6 sm:p-7">
                  <PanelTitle Icon={FileText}>Terms &amp; Conditions</PanelTitle>
                  <ul className="mt-5 grid gap-2.5 p-0">
                    {terms.map(([name, text]) => (
                      <li key={name} className="flex list-none items-start gap-3">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                        <span className="t-small text-ink/75">
                          <strong className="font-semibold text-ink">{name}</strong> {text}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="t-small mt-5 text-ink/55">
                    By registering, you agree to share your details with STEM for Society and the course provider, as per data protection laws.
                  </p>
                </Reveal>
              )}
              <Reveal delay={0.06} className="card p-6 sm:p-7">
                <PanelTitle Icon={MapPin}>Location / Access details</PanelTitle>
                <div className="mt-5 flex items-start gap-4 rounded-card bg-surface p-5">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-deep text-white">
                    <access.Icon size={22} />
                  </span>
                  <div className="min-w-0">
                    <p className="t-body font-semibold">{access.title}</p>
                    <p className="t-small mt-1 text-ink/70">{access.text}</p>
                  </div>
                </div>
              </Reveal>
            </div>
          </section>

          {/* Who runs it and who to contact */}
          <section className="border-t border-tint bg-white py-10 sm:py-12" aria-label="Hosted by and support">
            <div className="container-x grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-start gap-4">
                <IconTile Icon={UserCircle} />
                <div className="min-w-0">
                  <p className="t-small font-medium text-brand">Hosted by</p>
                  <p className="t-heading">{host || "STEM for Society"}</p>
                  <p className="t-small mt-1 text-ink/65">
                    {host ? "In partnership with STEM for Society." : "Learn, innovate and build a better tomorrow."}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <IconTile Icon={Headset} />
                <div className="min-w-0">
                  <p className="t-small font-medium text-brand">Support</p>
                  <p className="t-small mt-1 text-ink/70">Need help with registration or access? Our team is here to help.</p>
                  <a
                    href={`mailto:${contact.email}?subject=${encodeURIComponent(`Help with: ${title}`)}`}
                    className="btn btn-secondary nudge mt-3 !min-h-10 !rounded-full !px-4 text-sm"
                  >
                    <ChatCircleText size={18} aria-hidden="true" />
                    Contact support
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <IconTile Icon={EnvelopeSimple} />
                <div className="t-small min-w-0 text-ink/75">
                  <p className="font-medium text-brand">Contact</p>
                  <p className="mt-1 flex items-center gap-2">
                    <EnvelopeSimple size={16} aria-hidden="true" className="shrink-0" />
                    <a href={`mailto:${contact.email}`} className="underline-offset-4 hover:underline">{contact.email}</a>
                  </p>
                  <p className="mt-1 flex items-center gap-2">
                    <Phone size={16} aria-hidden="true" className="shrink-0" />
                    <a href={`tel:${contact.phone}`} className="underline-offset-4 hover:underline">{contact.phone}</a>
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>
        {children}
      </div>
    </MotionConfig>
  );
}

/** Registration card: price, the register button and what the session includes. */
export function RegisterPanel({
  cost,
  status,
  mode = "ONLINE",
  onRegister,
  pending,
  startIso,
}: {
  cost?: string | number | null;
  status: SessionStatus;
  mode?: CourseMode;
  onRegister: () => void;
  pending?: boolean;
  startIso?: string;
}) {
  const fee = Number(cost);
  const free = !cost || !Number.isFinite(fee) || fee <= 0;
  const ended = status === "ended";
  const ongoing = status === "ongoing";
  /** Registration closes the moment a session starts (the API refuses it from then on too). */
  const closed = ongoing || ended;
  const perks: { I: Icon; label: string }[] = [
    { I: VideoCamera, label: mode === "OFFLINE" ? "Hands-on, in-person session" : "Live, interactive session" },
    { I: ChatCircleText, label: "Ask the instructor directly" },
    { I: Certificate, label: "E-certificate on completion" },
    { I: Headset, label: "Help from the STEM for Society team" },
  ];
  return (
    <Reveal className="card overflow-hidden p-0 shadow-raised">
      <div className={`on-dark relative overflow-hidden px-6 pt-6 pb-10 text-white sm:px-7 ${ongoing || ended ? "bg-zinc-600" : "bg-deep"}`}>
        <div aria-hidden="true" className="premium-hero-light absolute inset-0" />
        <h2 className="t-heading relative !text-white">Register for this session</h2>
        <p className="t-small relative mt-1 text-white/80">
          {ended
            ? "This session has ended. Registration is closed."
            : ongoing
              ? "This session is in progress. Registration is closed."
              : "Join live and learn from experts, from wherever you are."}
        </p>
      </div>
      <div className="relative -mt-5 rounded-t-[1.25rem] bg-white px-6 pt-6 pb-6 sm:px-7">
        <p className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold tracking-tight text-ink">{free ? "Free" : `₹${fee.toLocaleString("en-IN")}`}</span>
        </p>
        {ongoing && startIso && (
          <p className="t-small mt-2 rounded-control bg-zinc-100 px-3 py-2 text-ink/75">
            Started {istDate(startIso)} at {istTime(startIso)} IST.
          </p>
        )}
        {closed ? (
          <>
            <button
              type="button"
              disabled
              aria-describedby="registration-closed-note"
              className="btn mt-5 w-full !min-h-12 cursor-not-allowed !border-zinc-300 !bg-zinc-300 !text-zinc-600 !shadow-none"
            >
              <Lock size={18} aria-hidden="true" />
              Registration closed
            </button>
            <p id="registration-closed-note" className="t-small mt-2 text-center text-ink/60">
              {ongoing ? "The session has already started." : "The session has finished."} Look out for the next one in Our Academy.
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={onRegister}
            disabled={pending}
            className="btn btn-primary nudge group/cta mt-5 w-full !min-h-12 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Processing…" : "Register now"}
            {!pending && (
              <ArrowRight size={18} aria-hidden="true" className="transition-transform duration-300 group-hover/cta:translate-x-1 motion-reduce:transition-none" />
            )}
          </button>
        )}
        <ul className="mt-6 grid gap-3.5 p-0">
          {perks.map(({ I, label }) => (
            <li key={label} className="t-small flex list-none items-center gap-3 text-ink/80">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-deep">
                <I size={18} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

