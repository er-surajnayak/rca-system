import React, { useEffect, useState } from 'react';
import { Activity, Server, AlertOctagon, Heart, Cpu, HardDrive, Compass, Clock } from 'lucide-react';

// Performant custom sparkline SVG generator
function Sparkline({ data = [], width = 100, height = 30, color = '#3b82f6' }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  
  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} style={{ overflow: 'visible' }}>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

// Simple CountUp animation for the live metrics look
function AnimatedCounter({ value, suffix = '', decimals = 0 }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    let start = displayValue;
    const end = parseFloat(value);
    if (isNaN(end)) {
      setDisplayValue(value);
      return;
    }
    const duration = 400; // ms
    const startTime = performance.now();

    function animate(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = progress * (2 - progress); // easeOutQuad
      const current = start + (end - start) * easeProgress;
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setDisplayValue(end);
      }
    }

    requestAnimationFrame(animate);
  }, [value]);

  return (
    <span style={{ transition: 'color 0.3s' }}>
      {typeof displayValue === 'number' ? displayValue.toFixed(decimals) : displayValue}
      {suffix}
    </span>
  );
}

export default function StatusCards({ metrics, history = [], loading = false }) {
  const getHealthColor = (status) => {
    switch (status) {
      case 'healthy': return 'var(--status-online)';
      case 'warning':
      case 'degraded': return 'var(--status-warning)';
      case 'critical':
      case 'down': return 'var(--status-error)';
      default: return 'var(--text-dim)';
    }
  };

  const currentStatus = metrics || {
    cpu: 0, memory: 0, disk: 0, latency: 0, errorRate: 0, rps: 0,
    activeIncidents: 0, serviceHealth: 'healthy'
  };

  const getHealthLabel = (h) => {
    if (h === 'healthy') return 'OPERATIONAL';
    if (h === 'degraded' || h === 'warning') return 'DEGRADED';
    return 'CRITICAL';
  };

  // Extract historic data arrays for sparklines
  const cpuHistory = history.map(h => h.cpu);
  const memHistory = history.map(h => h.memory);
  const latencyHistory = history.map(h => h.latency);
  const errorRateHistory = history.map(h => h.errorRate);
  const rpsHistory = history.map(h => h.rps);

  const cardsData = [
    {
      title: 'Service Health',
      value: getHealthLabel(currentStatus.serviceHealth),
      icon: <Heart size={18} />,
      color: getHealthColor(currentStatus.serviceHealth),
      sparkline: null,
      subText: 'Core Mesh Status',
      isStatus: true
    },
    {
      title: 'Active Incidents',
      value: currentStatus.activeIncidents,
      icon: <AlertOctagon size={18} />,
      color: currentStatus.activeIncidents > 0 ? 'var(--sev-critical)' : 'var(--accent-emerald)',
      sparkline: null,
      subText: currentStatus.activeIncidents > 0 ? 'Urgent attention required' : 'System nominal',
      decimals: 0
    },
    {
      title: 'CPU Utilization',
      value: currentStatus.cpu,
      suffix: '%',
      icon: <Cpu size={18} />,
      color: currentStatus.cpu > 80 ? 'var(--sev-critical)' : currentStatus.cpu > 60 ? 'var(--sev-medium)' : 'var(--accent-cyan)',
      sparkline: cpuHistory,
      subText: 'Host Average',
      decimals: 0
    },
    {
      title: 'Memory Usage',
      value: currentStatus.memory,
      suffix: '%',
      icon: <Server size={18} />,
      color: currentStatus.memory > 85 ? 'var(--sev-critical)' : currentStatus.memory > 70 ? 'var(--sev-medium)' : 'var(--accent-blue)',
      sparkline: memHistory,
      subText: 'Kubernetes Nodes',
      decimals: 0
    },
    {
      title: 'Storage Volume',
      value: currentStatus.disk,
      suffix: '%',
      icon: <HardDrive size={18} />,
      color: 'var(--text-secondary)',
      sparkline: null,
      subText: 'AWS EBS root',
      decimals: 0
    },
    {
      title: 'API Latency',
      value: currentStatus.latency,
      suffix: ' ms',
      icon: <Clock size={18} />,
      color: currentStatus.latency > 2000 ? 'var(--sev-critical)' : currentStatus.latency > 500 ? 'var(--sev-medium)' : 'var(--accent-emerald)',
      sparkline: latencyHistory,
      subText: 'p99 request response',
      decimals: 0
    },
    {
      title: 'Error Rate',
      value: currentStatus.errorRate,
      suffix: '%',
      icon: <AlertOctagon size={18} />,
      color: currentStatus.errorRate > 10 ? 'var(--sev-critical)' : currentStatus.errorRate > 2 ? 'var(--sev-medium)' : 'var(--accent-emerald)',
      sparkline: errorRateHistory,
      subText: 'SLA Limit 1.0%',
      decimals: 1
    },
    {
      title: 'Requests / Sec',
      value: currentStatus.rps,
      icon: <Activity size={18} />,
      color: 'var(--accent-violet)',
      sparkline: rpsHistory,
      subText: 'Ingress Throughput',
      decimals: 0
    }
  ];

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: '14px',
      marginBottom: '20px',
    }}>
      {cardsData.map((card, idx) => {
        if (loading) {
          return (
            <div key={idx} className="skeleton" style={{
              height: '100px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
            }} />
          );
        }

        return (
          <div key={idx} className="card" style={{
            padding: '16px',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '105px',
            cursor: 'default',
            background: 'var(--bg-card)',
            borderLeft: `3px solid ${card.color || 'var(--border)'}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600, fontFamily: 'var(--font-sans)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {card.title}
                </span>
                <span style={{
                  fontSize: card.isStatus ? '15px' : '22px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-mono)',
                  color: card.isStatus ? card.color : 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                }}>
                  {card.isStatus ? (
                    card.value
                  ) : (
                    <AnimatedCounter value={card.value} suffix={card.suffix} decimals={card.decimals} />
                  )}
                </span>
              </div>
              <div style={{
                padding: '6px',
                borderRadius: '6px',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.04)',
                color: card.color || 'var(--text-secondary)',
                display: 'flex',
              }}>
                {card.icon}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '6px' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                {card.subText}
              </span>
              {card.sparkline && card.sparkline.length > 1 && (
                <div style={{ opacity: 0.85, paddingBottom: '2px' }}>
                  <Sparkline data={card.sparkline} color={card.color} />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
