import { ArrowRight, Check, WarningCircle } from '@phosphor-icons/react'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { contact } from '../../data/content'
import { collaborationInterests, countryCodes, locations, organisationTypes } from '../../data/partnerPage'
import { buildPartnerInquiry, PARTNER_FIELD_FOR_API_PATH, submitPartnerInquiry } from '../../lib/inquiryPayload'
import { validate, type Errors, type Values } from '../../lib/organisationValidation'
import { Honeypot } from '../ui/Honeypot'

/**
 * Organisation registration. Sent to POST /enquiry/partner, which records it for the admin team; success is shown only after
 * the API answers. Field problems the API reports are shown next to the fields they belong to.
 */

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'rateLimited'

function withoutKey(errors: Errors, key: keyof Values): Errors {
  const next = { ...errors }
  delete next[key]
  return next
}

const control =
  'field !h-12 !border-[var(--sfs-edge)] hover:!border-deep focus-visible:!outline-2 focus-visible:!outline-offset-[-3px] focus-visible:!outline-brand aria-[invalid=true]:!border-[#b42318]'
const area = `${control} !h-auto min-h-20 py-3 leading-relaxed`

function Field({ id, label, required, error, hint, children }: { id: string; label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="t-label">
        {label}
        {required ? (
          <>
            <span aria-hidden="true" className="text-deep">
              {' '}
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        ) : (
          <span className="t-small font-normal text-ink/60"> (optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="t-small flex items-start gap-1.5 text-[#b42318]">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="t-small text-ink/60">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function OrganisationForm({
  type,
  onTypeChange,
  interest,
  onInterestChange,
}: {
  type: string
  onTypeChange: (type: string) => void
  interest: string
  onInterestChange: (interest: string) => void
}) {
  const uid = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Omit<Values, 'type' | 'interest'>>({
    organisation: '',
    email: '',
    countryCode: '+91',
    phone: '',
    website: '',
    activities: '',
    location: '',
    details: '',
  })
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [serverErrors, setServerErrors] = useState<Errors>({})
  const [notice, setNotice] = useState('')
  const [faxNumber, setFaxNumber] = useState('')

  const all: Values = { ...values, type, interest }
  const errors: Errors = { ...serverErrors, ...validate(all) }
  const id = (name: keyof Values) => `${uid}-${name}`
  const set = (name: keyof Omit<Values, 'type' | 'interest'>) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [name]: e.target.value }))
    // An API complaint about a field no longer applies once it has been edited.
    setServerErrors((prev) => withoutKey(prev, name))
  }
  const blur = (name: keyof Values) => () => setTouched((t) => ({ ...t, [name]: true }))
  const shown = (name: keyof Values) => (touched[name] ? errors[name] : undefined)
  const aria = (name: keyof Values, hint = false) => ({
    'aria-invalid': shown(name) ? (true as const) : undefined,
    'aria-describedby': shown(name) ? `${id(name)}-error` : hint ? `${id(name)}-hint` : undefined,
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    const keys = Object.keys(all) as (keyof Values)[]
    setTouched(Object.fromEntries(keys.map((k) => [k, true])))
    // Only the browser's own checks block sending; the API re-checks everything.
    const clientErrors = validate(all)
    const first = keys.find((k) => clientErrors[k])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[id="${id(first)}"]`)?.focus()
      return
    }

    setStatus('sending')
    setNotice('')
    setServerErrors({})
    const outcome = await submitPartnerInquiry(buildPartnerInquiry(all, window.location.pathname, faxNumber))
    if (outcome.kind === 'ok') {
      setStatus('sent')
      return
    }
    if (outcome.kind === 'validation') {
      const mapped: Errors = {}
      for (const [path, message] of Object.entries(outcome.fieldErrors)) {
        const field = PARTNER_FIELD_FOR_API_PATH[path]
        if (field && !mapped[field]) mapped[field] = message
      }
      setServerErrors(mapped)
      setTouched((t) => ({ ...t, ...Object.fromEntries(Object.keys(mapped).map((k) => [k, true])) }))
      setNotice(Object.keys(mapped).length ? 'Please check the highlighted fields.' : outcome.message)
      setStatus('idle')
      return
    }
    setNotice(outcome.message)
    setStatus(outcome.kind)
  }

  if (status === 'sent') {
    return (
      <div role="status" className="grid gap-4 rounded-card bg-surface p-6 sm:p-8">
        <span className="grid size-12 place-items-center rounded-full bg-deep text-white">
          <Check size={24} weight="bold" aria-hidden="true" />
        </span>
        <h3 className="t-heading">Thank you. Your registration has been received.</h3>
        <p className="t-body text-ink/70">Our team will review the details and get back to you at {values.email.trim()}.</p>
        <button type="button" className="btn btn-secondary justify-self-start" onClick={() => setStatus('idle')}>
          Back to the form
        </button>
      </div>
    )
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-x-5 gap-y-5 sm:grid-cols-2" aria-label="Organisation registration">
      <Field id={id('organisation')} label="Organisation Name" required error={shown('organisation')}>
        <input id={id('organisation')} name="organisation" maxLength={200} autoComplete="organization" placeholder="Enter your organisation name" value={values.organisation} onChange={set('organisation')} onBlur={blur('organisation')} className={control} {...aria('organisation')} />
      </Field>

      <Field id={id('type')} label="Organisation Type" required error={shown('type')}>
        <select id={id('type')} name="type" value={type} onChange={(e) => { onTypeChange(e.target.value); setServerErrors((prev) => withoutKey(prev, 'type')) }} onBlur={blur('type')} className={control} {...aria('type')}>
          <option value="">Select type</option>
          {organisationTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <Field id={id('email')} label="Email Address" required error={shown('email')}>
        <input id={id('email')} name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@organisation.com" value={values.email} onChange={set('email')} onBlur={blur('email')} className={control} {...aria('email')} />
      </Field>

      <Field id={id('phone')} label="Contact Number" required error={shown('phone')}>
        <div className="flex gap-2">
          <select aria-label="Country code" name="countryCode" value={values.countryCode} onChange={set('countryCode')} className={`${control} !w-[6.5rem] shrink-0`}>
            {countryCodes.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
          <input id={id('phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Enter number" value={values.phone} onChange={set('phone')} onBlur={blur('phone')} className={control} {...aria('phone')} />
        </div>
      </Field>

      <Field id={id('website')} label="Website" error={shown('website')}>
        <input id={id('website')} name="website" type="url" inputMode="url" autoComplete="url" placeholder="https://yourorganisation.com" value={values.website} onChange={set('website')} onBlur={blur('website')} className={control} {...aria('website')} />
      </Field>

      <Field id={id('interest')} label="Collaboration Interest" required error={shown('interest')}>
        <select id={id('interest')} name="interest" value={interest} onChange={(e) => { onInterestChange(e.target.value); setServerErrors((prev) => withoutKey(prev, 'interest')) }} onBlur={blur('interest')} className={control} {...aria('interest')}>
          <option value="">Select an interest</option>
          {collaborationInterests.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <div className="sm:col-span-2">
        <Field id={id('activities')} label="Proposed Activities" required error={shown('activities')}>
          <textarea id={id('activities')} name="activities" rows={2} maxLength={2000} placeholder="Tell us what you can contribute…" value={values.activities} onChange={set('activities')} onBlur={blur('activities')} className={area} {...aria('activities')} />
        </Field>
      </div>

      <Field id={id('location')} label="Location" error={shown('location')}>
        <select id={id('location')} name="location" value={values.location} onChange={set('location')} className={control}>
          <option value="">Select location</option>
          {locations.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <Field id={id('details')} label="Additional Details" required error={shown('details')}>
        <textarea id={id('details')} name="details" rows={2} maxLength={2000} placeholder="Share more about your organisation…" value={values.details} onChange={set('details')} onBlur={blur('details')} className={area} {...aria('details')} />
      </Field>

      <Honeypot value={faxNumber} onChange={setFaxNumber} />

      {status === 'failed' && (
        <p role="alert" className="t-small flex items-start gap-2 rounded-control bg-[#fef3f2] p-3 text-[#b42318] sm:col-span-2">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            We could not send your registration just now. Please try again in a moment, or write to us at{' '}
            <a className="underline" href={`mailto:${contact.email}`}>
              {contact.email}
            </a>
            .
          </span>
        </p>
      )}
      {(status === 'rateLimited' || (status === 'idle' && notice)) && (
        <p role="alert" className="t-small flex items-start gap-2 rounded-control bg-[#fef3f2] p-3 text-[#b42318] sm:col-span-2">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
          {notice || 'Too many requests. Please wait a few minutes and try again.'}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
        <p className="t-small text-ink/60">
          Already a partner?{' '}
          <Link to="/partner/signin" className="-my-3 inline-block py-3 text-deep underline decoration-tint decoration-2 underline-offset-4 hover:decoration-deep">
            Sign in
          </Link>
        </p>
        <button type="submit" disabled={status === 'sending'} aria-busy={status === 'sending'} className="btn btn-primary !rounded-full !px-8">
          {status === 'sending' ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
              Submitting…
            </>
          ) : (
            <>
              Submit Registration
              <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  )
}
