import React, { useState, useEffect, createContext, useContext } from 'react'
import Dashboard from './components/Dashboard'
import Campaigns from './components/Campaigns'
import Experiments from './components/Experiments'
import Analytics from './components/Analytics'
import Settings from './components/Settings'
import CreativeStudio from './components/CreativeStudio'
import { getCampaigns, getTimeseries } from './services/api'
import './index.css'

// ── Toast Context ─────────────────────────────────────────────────────────────
export const ToastContext = createContext(null)
export function useToast() { return useContext(ToastContext) }

function ToastContainer({ toasts }) {
  return (
    <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 10, pointerEvents: 'none' }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          padding: '12px 20px',
          borderRadius: 'var(--radius-md)',
          background: t.type === 'error' ? 'var(--danger-bg)' : t.type === 'warning' ? 'var(--warning-bg)' : 'var(--success-bg)',
          border: `1px solid ${t.type === 'error' ? 'rgba(239,68,68,0.3)' : t.type === 'warning' ? 'rgba(245,158,11,0.3)' : 'rgba(16,185,129,0.3)'}`,
          color: t.type === 'error' ? 'var(--danger)' : t.type === 'warning' ? 'var(--warning)' : 'var(--success)',
          fontSize: '0.875rem', fontWeight: 600,
          boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
          animation: 'fadeIn 0.25s ease both',
          backdropFilter: 'blur(8px)',
          minWidth: 260,
        }}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

// ── Nav Items ─────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: 'dashboard',  icon: '🏠', label: 'Command Center' },
  { id: 'campaigns',  icon: '📢', label: 'Campaigns' },
  { id: 'studio',     icon: '✨', label: 'Creative Studio' },
  { id: 'experiments',icon: '🧪', label: 'Experiments' },
  { id: 'analytics',  icon: '📊', label: 'Analytics' },
  { id: 'settings',   icon: '⚙️', label: 'Settings' },
]

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('dashboard')
  const [campaigns, setCampaigns] = useState([])
  const [timeseriesData, setTimeseriesData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [backendOnline, setBackendOnline] = useState(null)
  const [toasts, setToasts] = useState([])

  const addToast = (msg, type = 'success') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, msg, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => {
    loadCampaigns()
    const interval = setInterval(loadCampaigns, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadCampaigns = async () => {
    try {
      const data = await getCampaigns()
      setCampaigns(data)
      setBackendOnline(true)

      // Load timeseries for first active campaign
      const activeCampaign = data.find(c => c.status === 'active')
      if (activeCampaign) {
        try {
          const ts = await getTimeseries(activeCampaign.id, 7)
          setTimeseriesData(ts)
        } catch {}
      }
    } catch {
      setBackendOnline(false)
    } finally {
      setLoading(false)
    }
  }

  const renderView = () => {
    switch (view) {
      case 'dashboard':   return <Dashboard campaigns={campaigns} timeseriesData={timeseriesData} onNavigate={setView} />
      case 'campaigns':   return <Campaigns campaigns={campaigns} onRefresh={loadCampaigns} />
      case 'studio':      return <CreativeStudio campaigns={campaigns} />
      case 'experiments': return <Experiments campaigns={campaigns} />
      case 'analytics':   return <Analytics campaigns={campaigns} />
      case 'settings':    return <Settings />
      default:            return <Dashboard campaigns={campaigns} timeseriesData={timeseriesData} onNavigate={setView} />
    }
  }

  return (
    <ToastContext.Provider value={addToast}>
      <ToastContainer toasts={toasts} />
      <div className="app-shell">
        {/* Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-logo">
            <div className="sidebar-logo-text">
              <div className="logo-icon">🤖</div>
              <div>
                <div style={{ fontSize: '0.9rem' }}>Marketing AI</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 400 }}>Autonomous Agent</div>
              </div>
            </div>
          </div>

          <nav className="sidebar-nav">
            <div className="nav-section-label">Navigation</div>
            {NAV_ITEMS.map(item => (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? 'active' : ''}`}
                onClick={() => setView(item.id)}
                id={`nav-${item.id}`}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
                {item.id === 'studio' && (
                  <span style={{ marginLeft: 'auto', fontSize: '0.55rem', background: 'rgba(139,92,246,0.2)', color: 'var(--purple)', padding: '1px 6px', borderRadius: 10, fontWeight: 700, letterSpacing: '0.06em' }}>NEW</span>
                )}
              </button>
            ))}

            <div className="nav-section-label" style={{ marginTop: 16 }}>Status</div>
            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Backend</span>
                <span className="badge" style={{ background: backendOnline ? 'var(--success-bg)' : 'var(--danger-bg)', color: backendOnline ? 'var(--success)' : 'var(--danger)' }}>
                  {backendOnline === null ? '...' : backendOnline ? '✓ Online' : '✗ Offline'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Campaigns</span>
                <span style={{ color: 'var(--text-secondary)' }}>{campaigns.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Active</span>
                <span style={{ color: 'var(--success)' }}>
                  {campaigns.filter(c => c.status === 'active').length}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Total Ads</span>
                <span style={{ color: 'var(--blue-400)' }}>
                  {campaigns.reduce((s, c) => s + (c.ad_sets?.reduce((ss, as) => ss + (as.ads?.length || 0), 0) || 0), 0)}
                </span>
              </div>
            </div>
          </nav>

          <div className="sidebar-footer">
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.6 }}>
              <div style={{ color: 'var(--blue-400)', fontWeight: 600, marginBottom: 4 }}>🔬 Simulation Mode</div>
              No real credentials needed.<br />
              Add API keys in Settings to go live.
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          {!backendOnline && !loading && (
            <div style={{
              margin: '20px',
              padding: '16px 20px',
              background: 'var(--danger-bg)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.875rem',
              color: 'var(--danger)',
              display: 'flex',
              gap: 10,
              alignItems: 'center',
            }}>
              <span>⚠️</span>
              <div>
                <strong>Backend is offline.</strong> Start the FastAPI server with:{' '}
                <code style={{ background: 'rgba(239,68,68,0.1)', padding: '2px 6px', borderRadius: 4 }}>
                  cd backend &amp;&amp; uvicorn main:app --reload
                </code>
              </div>
            </div>
          )}
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: '2rem' }}>🤖</div>
              <span className="spinner" style={{ width: 32, height: 32 }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Connecting to agent...</p>
            </div>
          ) : (
            renderView()
          )}
        </main>
      </div>
    </ToastContext.Provider>
  )
}
