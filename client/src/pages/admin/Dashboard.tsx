import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'

interface RoadshowSummary {
  id: number
  name: string
  description: string | null
  created_at: string
  investor_count: number
  new_count: number
  start_date: string | null
  end_date: string | null
}

export default function Dashboard() {
  const [roadshows, setRoadshows] = useState<RoadshowSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState<RoadshowSummary | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) { navigate('/admin', { replace: true }); return }
    api.get('/admin/roadshows').then(setRoadshows).finally(() => setLoading(false))
  }, [isAuthenticated, navigate])

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/admin/roadshows/${deleteTarget.id}`)
      setRoadshows(rs => rs.filter(r => r.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (err: any) {
      alert(err.message || 'Failed to delete roadshow.')
    } finally {
      setDeleting(false)
    }
  }

  const formatDateRange = (r: RoadshowSummary) => {
    if (!r.start_date) return 'No dates scheduled'
    if (!r.end_date || r.end_date === r.start_date) return r.start_date
    return `${r.start_date} - ${r.end_date}`
  }

  return (
    <div className="page">
      {/* Nav */}
      <nav className="nav">
        <span className="nav-brand">Roadshow Scheduler</span>
        <div className="nav-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => { logout(); navigate('/admin') }}
            title="Sign out"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 14H3a1 1 0 01-1-1V3a1 1 0 011-1h3M11 11l3-3-3-3M14 8H6" />
            </svg>
            Sign out
          </button>
        </div>
      </nav>

      <div className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
        {/* Page header */}
        <div className="page-header">
          <div>
            <h1>Your Roadshows</h1>
            <p className="page-subtitle">Create and manage investor roadshows, track sign-ups, and assign meeting slots.</p>
          </div>
          <Link to="/admin/roadshow/new" className="btn btn-primary">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
            New Roadshow
          </Link>
        </div>

        {/* Content */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading roadshows...</div>
          </div>
        ) : roadshows.length === 0 ? (
          /* Empty state */
          <div className="card" style={{ textAlign: 'center', padding: '64px 32px' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: 'var(--accent-light)', color: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px', fontSize: 32
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
              </svg>
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>
              No roadshows yet
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24, maxWidth: 380, margin: '0 auto 24px' }}>
              Get started by creating your first roadshow. You will be able to set up meeting
              slots, invite investors, and manage assignments.
            </p>
            <Link to="/admin/roadshow/new" className="btn btn-primary btn-lg">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
              Create Your First Roadshow
            </Link>
          </div>
        ) : (
          /* Roadshow grid */
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' }}>
            {roadshows.map(r => (
              <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
                {/* New signups badge */}
                {r.new_count > 0 && (
                  <span className="badge badge-new" style={{
                    position: 'absolute', top: 16, right: 16,
                    display: 'flex', alignItems: 'center', gap: 4, padding: '3px 10px'
                  }}>
                    {r.new_count} new
                  </span>
                )}

                {/* Card body */}
                <div style={{ flex: 1, marginBottom: 16 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4, paddingRight: r.new_count > 0 ? 60 : 0 }}>
                    {r.name}
                  </h3>
                  {r.description && (
                    <p style={{
                      fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12,
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}>
                      {r.description}
                    </p>
                  )}

                  {/* Meta info */}
                  <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)', marginTop: 12 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="3" width="12" height="11" rx="1.5" />
                        <path d="M11 1.5v3M5 1.5v3M2 7h12" />
                      </svg>
                      {formatDateRange(r)}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="8" cy="5" r="3" />
                        <path d="M2.5 14c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
                      </svg>
                      {r.investor_count} investor{r.investor_count !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Card actions */}
                <div style={{
                  display: 'flex', gap: 8, alignItems: 'center',
                  paddingTop: 16, borderTop: '1px solid var(--border-light)'
                }}>
                  <Link to={`/admin/roadshow/${r.id}`} className="btn btn-outline btn-sm">
                    Manage
                  </Link>
                  <Link to={`/admin/roadshow/${r.id}/assign`} className="btn btn-accent btn-sm">
                    Assign Slots
                  </Link>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}
                    onClick={() => setDeleteTarget(r)}
                    title="Delete roadshow"
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 4h12M5.33 4V2.67a1.33 1.33 0 011.34-1.34h2.66a1.33 1.33 0 011.34 1.34V4M13 4v9.33a1.33 1.33 0 01-1.33 1.34H4.33A1.33 1.33 0 013 13.33V4" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%',
                background: 'var(--danger-light)', color: 'var(--danger)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px', fontSize: 22
              }}>
                <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 4h12M5.33 4V2.67a1.33 1.33 0 011.34-1.34h2.66a1.33 1.33 0 011.34 1.34V4M13 4v9.33a1.33 1.33 0 01-1.33 1.34H4.33A1.33 1.33 0 013 13.33V4" />
                </svg>
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Delete Roadshow</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This will
                permanently remove all slots, investor sign-ups, and assignments. This action cannot be undone.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button
                className="btn btn-outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
