import React, { useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, Cpu, Clock, AlertTriangle } from 'lucide-react';

export default function MetricsChart({ history = [], activeFilter = null }) {
  const [activeTab, setActiveTab] = useState('resources'); // 'resources' | 'throughput' | 'latency'

  const customTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-bright)',
          borderRadius: 'var(--radius-md)',
          padding: '10px 14px',
          boxShadow: 'var(--shadow-lg)',
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
        }}>
          <div style={{ color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: 600 }}>
            Time: {payload[0].payload.ts}
          </div>
          {payload.map((item, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: item.color || '#fff', marginTop: '2px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color }} />
              <span style={{ color: 'var(--text-primary)' }}>{item.name}:</span>
              <span style={{ fontWeight: 700 }}>
                {item.value}
                {item.name === 'Error Rate' ? '%' 
                  : item.name === 'CPU' || item.name === 'Memory' ? '%' 
                  : item.name === 'Latency' ? ' ms' : ' rps'}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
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
      {/* Title + Tab Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: 'var(--accent-blue)', display: 'flex' }}><Activity size={16} /></span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-secondary)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            System Metrics Timeline {activeFilter && `(Filtered: ${activeFilter})`}
          </span>
        </div>

        {/* Tab Controls */}
        <div style={{ display: 'flex', gap: '4px', background: 'rgba(0,0,0,0.2)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border)' }}>
          {[
            { id: 'resources', label: 'CPU & RAM', icon: <Cpu size={12} /> },
            { id: 'latency', label: 'Latency & Errors', icon: <Clock size={12} /> },
            { id: 'throughput', label: 'Throughput', icon: <Activity size={12} /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '4px',
                border: 'none',
                background: activeTab === tab.id ? 'var(--bg-elevated)' : 'transparent',
                color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                fontWeight: activeTab === tab.id ? 700 : 400,
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div style={{ height: '240px', width: '100%', position: 'relative' }}>
        {history.length < 2 ? (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '12px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)'
          }}>
            Gathering metric history points...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorMemory" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-blue)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--accent-blue)" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--sev-high)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--sev-high)" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorError" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--status-error)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--status-error)" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorRps" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-violet)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--accent-violet)" stopOpacity={0}/>
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
              
              <XAxis 
                dataKey="ts" 
                stroke="var(--text-dim)" 
                fontSize={10} 
                fontFamily="var(--font-mono)"
                dy={10}
              />
              
              <YAxis 
                stroke="var(--text-dim)" 
                fontSize={10} 
                fontFamily="var(--font-mono)"
                dx={-5}
              />
              
              <Tooltip content={customTooltip} />
              
              {/* Conditional rendering of metrics based on the active tab */}
              {activeTab === 'resources' && (
                <>
                  <Area 
                    type="monotone" 
                    name="CPU"
                    dataKey="cpu" 
                    stroke="var(--accent-cyan)" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorCpu)" 
                  />
                  <Area 
                    type="monotone" 
                    name="Memory"
                    dataKey="memory" 
                    stroke="var(--accent-blue)" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorMemory)" 
                  />
                </>
              )}

              {activeTab === 'latency' && (
                <>
                  <Area 
                    type="monotone" 
                    name="Latency"
                    dataKey="latency" 
                    stroke="var(--sev-high)" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorLatency)" 
                  />
                  <Area 
                    type="monotone" 
                    name="Error Rate"
                    dataKey="errorRate" 
                    stroke="var(--status-error)" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorError)" 
                  />
                </>
              )}

              {activeTab === 'throughput' && (
                <Area 
                  type="monotone" 
                  name="Throughput"
                  dataKey="rps" 
                  stroke="var(--accent-violet)" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorRps)" 
                />
              )}

              <Legend 
                verticalAlign="top" 
                height={36} 
                iconType="circle"
                iconSize={8}
                wrapperStyle={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  color: 'var(--text-secondary)'
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
