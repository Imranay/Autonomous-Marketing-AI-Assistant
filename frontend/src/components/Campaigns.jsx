import React, { useState } from 'react'
import { getCampaigns, createCampaign, updateCampaign, deleteCampaign, triggerAgentRun } from '../services/api'

const GOALS = ['conversions', 'traffic', 'awareness', 'leads']
const PLATFORMS = ['meta', 'google', 'tiktok', 'email']

function CreateCampaignModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '', product_description: '', target_audience: '', usp: '',
    pricing: '', goal: 'conversions', platform: 'meta',
    total_budget: '', daily_budget: '', branding_guidelines: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const campaign = await createCampaign({
        ...form,
        total_budget: parseFloat(form.total_budget),
        daily_budget: parseFloat(form.daily_budget),
      })
      onCreated(campaign)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal fade-in">
        <div className="modal-header">
          <h3>🚀 Create New Campaign</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose} id="close-create-modal">✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ padding: '10px 14px', background: 'var(--danger-bg)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--danger)' }}>
                {error}
              </div>
            )}
            <div className="form-group">
              <label>Campaign Name</label>
              <input value={form.name} onChange={set('name')} placeholder="e.g. Summer Growth Q3 2025" required id="campaign-name-input" />
            </div>
            <div className="form-group">
              <label>Product Description</label>
              <textarea value={form.product_description} onChange={set('product_description')} placeholder="Describe your product or service in detail..." required rows={3} />
            </div>
            <div className="form-group">
              <label>Target Audience</label>
              <input value={form.target_audience} onChange={set('target_audience')} placeholder="e.g. SaaS founders, aged 28-45, tech-savvy" required />
            </div>
            <div className="form-group">
              <label>Unique Selling Proposition (USP)</label>
              <input value={form.usp} onChange={set('usp')} placeholder="What makes you stand out?" required />
            </div>
            <div className="form-group">
              <label>Pricing</label>
              <input value={form.pricing} onChange={set('pricing')} placeholder="e.g. $29/month, free trial available" required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Campaign Goal</label>
                <select value={form.goal} onChange={set('goal')} id="campaign-goal-select">
                  {GOALS.map(g => <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Platform</label>
                <select value={form.platform} onChange={set('platform')} id="campaign-platform-select">
                  {PLATFORMS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                </select>
              </div>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Total Budget ($)</label>
                <input type="number" value={form.total_budget} onChange={set('total_budget')} placeholder="5000" min="1" step="any" required />
              </div>
              <div className="form-group">
                <label>Daily Budget ($)</label>
                <input type="number" value={form.daily_budget} onChange={set('daily_budget')} placeholder="200" min="1" step="any" required />
              </div>
            </div>
            <div className="form-group">
              <label>Branding Guidelines (optional)</label>
              <textarea value={form.branding_guidelines} onChange={set('branding_guidelines')} placeholder="Tone, style, colors, messaging restrictions..." rows={2} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="submit-campaign-btn">
              {loading ? <><span className="spinner" /> Creating...</> : '🚀 Launch Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AdCard({ ad }) {
  const roas = ad.roas || 0
  const ctr = (ad.ctr || 0) * 100
  const isWinning = roas > 3
  const isLosing = ad.status === 'paused'

  return (
    <div style={{
      background: 'var(--bg-600)',
      border: `1px solid ${isWinning ? 'rgba(16,185,129,0.3)' : isLosing ? 'rgba(239,68,68,0.2)' : 'var(--border-primary)'}`,
      borderRadius: 'var(--radius-md)',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>
          {ad.name}
        </div>
        <span className={`badge ${ad.status === 'active' ? 'badge-active' : 'badge-paused'}`}>
          {ad.status}
        </span>
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
        "{ad.headline}"
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginTop: 4 }}>
        {[
          { label: 'ROAS', value: `${roas.toFixed(1)}x`, color: roas > 3 ? 'var(--success)' : roas > 1.5 ? 'var(--warning)' : 'var(--danger)' },
          { label: 'CTR', value: `${ctr.toFixed(2)}%`, color: ctr > 2 ? 'var(--success)' : 'var(--text-secondary)' },
          { label: 'CPA', value: `$${(ad.cpa || 0).toFixed(0)}`, color: 'var(--text-secondary)' },
          { label: 'Spend', value: `$${(ad.spend || 0).toFixed(0)}`, color: 'var(--text-muted)' },
        ].map(m => (
          <div key={m.label} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{m.label}</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: m.color }}>{m.value}</div>
          </div>
        ))}
      </div>
      {/* TS Score bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Thompson Sampling Score</span>
          <span style={{ fontSize: '0.65rem', color: 'var(--blue-400)' }}>
            {(ad.ts_alpha / (ad.ts_alpha + ad.ts_beta) * 100).toFixed(1)}%
          </span>
        </div>
        <div className="progress-bar-track">
          <div className="progress-bar-fill" style={{ width: `${(ad.ts_alpha / (ad.ts_alpha + ad.ts_beta) * 100).toFixed(1)}%` }} />
        </div>
      </div>
    </div>
  )
}

export default function Campaigns({ campaigns, onRefresh }) {
  const [showCreate, setShowCreate] = useState(false)
  const [selected, setSelected] = useState(null)
  const [optimizing, setOptimizing] = useState(false)

  const handleCreated = (campaign) => {
    onRefresh()
    setSelected(campaign.id)
  }

  const handleOptimize = async (campaignId) => {
    setOptimizing(true)
    try { await triggerAgentRun(campaignId) } catch {}
    setTimeout(() => { setOptimizing(false); onRefresh() }, 2000)
  }

  const handleToggleStatus = async (campaign) => {
    const newStatus = campaign.status === 'active' ? 'paused' : 'active'
    try { await updateCampaign(campaign.id, { status: newStatus }); onRefresh() } catch {}
  }

  const selectedCampaign = campaigns?.find(c => c.id === selected) || campaigns?.[0]
  const allAds = selectedCampaign?.ad_sets?.flatMap(as => as.ads) || []

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Campaigns</h1>
          <p className="page-subtitle">Manage your campaign hierarchy — Campaign → Ad Set → Ads</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-campaign-btn">
          + New Campaign
        </button>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Campaign List */}
        <div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-primary)' }}>
              <span className="card-title">All Campaigns ({campaigns?.length || 0})</span>
            </div>
            {!campaigns?.length ? (
              <div className="empty-state">
                <div className="empty-state-icon">📢</div>
                <div className="empty-state-text">No campaigns yet</div>
                <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>Create First Campaign</button>
              </div>
            ) : campaigns.map(c => {
              const totalSpend = c.total_spend || 0
              const totalRev = c.total_revenue || 0
              const roas = totalSpend > 0 ? (totalRev / totalSpend).toFixed(2) : '0.00'

              return (
                <div
                  key={c.id}
                  onClick={() => setSelected(c.id)}
                  style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid rgba(99,179,237,0.06)',
                    cursor: 'pointer',
                    background: selected === c.id ? 'rgba(59,130,246,0.06)' : 'transparent',
                    borderLeft: selected === c.id ? '3px solid var(--blue-500)' : '3px solid transparent',
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{c.name}</div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                        <span className={`badge ${c.status === 'active' ? 'badge-active' : c.status === 'paused' ? 'badge-paused' : 'badge-draft'}`}>
                          {c.status}
                        </span>
                        <span className="chip">{c.platform}</span>
                        <span className="chip">{c.goal}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: parseFloat(roas) > 2 ? 'var(--success)' : 'var(--warning)' }}>
                        {roas}x
                      </div>
                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>ROAS</div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
                    {[
                      { label: 'Budget', value: `$${c.daily_budget}/d` },
                      { label: 'Spend', value: `$${(c.total_spend || 0).toFixed(0)}` },
                      { label: 'Conversions', value: c.total_conversions || 0 },
                      { label: 'CTR', value: `${((c.overall_ctr || 0) * 100).toFixed(1)}%` },
                    ].map(m => (
                      <div key={m.label}>
                        <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{m.label}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>{m.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Campaign Detail */}
        {selectedCampaign && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="card-header">
                <h3 style={{ fontSize: '1rem' }}>{selectedCampaign.name}</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleToggleStatus(selectedCampaign)}
                  >
                    {selectedCampaign.status === 'active' ? '⏸ Pause' : '▶ Resume'}
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleOptimize(selectedCampaign.id)}
                    disabled={optimizing}
                    id="optimize-campaign-btn"
                  >
                    {optimizing ? <><span className="spinner" /> Optimizing...</> : '🤖 Optimize'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                {[
                  { label: 'Product', value: selectedCampaign.product_description?.slice(0, 80) + '...' },
                  { label: 'Audience', value: selectedCampaign.target_audience },
                  { label: 'USP', value: selectedCampaign.usp?.slice(0, 80) },
                  { label: 'Pricing', value: selectedCampaign.pricing },
                ].map(item => (
                  <div key={item.label}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 2 }}>{item.label}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.value}</div>
                  </div>
                ))}
              </div>

              {selectedCampaign.ai_strategy && (
                <div style={{ background: 'var(--bg-600)', borderRadius: 'var(--radius-md)', padding: 12 }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--blue-400)', marginBottom: 6 }}>🧠 AI STRATEGY</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {JSON.stringify(selectedCampaign.ai_strategy, null, 2).slice(0, 200)}...
                  </div>
                </div>
              )}
            </div>

            {/* Ads */}
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
                Active Ads ({allAds.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {allAds.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '20px 0' }}>
                    Ads are being generated... This may take a moment.
                  </div>
                ) : allAds.map(ad => <AdCard key={ad.id} ad={ad} />)}
              </div>
            </div>
          </div>
        )}
      </div>

      {showCreate && (
        <CreateCampaignModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}
    </div>
  )
}
