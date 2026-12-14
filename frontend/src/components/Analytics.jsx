import React, { useState, useEffect } from 'react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts'
import { getInsights, getDecisions, approveDecision, getTimeseries, getBudgetAllocation } from '../services/api'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--bg-600)', border: '1px solid var(--border-hover)', borderRadius: 'var(--radius-md)', padding: '12px 16px' }}>
      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: 6 }}>{label}</div>
      {payload.map(e => (
        <div key={e.dataKey} style={{ color: e.color, fontSize: '0.875rem', fontWeight: 600 }}>
          {e.name}: {e.value}
        </div>
      ))}
    </div>
  )
}

export default function Analytics({ campaigns }) {
  const [insights, setInsights] = useState(null)
  const [decisions, setDecisions] = useState([])
  const [timeseriesData, setTimeseriesData] = useState([])
  const [budgetData, setBudgetData] = useState(null)
  const [selectedCampaign, setSelectedCampaign] = useState(campaigns?.[0])
  const [days, setDays] = useState(7)

  useEffect(() => { loadData() }, [selectedCampaign, days])

  const loadData = async () => {
    try {
      const [insightsData, decisionsData] = await Promise.all([
        getInsights(), getDecisions(selectedCampaign?.id, 50)
      ])
      setInsights(insightsData)
      setDecisions(decisionsData)

      if (selectedCampaign) {
        const [ts, ba] = await Promise.all([
          getTimeseries(selectedCampaign.id, days),
          getBudgetAllocation(selectedCampaign.id),
        ])
        setTimeseriesData(ts.data || [])
        setBudgetData(ba)
      }
    } catch {}
  }

  const handleApprove = async (id) => {
    try { await approveDecision(id); loadData() } catch {}
  }

  const decisionTypes = {
    budget_optimization: { icon: '💰', color: 'var(--blue-400)' },
    creative_generation: { icon: '✨', color: 'var(--purple)' },
    experiment_design: { icon: '🧪', color: 'var(--teal-500)' },
    kill_ad: { icon: '🛑', color: 'var(--danger)' },
    campaign_strategy: { icon: '🎯', color: 'var(--success)' },
    general: { icon: '🤖', color: 'var(--text-muted)' },
  }

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics & Insights</h1>
          <p className="page-subtitle">AI-generated performance analysis and decision history</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <select
            value={selectedCampaign?.id || ''}
            onChange={(e) => setSelectedCampaign(campaigns?.find(c => c.id === e.target.value))}
            style={{ minWidth: 200 }}
            id="analytics-campaign-select"
          >
            {campaigns?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            style={{ width: 120 }}
          >
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </div>
      </div>

      {/* Top Summary Stats */}
      {insights && (
        <div className="grid-4" style={{ marginBottom: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          {[
            { label: 'Total Spend', value: `$${insights.total_spend?.toFixed(2)}`, color: 'var(--warning)' },
            { label: 'Total Revenue', value: `$${insights.total_revenue?.toFixed(2)}`, color: 'var(--success)' },
            { label: 'Avg ROAS', value: `${insights.total_roas?.toFixed(2)}x`, color: 'var(--blue-400)' },
            { label: 'Avg CPA', value: `$${insights.avg_cpa?.toFixed(2)}`, color: 'var(--text-secondary)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ padding: '16px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{s.label}</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* CTR over time */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">CTR Over Time</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timeseriesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,179,237,0.06)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `${(v * 100).toFixed(1)}%`} />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0.02} stroke="var(--text-muted)" strokeDasharray="4 4" label={{ value: '2% target', position: 'right', fill: 'var(--text-muted)', fontSize: 10 }} />
              <Line type="monotone" dataKey="ctr" name="CTR" stroke="var(--teal-400)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* CPA over time */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">CPA Trend</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timeseriesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,179,237,0.06)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="cpa" name="CPA" stroke="var(--warning)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Budget Allocation */}
      {budgetData && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <span className="card-title">Budget Allocation — {budgetData.campaign_name}</span>
            <span className="chip">Daily: ${budgetData.total_budget}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {budgetData.allocations.map(a => (
              <div key={a.ad_id || 'explore'} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 140, fontSize: '0.78rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {a.ad_name}
                </div>
                <div style={{ flex: 1 }}>
                  <div className="progress-bar-track">
                    <div className="progress-bar-fill" style={{
                      width: `${a.pct_of_total || ((a.new_budget / budgetData.total_budget) * 100)}%`,
                      background: a.ad_id ? 'linear-gradient(90deg, var(--blue-500), var(--teal-500))' : 'var(--purple)',
                    }} />
                  </div>
                </div>
                <div style={{ width: 80, textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, flexShrink: 0 }}>
                  ${a.budget?.toFixed(2) || a.new_budget?.toFixed(2) || 0}
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginLeft: 2 }}>
                    ({a.pct_of_total || Math.round((a.new_budget / budgetData.total_budget) * 100) || 0}%)
                  </span>
                </div>
                {a.roas > 0 && (
                  <span style={{ fontSize: '0.7rem', color: a.roas > 3 ? 'var(--success)' : 'var(--text-muted)', width: 50, flexShrink: 0 }}>
                    {a.roas}x ROAS
                  </span>
                )}
              </div>
            ))}
            <div style={{ padding: '10px 14px', background: 'var(--purple-bg)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--purple)' }}>🔬 Exploration Reserve (20%)</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>${budgetData.exploration_reserve?.toFixed(2)}/day</span>
            </div>
          </div>
        </div>
      )}

      {/* Decision Feed */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '20px 24px 16px' }}>
          <span className="card-title">Agent Decision Log ({decisions.length})</span>
        </div>
        <div style={{ overflowY: 'auto', maxHeight: 500 }}>
          {decisions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🤖</div>
              <div className="empty-state-text">No decisions logged yet — run the agent loop to generate insights</div>
            </div>
          ) : decisions.map((d, i) => {
            const dtype = decisionTypes[d.decision_type] || decisionTypes.general
            return (
              <div
                key={d.id}
                style={{
                  padding: '16px 24px',
                  borderBottom: '1px solid rgba(99,179,237,0.06)',
                  display: 'flex',
                  gap: 14,
                  animation: `fadeIn 0.3s ${i * 30}ms both`,
                }}
              >
                <div style={{ fontSize: '1.2rem', flexShrink: 0 }}>{dtype.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.82rem', color: dtype.color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {d.decision_type?.replace(/_/g, ' ')}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                      <span className={`badge ${Math.round(d.confidence * 100) >= 70 ? 'badge-active' : 'badge-paused'}`}>
                        {Math.round(d.confidence * 100)}% confidence
                      </span>
                      {d.requires_human_approval && !d.executed && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleApprove(d.id)}
                          id={`approve-${d.id}`}
                        >
                          ✓ Approve
                        </button>
                      )}
                      {d.executed && <span className="badge badge-active">Executed</span>}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Insight:</strong> {d.insight}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Action:</strong> {d.action}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--teal-500)' }}>
                    📈 {d.expected_impact}
                  </div>
                  {d.metrics_used?.length > 0 && (
                    <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {d.metrics_used.map(m => (
                        <span key={m} className="chip">{m}</span>
                      ))}
                    </div>
                  )}
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    {new Date(d.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recommendations */}
      {insights?.recommendations?.length > 0 && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-header">
            <span className="card-title">💡 Today's Recommendations</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {insights.recommendations.map((rec, i) => (
              <div key={i} style={{ padding: '12px 16px', background: 'var(--bg-600)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--text-secondary)', borderLeft: '3px solid var(--blue-500)' }}>
                {rec}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
