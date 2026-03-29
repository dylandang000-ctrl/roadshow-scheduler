import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'

interface SlotInput {
  date: string
  start_time: string
  duration_minutes: number
  slot_order: number
}

interface DaySlots {
  date: string
  slots: { start_time: string; duration_minutes: number }[]
}

type Step = 1 | 2 | 3

export default function RoadshowCreate() {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [days, setDays] = useState<DaySlots[]>([{ date: '', slots: [{ start_time: '09:00', duration_minutes: 50 }] }])
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState<{ id: number; investorUrl: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) navigate('/admin', { replace: true })
  }, [isAuthenticated, navigate])

  if (!isAuthenticated) return null

  const durations = [30, 40, 45, 50, 60]

  // --- Day / slot manipulation (preserved from original) ---
  const addDay = () => {
    setDays([...days, { date: '', slots: [{ start_time: '09:00', duration_minutes: 50 }] }])
  }

  const removeDay = (idx: number) => {
    setDays(days.filter((_, i) => i !== idx))
  }

  const updateDay = (idx: number, date: string) => {
    const copy = [...days]
    copy[idx].date = date
    setDays(copy)
  }

  const addSlot = (dayIdx: number) => {
    const copy = [...days]
    const lastSlot = copy[dayIdx].slots[copy[dayIdx].slots.length - 1]
    const dur = lastSlot.duration_minutes
    // Auto-calculate next start time
    const [h, m] = lastSlot.start_time.split(':').map(Number)
    const nextMin = m + dur + 10 // 10 min break
    const nextH = h + Math.floor(nextMin / 60)
    const nextM = nextMin % 60
    copy[dayIdx].slots.push({
      start_time: `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`,
      duration_minutes: dur
    })
    setDays(copy)
  }

  const removeSlot = (dayIdx: number, slotIdx: number) => {
    const copy = [...days]
    copy[dayIdx].slots = copy[dayIdx].slots.filter((_, i) => i !== slotIdx)
    setDays(copy)
  }

  const updateSlot = (dayIdx: number, slotIdx: number, field: string, value: string | number) => {
    const copy = [...days]
    ;(copy[dayIdx].slots[slotIdx] as any)[field] = value
    setDays(copy)
  }

  // --- Validation ---
  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Roadshow name is required.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {}
    const hasDate = days.some(d => d.date)
    if (!hasDate) errs.schedule = 'Add at least one day with a date.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  // --- Navigation ---
  const goNext = () => {
    if (step === 1 && validateStep1()) setStep(2)
    else if (step === 2 && validateStep2()) handleSubmit()
  }

  const goBack = () => {
    if (step === 2) setStep(1)
  }

  // --- Submit ---
  const handleSubmit = async () => {
    setLoading(true)
    setErrors({})

    try {
      const { id } = await api.post('/admin/roadshows', { name, description })

      const allSlots: SlotInput[] = []
      let globalOrder = 1
      for (const day of days) {
        if (!day.date) continue
        for (const slot of day.slots) {
          allSlots.push({
            date: day.date,
            start_time: slot.start_time,
            duration_minutes: slot.duration_minutes,
            slot_order: globalOrder++
          })
        }
      }

      if (allSlots.length > 0) {
        await api.post(`/admin/roadshows/${id}/slots`, { slots: allSlots })
      }

      // Auto-generate an investor link
      const link = await api.post(`/admin/roadshows/${id}/investors`)
      setCreated({ id, investorUrl: window.location.origin + link.url })
      setStep(3)
    } catch (err: any) {
      setErrors({ submit: err.message || 'Something went wrong. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  // --- Step indicator ---
  const stepLabels = ['Details', 'Schedule', 'Done']
  const StepIndicator = () => (
    <div className="steps" style={{ maxWidth: 420, margin: '0 auto 32px' }}>
      {stepLabels.map((label, i) => {
        const num = i + 1
        const isActive = num === step
        const isDone = num < step || step === 3
        return (
          <span key={num} style={{ display: 'contents' }}>
            <span className={`step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
              <span className="step-number">
                {isDone && num < step ? (
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8.5l3.5 3.5L13 4" />
                  </svg>
                ) : num}
              </span>
              <span style={{ whiteSpace: 'nowrap' }}>{label}</span>
            </span>
            {i < stepLabels.length - 1 && (
              <span className={`step-line ${num < step ? 'done' : ''}`} />
            )}
          </span>
        )
      })}
    </div>
  )

  // --- Render Step 3: Success ---
  if (step === 3 && created) {
    return (
      <div className="page">
        <nav className="nav">
          <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
        </nav>
        <div className="container" style={{ maxWidth: 600, paddingTop: 28 }}>
          <div className="breadcrumb">
            <Link to="/admin/dashboard">Dashboard</Link>
            <span className="breadcrumb-sep">/</span>
            <span>Create Roadshow</span>
          </div>

          <StepIndicator />

          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{
              width: 56, height: 56, borderRadius: '50%',
              background: 'var(--success-light)', color: 'var(--success)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 16px', fontSize: 26
            }}>
              <svg width="26" height="26" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8.5l3.5 3.5L13 4" />
              </svg>
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Roadshow Created</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              Your roadshow is live. Share the link below with investors so they can sign up.
            </p>
          </div>

          <div className="card" style={{ marginBottom: 24 }}>
            <label className="label" style={{ marginBottom: 8 }}>Investor Sign-up Link</label>
            <p className="help-text" style={{ marginTop: 0, marginBottom: 10 }}>
              Investors use this link to view available slots and submit their preferences.
            </p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <code style={{
                flex: 1, fontSize: 13, padding: '10px 12px',
                background: '#f3f4f6', borderRadius: 'var(--radius-sm)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                border: '1px solid var(--border)'
              }}>
                {created.investorUrl}
              </code>
              <button className="btn btn-primary btn-sm" onClick={() => {
                navigator.clipboard.writeText(created.investorUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}>
                {copied ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8.5l3.5 3.5L13 4" />
                    </svg>
                    Copied
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="5" width="9" height="9" rx="1.5" />
                      <path d="M5 11H3.5A1.5 1.5 0 012 9.5V3.5A1.5 1.5 0 013.5 2h6A1.5 1.5 0 0111 3.5V5" />
                    </svg>
                    Copy
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="info-box" style={{ marginBottom: 28 }}>
            <span className="info-box-icon">i</span>
            <span>You can generate additional unique links later from the Manage page. Each link allows one investor to sign up.</span>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <Link to={`/admin/roadshow/${created.id}`} className="btn btn-primary">
              Manage Roadshow
            </Link>
            <Link to="/admin/dashboard" className="btn btn-outline">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // --- Render Steps 1 & 2 ---
  return (
    <div className="page">
      <nav className="nav">
        <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
      </nav>
      <div className="container" style={{ maxWidth: 720, paddingTop: 28 }}>
        {/* Breadcrumb */}
        <div className="breadcrumb">
          <Link to="/admin/dashboard">Dashboard</Link>
          <span className="breadcrumb-sep">/</span>
          <span>Create Roadshow</span>
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Create Roadshow</h1>
        <p className="page-subtitle" style={{ marginBottom: 28 }}>Set up a new roadshow in just two steps.</p>

        <StepIndicator />

        {/* Global error */}
        {errors.submit && (
          <div className="warning-box" style={{ marginBottom: 20 }}>
            <span style={{ flexShrink: 0 }}>!</span>
            <span>{errors.submit}</span>
          </div>
        )}

        {/* Step 1: Details */}
        {step === 1 && (
          <div>
            <div className="card" style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Roadshow Details</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 20 }}>
                Give your roadshow a name so you can identify it later.
              </p>
              <div className="form-group">
                <label className="label" htmlFor="rs-name">Roadshow Name *</label>
                <input
                  id="rs-name"
                  className="input"
                  value={name}
                  onChange={e => { setName(e.target.value); setErrors({}) }}
                  placeholder="e.g. Q2 2026 European Roadshow"
                  autoFocus
                  style={errors.name ? { borderColor: 'var(--danger)' } : {}}
                />
                {errors.name ? (
                  <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{errors.name}</p>
                ) : (
                  <p className="help-text">Choose something descriptive that your team will recognize.</p>
                )}
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="rs-desc">Description (optional)</label>
                <input
                  id="rs-desc"
                  className="input"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="e.g. Fixed income investor meetings in London"
                />
                <p className="help-text">A short note for internal reference only. Investors will not see this.</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <Link to="/admin/dashboard" className="btn btn-outline">Cancel</Link>
              <button type="button" className="btn btn-primary" onClick={goNext}>
                Next: Schedule
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3l5 5-5 5" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Schedule */}
        {step === 2 && (
          <div>
            <div className="info-box" style={{ marginBottom: 20 }}>
              <span className="info-box-icon">i</span>
              <span>
                Add one or more days, then configure meeting slots for each day. New slots are
                automatically scheduled with a 10-minute break after the previous slot.
              </span>
            </div>

            {errors.schedule && (
              <div className="warning-box" style={{ marginBottom: 16 }}>
                <span style={{ flexShrink: 0 }}>!</span>
                <span>{errors.schedule}</span>
              </div>
            )}

            {days.map((day, dayIdx) => (
              <div key={dayIdx} className="card" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: 'var(--accent-light)', color: 'var(--accent)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 13, fontWeight: 700, flexShrink: 0
                    }}>
                      {dayIdx + 1}
                    </span>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="label" style={{ marginBottom: 3 }}>Date</label>
                      <input
                        type="date"
                        className="input"
                        style={{ width: 180 }}
                        value={day.date}
                        onChange={e => updateDay(dayIdx, e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  {days.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => removeDay(dayIdx)}
                    >
                      Remove Day
                    </button>
                  )}
                </div>

                {/* Slots table */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 13, width: 40 }}>#</th>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 13 }}>Start Time</th>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 13 }}>Duration</th>
                        <th style={{ width: 50 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {day.slots.map((slot, slotIdx) => (
                        <tr key={slotIdx} style={{ borderBottom: '1px solid var(--border-light)' }}>
                          <td style={{ padding: '8px', color: 'var(--text-muted)', fontWeight: 500 }}>{slotIdx + 1}</td>
                          <td style={{ padding: '8px' }}>
                            <input
                              type="time"
                              className="input"
                              style={{ width: 140 }}
                              value={slot.start_time}
                              onChange={e => updateSlot(dayIdx, slotIdx, 'start_time', e.target.value)}
                              required
                            />
                          </td>
                          <td style={{ padding: '8px' }}>
                            <select
                              className="input"
                              style={{ width: 120 }}
                              value={slot.duration_minutes}
                              onChange={e => updateSlot(dayIdx, slotIdx, 'duration_minutes', Number(e.target.value))}
                            >
                              {durations.map(d => (
                                <option key={d} value={d}>{d} min</option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>
                            {day.slots.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--danger)', padding: '2px 8px' }}
                                onClick={() => removeSlot(dayIdx, slotIdx)}
                                title="Remove slot"
                              >
                                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                  <path d="M4 8h8" />
                                </svg>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {day.slots.length < 10 && (
                  <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => addSlot(dayIdx)}>
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M8 3v10M3 8h10" />
                    </svg>
                    Add Slot
                  </button>
                )}
              </div>
            ))}

            <button type="button" className="btn btn-outline" style={{ marginBottom: 32 }} onClick={addDay}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
              Add Another Day
            </button>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingBottom: 32 }}>
              <button type="button" className="btn btn-outline" onClick={goBack}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 3l-5 5 5 5" />
                </svg>
                Back
              </button>
              <button type="button" className="btn btn-primary" onClick={goNext} disabled={loading}>
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <svg width="14" height="14" viewBox="0 0 16 16" style={{ animation: 'spin 0.8s linear infinite' }}>
                      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="28" strokeLinecap="round" />
                    </svg>
                    Creating...
                  </span>
                ) : (
                  <>
                    Create Roadshow
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8.5l3.5 3.5L13 4" />
                    </svg>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}
