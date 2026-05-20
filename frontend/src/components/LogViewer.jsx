import React, { useRef, useEffect, useState, useMemo } from 'react';
import { Search, Play, Pause, AlertTriangle, ShieldAlert, Cpu, Terminal } from 'lucide-react';

const LEVEL_COLORS = {
  CRITICAL: '#ef4444',
  FATAL:    '#ef4444',
  ERROR:    '#f97316',
  WARN:     '#eab308',
  WARNING:  '#eab308',
  INFO:     '#3b82f6',
  DEBUG:    '#64748b',
};

const LEVEL_BG = {
  CRITICAL: 'rgba(239,68,68,0.06)',
  FATAL:    'rgba(239,68,68,0.06)',
  ERROR:    'rgba(249,115,22,0.04)',
  WARN:     'rgba(234,179,8,0.03)',
  WARNING:  'rgba(234,179,8,0.03)',
};

function LogLine({ log, index, isNew = false }) {
  const color = LEVEL_COLORS[log.level] || '#64748b';
  const bg    = LEVEL_BG[log.level]    || 'transparent';

  return (
    <div style={{
      display:     'flex',
      gap:         '12px',
      padding:     '4px 8px',
      borderRadius: '4px',
      background:  bg,
      borderLeft:  bg !== 'transparent' ? `3px solid ${color}80` : '3px solid transparent',
      animation:   isNew ? 'fade-up 0.2s ease both' : 'none',
      fontFamily:  'var(--font-mono)',
      fontSize:    '12px',
      lineHeight:  '1.6',
      transition:  'background 0.2s',
    }}>
      {/* Line number */}
      <span style={{ color: 'var(--text-dim)', flexShrink: 0, width: '28px', textAlign: 'right', userSelect: 'none' }}>
        {index + 1}
      </span>
      
      {/* Timestamp */}
      <span style={{ color: '#475569', flexShrink: 0, fontSize: '11px', whiteSpace: 'nowrap' }}>
        {log.timestamp?.replace('T', ' ').replace('Z', '').slice(11)}
      </span>
      
      {/* Level */}
      <span style={{
        color, fontWeight: 700, flexShrink: 0,
        width: '68px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em'
      }}>
        {log.level}
      </span>
      
      {/* Service */}
      <span style={{
        color: 'var(--accent-cyan)', flexShrink: 0,
        width: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        fontSize: '11px',
      }}>
        [{log.service}]
      </span>
      
      {/* Message */}
      <span style={{ color: '#e2e8f0', flex: 1, wordBreak: 'break-all' }}>
        {log.message}
      </span>
    </div>
  );
}

