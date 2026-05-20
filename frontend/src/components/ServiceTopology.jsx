import React from 'react';
import { Network, Database, ShieldAlert, Cpu, ShoppingBag, CreditCard, RefreshCw } from 'lucide-react';

const SCENARIO_NODE_HEALTH = {
  db_timeout: {
    'api-gateway': 'warning',
    'auth-service': 'healthy',
    'db-service': 'critical',
    'order-service': 'warning',
    'payment-service': 'healthy',
    'cache-service': 'healthy'
  },
  cpu_spike: {
    'api-gateway': 'critical',
    'auth-service': 'healthy',
    'db-service': 'healthy',
    'order-service': 'warning',
    'payment-service': 'healthy',
    'cache-service': 'healthy'
  },
  bad_deploy: {
    'api-gateway': 'critical',
    'auth-service': 'healthy',
    'db-service': 'healthy',
    'order-service': 'healthy',
    'payment-service': 'healthy',
    'cache-service': 'healthy'
  },
  network: {
    'api-gateway': 'warning',
    'auth-service': 'critical',
    'db-service': 'healthy',
    'order-service': 'warning',
    'payment-service': 'critical',
    'cache-service': 'healthy'
  },
  cascade: {
    'api-gateway': 'critical',
    'auth-service': 'critical',
    'db-service': 'warning',
    'order-service': 'critical',
    'payment-service': 'warning',
    'cache-service': 'healthy'
  }
};

const NODE_ICONS = {
  'api-gateway': <Cpu size={20} />,
  'auth-service': <ShieldAlert size={20} />,
  'db-service': <Database size={20} />,
  'order-service': <ShoppingBag size={20} />,
  'payment-service': <CreditCard size={20} />,
  'cache-service': <RefreshCw size={20} />
};

const NODE_LABELS = {
  'api-gateway': 'API Gateway',
  'auth-service': 'Auth Service',
  'db-service': 'PostgreSQL DB',
  'order-service': 'Order Service',
  'payment-service': 'Payment API',
  'cache-service': 'Redis Cache'
};

