import React, { useState, useEffect } from 'react'
import { getSettingsView, saveSettings } from '../services/api'

export default function Settings() {
  const [settings, setSettings] = useState({
    llm_provider: 'openai', llm_model: 'gpt-4o',
    openai_api_key: '', gemini_api_key: '', anthropic_api_key: '',
    agent_loop_interval_hours: 6, exploration_budget_pct: 0.20,
    confidence_threshold: 0.70, stat_significance_threshold: 0.95,
    meta_access_token: '', google_ads_developer_token: '', tiktok_access_token: '',
  })
  const [serverInfo, setServerInfo] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadServerSettings()
  }, [])

  const loadServerSettings = async () => {
    try {
      const data = await getSettingsView()
      setServerInfo(data)
      setSettings(prev => ({
        ...prev,
        llm_provider: data.llm_provider || prev.llm_provider,
        llm_model: data.llm_model || prev.llm_model,
        agent_loop_interval_hours: data.agent_loop_interval_hours || prev.agent_loop_interval_hours,
        exploration_budget_pct: data.exploration_budget_pct || prev.exploration_budget_pct,
        confidence_threshold: data.confidence_threshold || prev.confidence_threshold,
        stat_significance_threshold: data.stat_significance_threshold || prev.stat_significance_threshold,
      }))
    } catch {}
  }

  const set = (field) => (e) => setSettings(s => ({ ...s, [field]: e.target.value }))

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const payload = {
        llm_provider: settings.llm_provider,
        llm_model: settings.llm_model,
        agent_loop_interval_hours: parseInt(settings.agent_loop_interval_hours),
        exploration_budget_pct: parseFloat(settings.exploration_budget_pct),
        confidence_threshold: parseFloat(settings.confidence_threshold),
        stat_significance_threshold: parseFloat(settings.stat_significance_threshold),
      }
      // Only include keys if user typed something
      if (settings.openai_api_key) payload.openai_api_key = settings.openai_api_key
      if (settings.gemini_api_key) payload.gemini_api_key = settings.gemini_api_key
      if (settings.anthropic_api_key) payload.anthropic_api_key = settings.anthropic_api_key
      if (settings.meta_access_token) payload.meta_access_token = settings.meta_access_token
      if (settings.google_ads_developer_token) payload.google_ads_developer_token = settings.google_ads_developer_token
      if (settings.tiktok_access_token) payload.tiktok_access_token = settings.tiktok_access_token

      await saveSettings(payload)
      setSaved(true)
      setTimeout(() => { setSaved(false); loadServerSettings() }, 2000)
    } catch (err) {
      setError(err.message || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Configure AI provider, agent behavior, and platform credentials</p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="save-settings-btn">
          {saving ? <><span className="spinner" /> Saving...</> : saved ? '✅ Saved!' : '💾 Save Settings'}
        </button>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: 'var(--danger-bg)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--danger)', marginBottom: 20 }}>
          ⚠️ {error}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 700 }}>
        {/* LLM Configuration */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">🧠 AI / LLM Configuration</span>
            {serverInfo && (
              <span className="chip" style={{ fontSize: '0.65rem', color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)' }}>
                ✓ Connected
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ padding: '12px 16px', background: 'var(--blue-glow)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 'var(--radius-md)', fontSize: '0.82rem', color: 'var(--blue-400)' }}>
              💡 Uses <strong>LiteLLM</strong> — switch providers without code changes. Settings apply immediately to the running process.
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>LLM Provider</label>
                <select value={settings.llm_provider} onChange={set('llm_provider')} id="llm-provider-select">
                  <option value="openai">OpenAI (GPT-4o)</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="ollama">Ollama (Local)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Model</label>
                <input value={settings.llm_model} onChange={set('llm_model')} placeholder="gpt-4o" />
              </div>
            </div>

            {settings.llm_provider === 'openai' && (
              <div className="form-group">
                <label>OpenAI API Key {serverInfo?.has_openai_key && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
                <input type="password" value={settings.openai_api_key} onChange={set('openai_api_key')} placeholder={serverInfo?.has_openai_key ? '••••••••••••••••••••' : 'sk-...'} id="openai-key-input" />
              </div>
            )}
            {settings.llm_provider === 'gemini' && (
              <div className="form-group">
                <label>Gemini API Key {serverInfo?.has_gemini_key && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
                <input type="password" value={settings.gemini_api_key} onChange={set('gemini_api_key')} placeholder={serverInfo?.has_gemini_key ? '••••••••••••••••••••' : 'AIza...'} />
              </div>
            )}
            {settings.llm_provider === 'anthropic' && (
              <div className="form-group">
                <label>Anthropic API Key {serverInfo?.has_anthropic_key && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
                <input type="password" value={settings.anthropic_api_key} onChange={set('anthropic_api_key')} placeholder={serverInfo?.has_anthropic_key ? '••••••••••••••••••••' : 'sk-ant-...'} />
              </div>
            )}
            {settings.llm_provider === 'ollama' && (
              <div style={{ padding: '10px 14px', background: 'var(--success-bg)', borderRadius: 'var(--radius-md)', fontSize: '0.82rem', color: 'var(--success)' }}>
                ✅ Using local Ollama — no API key required. Make sure Ollama is running at localhost:11434.
              </div>
            )}
          </div>
        </div>

        {/* Agent Settings */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">🤖 Agent Behavior</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-grid">
              <div className="form-group">
                <label>Optimization Loop Interval (hours)</label>
                <input type="number" value={settings.agent_loop_interval_hours} onChange={set('agent_loop_interval_hours')} min={1} max={24} />
              </div>
              <div className="form-group">
                <label>Exploration Budget Reserve</label>
                <input type="number" value={settings.exploration_budget_pct} onChange={set('exploration_budget_pct')} min={0.05} max={0.5} step={0.01} />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>0.0–1.0 (e.g. 0.20 = 20%)</span>
              </div>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label>Human-in-Loop Confidence Threshold</label>
                <input type="number" value={settings.confidence_threshold} onChange={set('confidence_threshold')} min={0} max={1} step={0.01} />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>0.0–1.0 — agent flags below this for approval</span>
              </div>
              <div className="form-group">
                <label>Statistical Significance Threshold</label>
                <input type="number" value={settings.stat_significance_threshold} onChange={set('stat_significance_threshold')} min={0.8} max={0.99} step={0.01} />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>0.0–1.0 — required to declare A/B winner</span>
              </div>
            </div>
          </div>
        </div>

        {/* Platform Credentials */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">🔗 Platform API Credentials</span>
            <span className={`badge ${serverInfo?.use_simulated_platform ? 'badge-running' : 'badge-active'}`}>
              {serverInfo?.use_simulated_platform ? '🔬 Simulation' : '🟢 Live'}
            </span>
          </div>
          <div style={{ padding: '12px 16px', background: 'var(--success-bg)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', fontSize: '0.82rem', color: 'var(--success)', marginBottom: 16 }}>
            ✅ Running in <strong>Simulation Mode</strong> — the agent uses realistic simulated data. Add real credentials below to go live.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label>📘 Meta Ads Access Token {serverInfo?.has_meta_token && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
              <input type="password" value={settings.meta_access_token} onChange={set('meta_access_token')} placeholder={serverInfo?.has_meta_token ? '••••••••••••' : 'EAAxxxxxxxx...'} id="meta-token-input" />
            </div>
            <div className="form-group">
              <label>🔴 Google Ads Developer Token {serverInfo?.has_google_token && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
              <input type="password" value={settings.google_ads_developer_token} onChange={set('google_ads_developer_token')} placeholder={serverInfo?.has_google_token ? '••••••••••••' : 'xxxxxxxxxx'} />
            </div>
            <div className="form-group">
              <label>⚫ TikTok Ads Access Token {serverInfo?.has_tiktok_token && <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ Set</span>}</label>
              <input type="password" value={settings.tiktok_access_token} onChange={set('tiktok_access_token')} placeholder={serverInfo?.has_tiktok_token ? '••••••••••••' : 'xxxxxxxxxx'} />
            </div>
          </div>
        </div>

        {/* System Info */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">ℹ️ System Info</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { label: 'Backend', value: 'FastAPI + SQLite (SQLAlchemy ORM)' },
              { label: 'AI Engine', value: `LiteLLM (${settings.llm_provider}/${settings.llm_model}) + Thompson Sampling RL` },
              { label: 'A/B Stats', value: 'SciPy chi-squared + z-test (95% confidence)' },
              { label: 'Frontend', value: 'Vite + React 18 + Recharts' },
              { label: 'Scheduler', value: 'APScheduler (AsyncIOScheduler)' },
              { label: 'Runtime Overrides', value: serverInfo?.runtime_overrides?.length ? serverInfo.runtime_overrides.join(', ') : 'None' },
              { label: 'Mode', value: serverInfo?.use_simulated_platform ? '🟡 Simulation (no real credentials)' : '🟢 Live (real platform credentials active)' },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(99,179,237,0.06)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.label}</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'right', maxWidth: '60%' }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