export default function LogViewer({ 
  logs = [], 
  streaming = false, 
  loading = false, 
  anomalies = [], 
  newLogIndex = -1,
  activeFilter = null, // node filter passed down from Topology component
  onClearFilter = null
}) {
  const bottomRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [autoScroll, setAutoScroll] = useState(true);

  // Auto-scroll to bottom when new logs arrive, if autoScroll is enabled
  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, autoScroll]);

  // Handle filtering
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // 1. Text filter
      const matchesSearch = searchQuery.trim() === '' || 
        log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.service.toLowerCase().includes(searchQuery.toLowerCase());

      // 2. Level filter
      const matchesLevel = selectedLevel === 'ALL' || log.level === selectedLevel;

      // 3. Service mesh topology filter (node selection)
      const matchesServiceNode = activeFilter === null || log.service.toLowerCase() === activeFilter.toLowerCase();

      return matchesSearch && matchesLevel && matchesServiceNode;
    });
  }, [logs, searchQuery, selectedLevel, activeFilter]);

  const uniqueServices = useMemo(() => {
    const svcs = new Set(logs.map(l => l.service));
    return Array.from(svcs);
  }, [logs]);

  return (
    <div style={{
      background:   'var(--bg-card)',
      border:       '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      overflow:     'hidden',
      display:      'flex',
      flexDirection: 'column',
    }}>
      {/* Terminal Title Bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px',
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border)',
        flexWrap: 'wrap',
        gap: '10px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {['#ef4444','#eab308','#22c55e'].map((c, i) => (
            <span key={i} style={{ width: '10px', height: '10px', borderRadius: '50%', background: c, opacity: 0.7 }} />
          ))}
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '6px' }}>
            <Terminal size={14} />
            {streaming ? 'cloudwatch.logs — streaming' : 'cloudwatch.logs — snapshot'}
          </span>
          {streaming && (
            <span style={{
              width: '6px', height: '6px', borderRadius: '50%',
              background: 'var(--status-online)', marginLeft: '4px',
              animation: 'pulse-ring 1s infinite',
              display: 'inline-block',
            }} />
          )}
        </div>

        {/* Console Controls */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {activeFilter && (
            <span style={{
              fontSize: '10px', fontFamily: 'var(--font-mono)',
              color: 'var(--accent-cyan)', background: 'rgba(6,182,212,0.08)',
              border: '1px solid rgba(6,182,212,0.2)', padding: '2px 8px', borderRadius: '4px',
              display: 'flex', alignItems: 'center', gap: '6px'
            }}>
              Node: {activeFilter}
              <button 
                onClick={onClearFilter} 
                style={{ background: 'none', border: 'none', color: 'var(--status-error)', cursor: 'pointer', padding: 0, fontWeight: 700 }}
              >
                ✕
              </button>
            </span>
          )}
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            title={autoScroll ? "Pause autoscroll" : "Resume autoscroll"}
            style={{
              padding: '4px 8px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {autoScroll ? <Pause size={12} /> : <Play size={12} />}
            {autoScroll ? 'Scroll: Live' : 'Scroll: Paused'}
          </button>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)' }}>
            {filteredLogs.length} / {logs.length} lines
          </span>
        </div>
      </div>

      {/* Advanced Filter Sub-Bar */}
      <div style={{
        padding: '8px 12px',
        background: 'rgba(8,13,26,0.5)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        gap: '12px',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}>
        {/* Search Input */}
        <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
          <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex' }}>
            <Search size={14} />
          </span>
          <input
            type="text"
            placeholder="Search log messages or service tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px 6px 32px',
              fontSize: '12px',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: '4px',
              color: '#fff',
            }}
          />
        </div>

        {/* Severity Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>Severity:</span>
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            style={{
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: '4px',
              padding: '5px 8px',
              fontSize: '11px',
              color: '#fff',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <option value="ALL">ALL LEVELS</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="ERROR">ERROR</option>
            <option value="WARN">WARN</option>
            <option value="INFO">INFO</option>
            <option value="DEBUG">DEBUG</option>
          </select>
        </div>
      </div>

      {/* Anomalies indicators inside log view */}
      {anomalies.length > 0 && (
        <div style={{
          padding: '6px 14px',
          background: 'rgba(239,68,68,0.03)',
          borderBottom: '1px solid rgba(239,68,68,0.12)',
          display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center',
        }}>
          <span style={{ fontSize: '10px', color: '#ef4444', fontFamily: 'var(--font-mono)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <ShieldAlert size={12} /> ANOMALIES DETECTED:
          </span>
          {anomalies.map((a, i) => (
            <span key={i} style={{
              fontSize: '10px', padding: '2px 8px',
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: '3px', color: '#fca5a5',
              fontFamily: 'var(--font-mono)',
            }}>{a}</span>
          ))}
        </div>
      )}

      {/* Log lines body container */}
      <div style={{
        height: '380px', overflowY: 'auto',
        padding: '12px',
        background: '#040712',
      }}>
        {loading && !streaming ? (
          <div style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ animation: 'blink 1s infinite' }}>▋</span> Fetching stream snapshots...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: '12px', padding: '20px', textAlign: 'center' }}>
            {logs.length === 0 
              ? 'Select scenario and initiate "Stream Logs" command.' 
              : 'No log lines matched the current filter conditions.'}
          </div>
        ) : (
          <>
            {filteredLogs.map((log, i) => (
              <LogLine key={i} log={log} index={i} isNew={i === newLogIndex} />
            ))}
            {streaming && (
              <div style={{ color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)', fontSize: '11px', padding: '6px 8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ animation: 'blink 0.8s infinite' }}>▋</span>
                listening on telemetry stream...
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>
    </div>
  );
}