export default function ServiceTopology({ scenario, activeFilter, onNodeClick }) {
  const nodeHealth = SCENARIO_NODE_HEALTH[scenario] || {
    'api-gateway': 'healthy',
    'auth-service': 'healthy',
    'db-service': 'healthy',
    'order-service': 'healthy',
    'payment-service': 'healthy',
    'cache-service': 'healthy'
  };

  const getStatusColor = (status) => {
    if (status === 'critical') return 'var(--status-error)';
    if (status === 'warning') return 'var(--status-warning)';
    return 'var(--status-online)';
  };

  // Node position coordinates for rendering connection lines
  // grid coordinate space from 0 to 100
  const nodes = [
    { id: 'api-gateway', x: 15, y: 50 },
    { id: 'auth-service', x: 50, y: 15 },
    { id: 'order-service', x: 50, y: 50 },
    { id: 'cache-service', x: 50, y: 85 },
    { id: 'db-service', x: 85, y: 30 },
    { id: 'payment-service', x: 85, y: 70 },
  ];

  // Connections/Edges in the service dependency graph
  const connections = [
    { from: 'api-gateway', to: 'auth-service' },
    { from: 'api-gateway', to: 'order-service' },
    { from: 'api-gateway', to: 'cache-service' },
    { from: 'order-service', to: 'db-service' },
    { from: 'order-service', to: 'payment-service' },
    { from: 'auth-service', to: 'db-service' },
  ];

  const getNodeCoords = (id) => nodes.find(n => n.id === id) || { x: 0, y: 0 };

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      padding: '16px',
      position: 'relative',
      overflow: 'hidden',
      height: '350px',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* Title block */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: 'var(--accent-blue)', display: 'flex' }}><Network size={16} /></span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Service Dependency Mesh
          </span>
        </div>
        <div style={{ display: 'flex', gap: '12px', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--status-online)' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--status-online)' }} /> Healthy
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--status-warning)' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--status-warning)' }} /> Degraded
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--status-error)' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--status-error)' }} /> Critical
          </span>
        </div>
      </div>

      {/* Instructions */}
      <div style={{ fontSize: '10px', color: 'var(--text-dim)', marginBottom: '8px', zIndex: 10 }}>
        ℹ️ Click a service node to isolate its logs and metrics. Click the workspace background to clear filters.
      </div>

      {/* Grid workspace */}
      <div 
        onClick={() => onNodeClick(null)}
        style={{
          flex: 1,
          position: 'relative',
          cursor: activeFilter ? 'zoom-out' : 'default',
        }}
      >
        {/* Dynamic connection lines background layer */}
        <svg style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          overflow: 'visible',
        }}>
          <defs>
            <linearGradient id="edge-grad-healthy" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(34,197,94,0.15)" />
              <stop offset="100%" stopColor="rgba(34,197,94,0.4)" />
            </linearGradient>
            <linearGradient id="edge-grad-error" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(239,68,68,0.2)" />
              <stop offset="100%" stopColor="rgba(239,68,68,0.5)" />
            </linearGradient>
            <linearGradient id="edge-grad-warning" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(245,158,11,0.2)" />
              <stop offset="100%" stopColor="rgba(245,158,11,0.5)" />
            </linearGradient>
          </defs>

          {connections.map((edge, idx) => {
            const from = getNodeCoords(edge.from);
            const to = getNodeCoords(edge.to);
            const status = nodeHealth[edge.from] === 'critical' || nodeHealth[edge.to] === 'critical' ? 'critical'
                         : nodeHealth[edge.from] === 'warning' || nodeHealth[edge.to] === 'warning' ? 'warning'
                         : 'healthy';
            const color = status === 'critical' ? 'url(#edge-grad-error)' 
                        : status === 'warning' ? 'url(#edge-grad-warning)' 
                        : 'url(#edge-grad-healthy)';

            const isHighlighted = activeFilter === null || activeFilter === edge.from || activeFilter === edge.to;
            const opacity = isHighlighted ? 1 : 0.15;

            // Draw line
            return (
              <g key={idx} style={{ opacity, transition: 'opacity 0.3s' }}>
                <line
                  x1={`${from.x}%`}
                  y1={`${from.y}%`}
                  x2={`${to.x}%`}
                  y2={`${to.y}%`}
                  stroke={status === 'critical' ? 'rgba(239,68,68,0.25)' : status === 'warning' ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.1)'}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1={`${from.x}%`}
                  y1={`${from.y}%`}
                  x2={`${to.x}%`}
                  y2={`${to.y}%`}
                  stroke={status === 'critical' ? 'var(--status-error)' : status === 'warning' ? 'var(--status-warning)' : 'var(--status-online)'}
                  strokeWidth="1.5"
                  strokeDasharray={status !== 'healthy' ? '5,5' : 'none'}
                  style={{
                    animation: status !== 'healthy' 
                      ? 'progress-bar 2s linear infinite reverse' 
                      : 'none',
                  }}
                />
              </g>
            );
          })}
        </svg>

        {/* Nodes Layer */}
        {nodes.map((node) => {
          const health = nodeHealth[node.id] || 'healthy';
          const color = getStatusColor(health);
          const isSelected = activeFilter === node.id;
          const isDimmed = activeFilter !== null && !isSelected;

          return (
            <div
              key={node.id}
              onClick={(e) => {
                e.stopPropagation();
                onNodeClick(isSelected ? null : node.id);
              }}
              style={{
                position: 'absolute',
                left: `${node.x}%`,
                top: `${node.y}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: 'pointer',
                zIndex: 20,
                opacity: isDimmed ? 0.35 : 1,
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              {/* Outer ring pulsing if degraded/critical */}
              <div style={{
                position: 'relative',
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: 'var(--bg-secondary)',
                border: `2px solid ${isSelected ? 'var(--accent-blue)' : color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isSelected ? 'var(--accent-blue)' : 'var(--text-primary)',
                boxShadow: isSelected 
                  ? `0 0 16px var(--accent-blue)` 
                  : health !== 'healthy' ? `0 0 12px ${color}50` : 'none',
                transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                transition: 'all 0.25s',
              }}>
                {NODE_ICONS[node.id]}
                
                {/* Microstatus dot */}
                <span style={{
                  position: 'absolute',
                  top: '-3px',
                  right: '-3px',
                  width: '9px',
                  height: '9px',
                  borderRadius: '50%',
                  background: color,
                  border: '2px solid var(--bg-card)',
                  animation: health !== 'healthy' ? 'pulse-ring 1.5s infinite' : 'none',
                }} />
              </div>

              {/* Node label */}
              <span style={{
                marginTop: '6px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontWeight: isSelected ? 700 : 500,
                whiteSpace: 'nowrap',
                background: 'rgba(8,13,26,0.85)',
                padding: '2px 6px',
                borderRadius: '4px',
                border: isSelected ? '1px solid rgba(59,130,246,0.3)' : '1px solid transparent',
              }}>
                {NODE_LABELS[node.id]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
