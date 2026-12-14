import React, { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { getCampaignAds, generateCreatives, pauseAd, activateAd, deleteAd } from '../services/api'

// ── Metric colour helpers ─────────────────────────────────────────────────────
const roasColor  = (v) => v >= 3 ? 'var(--success)' : v >= 1.5 ? 'var(--warning)' : 'var(--danger)'
const ctrColor   = (v) => v >= 0.02 ? 'var(--success)' : v >= 0.01 ? 'var(--warning)' : 'var(--danger)'
const tsColor    = (v) => v >= 0.65 ? 'var(--success)' : v >= 0.4 ? 'var(--blue-400)' : 'var(--text-muted)'

// ── Angle pill ────────────────────────────────────────────────────────────────
const ANGLE_COLORS = {
  curiosity:    { bg: 'rgba(139,92,246,0.15)', color: 'var(--purple)' },
  urgency:      { bg: 'rgba(239,68,68,0.12)', color: 'var(--danger)' },
  social_proof: { bg: 'rgba(16,185,129,0.12)', color: 'var(--success)' },
  rational:     { bg: 'rgba(59,130,246,0.15)', color: 'var(--blue-400)' },
  emotional:    { bg: 'rgba(245,158,11,0.15)', color: 'var(--warning)' },
}
function AnglePill({ angle }) {
  const style = ANGLE_COLORS[angle] || { bg: 'var(--bg-600)', color: 'var(--text-muted)' }
  return (
    <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 10px', borderRadius: 20, background: style.bg, color: style.color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
      {angle?.replace(/_/g, ' ')}
    </span>
  )
}

// ── Ad Card ───────────────────────────────────────────────────────────────────
function AdCard({ ad, onPause, onActivate, onDelete, selected, onSelect }) {
  const isPaused  = ad.status === 'paused'
  const ts        = ad.ts_score || 0
  const isLeader  = ad.roas >= 3 && !isPaused

  return (
    <div
      onClick={() => onSelect(ad.id === selected ? null : ad.id)}
      style={{
        background: selected === ad.id ? 'rgba(59,130,246,0.08)' : 'var(--bg-700)',
        border: `1px solid ${isLeader ? 'rgba(16,185,129,0.35)' : isPaused ? 'rgba(239,68,68,0.2)' : selected === ad.id ? 'var(--blue-500)' : 'var(--border-primary)'}`,
        borderRadius: 'var(--radius-lg)',
        padding: '20px',
        cursor: 'pointer',
        transition: 'all 0.2s',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {isLeader && (
        <div style={{ position: 'absolute', top: 0, right: 0, background: 'var(--success)', color: 'white', fontSize: '0.55rem', fontWeight: 800, padding: '4px 10px 4px 14px', borderBottomLeftRadius: 12, letterSpacing: '0.1em' }}>
          TOP PERFORMER
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {ad.name}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`badge ${isPaused ? 'badge-paused' : 'badge-active'}`}>{ad.status}</span>
            <span className="chip" style={{ fontSize: '0.65rem' }}>{ad.ad_set_name}</span>
          </div>
        </div>
      </div>

      {/* Ad Copy */}
      <div style={{ background: 'var(--bg-600)', borderRadius: 'var(--radius-md)', padding: '14px', marginBottom: 16, borderLeft: '3px solid var(--blue-500)' }}>
        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
          "{ad.headline}"
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 8 }}>
          {ad.body_copy}
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--blue-glow)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 20, padding: '3px 12px', fontSize: '0.72rem', fontWeight: 700, color: 'var(--blue-400)' }}>
          → {ad.cta}
        </div>
      </div>

      {/* Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 14 }}>
        {[
          { label: 'ROAS', value: `${ad.roas.toFixed(1)}x`, color: roasColor(ad.roas) },
          { label: 'CTR',  value: `${(ad.ctr * 100).toFixed(2)}%`, color: ctrColor(ad.ctr) },
          { label: 'CPA',  value: `$${ad.cpa.toFixed(0)}`, color: 'var(--text-secondary)' },
          { label: 'Spend', value: `$${ad.spend.toFixed(0)}`, color: 'var(--text-muted)' },
        ].map(m => (
          <div key={m.label} style={{ textAlign: 'center', background: 'var(--bg-600)', borderRadius: 8, padding: '8px 4px' }}>
            <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 3 }}>{m.label}</div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: m.color }}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Thompson Sampling bar */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Thompson Sampling Score</span>
          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: tsColor(ts) }}>{(ts * 100).toFixed(1)}%</span>
        </div>
        <div className="progress-bar-track">
          <div className="progress-bar-fill" style={{ width: `${ts * 100}%`, background: tsColor(ts) }} />
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {isPaused ? (
          <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); onActivate(ad.id) }}>▶ Activate</button>
        ) : (
          <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); onPause(ad.id) }}>⏸ Pause</button>
        )}
        <button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); onDelete(ad.id) }}
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid rgba(239,68,68,0.2)' }}>
          🗑
        </button>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function CreativeStudio({ campaigns }) {
  const [selectedCampaign, setSelectedCampaign] = useState(campaigns?.[0])
  const [ads, setAds] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [numVariants, setNumVariants] = useState(2)
  const [selectedAd, setSelectedAd] = useState(null)
  const [filter, setFilter] = useState('all')   // all | active | paused
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (selectedCampaign) loadAds()
  }, [selectedCampaign])

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const loadAds = async () => {
    if (!selectedCampaign) return
    setLoading(true)
    try {
      const data = await getCampaignAds(selectedCampaign.id)
      setAds(data)
    } catch {
      showToast('Failed to load ads', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = async () => {
    if (!selectedCampaign) return
    setGenerating(true)
    try {
      const result = await generateCreatives(selectedCampaign.id, numVariants)
      showToast(`✨ ${result.generated} new variants generated!`, 'success')
      await loadAds()
    } catch (err) {
      showToast(err.message || 'Generation failed', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handlePause = async (adId) => {
    try { await pauseAd(adId); await loadAds(); showToast('Ad paused') } catch { showToast('Failed', 'error') }
  }
  const handleActivate = async (adId) => {
    try { await activateAd(adId); await loadAds(); showToast('Ad activated') } catch { showToast('Failed', 'error') }
  }
  const handleDelete = async (adId) => {
    if (!confirm('Delete this ad variant?')) return
    try { await deleteAd(adId); await loadAds(); showToast('Ad deleted'); setSelectedAd(null) } catch { showToast('Failed', 'error') }
  }

  const filteredAds = ads.filter(a => filter === 'all' || a.status === filter)
  const active  = ads.filter(a => a.status === 'active')
  const paused  = ads.filter(a => a.status === 'paused')
  const topRoas = [...ads].sort((a, b) => b.roas - a.roas).slice(0, 5)

  const chartData = topRoas.map(a => ({
    name: a.name.replace(/Variant [A-Z] — /, '').slice(0, 16),
    roas: a.roas,
    ctr: parseFloat((a.ctr * 100).toFixed(2)),
  }))

  return (
    <div className="page fade-in">
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 24, right: 24, zIndex: 9999,
          padding: '12px 20px', borderRadius: 'var(--radius-md)',
          background: toast.type === 'error' ? 'var(--danger-bg)' : 'var(--success-bg)',
          border: `1px solid ${toast.type === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
          color: toast.type === 'error' ? 'var(--danger)' : 'var(--success)',
          fontSize: '0.875rem', fontWeight: 600,
          boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
          animation: 'fadeIn 0.25s ease both',
        }}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">✨ Creative Studio</h1>
          <p className="page-subtitle">AI-generated ad copy · Thompson Sampling scores · live performance</p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={selectedCampaign?.id || ''}
            onChange={e => setSelectedCampaign(campaigns?.find(c => c.id === e.target.value))}
            style={{ minWidth: 200 }}
            id="studio-campaign-select"
          >
            {campaigns?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={numVariants} onChange={e => setNumVariants(Number(e.target.value))} style={{ width: 100 }}>
            <option value={1}>1 variant</option>
            <option value={2}>2 variants</option>
            <option value={3}>3 variants</option>
            <option value={4}>4 variants</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating || !selectedCampaign}
            id="generate-creatives-btn"
          >
            {generating ? <><span className="spinner" /> Generating...</> : '🤖 Generate Variants'}
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Total Variants', value: ads.length, icon: '📝', color: 'var(--blue-400)' },
          { label: 'Active', value: active.length, icon: '▶', color: 'var(--success)' },
          { label: 'Paused', value: paused.length, icon: '⏸', color: 'var(--warning)' },
          { label: 'Avg ROAS', value: ads.length ? `${(ads.reduce((s, a) => s + a.roas, 0) / ads.length).toFixed(2)}x` : '—', icon: '📈', color: 'var(--teal-400)' },
          { label: 'Best CTR', value: ads.length ? `${(Math.max(...ads.map(a => a.ctr)) * 100).toFixed(2)}%` : '—', icon: '🎯', color: 'var(--purple)' },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-md)', background: `${s.color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', flexShrink: 0 }}>
              {s.icon}
            </div>
            <div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>{s.label}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: s.color }}>{s.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20, alignItems: 'start' }}>
        {/* Ad Cards */}
        <div>
          {/* Filter Bar */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {['all', 'active', 'paused'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}>
                {f === 'all' ? `All (${ads.length})` : f === 'active' ? `Active (${active.length})` : `Paused (${paused.length})`}
              </button>
            ))}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 40, height: 40 }} /></div>
          ) : filteredAds.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">✨</div>
              <div className="empty-state-text">No variants yet — click "Generate Variants" to create AI-powered ad copy</div>
              <button className="btn btn-primary" onClick={handleGenerate} disabled={generating}>
                {generating ? <><span className="spinner" /> Generating...</> : '🤖 Generate First Variants'}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {filteredAds.map(ad => (
                <AdCard
                  key={ad.id}
                  ad={ad}
                  selected={selectedAd}
                  onSelect={setSelectedAd}
                  onPause={handlePause}
                  onActivate={handleActivate}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, position: 'sticky', top: 24 }}>
          {/* ROAS Chart */}
          {chartData.length > 0 && (
            <div className="card">
              <div className="card-header" style={{ marginBottom: 16 }}>
                <span className="card-title">ROAS by Variant</span>
                <span className="chip">Top {chartData.length}</span>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,179,237,0.06)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickFormatter={v => `${v}x`} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} width={80} />
                  <Tooltip formatter={(v, n) => n === 'roas' ? `${v}x` : `${v}%`} contentStyle={{ background: 'var(--bg-600)', border: '1px solid var(--border-hover)', borderRadius: 8 }} />
                  <Bar dataKey="roas" name="ROAS" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.roas >= 3 ? 'var(--success)' : entry.roas >= 1.5 ? 'var(--blue-500)' : 'var(--warning)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Generation Info Box */}
          <div className="card" style={{ borderColor: 'rgba(139,92,246,0.2)' }}>
            <div className="card-header" style={{ marginBottom: 12 }}>
              <span className="card-title">🤖 AI Generator</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 16 }}>
              The AI generates ad copy using your campaign's product description, USP, and target audience. Each variant tests a different creative angle:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Object.entries(ANGLE_COLORS).map(([angle, style]) => (
                <div key={angle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <AnglePill angle={angle} />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {angle === 'curiosity' ? 'Sparks intrigue to drive clicks' :
                     angle === 'urgency' ? 'Time pressure for conversions' :
                     angle === 'social_proof' ? 'Trust via reviews & numbers' :
                     angle === 'rational' ? 'Data-driven logical appeal' :
                     'Emotional storytelling'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Campaign Info */}
          {selectedCampaign && (
            <div className="card">
              <div className="card-header" style={{ marginBottom: 12 }}>
                <span className="card-title">📢 Campaign Context</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Platform', value: selectedCampaign.platform },
                  { label: 'Goal', value: selectedCampaign.goal },
                  { label: 'Daily Budget', value: `$${selectedCampaign.daily_budget}` },
                  { label: 'Audience', value: selectedCampaign.target_audience },
                ].map(item => (
                  <div key={item.label}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 2 }}>{item.label}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
