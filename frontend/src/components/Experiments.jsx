import React, { useState, useEffect } from 'react'
import { getExperiments, createExperiment, evaluateExperiment, pauseExperiment } from '../services/api'

function ConfidenceBar({ value, threshold = 0.95 }) {
  const pct = Math.min((value || 0) * 100, 100)
  const color = pct >= 95 ? 'var(--success)' : pct >= 70 ? 'var(--warning)' : 'var(--blue-500)'
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Confidence Level</span>
        <span style={{ fontSize: '0.7rem', color, fontWeight: 700 }}>{pct.toFixed(1)}%</span>
      </div>
      <div className="progress-bar-track">
        <div className="progress-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Target: 95%</span>
      </div>
    </div>
  )
}

function ExperimentCard({ exp, onEvaluate, onPause }) {
  const isRunning = exp.status === 'running'
  const isCompleted = exp.status === 'completed'
  const winner = exp.winner_variant_id

  return (
    <div className="card" style={{
      borderColor: isCompleted
        ? 'rgba(16,185,129,0.3)'
        : isRunning
        ? 'rgba(59,130,246,0.2)'
        : 'var(--border-primary)'
    }}>
      <div className="card-header">
        <div>
          <h3 style={{ fontSize: '0.95rem', marginBottom: 4 }}>{exp.name}</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <span className={`badge ${
              exp.status === 'running' ? 'badge-running' :
              exp.status === 'completed' ? 'badge-completed' : 'badge-paused'
            }`}>
              {isRunning && <span className="pulse-dot" style={{ width: 6, height: 6, marginRight: 4 }} />}
              {exp.status}
            </span>
            <span className="chip">metric: {exp.metric_to_optimize}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {isRunning && (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => onEvaluate(exp.id)} id={`eval-${exp.id}`}>
                📊 Evaluate
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => onPause(exp.id)}>
                ⏸ Pause
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>Hypothesis</div>
        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
          "{exp.hypothesis}"
        </div>
      </div>

      {/* Variants Comparison */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${exp.variants?.length || 2}, 1fr)`, gap: 12, marginBottom: 16 }}>
        {(exp.variants || []).map((v) => {
          const isWinner = v.id === winner
          return (
            <div
              key={v.id}
              style={{
                background: isWinner ? 'rgba(16,185,129,0.1)' : 'var(--bg-600)',
                border: `1px solid ${isWinner ? 'rgba(16,185,129,0.4)' : 'var(--border-primary)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '14px',
                position: 'relative',
              }}
            >
              {isWinner && (
                <div style={{
                  position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)',
                  background: 'var(--success)', color: 'white', fontSize: '0.6rem',
                  fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                }}>
                  🏆 WINNER
                </div>
              )}
              <div style={{ fontWeight: 600, color: isWinner ? 'var(--success)' : 'var(--text-primary)', fontSize: '0.8rem', marginBottom: 8 }}>
                {v.name} {v.is_control ? '(Control)' : ''}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {[
                  { label: 'Impressions', value: v.impressions?.toLocaleString() || 0 },
                  { label: 'Clicks', value: v.clicks?.toLocaleString() || 0 },
                  { label: 'CTR', value: `${((v.ctr || 0) * 100).toFixed(2)}%` },
                  { label: 'CVR', value: `${((v.cvr || 0) * 100).toFixed(2)}%` },
                ].map(m => (
                  <div key={m.label}>
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{m.label}</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{m.value}</div>
                  </div>
                ))}
              </div>
              {/* Sample progress */}
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Sample Progress</span>
                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                    {v.impressions || 0}/{exp.min_impressions_required}
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{
                    width: `${Math.min(100, ((v.impressions || 0) / (exp.min_impressions_required || 100)) * 100)}%`,
                    background: 'var(--blue-500)',
                  }} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Confidence level */}
      <ConfidenceBar value={exp.confidence_level} />

      {isCompleted && winner && (
        <div style={{
          marginTop: 12, padding: '10px 14px',
          background: 'var(--success-bg)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.8rem', color: 'var(--success)',
          display: 'flex', gap: 8, alignItems: 'center',
        }}>
          🏆 Winner declared with {((exp.confidence_level || 0) * 100).toFixed(1)}% confidence
          (p = {(exp.p_value || 0).toFixed(4)})
          — Loser ads automatically paused
        </div>
      )}
    </div>
  )
}

