// LogViewer.jsx — terminal-style log stream with live replay animation
import React, { useRef, useEffect } from 'react';

const LEVEL_COLORS = {
  CRITICAL: '#ef4444',
  FATAL:    '#ef4444',
  ERROR:    '#f97316',
  WARN:     '#eab308',
  WARNING:  '#eab308',
  INFO:     '#475569',
  DEBUG:    '#374151',
};

const LEVEL_BG = {
  CRITICAL: 'rgba(239,68,68,0.06)',
  FATAL:    'rgba(239,68,68,0.06)',
  ERROR:    'rgba(249,115,22,0.04)',
  WARN:     'rgba(234,179,8,0.03)',
  WARNING:  'rgba(234,179,8,0.03)',
};

function LogLine({ log, index, isNew = false }) {
  const color = LEVEL_COLORS[log.level] || '#475569';
  const bg    = LEVEL_BG[log.level]    || 'transparent';

  return (
    <div style={{
      display:     'flex',
      gap:         '10px',
      padding:     '3px 6px',
      borderRadius: '3px',
      background:  bg,
      borderLeft:  bg !== 'transparent' ? `2px solid ${color}40` : '2px solid transparent',
      animation:   isNew ? 'fade-up 0.25s ease both' : 'none',
      fontFamily:  'var(--font-mono)',
      fontSize:    '11.5px',
      lineHeight:  '1.6',
    }}>
      {/* Line number */}
      <span style={{ color: 'var(--text-dim)', flexShrink: 0, width: '22px', textAlign: 'right', userSelect: 'none' }}>
        {index + 1}
      </span>
      {/* Timestamp */}
      <span style={{ color: '#334155', flexShrink: 0, fontSize: '10.5px', paddingTop: '1px', whiteSpace: 'nowrap' }}>
        {log.timestamp?.replace('T', ' ').replace('Z', '').slice(11)}
      </span>
      {/* Level */}
      <span style={{
        color, fontWeight: 700, flexShrink: 0,
        width: '62px', fontSize: '10.5px', paddingTop: '1px',
      }}>
        {log.level}
      </span>
      {/* Service */}
      <span style={{
        color: '#64748b', flexShrink: 0,
        width: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        fontSize: '10.5px', paddingTop: '1px',
      }}>
        [{log.service}]
      </span>
      {/* Message */}
      <span style={{ color: '#cbd5e1', flex: 1 }}>
        {log.message}
      </span>
    </div>
  );
}

export default function LogViewer({ logs = [], streaming = false, loading = false, anomalies = [], newLogIndex = -1 }) {
  const bottomRef = useRef(null);

  // Auto-scroll to bottom when streaming
  useEffect(() => {
    if (streaming && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, streaming]);

  return (
    <div style={{
      background:   'var(--bg-card)',
      border:       '1px solid var(--border)',
      borderRadius: '8px',
      overflow:     'hidden',
    }}>
      {/* Terminal title bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 14px',
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {['#ef4444','#eab308','#22c55e'].map((c, i) => (
            <span key={i} style={{ width: '10px', height: '10px', borderRadius: '50%', background: c, opacity: 0.7 }} />
          ))}
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '6px' }}>
            {streaming ? 'cloudwatch.logs — live stream' : 'cloudwatch.logs — snapshot'}
          </span>
          {streaming && (
            <span style={{
              width: '7px', height: '7px', borderRadius: '50%',
              background: '#22c55e', marginLeft: '4px',
              animation: 'pulse-ring 1s infinite',
              display: 'inline-block',
            }} />
          )}
        </div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)' }}>
          {logs.length} lines
        </span>
      </div>

      {/* Anomaly pills */}
      {anomalies.length > 0 && (
        <div style={{
          padding: '7px 14px',
          background: 'rgba(239,68,68,0.04)',
          borderBottom: '1px solid rgba(239,68,68,0.12)',
          display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center',
        }}>
          <span style={{ fontSize: '10px', color: '#ef4444', fontFamily: 'var(--font-mono)', marginRight: '2px' }}>⚡</span>
          {anomalies.map((a, i) => (
            <span key={i} style={{
              fontSize: '10.5px', padding: '2px 8px',
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: '3px', color: '#fca5a5',
              fontFamily: 'var(--font-mono)',
            }}>{a}</span>
          ))}
        </div>
      )}

      {/* Log body */}
      <div style={{
        height: '380px', overflowY: 'auto',
        padding: '10px 10px',
        background: '#05080f',
      }}>
        {loading && !streaming ? (
          <div style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ animation: 'blink 1s infinite' }}>▋</span> Fetching logs...
          </div>
        ) : logs.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
            Select a scenario and click <strong style={{ color: '#3b82f6' }}>Stream Logs</strong> or <strong style={{ color: '#3b82f6' }}>Analyze Logs</strong>
          </div>
        ) : (
          <>
            {logs.map((log, i) => (
              <LogLine key={i} log={log} index={i} isNew={i === newLogIndex} />
            ))}
            {streaming && (
              <div style={{ color: '#22c55e', fontFamily: 'var(--font-mono)', fontSize: '11px', padding: '4px 6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ animation: 'blink 0.8s infinite' }}>▋</span>
                incoming...
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>
    </div>
  );
}
