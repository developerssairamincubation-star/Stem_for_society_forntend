import { api } from '../../lib/api'
import { normalizeError } from '../../lib/errors'
import {
  isInquiryPlan,
  PREFERRED_TIMES,
  type InquiryCreatedResponse,
  type InquiryPlan,
  type InstitutionInquiryBody,
  type PartnerInquiryBody,
  type PreferredTime,
} from '../../types/inquiry'
import { trainingPlans } from '../data/trainingPlans'
import { normaliseWebsite, type Values } from './organisationValidation'

/**
 * Builds the request bodies for the two public inquiry forms and sends them to
 * the API. Kept apart from the components so the mapping can be tested.
 */

/** "Foundation" (a plan title, as the plan cards pass it) or "foundation" (an id) -> the plan id. */
export function planIdFromArea(area: string | null | undefined): InquiryPlan | undefined {
  const value = area?.trim()
  if (!value) return undefined
  if (isInquiryPlan(value)) return value
  const match = trainingPlans.find((p) => p.title.toLowerCase() === value.toLowerCase())
  return match && isInquiryPlan(match.id) ? match.id : undefined
}

function isPreferredTime(value: string): value is PreferredTime {
  return (PREFERRED_TIMES as readonly string[]).includes(value)
}

/** Trimmed value, or undefined when blank so optional fields are left out of the body. */
function optional(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export type EnquiryFormMode = 'partner' | 'custom'

/**
 * The Institution page form. Its inputs are named after the API fields, so
 * `entries` is the form's FormData as an object. The "Discuss custom needs"
 * form has no plan picker; it is always the `custom` plan.
 */
export function buildInstitutionInquiry(
  entries: Record<string, string>,
  mode: EnquiryFormMode,
  sourcePage: string,
): InstitutionInquiryBody {
  const plan: InquiryPlan = mode === 'custom' ? 'custom' : (planIdFromArea(entries.plan) ?? 'custom')
  const time = optional(entries.preferredTime)

  return {
    plan,
    name: (entries.name ?? '').trim(),
    designation: (entries.designation ?? '').trim(),
    institute: (entries.institute ?? '').trim(),
    department: optional(entries.department),
    phone: (entries.phone ?? '').trim(),
    email: (entries.email ?? '').trim(),
    address: optional(entries.address),
    state: optional(entries.state),
    city: optional(entries.city),
    preferredDate: optional(entries.preferredDate),
    preferredTime: time && isPreferredTime(time) ? time : undefined,
    message: optional(entries.message),
    sourcePage,
    // The honeypot is sent exactly as the browser has it: empty for a person.
    faxNumber: entries.faxNumber ?? '',
  }
}

/** The Partner With Us form. `values` are already checked by organisationValidation. */
export function buildPartnerInquiry(
  values: Values,
  sourcePage: string,
  faxNumber: string,
): PartnerInquiryBody {
  return {
    organisationName: values.organisation.trim(),
    organisationType: values.type,
    email: values.email.trim(),
    countryCode: values.countryCode,
    phone: values.phone.replace(/[\s-]/g, ''),
    website: normaliseWebsite(values.website) ?? undefined,
    collaborationInterest: values.interest,
    activities: values.activities.trim(),
    location: optional(values.location),
    details: values.details.trim(),
    sourcePage,
    faxNumber,
  }
}

/** API field name -> Partner With Us form field, for showing 400 errors next to the right input. */
export const PARTNER_FIELD_FOR_API_PATH: Record<string, keyof Values> = {
  organisationName: 'organisation',
  organisationType: 'type',
  email: 'email',
  countryCode: 'phone',
  phone: 'phone',
  website: 'website',
  collaborationInterest: 'interest',
  activities: 'activities',
  location: 'location',
  details: 'details',
}

export type SubmitOutcome =
  | { kind: 'ok'; id: string }
  /** 400: per-field messages keyed by API path (first message per field). */
  | { kind: 'validation'; fieldErrors: Record<string, string>; message: string }
  /** 429: the visitor should wait, not email us. */
  | { kind: 'rateLimited'; message: string }
  /** Network failure, timeout or 5xx: offer the contact email. */
  | { kind: 'failed'; message: string }

export function outcomeFromError(cause: unknown): SubmitOutcome {
  const error = normalizeError(cause)
  if (error.fieldErrors?.length) {
    const fieldErrors: Record<string, string> = {}
    for (const field of error.fieldErrors) {
      const path = String(field.path ?? '')
      if (path && !fieldErrors[path]) fieldErrors[path] = field.message
    }
    return { kind: 'validation', fieldErrors, message: error.userMessage }
  }
  if (error.kind === 'rateLimited') {
    return { kind: 'rateLimited', message: error.userMessage }
  }
  return { kind: 'failed', message: error.userMessage }
}

async function post(path: string, body: InstitutionInquiryBody | PartnerInquiryBody): Promise<SubmitOutcome> {
  try {
    const res = await api().post<InquiryCreatedResponse>(path, body)
    return { kind: 'ok', id: res.data.data?.id ?? '' }
  } catch (cause) {
    return outcomeFromError(cause)
  }
}

export const submitInstitutionInquiry = (body: InstitutionInquiryBody) => post('/enquiry/institution', body)
export const submitPartnerInquiry = (body: PartnerInquiryBody) => post('/enquiry/partner', body)
