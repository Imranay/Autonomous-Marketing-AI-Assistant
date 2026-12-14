import React, { useState, useEffect } from 'react'
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { getInsights, getDecisions, triggerAgentRun, getAgentStatus } from '../services/api'
import { useWebSocket } from '../hooks/useWebSocket'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg-600)', border: '1px solid var(--border-hover)',
      borderRadius: 'var(--radius-md)', padding: '12px 16px',
    }}>
      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: 8 }}>{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} style={{ color: entry.color, fontSize: '0.875rem', fontWeight: 600 }}>
          {entry.name}: {typeof entry.value === 'number' && entry.name.includes('$')
            ? `$${entry.value.toLocaleString()}`
            : entry.value.toLocaleString()}
        </div>
      ))}
    </div>
  )
}

export default function Dashboard({ campaigns, timeseriesData, onNavigate }) {
  const [insights, setInsights] = useState(null)
  const [decisions, setDecisions] = useState([])
  const [agentRunning, setAgentRunning] = useState(false)
  const [agentStatus, setAgentStatus] = useState(null)
  const { logs, connected } = useWebSocket()

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadData = async () => {
    try {
      const [insightData, decisionData, status] = await Promise.all([
        getInsights(), getDecisions(null, 20), getAgentStatus()
      ])
      setInsights(insightData)
      setDecisions(decisionData)
      setAgentStatus(status)
    } catch {}
  }

  const handleRunAgent = async () => {
    setAgentRunning(true)
    try { await triggerAgentRun() } catch {}
    setTimeout(() => { setAgentRunning(false); loadData() }, 3000)
  }

  const kpis = insights ? [
    {
      label: 'Total Revenue', value: `$${(insights.total_revenue || 0).toLocaleString()}`,
      change: '+12.4%', positive: true, icon: '💰',
      color: 'var(--success)', bg: 'var(--success-bg)',
    },
    {
      label: 'Overall ROAS', value: `${(insights.total_roas || 0).toFixed(2)}x`,
      change: '+0.8x', positive: true, icon: '📈',
      color: 'var(--blue-400)', bg: 'var(--blue-glow)',
    },
    {
      label: 'Total Spend', value: `$${(insights.total_spend || 0).toLocaleString()}`,
      change: '-3.2%', positive: true, icon: '💳',
      color: 'var(--warning)', bg: 'var(--warning-bg)',
    },
    {
      label: 'Conversions', value: (insights.total_conversions || 0).toLocaleString(),
      change: '+28', positive: true, icon: '🎯',
      color: 'var(--purple)', bg: 'var(--purple-bg)',
    },
    {
      label: 'Avg CTR', value: `${((insights.avg_ctr || 0) * 100).toFixed(2)}%`,
      change: '+0.4%', positive: true, icon: '🖱️',
      color: 'var(--teal-500)', bg: 'var(--teal-glow)',
    },
    {
      label: 'Avg CPA', value: `$${(insights.avg_cpa || 0).toFixed(2)}`,
      change: '-$4.20', positive: true, icon: '🎪',
      color: 'var(--blue-300)', bg: 'rgba(147,197,253,0.1)',
    },
  ] : []

  const chartData = timeseriesData?.data || []

  return (
    <div className="page fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Command Center</h1>
          <p className="page-subtitle">
            {insights?.date || new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            {' · '}
            {(campaigns || []).filter(c => c.status === 'active').length} active campaigns
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pulse-dot" style={{ background: connected ? 'var(--success)' : 'var(--warning)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {connected ? 'Live' : 'Connecting...'}
            </span>
          </div>
          <button
            className="btn btn-primary"
            onClick={handleRunAgent}
            disabled={agentRunning || agentStatus?.is_running}
            id="run-agent-btn"
          >
            {agentRunning || agentStatus?.is_running
              ? <><span className="spinner" /> Running...</>
              : '🤖 Run Agent Loop'
            }
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid-3" style={{ marginBottom: 28, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        {kpis.map((kpi, i) => (
          <div
            key={kpi.label}
            className="kpi-card"
            style={{ '--kpi-color': kpi.color, '--kpi-bg': kpi.bg, animationDelay: `${i * 60}ms` }}
          >
            <div className="kpi-icon-wrap">{kpi.icon}</div>
            <div className="kpi-label">{kpi.label}</div>
            <div className="kpi-value">{kpi.value}</div>
            <div className={`kpi-change ${kpi.positive ? 'positive' : 'negative'}`}>
              {kpi.positive ? '↑' : '↓'} {kpi.change} vs yesterday
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Revenue vs Spend */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Revenue vs Spend</span>
            <span className="chip">7 days</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--success)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--success)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--blue-500)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="var(--blue-500)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,179,237,0.06)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="revenue" name="$Revenue" stroke="var(--success)" fill="url(#revGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="spend" name="$Spend" stroke="var(--blue-500)" fill="url(#spendGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* ROAS Trend */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">ROAS Trend</span>
            <span className="chip">Goal: 3x</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,179,237,0.06)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `${v}x`} />
              <Tooltip content={<CustomTooltip />} />
              {/* Target line */}
              <Line type="monotone" dataKey="roas" name="ROAS" stroke="var(--blue-400)" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid-2">
        {/* Agent Activity Feed */}
        <div className="card" style={{ padding: 0 }}>
          <div className="card-header" style={{ padding: '20px 24px 0' }}>
            <span className="card-title">🤖 Agent Activity Feed</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className="pulse-dot" style={{ background: connected ? 'var(--success)' : 'var(--text-muted)' }} />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {connected ? 'LIVE' : 'OFFLINE'}
              </span>
            </div>
          </div>
          <div className="agent-feed" style={{ margin: '16px', height: 240 }}>
            {logs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 80 }}>
                Waiting for agent activity... Click "Run Agent Loop" to start.
              </div>
            ) : logs.map((log) => (
              <div key={log.id} className="agent-log-line slide-in">
                <span className="agent-log-time">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span className={`agent-log-msg ${
                  log.message.includes('✅') || log.message.includes('🏆') ? 'success' :
                  log.message.includes('🛑') ? 'warning' :
                  log.message.includes('🤖') || log.message.includes('🧠') ? 'important' : ''
                }`}>
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Decisions */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '20px 24px 16px' }}>
            <span className="card-title">Recent Decisions</span>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate?.('analytics')}>
              View All
            </button>
          </div>
          <div style={{ overflowY: 'auto', maxHeight: 280 }}>
            {decisions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🧠</div>
                <div className="empty-state-text">No decisions yet — run the agent loop</div>
              </div>
            ) : decisions.slice(0, 6).map((d) => (
              <div key={d.id} style={{
                padding: '14px 24px',
                borderBottom: '1px solid rgba(99,179,237,0.06)',
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
              }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 6,
                  background: d.confidence > 0.7 ? 'var(--success)' : d.requires_human_approval ? 'var(--warning)' : 'var(--blue-400)',
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.action}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {new Date(d.created_at).toLocaleTimeString()}
                    </span>
                    <span className={`badge ${d.confidence > 0.7 ? 'badge-active' : 'badge-paused'}`}>
                      {Math.round(d.confidence * 100)}%
                    </span>
                    {d.requires_human_approval && (
                      <span className="badge badge-paused">Needs Approval</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recommendations */}
      {insights?.recommendations?.length > 0 && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-header">
            <span className="card-title">💡 AI Recommendations</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {insights.recommendations.map((rec, i) => (
              <div key={i} style={{
                padding: '12px 16px',
                background: 'var(--bg-600)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                color: 'var(--text-secondary)',
                borderLeft: '3px solid var(--blue-500)',
              }}>
                {rec}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
