// RCAPanel.jsx — displays structured AI root cause analysis result
import React from 'react';
import SeverityBadge from './SeverityBadge';

function Section({ icon, title, children, accent = false }) {
  return (
    <div style={{
      padding:      '16px',
      background:   accent ? 'rgba(59,130,246,0.04)' : 'transparent',
      borderBottom: '1px solid var(--border)',
    }}>
      <div style={{
        display:      'flex',
        alignItems:   'center',
        gap:          '8px',
        marginBottom: '8px',
      }}>
        <span style={{ fontSize: '16px' }}>{icon}</span>
        <span style={{
          fontFamily:    'var(--font-mono)',
          fontSize:      '11px',
          fontWeight:    700,
          letterSpacing: '0.1em',
          color:         'var(--accent-cyan)',
          textTransform: 'uppercase',
        }}>
          {title}
        </span>
      </div>
      <div style={{ color: 'var(--text-primary)', fontSize: '14px', lineHeight: 1.7 }}>
        {children}
      </div>
    </div>
  );
}

function FixSteps({ text }) {
  // Split bullet points
  const steps = text
    .split('\n')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {steps.map((step, i) => {
        const clean = step.replace(/^[•\-\*]\s*/, '');
        return (
          <div key={i} style={{
            display:    'flex',
            gap:        '10px',
            alignItems: 'flex-start',
          }}>
            <span style={{
              flexShrink:   0,
              width:        '22px',
              height:       '22px',
              background:   'rgba(59,130,246,0.1)',
              border:       '1px solid rgba(59,130,246,0.2)',
              borderRadius: '4px',
              display:      'flex',
              alignItems:   'center',
              justifyContent: 'center',
              fontSize:     '11px',
              fontFamily:   'var(--font-mono)',
              color:        'var(--accent-blue)',
              fontWeight:   700,
            }}>
              {i + 1}
            </span>
            <span style={{ color: '#cbd5e1', fontSize: '13px', lineHeight: 1.6 }}>{clean}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function RCAPanel({ result, loading = false }) {
  if (loading) {
    return (
      <div style={{
        background:   'var(--bg-card)',
        border:       '1px solid var(--border)',
        borderRadius: '8px',
        padding:      '40px',
        textAlign:    'center',
      }}>
        <div style={{
          width:      '40px',
          height:     '40px',
          border:     '2px solid var(--border)',
          borderTop:  '2px solid var(--accent-blue)',
          borderRadius: '50%',
          margin:     '0 auto 16px',
          animation:  'spin 0.8s linear infinite',
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <div style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
          Gemini is analyzing your logs...
        </div>
        <div style={{ color: 'var(--text-dim)', fontSize: '12px', marginTop: '8px' }}>
          Identifying root cause · Correlating anomalies · Generating fix
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div style={{
        background:   'var(--bg-card)',
        border:       '1px solid var(--border)',
        borderRadius: '8px',
        padding:      '40px',
        textAlign:    'center',
        color:        'var(--text-dim)',
        fontFamily:   'var(--font-mono)',
        fontSize:     '13px',
      }}>
        <div style={{ fontSize: '32px', marginBottom: '12px' }}>🔍</div>
        No analysis yet — click <strong style={{ color: 'var(--accent-blue)' }}>Analyze Logs</strong> to run AI RCA
      </div>
    );
  }

  const sevColor = {
    CRITICAL: 'var(--sev-critical)',
    HIGH:     'var(--sev-high)',
    MEDIUM:   'var(--sev-medium)',
    LOW:      'var(--sev-low)',
  }[result.severity] || 'var(--sev-medium)';

  return (
    <div style={{
      background:   'var(--bg-card)',
      border:       `1px solid ${sevColor}40`,
      borderRadius: '8px',
      overflow:     'hidden',
      animation:    'fade-up 0.4s ease',
    }}>
      {/* Header */}
      <div style={{
        padding:        '14px 16px',
        background:     `linear-gradient(135deg, ${sevColor}12, transparent)`,
        borderBottom:   `1px solid ${sevColor}30`,
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px', color: sevColor }}>
            AI ROOT CAUSE ANALYSIS
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
            via Gemini
          </span>
        </div>
        <SeverityBadge severity={result.severity} large />
      </div>

      {/* Root Cause */}
      <Section icon="🎯" title="Root Cause" accent>
        <strong style={{ color: sevColor, fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
          {result.root_cause}
        </strong>
      </Section>

      {/* Reason */}
      <Section icon="🔗" title="Reason / Chain of Events">
        <p style={{ color: '#94a3b8', fontSize: '13px', lineHeight: 1.7 }}>
          {result.reason}
        </p>
      </Section>

      {/* Fix */}
      <Section icon="🔧" title="Suggested Fix">
        <FixSteps text={result.fix} />
      </Section>

      {/* Stats footer */}
      <div style={{
        display:   'flex',
        gap:       '24px',
        padding:   '12px 16px',
        background: 'var(--bg-panel)',
        fontSize:  '12px',
        fontFamily: 'var(--font-mono)',
        color:     'var(--text-secondary)',
      }}>
        <span>📋 {result.log_count} logs analyzed</span>
        <span>⚡ {result.anomalies_detected?.length || 0} anomalies</span>
        <span style={{ marginLeft: 'auto', color: 'var(--text-dim)' }}>
          {new Date().toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
