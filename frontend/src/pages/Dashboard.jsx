// Dashboard.jsx — Main Observatory and Incident Monitoring Center
import React, { useState, useEffect, useCallback, useRef } from 'react';
import ControlPanel      from '../components/ControlPanel';
import LogViewer         from '../components/LogViewer';
import RCAPanel          from '../components/RCAPanel';
import MetricsChart      from '../components/MetricsChart';
import StatusCards       from '../components/StatusCards';
import ServiceTopology   from '../components/ServiceTopology';
import IncidentTimeline  from '../components/IncidentTimeline';
import Login             from './Login';
import { getLogs, analyzeLogs, healthCheck, getScenarios, streamLogs } from '../api';

// Simulation utilities
import {
  generateMetricsHistory,
  generateCurrentMetrics,
  appendMetricPoint
} from '../utils/metricsSimulator';

import {
  startLogSimulation,
  generateLogBurst
} from '../utils/logSimulator';

const DEFAULT_SETTINGS = {
  logGroup:   '/aws/rca-demo/app',
  minutes:    30,
  sampleMode: true,
  useRag:     true,
  liveReplay: true,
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
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('isAuthenticated') === 'true';
  });
  
  const [settings,       setSettings]       = useState(DEFAULT_SETTINGS);
  const [logs,           setLogs]           = useState([]);
  const [anomalies,      setAnomalies]      = useState([]);
  const [rcaResult,      setRcaResult]      = useState(null);
  const [loading,        setLoading]        = useState(false);
  const [analyzing,      setAnalyzing]      = useState(false);
  const [streaming,      setStreaming]      = useState(false);
  const [newLogIndex,    setNewLogIndex]    = useState(-1);
  const [error,          setError]          = useState('');
  const [backendStatus,  setBackendStatus]  = useState('checking');
  const [scenarios,      setScenarios]      = useState([]);
  const [lastAnalyzedAt, setLastAnalyzedAt] = useState(null);
  
  // Custom dashboard additions
  const [metrics,        setMetrics]        = useState(null);
  const [metricsHistory, setMetricsHistory] = useState([]);
  const [activeFilter,   setActiveFilter]   = useState(null); // Node clicked in topology map

  const cleanupStreamRef = useRef(null);

  // ── Init & Auth ───────────────────────────────────────────────────────────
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

  // ── Telemetry history generation ──────────────────────────────────────────
  useEffect(() => {
    // Generate initial history and current metric card stats on scenario change
    const hist = generateMetricsHistory(settings.scenario);
    setMetricsHistory(hist);
    setMetrics(generateCurrentMetrics(settings.scenario, true));
  }, [settings.scenario]);

  // ── Live telemetry scrolling effect ───────────────────────────────────────
  useEffect(() => {
    if (!streaming) return;
    const interval = setInterval(() => {
      setMetricsHistory(prev => appendMetricPoint(prev, settings.scenario, true));
      setMetrics(generateCurrentMetrics(settings.scenario, true));
    }, 2000);
    return () => clearInterval(interval);
  }, [streaming, settings.scenario]);

  // Reset logs when scenario changes
  useEffect(() => {
    setLogs([]);
    setAnomalies([]);
    setRcaResult(null);
    setNewLogIndex(-1);
    setActiveFilter(null);
    if (cleanupStreamRef.current) {
      cleanupStreamRef.current();
      cleanupStreamRef.current = null;
    }
    setStreaming(false);
  }, [settings.scenario]);

  // Clean up streaming on unmount
  useEffect(() => {
    return () => {
      if (cleanupStreamRef.current) cleanupStreamRef.current();
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated');
    setIsAuthenticated(false);
  };

  // ── Start Simulation logs fallback helper ──────────────────────────────────
  const startSimulatedLogs = useCallback(() => {
    // Generate initial log burst
    const burst = generateLogBurst(settings.scenario, 20);
    setLogs(burst);
    
    // Auto populate basic anomalies
    const anomalySet = {
      db_timeout: ['Connection pool exhausted', '503 Service Unavailable'],
      cpu_spike: ['CPU utilization: 99%', 'worker threads exhausted'],
      bad_deploy: ['NullPointerException', 'Checkout failure rate spiked'],
      network: ['Connection refused to auth-service', 'AZ isolation detected'],
      cascade: ['Thread pool exhausted', 'auth-service unhealthy'],
    }[settings.scenario] || [];
    setAnomalies(anomalySet);

    const cleanup = startLogSimulation({
      scenario: settings.scenario,
      onLog: (log) => {
        setLogs(prev => {
          setNewLogIndex(prev.length);
          return [...prev, log];
        });
      },
      minInterval: 800,
      maxInterval: 1800
    });
    cleanupStreamRef.current = cleanup;
  }, [settings.scenario]);

  // ── Fetch logs (snapshot / stream mode) ───────────────────────────────────
  const handleFetchLogs = useCallback(async () => {
    if (cleanupStreamRef.current) cleanupStreamRef.current();
    setLogs([]);
    setAnomalies([]);
    setStreaming(true);
    setError('');

    if (settings.liveReplay) {
      if (backendStatus === 'online') {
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
          onError: () => { 
            console.warn('Backend stream failed. Falling back to local simulation.');
            startSimulatedLogs();
          },
        });
        cleanupStreamRef.current = cleanup;
      } else {
        startSimulatedLogs();
      }
    } else {
      // Snapshot mode
      setLoading(true);
      setError('');
      try {
        if (backendStatus === 'online') {
          const data = await getLogs(settings.logGroup, settings.minutes, settings.sampleMode, settings.scenario);
          setLogs(data.logs || []);
          setAnomalies(data.anomalies || []);
        } else {
          // Simulate offline snapshots
          setLogs(generateLogBurst(settings.scenario, 40));
          setAnomalies({
            db_timeout: ['Connection pool exhausted'],
            cpu_spike: ['CPU utilization: 99%'],
            bad_deploy: ['NullPointerException'],
            network: ['AZ isolation detected'],
            cascade: ['Thread pool exhausted'],
          }[settings.scenario] || []);
        }
      } catch (err) {
        setError(err.response?.data?.detail || err.message || 'Failed to fetch logs');
      } finally {
        setLoading(false);
      }
    }
  }, [settings, backendStatus, startSimulatedLogs]);

  // ── Analyze ───────────────────────────────────────────────────────────────
  const handleAnalyze = useCallback(async () => {
    setAnalyzing(true);
    setError('');
    
    // Seed initial logs if they don't exist
    if (logs.length === 0) {
      if (backendStatus === 'online') {
        try {
          const data = await getLogs(settings.logGroup, settings.minutes, settings.sampleMode, settings.scenario);
          setLogs(data.logs || []);
          setAnomalies(data.anomalies || []);
        } catch (_) {}
      } else {
        setLogs(generateLogBurst(settings.scenario, 20));
      }
    }

    try {
      if (backendStatus === 'online') {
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
      } else {
        // Build simulated RCA result
        setTimeout(() => {
          const mockResult = {
            root_cause: {
              db_timeout: 'PostgreSQL primary thread pool exhausted due to locking pending queries.',
              cpu_spike: 'Node scheduling throttling caused by thread-context switching spike in container.',
              bad_deploy: 'Checkout service failed due to v2.3.1 NullPointerException exception leak.',
              network: 'VPC network routing table partitioned us-east-1b availability zone.',
              cascade: 'Cascading latency in authentication service blocked main gateway order threads.',
            }[settings.scenario] || 'Unknown service failure.',
            reason: {
              db_timeout: 'Slow-running query lockups saturated available DB connections (50/50 limits reached). All api-gateway endpoints dependent on order operations timed out cascading error codes.',
              cpu_spike: 'Host node CPU reached 94% threshold scheduler limits. Web server thread allocation starved and terminated active socket connections.',
              bad_deploy: 'Deploy script rollouts updated Kubernetes deployment specs to broken release tag v2.3.1. Null cart objects on checkout trigger runtime failures.',
              network: 'Partition between VPC endpoints broke routing channels between api-gateway and backend database services in us-east-1b.',
              cascade: 'Token verification requests experienced high processing lag, locking order-service call stacks, which subsequently blocked payment gateways.',
            }[settings.scenario],
            fix: 'Check suggested Playbook actions.',
            severity: settings.scenario === 'network' ? 'MEDIUM' : 'CRITICAL',
            anomalies_detected: anomalies,
            log_count: logs.length || 30,
            scenario: settings.scenario,
            scenario_label: scenarios.find(s => s.id === settings.scenario)?.label || 'System Anomaly',
          };
          setRcaResult(mockResult);
          setAnalyzing(false);
          setLastAnalyzedAt(new Date().toLocaleTimeString());
        }, 1200);
        return; // handleAnalyze finishes in timeout callback
      }
      setLastAnalyzedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Analysis failed');
    } finally {
      if (backendStatus === 'online') {
        setAnalyzing(false);
      }
    }
  }, [settings, logs, backendStatus, anomalies, scenarios]);

  // Authentication gate
  if (!isAuthenticated) {
    return <Login onLoginSuccess={() => setIsAuthenticated(true)} />;
  }

  // ── Derived styling ───────────────────────────────────────────────────────
  const accentColor  = SCENARIO_COLORS[settings.scenario] || '#3b82f6';
  const severityGlow = {
    CRITICAL: 'rgba(239,68,68,0.08)',
    HIGH:     'rgba(249,115,22,0.06)',
    MEDIUM:   'rgba(234,179,8,0.06)',
    LOW:      'rgba(34,197,94,0.06)',
  }[rcaResult?.severity] || `${accentColor}08`;

  return (
    <div style={{
      minHeight:  '100vh',
      background: `radial-gradient(ellipse 80% 35% at 50% 0%, ${severityGlow}, transparent)`,
      transition: 'background 0.6s ease',
      backgroundColor: 'var(--bg-base)',
      color: 'var(--text-primary)',
    }}>

      {/* ── Nav ──────────────────────────────────────────────────────────── */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '13px 28px',
        borderBottom: '1px solid var(--border)',
        background: 'rgba(8,12,20,0.92)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '32px', height: '32px',
            background: `linear-gradient(135deg, ${accentColor}, #06b6d4)`,
            borderRadius: '8px', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '16px',
            transition: 'background 0.3s',
            color: '#fff',
            boxShadow: `0 0 12px ${accentColor}50`,
          }}>⚡</div>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '13px', letterSpacing: '0.06em', color: 'var(--text-primary)' }}>
              AIOPS MONITORING CENTER
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              Enterprise Anomaly Detection & Observability Mesh
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          {lastAnalyzedAt && (
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              Analyzed: {lastAnalyzedAt}
            </span>
          )}
          <span style={{
            fontSize: '10px', fontFamily: 'var(--font-mono)',
            color: 'var(--text-dim)', padding: '3px 8px',
            border: '1px solid var(--border)', borderRadius: '4px',
            background: 'rgba(255,255,255,0.02)',
          }}>
            Engine: Gemini AIOps
          </span>
          <button
            onClick={handleLogout}
            style={{
              padding: '6px 12px',
              fontSize: '11px',
              fontWeight: 600,
              color: '#fff',
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(239,68,68,0.2)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(239,68,68,0.1)'}
          >
            Sign Out
          </button>
        </div>
      </nav>

      {/* ── Main Layout Content ─────────────────────────────────────────── */}
      <main style={{ maxWidth: '1600px', margin: '0 auto', padding: '24px' }}>

        {/* Global Error Banner */}
        {error && (
          <div style={{
            padding: '12px 16px', marginBottom: '16px',
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: 'var(--radius-md)', color: '#fca5a5',
            fontFamily: 'var(--font-mono)', fontSize: '12px',
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span>⚠️ Telemetry error: {error}</span>
            <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 700 }}>✕</button>
          </div>
        )}

        {/* System Settings & Scenarios Controller */}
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

        {/* Live Status Cards (KPI telemetry strip) */}
        <StatusCards metrics={metrics} history={metricsHistory} loading={loading && !streaming} />

        {/* Two-column layout grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(680px, 1fr))',
          gap: '20px',
          alignItems: 'start',
        }}>

          {/* Left Column: Observability & Network Topology */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* Service Dependency Mesh Node Graph */}
            <ServiceTopology 
              scenario={settings.scenario} 
              activeFilter={activeFilter}
              onNodeClick={setActiveFilter}
            />

            {/* Incident progression timeline map */}
            <IncidentTimeline scenario={settings.scenario} />

            {/* Time-series Resource Metrics Chart */}
            <MetricsChart 
              history={metricsHistory} 
              activeFilter={activeFilter}
            />
            
          </div>

          {/* Right Column: Deep Forensic Analysis (Logs & AI Root Cause) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* CloudWatch Logs View Terminal */}
            <LogViewer
              logs={logs}
              loading={loading}
              streaming={streaming}
              anomalies={anomalies}
              newLogIndex={newLogIndex}
              activeFilter={activeFilter}
              onClearFilter={() => setActiveFilter(null)}
            />

            {/* Explainable AI Analysis Panel */}
            <RCAPanel result={rcaResult} loading={analyzing} />

          </div>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: '36px', textAlign: 'center',
          fontFamily: 'var(--font-mono)', fontSize: '11px',
          color: 'var(--text-dim)', padding: '18px',
          borderTop: '1px solid var(--border)',
        }}>
          AIOps Incident Diagnostics Platform · FastAPI Backend + Deep Correlation Engine · MIT License
        </div>
      </main>
    </div>
  );
}
