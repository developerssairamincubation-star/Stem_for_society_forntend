import { describe, expect, it } from 'vitest'
import { buildInstitutionInquiry, buildPartnerInquiry, planIdFromArea } from './inquiryPayload'

describe('planIdFromArea', () => {
  it('maps a plan card title to its id', () => {
    expect(planIdFromArea('Foundation')).toBe('foundation')
    expect(planIdFromArea('Career Launch')).toBe('career-launch')
    expect(planIdFromArea('Leadership & Thinking')).toBe('leadership-thinking')
    expect(planIdFromArea('Innovator & Entrepreneur')).toBe('innovator-entrepreneur')
  })

  it('passes ids through and rejects anything else', () => {
    expect(planIdFromArea('career-launch')).toBe('career-launch')
    expect(planIdFromArea('custom')).toBe('custom')
    expect(planIdFromArea('Basics')).toBeUndefined()
    expect(planIdFromArea('')).toBeUndefined()
    expect(planIdFromArea(undefined)).toBeUndefined()
  })
})

const institutionEntries = {
  name: '  Asha Rao ',
  designation: 'Principal',
  institute: 'Lincoln High School',
  department: '',
  phone: '+91 98765 43210',
  email: 'principal@school.edu ',
  address: '',
  state: 'Karnataka',
  city: 'Bengaluru',
  plan: 'leadership-thinking',
  preferredDate: '2026-12-10',
  preferredTime: '11:30 AM',
  message: 'For 200 students',
  faxNumber: '',
}

describe('buildInstitutionInquiry', () => {
  it('maps the form to the API body with the plan id and source page', () => {
    expect(buildInstitutionInquiry(institutionEntries, 'partner', '/institutions')).toEqual({
      plan: 'leadership-thinking',
      name: 'Asha Rao',
      designation: 'Principal',
      institute: 'Lincoln High School',
      department: undefined,
      phone: '+91 98765 43210',
      email: 'principal@school.edu',
      address: undefined,
      state: 'Karnataka',
      city: 'Bengaluru',
      preferredDate: '2026-12-10',
      preferredTime: '11:30 AM',
      message: 'For 200 students',
      sourcePage: '/institutions',
      faxNumber: '',
    })
  })

  it('accepts a plan title as well as an id', () => {
    expect(buildInstitutionInquiry({ ...institutionEntries, plan: 'Foundation' }, 'partner', '/institutions').plan).toBe('foundation')
  })

  it('sends the Discuss custom needs form as the custom plan', () => {
    const body = buildInstitutionInquiry(
      { name: 'A B', designation: 'Dean', institute: 'X College', phone: '9876543210', email: 'a@b.org', message: 'Hi' },
      'custom',
      '/institutions',
    )
    expect(body.plan).toBe('custom')
    expect(body.preferredDate).toBeUndefined()
    expect(body.preferredTime).toBeUndefined()
  })

  it('leaves the honeypot empty when the person never saw it', () => {
    const withoutHoneypot: Record<string, string> = { ...institutionEntries }
    delete withoutHoneypot.faxNumber
    expect(buildInstitutionInquiry(withoutHoneypot, 'partner', '/institutions').faxNumber).toBe('')
    expect(buildInstitutionInquiry(institutionEntries, 'partner', '/institutions').faxNumber).toBe('')
  })

  it('passes a filled honeypot through untouched so the API can discard it', () => {
    expect(buildInstitutionInquiry({ ...institutionEntries, faxNumber: 'spam' }, 'partner', '/x').faxNumber).toBe('spam')
  })

  it('drops a time that is not one of the offered slots', () => {
    expect(buildInstitutionInquiry({ ...institutionEntries, preferredTime: '9:00 PM' }, 'partner', '/x').preferredTime).toBeUndefined()
  })
})

const partnerValues = {
  organisation: ' Example Institute ',
  type: 'Educational Institution',
  email: ' team@example.org',
  countryCode: '+91',
  phone: '98765 43210',
  website: 'example.org',
  interest: 'Finishing School',
  activities: ' Guest lectures ',
  location: '',
  details: 'We run a college in Bengaluru.',
}

describe('buildPartnerInquiry', () => {
  it('maps the form to the API body', () => {
    expect(buildPartnerInquiry(partnerValues, '/partner-with-us', '')).toEqual({
      organisationName: 'Example Institute',
      organisationType: 'Educational Institution',
      email: 'team@example.org',
      countryCode: '+91',
      phone: '9876543210',
      website: 'https://example.org/',
      collaborationInterest: 'Finishing School',
      activities: 'Guest lectures',
      location: undefined,
      details: 'We run a college in Bengaluru.',
      sourcePage: '/partner-with-us',
      faxNumber: '',
    })
  })

  it('omits a blank website and keeps a chosen location', () => {
    const body = buildPartnerInquiry({ ...partnerValues, website: '', location: 'Outside India' }, '/partner-with-us', '')
    expect(body.website).toBeUndefined()
    expect(body.location).toBe('Outside India')
  })

  it('sends the honeypot value it was given', () => {
    expect(buildPartnerInquiry(partnerValues, '/p', '').faxNumber).toBe('')
    expect(buildPartnerInquiry(partnerValues, '/p', 'bot').faxNumber).toBe('bot')
  })
})
