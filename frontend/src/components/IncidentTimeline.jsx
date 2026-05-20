import React, { useState } from 'react';
import { Timeline, Clock, AlertTriangle, AlertOctagon, CheckCircle2, ChevronDown, ChevronUp, Radio } from 'lucide-react';

const SCENARIO_EVENTS = {
  db_timeout: [
    {
      time: '10:45:02',
      title: 'Query performance warning',
      service: 'db-service',
      severity: 'warning',
      description: 'Slow SQL query detected: "SELECT * FROM orders WHERE status=\'pending\'" execution took 3200ms (SLA is 1000ms). Database CPU rose to 68%.',
      evidence: 'Metrics: latency spike, db-cpu 68%'
    },
    {
      time: '10:48:15',
      title: 'Connection pool approaching threshold',
      service: 'db-service',
      severity: 'warning',
      description: 'Active database connections at 42/50. Pool exhaustion imminent due to unresolved slow-running queries holding database locks.',
      evidence: 'Metric: db-connections = 42'
    },
    {
      time: '10:52:30',
      title: 'Database connection pool exhausted',
      service: 'db-service',
      severity: 'critical',
      description: 'Active database connections hit maximum limit (50/50). Subsequent queries rejected with ConnectionPoolExhaustedException.',
      evidence: 'Log: "Connection pool exhausted: 50/50 active"'
    },
    {
      time: '10:54:12',
      title: 'Cascading API Gateway timeouts (503)',
      service: 'api-gateway',
      severity: 'critical',
      description: 'API gateway thread pool saturated with waiting requests. Ingress requests to /api/orders failing with HTTP 503 Service Unavailable.',
      evidence: 'Log: "503 Service Unavailable — upstream db-service timeout"'
    },
    {
      time: '10:55:00',
      title: 'AI Root Cause Analysis Triggered',
      service: 'aiops-engine',
      severity: 'info',
      description: 'Anomalies detected in db-service & api-gateway. Automatic snapshot created and context dispatched to Gemini 1.5.',
      evidence: 'System event'
    },
    {
      time: '10:58:20',
      title: 'Database replica auto-scale action',
      service: 'db-service',
      severity: 'info',
      description: 'Auto-scaling triggered by CloudWatch alarm. Provisioning read-replica node db-replica-3 to relieve query volume on primary node.',
      evidence: 'Kubernetes API Call'
    },
    {
      time: '11:00:00',
      title: 'Incident resolved & verified',
      service: 'mesh-ingress',
      severity: 'success',
      description: 'New database read-replica fully online. Query traffic load-balanced, connection pool active levels dropped to 14/50. Health checks green.',
      evidence: 'Health check response 200'
    }
  ],
  cpu_spike: [
    {
      time: '10:50:00',
      title: 'Host CPU utilization warning',
      service: 'system-agent',
      severity: 'warning',
      description: 'Host CPU utilization rose to 65% (exceeded soft warning limit of 60%). Main culprits: high system processes.',
      evidence: 'Metric: host-cpu = 65%'
    },
    {
      time: '10:53:10',
      title: 'Critical CPU saturation alert',
      service: 'system-agent',
      severity: 'critical',
      description: 'Host CPU utilization reached 94% (exceeded critical alarm threshold of 80%). Process scheduler throttling user-space tasks.',
      evidence: 'Metric: host-cpu = 94%'
    },
    {
      time: '10:55:40',
      title: 'Worker thread pool starvation',
      service: 'api-gateway',
      severity: 'critical',
      description: 'Severe scheduler latency causes request timeouts on GET /api/v2/products. Active request queue depth exceeded limit.',
      evidence: 'Log: "Request timeout after 5000ms — worker threads exhausted"'
    },
    {
      time: '10:56:00',
      title: 'AI Root Cause Analysis Triggered',
      service: 'aiops-engine',
      severity: 'info',
      description: 'High host CPU and thread starvation detected. Analysis dispatched to Gemini.',
      evidence: 'System event'
    },
    {
      time: '10:58:00',
      title: 'Auto-scaling pod replica deployment',
      service: 'k8s-scheduler',
      severity: 'info',
      description: 'HPA triggered pod replica increase. Launching replica instance pods on secondary nodes to absorb CPU thread load.',
      evidence: 'Metric: Pod replicas 3 -> 6'
    },
    {
      time: '11:00:00',
      title: 'Mitigation verified successful',
      service: 'api-gateway',
      severity: 'success',
      description: 'Pod load distribution completed. Host CPU normalized to 45% average. Ingress latencies returned within acceptable 45ms SLA.',
      evidence: 'Health checks PASS'
    }
  ],
  bad_deploy: [
    {
      time: '10:48:00',
      title: 'Release deployment initiated',
      service: 'deploy-manager',
      severity: 'info',
      description: 'Rolling deployment of app version v2.3.1 started. Managed by admin@aiops.io via ArgoCD.',
      evidence: 'ArgoCD commit revision a9f2b8a'
    },
    {
      time: '10:51:00',
      title: 'Release deployment completed',
      service: 'deploy-manager',
      severity: 'info',
      description: 'All nodes successfully updated to container version tag v2.3.1. Old containers terminated.',
      evidence: 'Kubernetes event'
    },
    {
      time: '10:52:15',
      title: 'Critical Checkout Exception Surge',
      service: 'api-gateway',
      severity: 'critical',
      description: 'SURGE of 500 NullPointerExceptions detected on POST /api/v2/checkout endpoint immediately following deployment rollout.',
      evidence: 'Log: "500 Internal Server Error — CheckoutService.java:184 NullPointerException"'
    },
    {
      time: '10:54:00',
      title: 'PagerDuty P1 Incident Fired',
      service: 'alerting-system',
      severity: 'critical',
      description: 'Checkout failure rate spiked to 78%, violating production SLA metrics. PagerDuty alert page dispatched to on-call team.',
      evidence: 'Metric: Checkout Error Rate = 78%'
    },
    {
      time: '10:55:00',
      title: 'AI Root Cause Analysis Triggered',
      service: 'aiops-engine',
      severity: 'info',
      description: 'Surge of HTTP 500s directly correlated with ArgoCD deployment time window. Gemini parsing logs.',
      evidence: 'System event'
    },
    {
      time: '10:57:00',
      title: 'Automatic rollback initiated',
      service: 'deploy-manager',
      severity: 'info',
      description: 'Auto-rollback triggered by SLA alert breach. Reverting cluster version configuration from v2.3.1 back to v2.3.0.',
      evidence: 'ArgoCD Rollback Event'
    },
    {
      time: '11:00:00',
      title: 'Incident resolved & recovery verified',
      service: 'deploy-manager',
      severity: 'success',
      description: 'Cluster completely restored to stable state v2.3.0. Checkout exception rates dropped back to 0%.',
      evidence: 'Checkout Success rate = 100%'
    }
  ],
  network: [
    {
      time: '10:46:00',
      title: 'Ingress packet loss alert',
      service: 'ingress-controller',
      severity: 'warning',
      description: 'Packet loss of 12% detected on communication routes to AZ us-east-1b due to regional VPC edge routing degradation.',
      evidence: 'Metrics: VPC flow logs packet drop'
    },
    {
      time: '10:50:00',
      title: 'Auth Service network timeout',
      service: 'api-gateway',
      severity: 'critical',
      description: 'API gateway requests targeting auth-service:8081 failed due to socket connect timeouts.',
      evidence: 'Log: "Connection refused to auth-service:8081"'
    },
    {
      time: '10:52:00',
      title: 'Complete AZ Isolation detected',
      service: 'ingress-controller',
      severity: 'critical',
      description: 'Routing path to us-east-1b fully partitioned. Inbound traffic failing to route to all internal pods inside partitioned network segment.',
      evidence: 'System state: Split-brain warning'
    },
    {
      time: '10:53:30',
      title: 'Resilience Circuit Breaker Tripped',
      service: 'order-service',
      severity: 'warning',
      description: 'Circuit breaker for payment-service tripped to OPEN state. All incoming transactions failed fast to prevent memory thread locks.',
      evidence: 'Log: "Circuit breaker OPEN"'
    },
    {
      time: '10:55:00',
      title: 'AI Root Cause Analysis Triggered',
      service: 'aiops-engine',
      severity: 'info',
      description: 'VPC route failures and connection timeouts correlated with AZ partition. Analysis dispatched to Gemini.',
      evidence: 'System event'
    },
    {
      time: '10:58:00',
      title: 'AZ traffic reroute initialized',
      service: 'k8s-proxy',
      severity: 'info',
      description: 'Dynamic load balancing routing table update: redirecting 100% of user traffic to healthy AZs us-east-1a and us-east-1c.',
      evidence: 'CoreDNS routing table sync'
    },
    {
      time: '11:00:00',
      title: 'VPC network partition healed',
      service: 'system',
      severity: 'success',
      description: 'AWS regional routing normalized. AZ isolation resolved, service mesh synchronizing, circuit breakers returned to CLOSED state.',
      evidence: 'VPC health logs green'
    }
  ],
  cascade: [
    {
      time: '10:45:00',
      title: 'Auth validation latency warning',
      service: 'auth-service',
      severity: 'warning',
      description: 'Token validation latency rose to 890ms. Downstream request times rising across the entire microservice mesh.',
      evidence: 'Metric: auth-latency = 890ms'
    },
    {
      time: '10:48:00',
      title: 'Gateway timeout cascade',
      service: 'api-gateway',
      severity: 'critical',
      description: 'User requests queueing up waiting for authorization verification. Thread capacity approaching warning limits.',
      evidence: 'Log: "Auth timeout — GET /api/v2/users blocked"'
    },
    {
      time: '10:51:00',
      title: 'Order service thread pool exhausted',
      service: 'order-service',
      severity: 'critical',
      description: 'Order processing blocked. Incoming HTTP threads saturated waiting for Auth API validation response. Thread pool hits maximum (512/512).',
      evidence: 'Log: "Thread pool exhausted: 512/512 threads blocked"'
    },
    {
      time: '10:53:00',
      title: 'Secondary payment service degradation',
      service: 'payment-service',
      severity: 'critical',
      description: 'Cascade effect: payment authorization calls failed fast due to upstream resource exhaustion inside order-service container cluster.',
      evidence: 'Log: "Authorization failed — auth-service unhealthy"'
    },
    {
      time: '10:55:00',
      title: 'AI Root Cause Analysis Triggered',
      service: 'aiops-engine',
      severity: 'info',
      description: 'Cascading resource starvation across 4 dependencies. Dispatched data packages to AI engine.',
      evidence: 'System event'
    },
    {
      time: '10:57:00',
      title: 'Horizontal Pod Scaling trigger',
      service: 'k8s-hpa',
      severity: 'info',
      description: 'Kubernetes horizontal pod autoscaler scaling auth-service replicas from 3 to 10 instances to relieve processing latency.',
      evidence: 'Pod Replica HPA alarm'
    },
    {
      time: '11:00:00',
      title: 'Microservice recovery verified',
      service: 'api-gateway',
      severity: 'success',
      description: 'Auth-service replicas successfully absorbed the pending request queue. Latencies dropped back to 45ms SLA limit. All thread pools cleared.',
      evidence: 'Health checks PASS'
    }
  ]
};

