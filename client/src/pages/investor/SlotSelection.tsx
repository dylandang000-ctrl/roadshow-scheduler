import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'

interface SlotWithStats {
  id: number; date: string; start_time: string; duration_minutes: number; slot_order: number
  requestCount: number; assignedCount: number
}

function formatTime(start: string, dur: number) {
  const [h, m] = start.split(':').map(Number)
  const s = new Date(2000, 0, 1, h, m)
  const e = new Date(s.getTime() + dur * 60000)
  const fmt = (d: Date) => {
    let hrs = d.getHours(); const mins = d.getMinutes().toString().padStart(2, '0')
    const ap = hrs >= 12 ? 'pm' : 'am'; hrs = hrs % 12 || 12
    return `${hrs}:${mins}${ap}`
  }
  return `${fmt(s)}-${fmt(e)}`
}

const rankLabels = ['1st', '2nd', '3rd'] as const
const rankColors = ['var(--rank-1)', 'var(--rank-2)', 'var(--rank-3)'] as const

export default function InvestorSlotSelection() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [slots, setSlots] = useState<SlotWithStats[]>([])
  const [selected, setSelected] = useState<{ slotId: number; rank: number }[]>([])
  const [alreadySubmitted, setAlreadySubmitted] = useState(false)
  const [myAssignment, setMyAssignment] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [roadshowName, setRoadshowName] = useState('')

  useEffect(() => {
    api.get(`/investor/${token}/slots`)
      .then(data => {
        setSlots(data.slots)
        if (data.roadshowName) setRoadshowName(data.roadshowName)
        if (data.myPreferences?.length > 0) {
          setAlreadySubmitted(true)
          setSelected(data.myPreferences.map((p: any) => ({ slotId: p.slot_id, rank: p.rank })))
        }
        setMyAssignment(data.myAssignment)
      })
      .catch(() => navigate(`/investor/${token}`))
      .finally(() => setLoading(false))
  }, [token])

  const toggleSlot = (slotId: number) => {
    if (alreadySubmitted) return

    const existing = selected.find(s => s.slotId === slotId)
    if (existing) {
      const filtered = selected.filter(s => s.slotId !== slotId)
      setSelected(filtered.map((s, i) => ({ ...s, rank: i + 1 })))
    } else if (selected.length < 3) {
      setSelected([...selected, { slotId, rank: selected.length + 1 }])
    }
  }

  const getSlotRank = (slotId: number) => {
    const s = selected.find(s => s.slotId === slotId)
    return s?.rank || null
  }

  const handleSubmit = async () => {
    if (selected.length === 0) return
    setSubmitting(true)
    try {
      await api.post(`/investor/${token}/preferences`, { preferences: selected })
      setSubmitted(true)
      setAlreadySubmitted(true)
    } catch (err: any) {
      alert(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const maxRequests = Math.max(...slots.map(s => s.requestCount), 1)
  const dates = [...new Set(slots.map(s => s.date))]
  const remaining = 3 - selected.length

  // -- LOADING --
  if (loading) {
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
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Loading available slots...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  // -- SUBMITTED SUCCESS --
  if (submitted) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', maxWidth: 500, padding: '0 20px' }}>
          {/* Step indicator - both done */}
          <div className="steps" style={{ justifyContent: 'center', marginBottom: 36 }}>
            <div className="step done">
              <div className="step-number">&#10003;</div>
              <span>Register</span>
            </div>
            <div className="step-line done" />
            <div className="step done">
              <div className="step-number">&#10003;</div>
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
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Preferences Submitted</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
            Your slot preferences have been recorded. You will be notified of your final assignment via email.
          </p>

          {/* Summary of selections */}
          <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 8, textAlign: 'left' }}>
            {[...selected].sort((a: { slotId: number; rank: number }, b: { slotId: number; rank: number }) => a.rank - b.rank).map((sel: { slotId: number; rank: number }) => {
              const slot = slots.find((s: SlotWithStats) => s.id === sel.slotId)
              if (!slot) return null
              return (
                <div key={sel.rank} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 14px',
                  background: '#f9fafb',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-light)',
                  fontSize: 13
                }}>
                  <span className={`badge badge-rank badge-rank-${sel.rank}`}>
                    {rankLabels[sel.rank - 1]}
                  </span>
                  <span>Slot {slot.slot_order} -- {slot.date} {formatTime(slot.start_time, slot.duration_minutes)}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // -- MAIN SELECTION VIEW --
  return (
    <div className="page" style={{ paddingTop: 32 }}>
      <div className="container" style={{ maxWidth: 760 }}>

        {/* Step indicator */}
        <div className="steps">
          <div className="step done">
            <div className="step-number">&#10003;</div>
            <span>Register</span>
          </div>
          <div className="step-line done" />
          <div className="step active">
            <div className="step-number">2</div>
            <span>Select Slots</span>
          </div>
        </div>

        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4, letterSpacing: '-0.025em' }}>
            Select Preferred Slots
          </h1>
          {roadshowName && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 2 }}>{roadshowName}</p>
          )}
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
            {alreadySubmitted
              ? 'Your preferences have been submitted. Below is a read-only view of your selections.'
              : 'Click on up to 3 slots to rank them in order of preference. Your first click becomes your 1st choice.'}
          </p>
        </div>

        {/* Assignment banner */}
        {myAssignment && (
          <div className="success-box" style={{ alignItems: 'center', marginBottom: 20 }}>
            <span style={{ fontSize: 18, lineHeight: 1 }}>&#10003;</span>
            <div>
              <strong>You have been assigned a slot.</strong>{' '}
              Check your email for full details on your scheduled meeting time.
            </div>
          </div>
        )}

        {/* Info box */}
        {!alreadySubmitted && (
          <div className="info-box" style={{ marginBottom: 20 }}>
            <span className="info-box-icon">i</span>
            <div>
              <strong style={{ display: 'block', marginBottom: 2 }}>How slot selection works</strong>
              Click a slot to select it as your next preference. Click again to remove it.
              Rankings update automatically. The organizer will review all preferences and assign your final time.
            </div>
          </div>
        )}

        {/* Selection counter - sticky on mobile */}
        {!alreadySubmitted && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: 20,
            position: 'sticky',
            top: 62,
            zIndex: 10,
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>
                {selected.length} of 3 choices used
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    style={{
                      width: 10, height: 10, borderRadius: '50%',
                      background: i < selected.length ? rankColors[i] : 'var(--border-light)',
                      transition: 'background 0.2s'
                    }}
                  />
                ))}
              </div>
            </div>
            {remaining > 0 && (
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {remaining} remaining
              </span>
            )}
            {remaining === 0 && (
              <span style={{ fontSize: 13, color: 'var(--success)', fontWeight: 500 }}>
                All choices made
              </span>
            )}
          </div>
        )}

        {/* Already submitted read-only banner */}
        {alreadySubmitted && !myAssignment && (
          <div className="warning-box" style={{ marginBottom: 20 }}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>&#9432;</span>
            <div>
              Your preferences are locked. Contact the organizer if you need to make changes.
            </div>
          </div>
        )}

        {/* Slots grouped by date */}
        {dates.map(date => {
          const dateFormatted = new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
          })
          return (
            <div key={date} style={{ marginBottom: 28 }}>
              <h3 style={{
                fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)',
                marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em',
                paddingBottom: 8, borderBottom: '1px solid var(--border-light)'
              }}>
                {dateFormatted}
              </h3>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
                {slots.filter(s => s.date === date).map(slot => {
                  const rank = getSlotRank(slot.id)
                  const isSelected = rank !== null
                  const isFull = !isSelected && selected.length >= 3 && !alreadySubmitted
                  return (
                    <div
                      key={slot.id}
                      className={`slot-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => toggleSlot(slot.id)}
                      style={{
                        cursor: alreadySubmitted ? 'default' : isFull ? 'not-allowed' : 'pointer',
                        opacity: isFull ? 0.5 : 1,
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      {/* Rank badge - top right */}
                      {rank && (
                        <div style={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          background: rankColors[rank - 1],
                          color: 'white',
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderBottomLeftRadius: 'var(--radius-sm)'
                        }}>
                          {rankLabels[rank - 1]} choice
                        </div>
                      )}

                      {/* Slot info */}
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>
                          Slot {slot.slot_order}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {formatTime(slot.start_time, slot.duration_minutes)} UKT
                        </div>
                      </div>

                      {/* Popularity */}
                      <div style={{ marginTop: 8 }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 12,
                          color: 'var(--text-muted)',
                          marginBottom: 4
                        }}>
                          <span>
                            {slot.requestCount} requested
                          </span>
                          {slot.assignedCount > 0 && (
                            <span style={{ color: 'var(--success)', fontWeight: 500 }}>
                              {slot.assignedCount} confirmed
                            </span>
                          )}
                        </div>
                        <div className="popularity-bar">
                          <div
                            className="popularity-fill"
                            style={{
                              width: `${(slot.requestCount / maxRequests) * 100}%`,
                              background: slot.requestCount > maxRequests * 0.7 ? 'var(--warning)' : 'var(--accent)'
                            }}
                          />
                        </div>
                      </div>

                      {/* Selection hint */}
                      {!alreadySubmitted && !isSelected && !isFull && (
                        <div style={{
                          marginTop: 10,
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          textAlign: 'center'
                        }}>
                          Click to select as {rankLabels[selected.length]} choice
                        </div>
                      )}
                      {isSelected && !alreadySubmitted && (
                        <div style={{
                          marginTop: 10,
                          fontSize: 11,
                          color: 'var(--accent)',
                          textAlign: 'center',
                          fontWeight: 500
                        }}>
                          Click to remove
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}

        {/* Submit section */}
        {!alreadySubmitted && (
          <div style={{
            marginTop: 32,
            padding: '20px 24px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>
                {selected.length === 0
                  ? 'Select at least 1 slot to continue'
                  : `${selected.length} slot${selected.length !== 1 ? 's' : ''} selected`
                }
              </div>
              {selected.length > 0 && (
                <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                  {[...selected].sort((a: { slotId: number; rank: number }, b: { slotId: number; rank: number }) => a.rank - b.rank).map((sel: { slotId: number; rank: number }) => {
                    const slot = slots.find((s: SlotWithStats) => s.id === sel.slotId)
                    return (
                      <span key={sel.rank} className={`badge badge-rank badge-rank-${sel.rank}`}>
                        {rankLabels[sel.rank - 1]}: Slot {slot?.slot_order}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
            <button
              className="btn btn-accent btn-lg"
              onClick={handleSubmit}
              disabled={selected.length === 0 || submitting}
              style={{ minWidth: 180 }}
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
                `Submit ${selected.length} Preference${selected.length !== 1 ? 's' : ''}`
              )}
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
