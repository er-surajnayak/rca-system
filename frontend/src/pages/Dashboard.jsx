// Dashboard.jsx — main page with scenario selector + live log streaming
import React, { useState, useEffect, useCallback, useRef } from 'react';
import ControlPanel  from '../components/ControlPanel';
import LogViewer     from '../components/LogViewer';
import RCAPanel      from '../components/RCAPanel';
import MetricsChart  from '../components/MetricsChart';
import { getLogs, analyzeLogs, healthCheck, getScenarios, streamLogs } from '../api';

const DEFAULT_SETTINGS = {
  logGroup:   '/aws/rca-demo/app',
  minutes:    30,
  sampleMode: true,
  useRag:     false,
  liveReplay: true,              // stream logs by default
  scenario:   'db_timeout',
};

const SCENARIO_COLORS = {
  db_timeout: '#3b82f6',
  cpu_spike:  '#f97316',
  bad_deploy: '#ef4444',
  network:    '#8b5cf6',
  cascade:    '#ec4899',
};

export default function Dashboard() {
  const [settings,       setSettings]       = useState(DEFAULT_SETTINGS);
  const [logs,           setLogs]           = useState([]);
  const [anomalies,      setAnomalies]      = useState([]);
  const [rcaResult,      setRcaResult]      = useState(null);
  const [loading,        setLoading]        = useState(false);
  const [analyzing,      setAnalyzing]      = useState(false);
  const [streaming,      setStreaming]       = useState(false);
  const [newLogIndex,    setNewLogIndex]    = useState(-1);
  const [error,          setError]          = useState('');
  const [backendStatus,  setBackendStatus]  = useState('checking');
  const [scenarios,      setScenarios]      = useState([]);
  const [lastAnalyzedAt, setLastAnalyzedAt] = useState(null);
  const cleanupStreamRef = useRef(null);

  // ── Init ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    healthCheck()
      .then(() => setBackendStatus('online'))
      .catch(() => setBackendStatus('offline'));

    getScenarios()
      .then(setScenarios)
      .catch(() => setScenarios([
        { id: 'db_timeout', label: 'DB Connection Pool Exhaustion' },
        { id: 'cpu_spike',  label: 'CPU Spike & Memory Pressure'   },
        { id: 'bad_deploy', label: 'Bad Deployment → 500 Error Storm' },
        { id: 'network',    label: 'Network Partition & AZ Isolation' },
        { id: 'cascade',    label: 'Microservice Cascade Failure'   },
      ]));
  }, []);

  // Reset logs when scenario changes
  useEffect(() => {
    setLogs([]);
    setAnomalies([]);
    setRcaResult(null);
    setNewLogIndex(-1);
    if (cleanupStreamRef.current) {
      cleanupStreamRef.current();
      cleanupStreamRef.current = null;
    }
    setStreaming(false);
  }, [settings.scenario]);

  // ── Fetch logs (snapshot mode) ────────────────────────────────────────────
  const handleFetchLogs = useCallback(async () => {
    if (settings.liveReplay) {
      // Live replay via SSE
      if (cleanupStreamRef.current) cleanupStreamRef.current();
      setLogs([]);
      setAnomalies([]);
      setStreaming(true);
      setError('');

      const cleanup = streamLogs({
        logGroup:   settings.logGroup,
        minutes:    settings.minutes,
        sampleMode: settings.sampleMode,
        scenario:   settings.scenario,
        onMeta: ({ anomalies: a }) => { setAnomalies(a || []); },
        onLog:  (log) => {
          setLogs(prev => {
            setNewLogIndex(prev.length);
            return [...prev, log];
          });
        },
        onDone:  () => { setStreaming(false); },
        onError: () => { setStreaming(false); setError('Stream connection failed'); },
      });
      cleanupStreamRef.current = cleanup;
    } else {
      // Snapshot mode
      setLoading(true);
      setError('');
      try {
        const data = await getLogs(settings.logGroup, settings.minutes, settings.sampleMode, settings.scenario);
        setLogs(data.logs || []);
        setAnomalies(data.anomalies || []);
      } catch (err) {
        setError(err.response?.data?.detail || err.message || 'Failed to fetch logs');
      } finally {
        setLoading(false);
      }
    }
  }, [settings]);

  // ── Analyze ───────────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(async () => {
    setAnalyzing(true);
    setError('');
    // If no logs yet and live replay is on, stream first then analyze
    if (logs.length === 0 && settings.liveReplay) {
      // stream quickly (snapshot) for the analysis context
      try {
        const data = await getLogs(settings.logGroup, settings.minutes, settings.sampleMode, settings.scenario);
        setLogs(data.logs || []);
        setAnomalies(data.anomalies || []);
      } catch (_) {}
    }
    try {
      const result = await analyzeLogs({
        logGroup:   settings.logGroup,
        minutes:    settings.minutes,
        sampleMode: settings.sampleMode,
        useRag:     settings.useRag,
        scenario:   settings.scenario,
      });
      if (result.raw_logs_preview?.length && logs.length === 0) {
        setLogs(result.raw_logs_preview);
        setAnomalies(result.anomalies_detected || []);
      }
      setRcaResult(result);
      setLastAnalyzedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  }, [settings, logs.length]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const accentColor  = SCENARIO_COLORS[settings.scenario] || '#3b82f6';
  const severityGlow = {
    CRITICAL: 'rgba(239,68,68,0.07)',
    HIGH:     'rgba(249,115,22,0.05)',
    MEDIUM:   'rgba(234,179,8,0.05)',
    LOW:      'rgba(34,197,94,0.05)',
  }[rcaResult?.severity] || `${accentColor}08`;

  return (
    <div style={{
      minHeight:  '100vh',
      background: `radial-gradient(ellipse 80% 35% at 50% 0%, ${severityGlow}, transparent)`,
      transition: 'background 0.6s ease',
    }}>

      {/* ── Nav ──────────────────────────────────────────────────────────── */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '13px 28px',
        borderBottom: '1px solid var(--border)',
        background: 'rgba(8,12,20,0.92)',
        backdropFilter: 'blur(12px)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '32px', height: '32px',
            background: `linear-gradient(135deg, ${accentColor}, #06b6d4)`,
            borderRadius: '8px', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '16px',
            transition: 'background 0.3s',
          }}>⚡</div>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px', letterSpacing: '0.06em' }}>
              RCA SYSTEM
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              AI-Powered Cloud Failure Analysis
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          {lastAnalyzedAt && (
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              Last analysis: {lastAnalyzedAt}
            </span>
          )}
          <span style={{
            fontSize: '10px', fontFamily: 'var(--font-mono)',
            color: 'var(--text-dim)', padding: '3px 8px',
            border: '1px solid var(--border)', borderRadius: '4px',
          }}>
            Gemini 1.5 Flash
          </span>
        </div>
      </nav>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <main style={{ maxWidth: '1440px', margin: '0 auto', padding: '20px 24px' }}>

        {/* Error banner */}
        {error && (
          <div style={{
            padding: '11px 16px', marginBottom: '14px',
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: '6px', color: '#fca5a5',
            fontFamily: 'var(--font-mono)', fontSize: '12px',
            display: 'flex', justifyContent: 'space-between',
          }}>
            <span>⚠️  {error}</span>
            <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>✕</button>
          </div>
        )}

        {/* Control panel */}
        <ControlPanel
          onFetchLogs={handleFetchLogs}
          onAnalyze={handleAnalyze}
          loading={loading}
          analyzing={analyzing}
          streaming={streaming}
          backendStatus={backendStatus}
          settings={settings}
          onSettingsChange={setSettings}
          scenarios={scenarios}
        />

        {/* Two-column layout */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginBottom: '18px' }}>

          {/* Left: logs + chart */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <SectionLabel
              left={
                <>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: accentColor, letterSpacing: '0.12em' }}>LOG STREAM</span>
                  {streaming && <LiveBadge />}
                </>
              }
              right={anomalies.length > 0 && (
                <span style={{
                  fontSize: '10px', fontFamily: 'var(--font-mono)',
                  color: '#ef4444', padding: '2px 8px',
                  background: 'rgba(239,68,68,0.08)',
                  borderRadius: '3px',
                }}>
                  {anomalies.length} anomaly pattern{anomalies.length > 1 ? 's' : ''}
                </span>
              )}
            />
            <LogViewer
              logs={logs}
              loading={loading}
              streaming={streaming}
              anomalies={anomalies}
              newLogIndex={newLogIndex}
            />
            <MetricsChart logs={logs} accentColor={accentColor} />
          </div>

          {/* Right: RCA */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <SectionLabel
              left={<span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: accentColor, letterSpacing: '0.12em' }}>AI ROOT CAUSE ANALYSIS</span>}
            />
            <RCAPanel result={rcaResult} loading={analyzing} />

            {/* Stats row */}
            {rcaResult && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                {[
                  { label: 'Logs Analyzed', value: rcaResult.log_count, icon: '📋' },
                  { label: 'Anomalies',     value: rcaResult.anomalies_detected?.length, icon: '⚡' },
                  { label: 'Severity',      value: rcaResult.severity, icon: '🔴' },
                ].map(card => (
                  <div key={card.label} style={{
                    background: 'var(--bg-card)', border: '1px solid var(--border)',
                    borderRadius: '6px', padding: '12px', textAlign: 'center',
                  }}>
                    <div style={{ fontSize: '18px', marginBottom: '3px' }}>{card.icon}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '17px' }}>{card.value}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>{card.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Anomaly detail strip */}
        {anomalies.length > 0 && (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(239,68,68,0.18)',
            borderRadius: '8px', padding: '14px 16px',
          }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: '#ef4444', letterSpacing: '0.12em', marginBottom: '10px' }}>
              DETECTED ANOMALY PATTERNS
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {anomalies.map((a, i) => (
                <div key={i} style={{
                  padding: '7px 13px',
                  background: 'rgba(239,68,68,0.06)',
                  border: '1px solid rgba(239,68,68,0.18)',
                  borderRadius: '5px', fontSize: '12px',
                  color: '#fca5a5', fontFamily: 'var(--font-mono)',
                }}>
                  ⚡ {a}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{
          marginTop: '28px', textAlign: 'center',
          fontFamily: 'var(--font-mono)', fontSize: '10px',
          color: 'var(--text-dim)', padding: '14px',
          borderTop: '1px solid var(--border)',
        }}>
          AI RCA System · FastAPI + Simulation Engine + Google Gemini · 5 failure scenarios
        </div>
      </main>
    </div>
  );
}

function SectionLabel({ left, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>{left}</div>
      {right && <div>{right}</div>}
    </div>
  );
}

function LiveBadge() {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      padding: '2px 8px', borderRadius: '3px',
      background: 'rgba(34,197,94,0.1)',
      border: '1px solid rgba(34,197,94,0.25)',
      fontSize: '10px', fontFamily: 'var(--font-mono)', color: '#22c55e',
    }}>
      <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#22c55e', animation: 'pulse-ring 1s infinite', display: 'inline-block' }} />
      LIVE
    </span>
  );
}
