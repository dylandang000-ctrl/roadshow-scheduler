import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'

export default function InvestorSignUp() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'loading' | 'form' | 'confirmed' | 'invalid'>('loading')
  const [roadshow, setRoadshow] = useState<any>(null)
  const [hasPreferences, setHasPreferences] = useState(false)

  const [institution, setInstitution] = useState('')
  const [email, setEmail] = useState('')
  const [numAttendees, setNumAttendees] = useState(1)
  const [attendees, setAttendees] = useState<{ name: string; email: string }[]>([{ name: '', email: '' }])
  const [submitting, setSubmitting] = useState(false)
  const [touched, setTouched] = useState<Record<string, boolean>>({})

  useEffect(() => {
    api.get(`/investor/${token}`)
      .then(data => {
        setRoadshow(data.roadshow)
        if (data.investor.signed_up) {
          if (data.preferences?.length > 0) {
            setHasPreferences(true)
          }
          setStatus('confirmed')
        } else {
          setStatus('form')
        }
      })
      .catch(() => setStatus('invalid'))
  }, [token])

  const handleNumChange = (n: number) => {
    setNumAttendees(n)
    const current = [...attendees]
    while (current.length < n) current.push({ name: '', email: '' })
    while (current.length > n) current.pop()
    setAttendees(current)
  }

  const updateAttendee = (idx: number, field: 'name' | 'email', value: string) => {
    const copy = [...attendees]
    copy[idx][field] = value
    setAttendees(copy)
  }

  const markTouched = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }))
  }

  const isFieldError = (field: string, value: string) => {
    return touched[field] && !value.trim()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post(`/investor/${token}/signup`, {
        institution_name: institution,
        email,
        num_attendees: numAttendees,
        attendees: attendees.filter(a => a.name.trim())
      })
      setStatus('confirmed')
    } catch (err: any) {
      alert(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // -- LOADING --
  if (status === 'loading') {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 32, height: 32,
            border: '3px solid var(--border)',
            borderTopColor: 'var(--accent)',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 12px'
          }} />
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Loading registration...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  // -- INVALID LINK --
  if (status === 'invalid') {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', maxWidth: 420, padding: '0 20px' }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            background: 'var(--danger-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', fontSize: 28, color: 'var(--danger)'
          }}>
            !
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Invalid or Expired Link</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
            This registration link is no longer valid. It may have expired or been used already.
            Please contact the roadshow organizer for a new invitation.
          </p>
        </div>
      </div>
    )
  }

  // -- CONFIRMED --
  if (status === 'confirmed') {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', maxWidth: 500, padding: '0 20px' }}>
          {/* Step indicator */}
          <div className="steps" style={{ justifyContent: 'center', marginBottom: 36 }}>
            <div className="step done">
              <div className="step-number">&#10003;</div>
              <span>Register</span>
            </div>
            <div className={`step-line ${hasPreferences ? 'done' : ''}`} />
            <div className={`step ${hasPreferences ? 'done' : ''}`}>
              <div className="step-number">{hasPreferences ? '\u2713' : '2'}</div>
              <span>Select Slots</span>
            </div>
          </div>

          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'var(--success-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', fontSize: 30, color: 'var(--success)',
            border: '2px solid #a7f3d0'
          }}>
            &#10003;
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Sign-up Confirmed</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 8, lineHeight: 1.6 }}>
            Your registration for <strong>{roadshow?.name}</strong> has been recorded.
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 28, lineHeight: 1.6 }}>
            You will receive further information on slot booking and scheduling via email.
          </p>

          {!hasPreferences ? (
            <div>
              <button
                className="btn btn-accent btn-lg"
                style={{ minWidth: 240 }}
                onClick={() => navigate(`/investor/${token}/slots`)}
              >
                Select Preferred Slots
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 4 }}>
                  <path d="M5 12h14"/><path d="M12 5l7 7-7 7"/>
                </svg>
              </button>
              <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 10 }}>
                Choose your preferred meeting times (recommended)
              </p>
            </div>
          ) : (
            <div className="success-box" style={{ justifyContent: 'center', display: 'inline-flex' }}>
              <span>&#10003;</span>
              <span>Your slot preferences have been submitted successfully.</span>
            </div>
          )}
        </div>
      </div>
    )
  }

  // -- REGISTRATION FORM --
  return (
    <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 40 }}>
      <div style={{ width: '100%', maxWidth: 560, padding: '0 20px' }}>

        {/* Step indicator */}
        <div className="steps">
          <div className="step active">
            <div className="step-number">1</div>
            <span>Register</span>
          </div>
          <div className="step-line" />
          <div className="step">
            <div className="step-number">2</div>
            <span>Select Slots</span>
          </div>
        </div>

        {/* Title */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4, letterSpacing: '-0.025em' }}>
            {roadshow?.name || 'Investor Registration'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
            Complete the form below to register for this roadshow. All fields marked with * are required.
          </p>
        </div>

        {/* Info box */}
        <div className="info-box" style={{ marginBottom: 24 }}>
          <span className="info-box-icon">i</span>
          <div>
            After registering, you will be able to select your preferred meeting slots.
            The organizer will then assign your final time.
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="card" style={{ marginBottom: 20 }}>
            {/* Section: Company details */}
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 16 }}>
              Company Details
            </div>

            <div className="form-group">
              <label className="label">
                Institution Name <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <input
                className="input"
                value={institution}
                onChange={e => setInstitution(e.target.value)}
                onBlur={() => markTouched('institution')}
                placeholder="e.g. BlackRock, Fidelity, Vanguard"
                required
                style={isFieldError('institution', institution) ? { borderColor: 'var(--danger)' } : {}}
              />
              {isFieldError('institution', institution) ? (
                <p style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>Institution name is required</p>
              ) : (
                <p className="help-text">Enter your firm or institution name</p>
              )}
            </div>

            <div className="form-group">
              <label className="label">
                Contact Email <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onBlur={() => markTouched('email')}
                placeholder="your.name@company.com"
                required
                style={isFieldError('email', email) ? { borderColor: 'var(--danger)' } : {}}
              />
              {isFieldError('email', email) ? (
                <p style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>Email is required</p>
              ) : (
                <p className="help-text">Primary contact for scheduling communications</p>
              )}
            </div>
          </div>

          <div className="card">
            {/* Section: Attendees */}
            <div style={{
              fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)',
              textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 16,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
              <span>Attendees</span>
              <span style={{
                background: 'var(--accent-light)',
                color: 'var(--accent)',
                fontSize: 12,
                fontWeight: 600,
                padding: '2px 10px',
                borderRadius: 999,
                textTransform: 'none',
                letterSpacing: 0
              }}>
                {numAttendees} attendee{numAttendees !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="form-group">
              <label className="label">Number of Attendees</label>
              <select
                className="input"
                style={{ width: 120 }}
                value={numAttendees}
                onChange={e => handleNumChange(Number(e.target.value))}
              >
                {Array.from({ length: 20 }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <p className="help-text">How many people from your firm will attend?</p>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="label" style={{ marginBottom: 10 }}>
                Attendee Details <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {attendees.map((att, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '12px 14px',
                      background: '#fafbfc',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
                      Attendee {idx + 1}
                    </div>
                    <div className="form-row">
                      <div>
                        <input
                          className="input"
                          value={att.name}
                          onChange={e => updateAttendee(idx, 'name', e.target.value)}
                          onBlur={() => markTouched(`attendee-${idx}-name`)}
                          placeholder="Full name"
                          required
                          style={isFieldError(`attendee-${idx}-name`, att.name) ? { borderColor: 'var(--danger)' } : {}}
                        />
                      </div>
                      <div>
                        <input
                          type="email"
                          className="input"
                          value={att.email}
                          onChange={e => updateAttendee(idx, 'email', e.target.value)}
                          placeholder="Email (optional)"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ marginTop: 24, width: '100%', justifyContent: 'center' }}
            disabled={submitting || !institution.trim() || !email.trim()}
          >
            {submitting ? (
              <>
                <span style={{
                  width: 16, height: 16,
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderTopColor: 'white',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                  display: 'inline-block'
                }} />
                Submitting...
              </>
            ) : (
              'Complete Registration'
            )}
          </button>

          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, marginTop: 12 }}>
            By registering, you confirm your interest in attending this roadshow.
          </p>
        </form>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    </div>
  )
}