export default function IncidentTimeline({ scenario }) {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const events = SCENARIO_EVENTS[scenario] || SCENARIO_EVENTS.db_timeout;

  const getSeverityStyles = (sev) => {
    switch (sev) {
      case 'critical':
        return { color: 'var(--status-error)', bg: 'rgba(239, 68, 68, 0.08)', border: 'rgba(239, 68, 68, 0.2)' };
      case 'warning':
        return { color: 'var(--status-warning)', bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.2)' };
      case 'success':
        return { color: 'var(--status-online)', bg: 'rgba(34, 197, 94, 0.08)', border: 'rgba(34, 197, 94, 0.2)' };
      default:
        return { color: 'var(--accent-blue)', bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(59, 130, 246, 0.2)' };
    }
  };

  const getSeverityIcon = (sev) => {
    switch (sev) {
      case 'critical':
        return <AlertOctagon size={14} />;
      case 'warning':
        return <AlertTriangle size={14} />;
      case 'success':
        return <CheckCircle2 size={14} />;
      default:
        return <Clock size={14} />;
    }
  };

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ color: 'var(--accent-cyan)', display: 'flex' }}><Radio size={16} style={{ animation: 'blink 1.5s infinite' }} /></span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
          Live Incident Timeline
        </span>
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        paddingLeft: '14px',
        borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
      }}>
        {events.map((evt, idx) => {
          const styles = getSeverityStyles(evt.severity);
          const isExpanded = expandedIndex === idx;

          return (
            <div 
              key={idx} 
              style={{
                position: 'relative',
                marginBottom: idx === events.length - 1 ? 0 : '16px',
                animation: 'fade-up 0.4s ease both',
                animationDelay: `${idx * 0.05}s`
              }}
            >
              {/* Timeline dot */}
              <span style={{
                position: 'absolute',
                left: '-20px',
                top: '4px',
                width: '11px',
                height: '11px',
                borderRadius: '50%',
                background: 'var(--bg-card)',
                border: `2px solid ${styles.color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 6px ${styles.color}40`,
                zIndex: 5,
              }} />

              {/* Event Card */}
              <div 
                onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                style={{
                  background: 'rgba(8,13,26,0.3)',
                  border: isExpanded ? `1px solid ${styles.color}30` : '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 14px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: isExpanded ? `0 4px 12px rgba(0,0,0,0.2)` : 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '9px',
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono)',
                      background: styles.bg,
                      color: styles.color,
                      border: `1px solid ${styles.border}`,
                    }}>
                      {getSeverityIcon(evt.severity)}
                      {evt.severity.toUpperCase()}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {evt.title}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                    <span>[{evt.service}]</span>
                    <span>{evt.time}</span>
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </div>
                </div>

                {isExpanded && (
                  <div style={{
                    marginTop: '10px',
                    paddingTop: '10px',
                    borderTop: '1px solid rgba(255,255,255,0.04)',
                    animation: 'fade-in 0.2s ease-out',
                  }}>
                    <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.6', marginBottom: '8px' }}>
                      {evt.description}
                    </p>
                    {evt.evidence && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: 'rgba(8,13,26,0.6)',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        border: '1px solid rgba(255,255,255,0.03)',
                      }}>
                        <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700 }}>Evidence:</span>
                        <code style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>{evt.evidence}</code>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
