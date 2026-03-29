import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'

interface Slot {
  id: number; date: string; start_time: string; duration_minutes: number; slot_order: number
}

interface InvestorFull {
  id: number; token: string; institution_name: string; email: string; num_attendees: number
  signed_up_at: string; seen_by_admin: number
  attendees: { id: number; name: string; email: string | null }[]
  preferences: { slot_id: number; rank: number; date: string; start_time: string; slot_order: number; duration_minutes: number }[]
  assignment: { slot_id: number; date: string; start_time: string; slot_order: number; duration_minutes: number } | null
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

export default function RoadshowManage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [roadshow, setRoadshow] = useState<any>(null)
  const [slots, setSlots] = useState<Slot[]>([])
  const [investors, setInvestors] = useState<InvestorFull[]>([])
  const [tab, setTab] = useState<'schedule' | 'investors' | 'links'>('investors')
  const [linkCount, setLinkCount] = useState(1)
  const [generatedLinks, setGeneratedLinks] = useState<{ token: string; url: string }[]>([])
  const [copied, setCopied] = useState<string | null>(null)
  const [newCount, setNewCount] = useState(0)
  const [loadingData, setLoadingData] = useState(true)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (!isAuthenticated) { navigate('/admin', { replace: true }); return }
    loadData()
  }, [id, isAuthenticated])

  // Poll for new signups every 30s
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const { count } = await api.get(`/admin/roadshows/${id}/new-signups-count`)
        setNewCount(count)
      } catch {}
    }, 30000)
    return () => clearInterval(interval)
  }, [id])

  const loadData = async () => {
    setLoadingData(true)
    try {
      const [rs, inv] = await Promise.all([
        api.get(`/admin/roadshows/${id}`),
        api.get(`/admin/roadshows/${id}/investors`)
      ])
      setRoadshow(rs)
      setSlots(rs.slots || [])
      setInvestors(inv)
      setNewCount(inv.filter((i: InvestorFull) => !i.seen_by_admin).length)

      // Mark as seen
      const unseen = inv.filter((i: InvestorFull) => !i.seen_by_admin).map((i: InvestorFull) => i.id)
      if (unseen.length > 0) {
        await api.post('/admin/investors/mark-seen', { investorIds: unseen })
      }
    } finally {
      setLoadingData(false)
    }
  }

  const generateLinks = async () => {
    setGenerating(true)
    try {
      const links = await api.post(`/admin/roadshows/${id}/investors/bulk`, { count: linkCount })
      setGeneratedLinks(prev => [...links, ...prev])
    } catch (err: any) {
      alert(err.message || 'Failed to generate links.')
    } finally {
      setGenerating(false)
    }
  }

  const copyLink = useCallback((url: string) => {
    navigator.clipboard.writeText(window.location.origin + url)
    setCopied(url)
    setTimeout(() => setCopied(null), 2000)
  }, [])

  const copyAllLinks = useCallback(() => {
    const all = generatedLinks.map(l => window.location.origin + l.url).join('\n')
    navigator.clipboard.writeText(all)
    setCopied('__all__')
    setTimeout(() => setCopied(null), 2000)
  }, [generatedLinks])

  const exportExcel = async () => {
    const blob = await api.getBlob(`/admin/roadshows/${id}/export`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${roadshow?.name || 'roadshow'}-schedule.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  // --- Tab info text ---
  const tabInfo: Record<string, string> = {
    schedule: 'View the meeting schedule grid. Each slot shows the assigned investors and their attendees.',
    investors: 'See all investors who have signed up, their attendees, slot preferences, and current assignment status.',
    links: 'Generate unique sign-up links to send to investors. Each link allows one investor to register.'
  }

  if (loadingData) {
    return (
      <div className="page">
        <nav className="nav">
          <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
        </nav>
        <div className="container" style={{ paddingTop: 60, textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading roadshow...</p>
        </div>
      </div>
    )
  }

  if (!roadshow) {
    return (
      <div className="page">
        <nav className="nav">
          <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
        </nav>
        <div className="container" style={{ paddingTop: 60, textAlign: 'center' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Roadshow not found.</p>
          <Link to="/admin/dashboard" className="btn btn-outline" style={{ marginTop: 16 }}>Back to Dashboard</Link>
        </div>
      </div>
    )
  }

  const assignedCount = investors.filter(i => i.assignment).length

  return (
    <div className="page">
      {/* Nav */}
      <nav className="nav">
        <Link to="/admin/dashboard" className="nav-brand">Roadshow Scheduler</Link>
        <div className="nav-actions">
          <Link to={`/admin/roadshow/${id}/assign`} className="btn btn-accent btn-sm">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="1" width="6" height="6" rx="1" /><rect x="9" y="1" width="6" height="6" rx="1" />
              <rect x="1" y="9" width="6" height="6" rx="1" /><rect x="9" y="9" width="6" height="6" rx="1" />
            </svg>
            Assign Slots
          </Link>
          <button className="btn btn-outline btn-sm" onClick={exportExcel}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2v8M4 7l4 4 4-4M2 12v2h12v-2" />
            </svg>
            Export Excel
          </button>
        </div>
      </nav>

      <div className="container" style={{ paddingTop: 20, paddingBottom: 48 }}>
        {/* Breadcrumb */}
        <div className="breadcrumb">
          <Link to="/admin/dashboard">Dashboard</Link>
          <span className="breadcrumb-sep">/</span>
          <span>{roadshow.name}</span>
        </div>

        {/* Page header */}
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.025em', marginBottom: 4 }}>
            {roadshow.name}
          </h1>
          {roadshow.description && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{roadshow.description}</p>
          )}
        </div>

        {/* Summary stats */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
          <div style={{
            padding: '10px 16px', background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8
          }}>
            <span style={{ color: 'var(--text-secondary)' }}>Slots:</span>
            <strong>{slots.length}</strong>
          </div>
          <div style={{
            padding: '10px 16px', background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8
          }}>
            <span style={{ color: 'var(--text-secondary)' }}>Investors:</span>
            <strong>{investors.length}</strong>
            {newCount > 0 && <span className="badge badge-new" style={{ fontSize: 11 }}>{newCount} new</span>}
          </div>
          <div style={{
            padding: '10px 16px', background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8
          }}>
            <span style={{ color: 'var(--text-secondary)' }}>Assigned:</span>
            <strong>{assignedCount}/{investors.length}</strong>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button className={`tab ${tab === 'schedule' ? 'active' : ''}`} onClick={() => setTab('schedule')}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="12" height="11" rx="1.5" /><path d="M2 7h12" />
              </svg>
              Schedule
            </span>
          </button>
          <button className={`tab ${tab === 'investors' ? 'active' : ''}`} onClick={() => setTab('investors')}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="5" r="3" /><path d="M2.5 14c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
              </svg>
              Investors ({investors.length})
              {newCount > 0 && <span className="badge badge-new" style={{ marginLeft: 4, fontSize: 10 }}>{newCount}</span>}
            </span>
          </button>
          <button className={`tab ${tab === 'links' ? 'active' : ''}`} onClick={() => setTab('links')}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6.5 9.5l3-3M5.5 7L3.7 8.8a2.5 2.5 0 003.5 3.5L9 10.5M10.5 9l1.8-1.8a2.5 2.5 0 00-3.5-3.5L7 5.5" />
              </svg>
              Links
            </span>
          </button>
        </div>

        {/* Tab info box */}
        <div className="info-box">
          <span className="info-box-icon">i</span>
          <span>{tabInfo[tab]}</span>
        </div>

        {/* ===================== SCHEDULE TAB ===================== */}
        {tab === 'schedule' && (
          <div>
            {slots.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: 'var(--accent-light)', color: 'var(--accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>No slots configured</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
                  This roadshow does not have any meeting slots yet. You can add them when creating or editing the roadshow.
                </p>
              </div>
            ) : (() => {
              // Build schedule table: Slot | Start time UKT | Label | Investor 1 | Investor 2 ...
              const assignedBySlot: Record<number, { institution_name: string; attendees: { name: string }[] }[]> = {}
              let maxInvestors = 0
              let maxAttendees = 0

              for (const s of slots) {
                const slotInvestors = investors
                  .filter(inv => inv.assignment?.slot_id === s.id)
                  .map(inv => ({ institution_name: inv.institution_name, attendees: inv.attendees.map(a => ({ name: a.name })) }))
                assignedBySlot[s.id] = slotInvestors
                if (slotInvestors.length > maxInvestors) maxInvestors = slotInvestors.length
                for (const inv of slotInvestors) {
                  if (inv.attendees.length > maxAttendees) maxAttendees = inv.attendees.length
                }
              }

              const rowsPerSlot = 1 + maxAttendees

              return (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid var(--border)', background: '#fafafa' }}>
                          <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600, whiteSpace: 'nowrap', width: 60 }}>Slot</th>
                          <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600, whiteSpace: 'nowrap', width: 130 }}>Start time UKT</th>
                          <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600, width: 100 }}></th>
                          {Array.from({ length: Math.max(maxInvestors, 1) }, (_, i) => (
                            <th key={i} style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600, minWidth: 150 }}>
                              Investor {i + 1}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map(s => {
                          const slotInvestors = assignedBySlot[s.id] || []
                          return Array.from({ length: rowsPerSlot }, (_, rowIdx) => (
                            <tr key={`${s.id}-${rowIdx}`} style={{
                              borderBottom: rowIdx === rowsPerSlot - 1 ? '1px solid var(--border)' : 'none',
                              background: rowIdx === 0 ? '#fafbfc' : 'var(--surface)'
                            }}>
                              <td style={{
                                padding: '5px 14px', fontWeight: rowIdx === 0 ? 600 : 400,
                                verticalAlign: 'top', color: rowIdx === 0 ? 'var(--text)' : 'var(--text-muted)'
                              }}>
                                {rowIdx === 0 ? s.slot_order : ''}
                              </td>
                              <td style={{
                                padding: '5px 14px', whiteSpace: 'nowrap',
                                verticalAlign: 'top', fontWeight: rowIdx === 0 ? 500 : 400,
                                color: rowIdx === 0 ? 'var(--text)' : 'transparent'
                              }}>
                                {rowIdx === 0 ? formatTime(s.start_time, s.duration_minutes) : ''}
                              </td>
                              <td style={{
                                padding: '5px 14px', color: 'var(--text-secondary)',
                                fontWeight: 500, whiteSpace: 'nowrap', fontSize: 12,
                                verticalAlign: 'top'
                              }}>
                                {rowIdx === 0 ? 'Investor' : `Attendee ${rowIdx}`}
                              </td>
                              {Array.from({ length: Math.max(maxInvestors, 1) }, (_, invIdx) => {
                                const inv = slotInvestors[invIdx]
                                let value = ''
                                if (inv) {
                                  if (rowIdx === 0) value = inv.institution_name
                                  else if (inv.attendees[rowIdx - 1]) value = inv.attendees[rowIdx - 1].name
                                }
                                return (
                                  <td key={invIdx} style={{
                                    padding: '5px 14px',
                                    fontWeight: rowIdx === 0 ? 600 : 400,
                                    color: value ? (rowIdx === 0 ? 'var(--text)' : 'var(--text-secondary)') : 'var(--text-muted)',
                                    verticalAlign: 'top'
                                  }}>
                                    {value || (rowIdx === 0 && invIdx === 0 && slotInvestors.length === 0 ? (
                                      <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontStyle: 'italic' }}>Unassigned</span>
                                    ) : '')}
                                  </td>
                                )
                              })}
                            </tr>
                          ))
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {/* ===================== INVESTORS TAB ===================== */}
        {tab === 'investors' && (
          <div>
            {investors.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: 'var(--accent-light)', color: 'var(--accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                  </svg>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>No investors yet</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20, maxWidth: 340, margin: '0 auto 20px' }}>
                  No investors have signed up yet. Generate sign-up links and share them to get started.
                </p>
                <button className="btn btn-primary btn-sm" onClick={() => setTab('links')}>
                  Go to Links Tab
                </button>
              </div>
            ) : (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid var(--border)', background: '#fafafa' }}>
                        <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>Institution</th>
                        <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>Contact</th>
                        <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>Attendees</th>
                        <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>Preferences</th>
                        <th style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {investors.map(inv => (
                        <tr key={inv.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                          {/* Institution */}
                          <td style={{ padding: '12px 14px', fontWeight: 600, verticalAlign: 'top' }}>
                            {inv.institution_name}
                          </td>
                          {/* Contact */}
                          <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', verticalAlign: 'top', fontSize: 13 }}>
                            {inv.email}
                          </td>
                          {/* Attendees */}
                          <td style={{ padding: '12px 14px', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                              <span style={{
                                width: 20, height: 20, borderRadius: '50%',
                                background: 'var(--accent-light)', color: 'var(--accent)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 11, fontWeight: 700, flexShrink: 0
                              }}>
                                {inv.num_attendees}
                              </span>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>attendee{inv.num_attendees !== 1 ? 's' : ''}</span>
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                              {inv.attendees.map(a => a.name).join(', ')}
                            </div>
                          </td>
                          {/* Preferences */}
                          <td style={{ padding: '12px 14px', verticalAlign: 'top' }}>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {inv.preferences.length === 0 ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12, fontStyle: 'italic' }}>No preferences</span>
                              ) : (
                                inv.preferences.map(p => (
                                  <span
                                    key={p.rank}
                                    className={`badge badge-rank badge-rank-${Math.min(p.rank, 3)}`}
                                    title={`Slot ${p.slot_order}: ${p.date} ${formatTime(p.start_time, p.duration_minutes)}`}
                                  >
                                    #{p.rank}: Slot {p.slot_order}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          {/* Assignment status */}
                          <td style={{ padding: '12px 14px', verticalAlign: 'top' }}>
                            {inv.assignment ? (
                              <span className="badge badge-assigned">
                                Slot {inv.assignment.slot_order} -- {formatTime(inv.assignment.start_time, inv.assignment.duration_minutes)}
                              </span>
                            ) : (
                              <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4,
                                color: 'var(--warning)', fontSize: 13, fontWeight: 500
                              }}>
                                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                                  <circle cx="8" cy="8" r="4" />
                                </svg>
                                Unassigned
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================== LINKS TAB ===================== */}
        {tab === 'links' && (
          <div>
            {/* Generate links card */}
            <div className="card" style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Generate Investor Links</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
                Each link is unique and allows one investor to sign up. You can generate multiple links at once.
              </p>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div>
                  <label className="label" htmlFor="link-count">Number of links</label>
                  <input
                    id="link-count"
                    type="number"
                    className="input"
                    style={{ width: 100 }}
                    min={1}
                    max={50}
                    value={linkCount}
                    onChange={e => setLinkCount(Math.max(1, Math.min(50, Number(e.target.value))))}
                  />
                </div>
                <button className="btn btn-primary" onClick={generateLinks} disabled={generating}>
                  {generating ? 'Generating...' : 'Generate'}
                </button>
              </div>
            </div>

            {/* Generated links */}
            {generatedLinks.length > 0 && (
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600 }}>
                    Generated Links ({generatedLinks.length})
                  </h3>
                  <button className="btn btn-outline btn-sm" onClick={copyAllLinks}>
                    {copied === '__all__' ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 8.5l3.5 3.5L13 4" />
                        </svg>
                        Copied All
                      </span>
                    ) : 'Copy All'}
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {generatedLinks.map((link, idx) => (
                    <div key={link.token} style={{
                      display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0',
                      borderBottom: idx < generatedLinks.length - 1 ? '1px solid var(--border-light)' : 'none'
                    }}>
                      <span style={{
                        width: 22, height: 22, borderRadius: '50%',
                        background: '#f3f4f6', color: 'var(--text-muted)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 11, fontWeight: 600, flexShrink: 0
                      }}>
                        {idx + 1}
                      </span>
                      <code style={{
                        flex: 1, fontSize: 12, color: 'var(--text-secondary)',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                      }}>
                        {window.location.origin}{link.url}
                      </code>
                      <button className="btn btn-outline btn-sm" style={{ flexShrink: 0 }} onClick={() => copyLink(link.url)}>
                        {copied === link.url ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M3 8.5l3.5 3.5L13 4" />
                            </svg>
                            Copied
                          </span>
                        ) : 'Copy'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty state for links */}
            {generatedLinks.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                No links generated in this session. Use the form above to create new links.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
