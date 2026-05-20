import React, { useState, useEffect } from 'react';
import { Bot, AlertTriangle, ShieldCheck, Sparkles, CheckCircle2, ChevronRight, ListFilter, HelpCircle, HardDriveDownload } from 'lucide-react';
import SeverityBadge from './SeverityBadge';

// Helper to simulate typing animation for paragraphs
function TypingText({ text = '', speed = 15, onComplete = null }) {
  const [displayedText, setDisplayedText] = useState('');

  useEffect(() => {
    setDisplayedText('');
    if (!text) return;
    
    let index = 0;
    const words = text.split(' ');
    
    const interval = setInterval(() => {
      if (index < words.length) {
        setDisplayedText(prev => prev + (prev ? ' ' : '') + words[index]);
        index++;
      } else {
        clearInterval(interval);
        onComplete?.();
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  return (
    <span style={{ position: 'relative' }}>
      {displayedText}
      {displayedText.length < text.length && (
        <span style={{
          display: 'inline-block',
          width: '6px',
          height: '14px',
          background: 'var(--accent-cyan)',
          marginLeft: '4px',
          animation: 'blink 0.8s infinite'
        }} />
      )}
    </span>
  );
}

// Scenario-specific explainable datasets
const SCENARIO_EXPLAINABILITY = {
  db_timeout: {
    why: [
      'Database connection active handles hit maximum pool limit of 50.',
      'Average SQL query latency rose 230% directly before incident.',
      'Downstream microservices (order-service) entered thread starvation.',
      'Identical historical pattern matched from incident #INC-7729 (Feb 2026).'
    ],
    evidence: {
      metrics: 'Active Connections: 50/50 | Read Latency: 3200ms',
      logs: 'db-service [ERROR]: Connection pool exhausted: 50/50 active',
      alerts: 'PagerDuty P1 - Database Unresponsive Service Alarm'
    },
    actions: [
      'Scale connection pool limits in db-service configurations (pool_size -> 100).',
      'Deploy PgBouncer cluster proxy to load balance connections.',
      'Kill slow locking queries using: SELECT pg_terminate_backend(pid).',
      'Configure statement_timeout = 3000 to drop locking processes.'
    ],
    confidence: { score: 96, rating: 'HIGH' },
    correlation: 'db-service failure cascaded directly to order-service (HTTP 503) and payment-service (thread timeout).',
    historical: {
      id: 'INC-7729',
      date: '2026-02-12',
      similarity: '98%',
      resolution: 'Enforced database statement timeouts and scaled pool handles.'
    }
  },
  cpu_spike: {
    why: [
      'Host CPU core clock saturation exceeded 95% threshold limit.',
      'Scheduler task latency rose from 5ms to 2400ms causing request delays.',
      'GC pause time in API Gateway container spiked to 8.4 seconds.',
      'Correlated CPU build-up matched historical load-test profile.'
    ],
    evidence: {
      metrics: 'Host CPU: 99% | Context Switches: 24,000/sec',
      logs: 'system [CRITICAL]: CPU utilization: 99% — scheduler latency 2200ms',
      alerts: 'Prometheus NodeExporter CPU Saturation Warning'
    },
    actions: [
      'Scale container replication sets horizontally in Kubernetes (HPA trigger).',
      'Analyze threads utilizing top profile CPU command: top -H.',
      'Tune JVM garbage collector parameters to decrease pause times.',
      'Shed background worker scheduler tasks dynamically during peak load.'
    ],
    confidence: { score: 92, rating: 'HIGH' },
    correlation: 'Gateway host core CPU saturation caused request thread queues to build up, resulting in downstream HTTP timeout events.',
    historical: {
      id: 'INC-4429',
      date: '2026-04-03',
      similarity: '91%',
      resolution: 'Scaled Kubernetes replica sets and increased CPU limits in resource specs.'
    }
  },
  bad_deploy: {
    why: [
      'Incident timestamp correlates directly with Git commit a9f2b8a deployment.',
      'Checkout API endpoints threw 100% NullPointerException instances after release.',
      'Unresolved database schema migration drift detected between v2.3.0 and v2.3.1.'
    ],
    evidence: {
      metrics: 'Checkout Success Rate: 22% | Ingress Error Rate: 78%',
      logs: 'api-gateway [ERROR]: 500 Internal Server Error — POST /checkout NullPointerException',
      alerts: 'ALB Target Group Health Check Alert - Error Rate Surge'
    },
    actions: [
      'Trigger automatic rollback workflow in ArgoCD to stable release v2.3.0.',
      'Verify schema migrations status using: migrate status command.',
      'Audit NullPointer exceptions stack trace inside logs for CheckoutService.java:184.',
      'Add unit test validation checking empty cart objects before checkout pipelines.'
    ],
    confidence: { score: 99, rating: 'HIGH' },
    correlation: 'Bad code rollout in checkout microservice directly broke payment routing gateways, causing a domino of checkout failures.',
    historical: {
      id: 'INC-9918',
      date: '2025-11-30',
      similarity: '99%',
      resolution: 'Reverted deploy to previous tag version and updated code validation filters.'
    }
  },
  network: {
    why: [
      'Regional VPC routing packet loss rose to 12% in us-east-1b.',
      'Ingress controller health checks timed out due to VPC partition segment.',
      'Resilience circuit breakers tripped to OPEN preventing service locks.'
    ],
    evidence: {
      metrics: 'Packet Loss: 12% | Circuit Breaker State: OPEN',
      logs: 'api-gateway [ERROR]: Connection refused to auth-service:8081',
      alerts: 'AWS CloudWatch Route53 Endpoint Failover Alert'
    },
    actions: [
      'Reroute VPC route tables to isolate degraded availability zone us-east-1b.',
      'Configure ingress gateway to drain traffic from affected pods gracefully.',
      'Verify Kubernetes routing endpoints are synchronized with active load balancers.',
      'Audit security group rules for authentication ports (8081) on mesh nodes.'
    ],
    confidence: { score: 88, rating: 'MEDIUM' },
    correlation: 'Network routing degradation between AZ segments triggered connection failure timeouts, tripping mesh circuit breakers.',
    historical: {
      id: 'INC-2184',
      date: '2026-01-20',
      similarity: '85%',
      resolution: 'Redirected DNS routing configurations to bypass us-east-1b segment.'
    }
  },
  cascade: {
    why: [
      'Auth Service query processing latency increased from 40ms to 890ms.',
      'Order Service thread pool saturated (512/512 active) waiting on Auth Service.',
      'Downstream Payment API failed due to caller thread blocks in cascade path.'
    ],
    evidence: {
      metrics: 'Auth Latency: 890ms | Saturated Threads: 512/512',
      logs: 'order-service [CRITICAL]: Thread pool exhausted: 512/512 threads blocked on auth',
      alerts: 'ServiceMesh Latency SLA Violation - Multi-tier Alarm'
    },
    actions: [
      'Scale auth-service replicas (3 -> 10 pods) via HPA parameters.',
      'Enable non-blocking circuit breakers on auth validation API paths.',
      'Enforce API timeouts on all network calls from order-service back to auth.',
      'Implement authentication token caching at the client gateway layer.'
    ],
    confidence: { score: 94, rating: 'HIGH' },
    correlation: 'Auth service latency spike blocked the caller threads on Order Service, which quickly filled thread pools and broke downstream Payment APIs.',
    historical: {
      id: 'INC-3381',
      date: '2026-03-15',
      similarity: '94%',
      resolution: 'Scaled Kubernetes auth pod replicas and introduced localized token cache.'
    }
  }
};

export default function RCAPanel({ result, loading = false }) {
  const [activeSection, setActiveSection] = useState('root'); // 'root' | 'why' | 'evidence' | 'actions' | 'matches'
  const [typingComplete, setTypingComplete] = useState(false);

  useEffect(() => {
    setTypingComplete(false);
  }, [result]);

  if (loading) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '50px 30px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Animated radar grid scanning animation */}
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'linear-gradient(rgba(6,182,212,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.02) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          zIndex: 1,
        }} />
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, height: '100%',
          background: 'linear-gradient(to bottom, transparent, rgba(6,182,212,0.04), transparent)',
          animation: 'scan-line 3s linear infinite',
          pointerEvents: 'none',
          zIndex: 2,
        }} />

        <div style={{ position: 'relative', zIndex: 10 }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'rgba(6,182,212,0.08)',
            border: '1px solid rgba(6,182,212,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            boxShadow: 'var(--glow-cyan)',
            color: 'var(--accent-cyan)',
            animation: 'spin 1.5s linear infinite',
          }}>
            <Bot size={28} />
          </div>
          <h4 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginBottom: '8px' }}>
            Gemini AIOps Agent Analyzing...
          </h4>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '340px', margin: '0 auto' }}>
            Parsing telemetry snapshots, correlating service logs, evaluating topological graphs, and mapping anomaly footprints...
          </p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '50px 30px',
        textAlign: 'center',
        color: 'var(--text-dim)',
        fontFamily: 'var(--font-mono)',
        fontSize: '12px',
      }}>
        <div style={{
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px',
          fontSize: '24px',
        }}>
          🤖
        </div>
        Awaiting telemetry triggers. Invoke <strong style={{ color: 'var(--accent-blue)' }}>Analyze Logs</strong> to launch AI Root Cause Engine.
      </div>
    );
  }

  // Retrieve extra explainability metrics for the current scenario
  const explain = SCENARIO_EXPLAINABILITY[result.scenario] || SCENARIO_EXPLAINABILITY.db_timeout;
  const sevColor = {
    CRITICAL: 'var(--sev-critical)',
    HIGH:     'var(--sev-high)',
    MEDIUM:   'var(--sev-medium)',
    LOW:      'var(--sev-low)',
  }[result.severity] || 'var(--sev-medium)';

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: `1px solid ${sevColor}30`,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      boxShadow: 'var(--shadow-lg)',
      animation: 'fade-up 0.4s ease',
    }}>
      {/* Copilot Header */}
      <div style={{
        padding: '16px 20px',
        background: `linear-gradient(135deg, ${sevColor}08, rgba(8,13,26,0.95))`,
        borderBottom: `1px solid var(--border)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '8px',
            background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.2)',
            display: 'flex', alignItems: 'center', justify: 'center', color: 'var(--accent-cyan)'
          }}>
            <Bot size={18} style={{ margin: 'auto' }} />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              AIOps Explainable Copilot
              <span style={{ fontSize: '9px', background: 'rgba(59,130,246,0.1)', color: 'var(--accent-blue)', padding: '1px 5px', borderRadius: '3px', fontFamily: 'var(--font-mono)' }}>active</span>
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              Scenario: {result.scenario_label}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <SeverityBadge severity={result.severity} />
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--border)',
        background: 'rgba(0,0,0,0.15)',
        overflowX: 'auto',
      }}>
        {[
          { id: 'root', label: 'Root Cause', icon: <Sparkles size={13} /> },
          { id: 'why', label: 'Reasoning', icon: <HelpCircle size={13} /> },
          { id: 'evidence', label: 'Evidence', icon: <ListFilter size={13} /> },
          { id: 'actions', label: 'Recommended Fixes', icon: <CheckCircle2 size={13} /> },
          { id: 'matches', label: 'History Correlation', icon: <ShieldCheck size={13} /> },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            style={{
              padding: '12px 16px',
              border: 'none',
              background: activeSection === tab.id ? 'var(--bg-card)' : 'transparent',
              borderBottom: activeSection === tab.id ? '2px solid var(--accent-cyan)' : '2px solid transparent',
              color: activeSection === tab.id ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              fontSize: '11px',
              fontWeight: activeSection === tab.id ? 700 : 500,
              fontFamily: 'var(--font-mono)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section Content Panel */}
      <div style={{ padding: '20px', minHeight: '180px' }}>
        
        {/* Tab 1: Root Cause & Summary */}
        {activeSection === 'root' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'fade-in 0.25s' }}>
            <div style={{
              padding: '16px',
              background: 'rgba(6,182,212,0.03)',
              border: '1px solid rgba(6,182,212,0.1)',
              borderRadius: 'var(--radius-md)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontSize: '10px', color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', fontWeight: 700, textTransform: 'uppercase' }}>
                <Sparkles size={12} /> Probable Root Cause Identified
              </div>
              <h3 style={{ fontSize: '15px', color: sevColor, fontFamily: 'var(--font-mono)', fontWeight: 700, lineHeight: 1.5 }}>
                <TypingText text={result.root_cause} speed={10} onComplete={() => setTypingComplete(true)} />
              </h3>
            </div>

            {/* Confidence score card */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 18px',
              background: 'rgba(8,13,26,0.4)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>CONFIDENCE CLASSIFICATION</span>
                <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {explain.confidence.rating} SCORE
                  <span style={{ fontSize: '12px', color: 'var(--accent-emerald)' }}>({explain.confidence.score}%)</span>
                </span>
              </div>
              
              {/* Micro progress bar meter */}
              <div style={{ width: '120px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%',
                    width: `${explain.confidence.score}%`,
                    background: explain.confidence.score > 90 ? 'var(--status-online)' : 'var(--status-warning)',
                    borderRadius: '3px',
                    transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)',
                  }} />
                </div>
                <span style={{ fontSize: '9px', color: 'var(--text-dim)', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>gemini engine cert</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Why / Chain of Events */}
        {activeSection === 'why' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'fade-in 0.25s' }}>
            <div>
              <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px', fontFamily: 'var(--font-mono)' }}>
                Correlation & Chain of Events
              </h4>
              <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: '1.7', background: 'rgba(8,13,26,0.3)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border)' }}>
                {result.reason}
              </p>
            </div>

            <div>
              <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px', fontFamily: 'var(--font-mono)' }}>
                Deductions Summary
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {explain.why.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--accent-cyan)', marginTop: '2px' }}><ChevronRight size={14} /></span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Evidence Used */}
        {activeSection === 'evidence' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', animation: 'fade-in 0.25s' }}>
            <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', fontFamily: 'var(--font-mono)' }}>
              Correlated Forensic Evidence
            </h4>
            
            {[
              { label: 'Observed Anomalous Telemetry', val: explain.evidence.metrics, color: 'var(--accent-cyan)' },
              { label: 'Matched Exception Logs Signature', val: explain.evidence.logs, color: 'var(--sev-high)', isCode: true },
              { label: 'Active Service Alarms Triggered', val: explain.evidence.alerts, color: 'var(--status-error)' },
            ].map((ev, i) => (
              <div key={i} style={{
                background: 'rgba(8,13,26,0.4)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '12px 14px',
              }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '6px', fontFamily: 'var(--font-mono)' }}>
                  {ev.label}
                </div>
                {ev.isCode ? (
                  <code style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: ev.color, wordBreak: 'break-all' }}>
                    {ev.val}
                  </code>
                ) : (
                  <span style={{ fontSize: '12px', color: '#e2e8f0', fontWeight: 500 }}>
                    {ev.val}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 4: Recommended Actions */}
        {activeSection === 'actions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', animation: 'fade-in 0.25s' }}>
            <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px', fontFamily: 'var(--font-mono)' }}>
              Actionable Mitigation Playbook
            </h4>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {explain.actions.map((act, i) => (
                <div key={i} style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                  background: 'rgba(8,13,26,0.3)',
                  border: '1px solid var(--border)',
                  padding: '10px 14px',
                  borderRadius: '6px',
                }}>
                  <span style={{
                    width: '20px', height: '20px', borderRadius: '4px',
                    background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)',
                    display: 'flex', alignItems: 'center', justify: 'center',
                    color: 'var(--status-online)', fontSize: '11px', fontWeight: 700, fontFamily: 'var(--font-mono)',
                    flexShrink: 0
                  }}>
                    {i + 1}
                  </span>
                  <span style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: '1.5' }}>
                    {act}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: History Correlation */}
        {activeSection === 'matches' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'fade-in 0.25s' }}>
            <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', fontFamily: 'var(--font-mono)' }}>
              Historical Incident Correlation (RAG Store)
            </h4>

            <div style={{
              background: 'rgba(8,13,26,0.4)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '16px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                  Incident #{explain.historical.id}
                </span>
                <span style={{
                  fontSize: '11px', fontFamily: 'var(--font-mono)',
                  color: 'var(--status-online)', background: 'rgba(34,197,94,0.08)',
                  padding: '2px 8px', borderRadius: '4px', border: '1px solid rgba(34,197,94,0.2)'
                }}>
                  Similarity: {explain.historical.similarity}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <div><span style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>Incident Date:</span> {explain.historical.date}</div>
                <div><span style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>Root Resolution:</span> {explain.historical.resolution}</div>
              </div>
            </div>

            <div style={{
              padding: '10px 14px',
              background: 'rgba(59,130,246,0.03)',
              border: '1px solid rgba(59,130,246,0.1)',
              borderRadius: '6px',
              fontSize: '11.5px',
              color: 'var(--text-secondary)',
              lineHeight: 1.6
            }}>
              💡 <strong>RAG Store Analysis:</strong> The anomaly fingerprint of the current failure matches past {explain.historical.similarity} identical behavior. Resolving via the recommended fixes is predicted to restore operational metrics within 2.5 minutes.
            </div>
          </div>
        )}

      </div>

      {/* Footer stats */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 20px',
        background: 'var(--bg-panel)',
        borderTop: '1px solid var(--border)',
        fontSize: '11px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--text-dim)',
      }}>
        <span>Evaluated: {result.log_count} lines</span>
        <span>Anomalies: {result.anomalies_detected?.length || 0} signatures</span>
        <span>Engine: Gemini AI RAG v2.0</span>
      </div>
    </div>
  );
}
