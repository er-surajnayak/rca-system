// ControlPanel.jsx — settings bar with scenario picker + action buttons
import React from 'react';

const SCENARIO_ICONS = {
  db_timeout: '🗄️',
  cpu_spike:  '🔥',
  bad_deploy: '💥',
  network:    '🌐',
  cascade:    '⛓️',
};

const SCENARIO_COLORS = {
  db_timeout: '#3b82f6',
  cpu_spike:  '#f97316',
  bad_deploy: '#ef4444',
  network:    '#8b5cf6',
  cascade:    '#ec4899',
};

export default function ControlPanel({
  onFetchLogs,
  onAnalyze,
  loading,
  analyzing,
  streaming,
  backendStatus,
  settings,
  onSettingsChange,
  scenarios,
}) {
  const accentColor = SCENARIO_COLORS[settings.scenario] || '#3b82f6';

  const statusColor = backendStatus === 'online'  ? '#22c55e'
                    : backendStatus === 'offline' ? '#ef4444'
                    : '#eab308';

  return (
    <div style={{
      background:   'var(--bg-panel)',
      border:       `1px solid ${accentColor}30`,
      borderRadius: '10px',
      padding:      '18px 20px',
      marginBottom: '20px',
      transition:   'border-color 0.3s',
    }}>

      {/* ── Row 1: scenario picker ─────────────────────────────────────────── */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{
          fontFamily:    'var(--font-mono)',
          fontSize:      '10px',
          color:         'var(--text-secondary)',
          letterSpacing: '0.12em',
          marginBottom:  '10px',
        }}>
          SELECT FAILURE SCENARIO
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {scenarios.map(s => {
            const active = settings.scenario === s.id;
            const color  = SCENARIO_COLORS[s.id] || '#3b82f6';
            return (
              <button
                key={s.id}
                onClick={() => onSettingsChange({ ...settings, scenario: s.id })}
                style={{
                  display:      'flex',
                  alignItems:   'center',
                  gap:          '7px',
                  padding:      '8px 14px',
                  background:   active ? `${color}18` : 'var(--bg-card)',
                  border:       `1px solid ${active ? color : 'var(--border)'}`,
                  borderRadius: '7px',
                  color:        active ? color : 'var(--text-secondary)',
                  fontFamily:   'var(--font-mono)',
                  fontSize:     '12px',
                  cursor:       'pointer',
                  transition:   'all 0.15s',
                  fontWeight:   active ? 700 : 400,
                  boxShadow:    active ? `0 0 12px ${color}20` : 'none',
                }}
              >
                <span>{SCENARIO_ICONS[s.id] || '⚡'}</span>
                <span>{s.label}</span>
                {active && (
                  <span style={{
                    width:        '6px', height: '6px',
                    borderRadius: '50%', background: color,
                    animation:    'pulse-ring 1.5s infinite',
                  }} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Row 2: toggles + actions ───────────────────────────────────────── */}
      <div style={{
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'space-between',
        flexWrap:       'wrap',
        gap:            '12px',
      }}>
        {/* Left: toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>

          {/* Live Replay toggle */}
          <Toggle
            label="Live Replay"
            value={settings.liveReplay}
            color={accentColor}
            onChange={v => onSettingsChange({ ...settings, liveReplay: v })}
          />

          {/* RAG toggle */}
          <Toggle
            label="RAG Context"
            value={settings.useRag}
            color="#8b5cf6"
            onChange={v => onSettingsChange({ ...settings, useRag: v })}
          />

          {/* Time window */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              Window:
            </span>
            <select
              value={settings.minutes}
              onChange={e => onSettingsChange({ ...settings, minutes: Number(e.target.value) })}
              style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: '4px', color: 'var(--text-primary)',
                padding: '4px 8px', fontSize: '12px', fontFamily: 'var(--font-mono)',
              }}
            >
              {[15, 30, 60, 120].map(m => <option key={m} value={m}>{m}m</option>)}
            </select>
          </div>

          {/* Backend status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{
              width: '7px', height: '7px', borderRadius: '50%',
              background: statusColor, display: 'inline-block',
              animation: backendStatus === 'online' ? 'pulse-ring 2s infinite' : 'none',
            }} />
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              backend {backendStatus}
            </span>
          </div>
        </div>

        {/* Right: action buttons */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={onFetchLogs}
            disabled={loading || analyzing || streaming}
            style={{
              padding: '9px 18px',
              background: 'transparent',
              border: `1px solid var(--border-bright)`,
              borderRadius: '7px',
              color: (loading || streaming) ? 'var(--text-dim)' : 'var(--text-secondary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              cursor: (loading || streaming) ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {streaming ? '📡 Streaming...' : loading ? '⟳ Fetching...' : settings.liveReplay ? '▶ Stream Logs' : '📡 Fetch Logs'}
          </button>

          <button
            onClick={onAnalyze}
            disabled={loading || analyzing || streaming}
            style={{
              padding:      '9px 22px',
              background:   analyzing ? `${accentColor}50` : accentColor,
              border:       '1px solid transparent',
              borderRadius: '7px',
              color:        '#fff',
              fontFamily:   'var(--font-mono)',
              fontSize:     '12px',
              fontWeight:   700,
              cursor:       analyzing ? 'not-allowed' : 'pointer',
              transition:   'all 0.15s',
              boxShadow:    analyzing ? 'none' : `0 0 20px ${accentColor}40`,
              letterSpacing: '0.04em',
            }}
          >
            {analyzing ? '🔬 Analyzing...' : '⚡ Analyze Logs'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, value, color, onChange }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
      <div
        onClick={() => onChange(!value)}
        style={{
          width: '36px', height: '20px', borderRadius: '10px',
          background: value ? color : 'var(--border)',
          position: 'relative', cursor: 'pointer', transition: 'background 0.2s',
        }}
      >
        <div style={{
          position: 'absolute', top: '2px',
          left: value ? '18px' : '2px',
          width: '16px', height: '16px',
          borderRadius: '50%', background: '#fff',
          transition: 'left 0.2s',
        }} />
      </div>
      <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
        {label}
      </span>
    </label>
  );
}
