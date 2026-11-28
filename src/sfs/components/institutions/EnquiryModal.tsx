import { Check, PaperPlaneTilt } from '@phosphor-icons/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { contact } from '../../data/content'
import { meetingSlots } from '../../data/institutions'
import { trainingPlans } from '../../data/trainingPlans'
import { buildInstitutionInquiry, planIdFromArea, submitInstitutionInquiry } from '../../lib/inquiryPayload'
import { Honeypot } from '../ui/Honeypot'
import { ModalContent, ModalFrame, ModalPanel } from '../ui/Modal'

export type EnquiryMode = 'partner' | 'custom'
export interface EnquiryRequest {
  mode: EnquiryMode
  /** Pre-selected "Area of Interest" (programme title). */
  area?: string
  /** Programme card the form grows out of (shared layout id), when opened from a programme. */
  layoutId?: string
}

const COPY: Record<EnquiryMode, { title: string; blurb: string }> = {
  partner: {
    title: 'Partner With Us',
    blurb: "Tell us about your institution's needs. We'll build a custom plan for you.",
  },
  custom: {
    title: 'Discuss Custom Needs',
    blurb: "Share your institution's requirements and we'll get back to you shortly.",
  },
}

const inputCls = 'field'

function Field({ label, required, error, children, className = '' }: { label: string; required?: boolean; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`t-label flex flex-col gap-1.5 ${className}`}>
      <span>
        {label}
        {required && <span className="text-deep"> *</span>}
      </span>
      {children}
      {error && (
        <span role="alert" className="t-small font-medium text-[#b42318]">
          {error}
        </span>
      )}
    </label>
  )
}

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'rateLimited'

export function EnquiryModal({ request, onClose }: { request: EnquiryRequest; onClose: () => void }) {
  const { mode, area, layoutId } = request
  const [status, setStatus] = useState<Status>('idle')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const copy = { ...COPY[mode], title: area && mode === 'partner' ? `Enquire: ${area}` : COPY[mode].title }
  const err = (field: string) => fieldErrors[field]

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (status === 'sending') return
    const entries = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const body = buildInstitutionInquiry(entries, mode, window.location.pathname)

    setStatus('sending')
    setFieldErrors({})
    setNotice('')
    const outcome = await submitInstitutionInquiry(body)
    if (outcome.kind === 'ok') {
      setStatus('sent')
      return
    }
    if (outcome.kind === 'validation') {
      setFieldErrors(outcome.fieldErrors)
      setNotice('Please check the highlighted fields.')
      setStatus('idle')
      return
    }
    setNotice(outcome.message)
    setStatus(outcome.kind)
  }

  return (
    <ModalFrame onClose={onClose}>
    <ModalPanel title={copy.title} onClose={onClose} layoutId={layoutId}>
      <ModalContent className="p-8 sm:p-10">
        <p aria-hidden="true" className="t-title pr-12">
          {copy.title}
        </p>
        <p className="t-body mt-2 text-ink/70">{copy.blurb}</p>

        {status === 'sent' ? (
          <div role="status" className="mt-8 rounded-card bg-surface p-6">
            <p className="t-label flex items-center gap-2">
              <Check size={18} aria-hidden="true" /> Thank you. We have your details.
            </p>
            <p className="t-body mt-2 text-ink/70">Thank you for your interest in STEM for Society. Our team will get back to you shortly.</p>
            <button type="button" onClick={onClose} className="btn btn-primary mt-5">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-7 grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <Field label="Name" required error={err('name')}>
              <input name="name" maxLength={100} required autoComplete="name" placeholder="John Doe" className={inputCls} />
            </Field>
            <Field label="Designation" required error={err('designation')}>
              <input name="designation" maxLength={100} required placeholder="Principal" className={inputCls} />
            </Field>

            {mode === 'partner' ? (
              <>
                <Field label="Institute Name" required error={err('institute')}>
                  <input name="institute" required maxLength={200} autoComplete="organization" placeholder="Lincoln High School" className={inputCls} />
                </Field>
                <Field label="Department" error={err('department')}>
                  <input name="department" maxLength={100} placeholder="Administration" className={inputCls} />
                </Field>
              </>
            ) : null}

            <Field label="Contact Number" required error={err('phone')}>
              <input name="phone" maxLength={20} required type="tel" autoComplete="tel" inputMode="tel" placeholder="+91 9876543210" className={inputCls} />
            </Field>
            <Field label="Email" required error={err('email')}>
              <input name="email" maxLength={200} required type="email" autoComplete="email" placeholder="principal@school.edu" className={inputCls} />
            </Field>

            {mode === 'custom' ? (
              <Field label="Institute Name" required className="sm:col-span-2" error={err('institute')}>
                <input name="institute" required maxLength={200} autoComplete="organization" placeholder="Lincoln High School" className={inputCls} />
              </Field>
            ) : (
              <>
                <Field label="Address" className="sm:col-span-2" error={err('address')}>
                  <input name="address" maxLength={500} autoComplete="street-address" placeholder="Street Address" className={inputCls} />
                </Field>
                <Field label="State" error={err('state')}>
                  <input name="state" maxLength={100} autoComplete="address-level1" placeholder="Maharashtra" className={inputCls} />
                </Field>
                <Field label="City" error={err('city')}>
                  <input name="city" maxLength={100} autoComplete="address-level2" placeholder="Mumbai" className={inputCls} />
                </Field>
                <Field label="Area of Interest" required className="sm:col-span-2" error={err('plan')}>
                  <select name="plan" required defaultValue={planIdFromArea(area) ?? ''} className={inputCls}>
                    <option value="" disabled>
                      Select a training plan
                    </option>
                    {trainingPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.category}: {p.title}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Date of Meeting" error={err('preferredDate')}>
                  <input name="preferredDate" type="date" min={new Date().toISOString().slice(0, 10)} className={inputCls} />
                </Field>
                <Field label="Available Time" error={err('preferredTime')}>
                  <select name="preferredTime" defaultValue="" className={inputCls}>
                    <option value="">Select a time</option>
                    {meetingSlots.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}

            <Field label="Requirements / Questions" className="sm:col-span-2" error={err('message')}>
              <textarea
                name="message"
                maxLength={2000}
                rows={3}
                placeholder="E.g., We are looking for a program for 200 11th-grade students..."
                className={inputCls}
              />
            </Field>

            <Honeypot />

            {status === 'failed' && (
              <p role="alert" className="t-small font-medium text-deep sm:col-span-2">
                We could not send your request just now. Please try again in a moment, or write to us at{' '}
                <a className="underline" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
                .
              </p>
            )}
            {status === 'rateLimited' && (
              <p role="alert" className="t-small font-medium text-deep sm:col-span-2">
                {notice || 'Too many requests. Please wait a few minutes and try again.'}
              </p>
            )}
            {status === 'idle' && notice && (
              <p role="alert" className="t-small font-medium text-deep sm:col-span-2">
                {notice}
              </p>
            )}

            <button type="submit" disabled={status === 'sending'} aria-busy={status === 'sending'} className="btn btn-primary mt-2 sm:col-span-2">
              {status === 'sending' ? 'Sending…' : 'Request Proposal'}
              <PaperPlaneTilt size={18} aria-hidden="true" />
            </button>
          </form>
        )}
      </ModalContent>
    </ModalPanel>
    </ModalFrame>
  )
}
