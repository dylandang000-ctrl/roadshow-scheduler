import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'

interface Slot {
  id: number; date: string; start_time: string; duration_minutes: number; slot_order: number
}

interface InvestorFull {
  id: number; institution_name: string
  attendees: { name: string }[]
  preferences: { slot_id: number; rank: number; slot_order: number }[]
  assignment: { slot_id: number; slot_order: number } | null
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

export default function SlotAssignment() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [slots, setSlots] = useState<Slot[]>([])
  const [investors, setInvestors] = useState<InvestorFull[]>([])
  const [roadshow, setRoadshow] = useState<any>(null)
  const [dragId, setDragId] = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) { navigate('/admin', { replace: true }); return }
    loadData()
  }, [id, isAuthenticated])

  const loadData = async () => {
    try {
      const [rs, inv] = await Promise.all([
        api.get(`/admin/roadshows/${id}`),
        api.get(`/admin/roadshows/${id}/investors`)
      ])
      setRoadshow(rs)
      setSlots(rs.slots || [])
      setInvestors(inv)
    } finally {
      setLoading(false)
    }
  }

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const assign = async (investorId: number, slotId: number) => {
    await api.put('/admin/assignments', { investorId, slotId })
    const inv = investors.find(i => i.id === investorId)
    const slot = slots.find(s => s.id === slotId)
    await loadData()
    showToast(`Assigned ${inv?.institution_name} to Slot ${slot?.slot_order}`)
  }

  const unassign = async (investorId: number) => {
    const inv = investors.find(i => i.id === investorId)
    await api.delete(`/admin/assignments/${investorId}`)
    await loadData()
    showToast(`Removed ${inv?.institution_name} from slot`)
  }

  const handleDragStart = (investorId: number) => setDragId(investorId)
  const handleDragEnd = () => { setDragId(null); setDropTarget(null) }
  const handleDragOver = (e: React.DragEvent, slotId: number) => { e.preventDefault(); setDropTarget(slotId) }
  const handleDragLeave = () => setDropTarget(null)
  const handleDrop = (slotId: number) => {
    if (dragId !== null) assign(dragId, slotId)
    setDragId(null)
    setDropTarget(null)
  }

  const unassigned = investors.filter(i => !i.assignment)
  const assigned = investors.filter(i => i.assignment)
  const allAssigned = investors.length > 0 && unassigned.length === 0

  const getSlotInvestors = (slotId: number) => assigned.filter(i => i.assignment?.slot_id === slotId)

  const getPrefRank = (investor: InvestorFull, slotId: number) => {
    const p = investor.preferences.find(p => p.slot_id === slotId)
    return p?.rank || null
  }

  const rankLabel = (r: number) => r === 1 ? '1st choice' : r === 2 ? '2nd choice' : '3rd choice'

  const dates = [...new Set(slots.map(s => s.date))]

  if (loading) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Loading assignment data...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  if (!roadshow) {
    return (
      <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Roadshow not found</p>
          <Link to="/admin/dashboard" className="btn btn-outline">Back to Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      {/* Nav */}
      <nav className="nav">
        <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
        <div className="nav-actions">
          <Link to={`/admin/roadshow/${id}`} className="btn btn-outline btn-sm">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
            Back to Manage
          </Link>
        </div>
      </nav>

      <div className="container" style={{ paddingTop: 0 }}>
        {/* Breadcrumb */}
        <div className="breadcrumb">
          <Link to="/admin/dashboard">Dashboard</Link>
          <span className="breadcrumb-sep">/</span>
          <Link to={`/admin/roadshow/${id}`}>{roadshow.name}</Link>
          <span className="breadcrumb-sep">/</span>
          <span style={{ color: 'var(--text)' }}>Assign Slots</span>
        </div>

        {/* Page Header */}
        <div className="page-header">
          <div>
            <h1>Assign Investors to Slots</h1>
            <p className="page-subtitle">
              {investors.length} investor{investors.length !== 1 ? 's' : ''} registered
              {' '}&middot;{' '}
              {assigned.length} assigned, {unassigned.length} remaining
            </p>
          </div>
        </div>

        {/* Info box */}
        <div className="info-box">
          <span className="info-box-icon">i</span>
          <div>
            <strong style={{ display: 'block', marginBottom: 2 }}>How to assign investors</strong>
            Drag investors from the left panel into time slots, or use the dropdown on each investor card.
            Their ranked preferences are shown as colored badges to help you match optimally.
          </div>
        </div>

        {/* All-assigned success state */}
        {allAssigned && (
          <div className="success-box" style={{ alignItems: 'center' }}>
            <span style={{ fontSize: 20, lineHeight: 1 }}>&#10003;</span>
            <div>
              <strong>All investors have been assigned.</strong>{' '}
              Every registered investor has a slot. You can still reassign by removing and re-dragging.
            </div>
          </div>
        )}

        {/* Main grid: left panel + right panel */}
        <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 28, alignItems: 'start' }}>

          {/* ====== LEFT PANEL: Unassigned Investors ====== */}
          <div style={{ position: 'sticky', top: 80 }}>
            <div style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              overflow: 'hidden',
              boxShadow: 'var(--shadow-sm)'
            }}>
              {/* Panel header */}
              <div style={{
                padding: '14px 16px',
                borderBottom: '1px solid var(--border)',
                background: '#fafbfc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span style={{ fontSize: 13, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
                  Unassigned
                </span>
                <span style={{
                  background: unassigned.length === 0 ? 'var(--success)' : 'var(--accent)',
                  color: 'white',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  minWidth: 22,
                  textAlign: 'center'
                }}>
                  {unassigned.length}
                </span>
              </div>

              {/* Investor list */}
              <div style={{ padding: 12, maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
                {unassigned.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: '50%',
                      background: 'var(--success-light)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      margin: '0 auto 10px', fontSize: 20, color: 'var(--success)'
                    }}>
                      &#10003;
                    </div>
                    <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>All assigned</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      Every investor has a slot
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {unassigned.map(inv => (
                      <div
                        key={inv.id}
                        draggable
                        onDragStart={() => handleDragStart(inv.id)}
                        onDragEnd={handleDragEnd}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                          background: dragId === inv.id ? 'var(--accent-light)' : 'var(--surface)',
                          cursor: 'grab',
                          transition: 'all 0.15s',
                          boxShadow: 'var(--shadow-sm)'
                        }}
                      >
                        {/* Institution name */}
                        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2, color: 'var(--text)' }}>
                          {inv.institution_name}
                        </div>

                        {/* Attendees */}
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: -1, marginRight: 4 }}>
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                          </svg>
                          {inv.attendees.length} attendee{inv.attendees.length !== 1 ? 's' : ''}:
                          {' '}{inv.attendees.map(a => a.name).join(', ')}
                        </div>

                        {/* Preference badges */}
                        {inv.preferences.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                            {inv.preferences.sort((a, b) => a.rank - b.rank).map(p => (
                              <span key={p.rank} className={`badge badge-rank badge-rank-${p.rank}`}>
                                #{p.rank} Slot {p.slot_order}
                              </span>
                            ))}
                          </div>
                        )}
                        {inv.preferences.length === 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic', marginBottom: 8 }}>
                            No preferences submitted
                          </div>
                        )}

                        {/* Dropdown assign */}
                        <select
                          className="input"
                          style={{ fontSize: 12, padding: '6px 10px' }}
                          value=""
                          onChange={e => { if (e.target.value) assign(inv.id, Number(e.target.value)) }}
                        >
                          <option value="">Assign to slot...</option>
                          {slots.map(s => {
                            const pref = inv.preferences.find(p => p.slot_id === s.id)
                            return (
                              <option key={s.id} value={s.id}>
                                Slot {s.slot_order} -- {s.date} {formatTime(s.start_time, s.duration_minutes)}
                                {pref ? ` (${rankLabel(pref.rank)})` : ''}
                              </option>
                            )
                          })}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ====== RIGHT PANEL: Slot Grid ====== */}
          <div>
            {dates.map(date => {
              const dateFormatted = new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {
                weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
              })
              return (
                <div key={date} style={{ marginBottom: 28 }}>
                  <h3 style={{
                    fontSize: 13, fontWeight: 600, marginBottom: 12,
                    color: 'var(--text-secondary)', textTransform: 'uppercase',
                    letterSpacing: '0.04em', paddingBottom: 8,
                    borderBottom: '1px solid var(--border-light)'
                  }}>
                    {dateFormatted}
                  </h3>
                  <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
                    {slots.filter(s => s.date === date).map(slot => {
                      const slotInvestors = getSlotInvestors(slot.id)
                      const isTarget = dropTarget === slot.id
                      return (
                        <div
                          key={slot.id}
                          className={`card ${isTarget ? 'drop-target' : ''}`}
                          style={{
                            padding: 0,
                            overflow: 'hidden',
                            borderColor: isTarget ? 'var(--accent)' : undefined,
                            borderStyle: isTarget ? 'dashed' : undefined,
                            borderWidth: isTarget ? 2 : undefined,
                            background: isTarget ? 'var(--accent-light)' : undefined,
                            transition: 'all 0.15s'
                          }}
                          onDragOver={e => handleDragOver(e, slot.id)}
                          onDragLeave={handleDragLeave}
                          onDrop={() => handleDrop(slot.id)}
                        >
                          {/* Slot header */}
                          <div style={{
                            padding: '12px 16px',
                            borderBottom: '1px solid var(--border-light)',
                            background: '#fafbfc',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <span style={{ fontWeight: 700, fontSize: 14 }}>Slot {slot.slot_order}</span>
                              <span style={{ color: 'var(--text-secondary)', fontSize: 13, marginLeft: 10 }}>
                                {formatTime(slot.start_time, slot.duration_minutes)} UKT
                              </span>
                            </div>
                            <span style={{
                              fontSize: 12,
                              color: slotInvestors.length > 0 ? 'var(--success)' : 'var(--text-muted)',
                              fontWeight: 500
                            }}>
                              {slotInvestors.length} assigned
                            </span>
                          </div>

                          {/* Slot body */}
                          <div style={{ padding: 14, minHeight: 60 }}>
                            {slotInvestors.length === 0 ? (
                              <div style={{
                                textAlign: 'center',
                                padding: '12px 0',
                                color: 'var(--text-muted)',
                                fontSize: 13,
                                border: '1px dashed var(--border)',
                                borderRadius: 'var(--radius-sm)',
                                background: '#fafbfc'
                              }}>
                                {isTarget ? (
                                  <span style={{ color: 'var(--accent)', fontWeight: 500 }}>Drop here to assign</span>
                                ) : (
                                  'Drag an investor here'
                                )}
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {slotInvestors.map(inv => {
                                  const prefRank = getPrefRank(inv, slot.id)
                                  return (
                                    <div key={inv.id} style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '8px 10px',
                                      background: '#f9fafb',
                                      borderRadius: 'var(--radius-sm)',
                                      border: '1px solid var(--border-light)'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                        <span style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          {inv.institution_name}
                                        </span>
                                        {prefRank && (
                                          <span className={`badge badge-rank badge-rank-${prefRank}`}>
                                            {rankLabel(prefRank)}
                                          </span>
                                        )}
                                        {!prefRank && (
                                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                            no pref
                                          </span>
                                        )}
                                      </div>
                                      <button
                                        className="btn btn-ghost btn-sm"
                                        style={{ color: 'var(--danger)', padding: '2px 6px', fontSize: 16, lineHeight: 1, flexShrink: 0 }}
                                        onClick={() => unassign(inv.id)}
                                        title={`Remove ${inv.institution_name}`}
                                      >
                                        &times;
                                      </button>
                                    </div>
                                  )
                                })}

                                {/* Drop zone even when there are investors */}
                                {!isTarget && (
                                  <div style={{
                                    textAlign: 'center',
                                    padding: '6px 0',
                                    color: 'var(--text-muted)',
                                    fontSize: 11,
                                    borderTop: '1px dashed var(--border-light)',
                                    marginTop: 2
                                  }}>
                                    + drop another investor
                                  </div>
                                )}
                                {isTarget && (
                                  <div style={{
                                    textAlign: 'center',
                                    padding: '6px 0',
                                    color: 'var(--accent)',
                                    fontSize: 12,
                                    fontWeight: 500,
                                    borderTop: '1px dashed var(--accent)',
                                    marginTop: 2
                                  }}>
                                    Drop here to assign
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {slots.length === 0 && (
              <div className="empty-state">
                <h3>No slots configured</h3>
                <p>Add time slots to this roadshow before assigning investors.</p>
                <Link to={`/admin/roadshow/${id}`} className="btn btn-outline">Go to Manage</Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="toast" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16, lineHeight: 1 }}>&#10003;</span>
          {toast}
        </div>
      )}

      {/* Mobile responsive overrides */}
      <style>{`
        @media (max-width: 900px) {
          .page > .container > div:last-of-type {
            grid-template-columns: 1fr !important;
          }
          .page > .container > div:last-of-type > div:first-child {
            position: static !important;
          }
        }
      `}</style>
    </div>
  )
}