function CreateExperimentModal({ campaigns, onClose, onCreated }) {
  const [form, setForm] = useState({
    campaign_id: campaigns?.[0]?.id || '',
    name: '', hypothesis: '', metric_to_optimize: 'ctr',
    min_impressions_required: 100, ad_ids: [],
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedCampaign = campaigns?.find(c => c.id === form.campaign_id)
  const availableAds = selectedCampaign?.ad_sets?.flatMap(as => as.ads) || []

  const toggleAd = (adId) => {
    setForm(f => ({
      ...f,
      ad_ids: f.ad_ids.includes(adId) ? f.ad_ids.filter(id => id !== adId) : [...f.ad_ids, adId],
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.ad_ids.length < 2) { setError('Select at least 2 ads'); return }
    setLoading(true); setError('')
    try {
      const exp = await createExperiment(form)
      onCreated(exp); onClose()
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal fade-in">
        <div className="modal-header">
          <h3>🧪 New A/B Experiment</h3>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div style={{ color: 'var(--danger)', fontSize: '0.875rem' }}>{error}</div>}
            <div className="form-group">
              <label>Campaign</label>
              <select value={form.campaign_id} onChange={set('campaign_id')} id="exp-campaign-select">
                {campaigns?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Experiment Name</label>
              <input value={form.name} onChange={set('name')} placeholder="e.g. Headline Copy Test Week 12" required />
            </div>
            <div className="form-group">
              <label>Hypothesis</label>
              <textarea value={form.hypothesis} onChange={set('hypothesis')} placeholder="e.g. Using curiosity-driven headlines will increase CTR by 20% vs rational benefit headlines" required />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Metric to Optimize</label>
                <select value={form.metric_to_optimize} onChange={set('metric_to_optimize')}>
                  <option value="ctr">CTR (Click-Through Rate)</option>
                  <option value="cvr">CVR (Conversion Rate)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Min Impressions / Variant</label>
                <input type="number" value={form.min_impressions_required} onChange={set('min_impressions_required')} min={10} />
              </div>
            </div>
            <div className="form-group">
              <label>Select Ads to Compare ({form.ad_ids.length} selected)</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto' }}>
                {availableAds.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No ads in this campaign yet</div>
                ) : availableAds.map(ad => (
                  <label key={ad.id} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '8px 12px', background: 'var(--bg-600)', borderRadius: 'var(--radius-md)', fontWeight: 'normal', textTransform: 'none', letterSpacing: 'normal' }}>
                    <input type="checkbox" checked={form.ad_ids.includes(ad.id)} onChange={() => toggleAd(ad.id)} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.8rem' }}>{ad.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{ad.headline}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="submit-experiment-btn">
              {loading ? <><span className="spinner" /> Creating...</> : '🧪 Start Experiment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Experiments({ campaigns }) {
  const [experiments, setExperiments] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [loading, setLoading] = useState(true)
  const [evalResult, setEvalResult] = useState(null)

  useEffect(() => { loadExperiments() }, [])

  const loadExperiments = async () => {
    setLoading(true)
    try { setExperiments(await getExperiments()) } catch {}
    finally { setLoading(false) }
  }

  const handleEvaluate = async (id) => {
    try {
      const result = await evaluateExperiment(id)
      setEvalResult(result)
      loadExperiments()
    } catch {}
  }

  const handlePause = async (id) => {
    try { await pauseExperiment(id); loadExperiments() } catch {}
  }

  const running = experiments.filter(e => e.status === 'running')
  const completed = experiments.filter(e => e.status === 'completed')

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Experiments Lab</h1>
          <p className="page-subtitle">
            {running.length} running · {completed.length} completed · 95% confidence threshold
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-experiment-btn">
          🧪 New A/B Test
        </button>
      </div>

      {evalResult && (
        <div style={{
          padding: '14px 20px', marginBottom: 20,
          background: evalResult.winner_variant_id ? 'var(--success-bg)' : 'var(--bg-700)',
          border: `1px solid ${evalResult.winner_variant_id ? 'rgba(16,185,129,0.3)' : 'var(--border-primary)'}`,
          borderRadius: 'var(--radius-md)',
          fontSize: '0.875rem',
          color: evalResult.winner_variant_id ? 'var(--success)' : 'var(--text-secondary)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>📊 {evalResult.message}</span>
          <button className="btn btn-secondary btn-sm" onClick={() => setEvalResult(null)}>✕</button>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 40, height: 40 }} /></div>
      ) : experiments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🧪</div>
          <div className="empty-state-text">No experiments yet — create your first A/B test</div>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>Start First Experiment</button>
        </div>
      ) : (
        <>
          {running.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--blue-400)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="pulse-dot" /> Running ({running.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {running.map(exp => (
                  <ExperimentCard key={exp.id} exp={exp} onEvaluate={handleEvaluate} onPause={handlePause} />
                ))}
              </div>
            </div>
          )}
          {completed.length > 0 && (
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>
                Completed ({completed.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {completed.map(exp => (
                  <ExperimentCard key={exp.id} exp={exp} onEvaluate={handleEvaluate} onPause={handlePause} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {showCreate && (
        <CreateExperimentModal
          campaigns={campaigns}
          onClose={() => setShowCreate(false)}
          onCreated={() => { loadExperiments(); setShowCreate(false) }}
        />
      )}
    </div>
  )
}
