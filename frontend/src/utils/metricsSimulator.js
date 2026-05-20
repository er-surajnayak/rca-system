/**
 * metricsSimulator.js — Real-time metrics simulation engine
 * Generates realistic, scenario-aware metric data streams
 */

// Scenario-specific metric profiles
const SCENARIO_PROFILES = {
  db_timeout: {
    cpu:       { base: 45, spike: 88,  noise: 8  },
    memory:    { base: 62, spike: 78,  noise: 5  },
    latency:   { base: 55, spike: 4800, noise: 20 },
    errorRate: { base: 0.5, spike: 42, noise: 1  },
    rps:       { base: 480, spike: 210, noise: 40 },
  },
  cpu_spike: {
    cpu:       { base: 25, spike: 97,  noise: 12 },
    memory:    { base: 55, spike: 91,  noise: 8  },
    latency:   { base: 40, spike: 2100, noise: 15 },
    errorRate: { base: 0.3, spike: 18, noise: 0.8 },
    rps:       { base: 520, spike: 180, noise: 50 },
  },
  bad_deploy: {
    cpu:       { base: 38, spike: 65,  noise: 6  },
    memory:    { base: 58, spike: 74,  noise: 4  },
    latency:   { base: 48, spike: 920, noise: 18 },
    errorRate: { base: 0.2, spike: 78, noise: 2  },
    rps:       { base: 500, spike: 140, noise: 35 },
  },
  network: {
    cpu:       { base: 30, spike: 52,  noise: 7  },
    memory:    { base: 50, spike: 62,  noise: 4  },
    latency:   { base: 35, spike: 6200, noise: 30 },
    errorRate: { base: 0.4, spike: 35, noise: 1.5 },
    rps:       { base: 450, spike: 120, noise: 55 },
  },
  cascade: {
    cpu:       { base: 42, spike: 92,  noise: 10 },
    memory:    { base: 65, spike: 94,  noise: 6  },
    latency:   { base: 60, spike: 8800, noise: 25 },
    errorRate: { base: 0.6, spike: 65, noise: 2  },
    rps:       { base: 490, spike: 80,  noise: 60 },
  },
};

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function noise(n) { return (Math.random() - 0.5) * 2 * n; }
function lerp(a, b, t) { return a + (b - a) * t; }

/**
 * Generates a 40-point historical metrics dataset for charts.
 * Simulates the build-up to an incident and partial recovery.
 */
export function generateMetricsHistory(scenario = 'db_timeout') {
  const profile = SCENARIO_PROFILES[scenario] || SCENARIO_PROFILES.db_timeout;
  const points = 40;
  const incidentStart = 18;  // incident begins at ~45% into timeline
  const incidentPeak  = 28;  // peak at ~70%
  const recovery      = 36;  // recovery begins at ~90%

  const result = [];
  const now = Date.now();

  for (let i = 0; i < points; i++) {
    const t = now - (points - i) * 30_000; // every 30 seconds
    const ts = new Date(t).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

    let factor = 0;
    if (i >= incidentStart && i <= incidentPeak) {
      factor = (i - incidentStart) / (incidentPeak - incidentStart);
    } else if (i > incidentPeak && i < recovery) {
      factor = 1;
    } else if (i >= recovery) {
      factor = Math.max(0, 1 - (i - recovery) / (points - recovery) * 1.5);
    }

    const cpu = clamp(
      lerp(profile.cpu.base, profile.cpu.spike, factor) + noise(profile.cpu.noise),
      0, 100
    );
    const memory = clamp(
      lerp(profile.memory.base, profile.memory.spike, factor) + noise(profile.memory.noise),
      0, 100
    );
    const latency = clamp(
      lerp(profile.latency.base, profile.latency.spike, factor) + noise(profile.latency.noise),
      0, 10000
    );
    const errorRate = clamp(
      lerp(profile.errorRate.base, profile.errorRate.spike, factor) + noise(profile.errorRate.noise),
      0, 100
    );
    const rps = clamp(
      lerp(profile.rps.base, profile.rps.spike, factor) + noise(profile.rps.noise),
      0, 2000
    );

    result.push({
      ts,
      cpu:       Math.round(cpu),
      memory:    Math.round(memory),
      latency:   Math.round(latency),
      errorRate: parseFloat(errorRate.toFixed(1)),
      rps:       Math.round(rps),
    });
  }

  return result;
}

/**
 * Generates the "current" snapshot metric values for status cards.
 */
export function generateCurrentMetrics(scenario = 'db_timeout', incidentActive = true) {
  const profile = SCENARIO_PROFILES[scenario] || SCENARIO_PROFILES.db_timeout;
  const factor = incidentActive ? 0.85 + Math.random() * 0.15 : Math.random() * 0.3;

  return {
    cpu:       clamp(Math.round(lerp(profile.cpu.base, profile.cpu.spike, factor) + noise(profile.cpu.noise)), 0, 100),
    memory:    clamp(Math.round(lerp(profile.memory.base, profile.memory.spike, factor) + noise(profile.memory.noise)), 0, 100),
    latency:   clamp(Math.round(lerp(profile.latency.base, profile.latency.spike, factor) + noise(profile.latency.noise)), 0, 10000),
    errorRate: clamp(parseFloat((lerp(profile.errorRate.base, profile.errorRate.spike, factor) + noise(profile.errorRate.noise)).toFixed(1)), 0, 100),
    rps:       clamp(Math.round(lerp(profile.rps.base, profile.rps.spike, factor) + noise(profile.rps.noise)), 0, 2000),
    disk:      Math.round(42 + Math.random() * 25),
  };
}

/**
 * Appends one new real-time data point to an existing metrics array.
 */
export function appendMetricPoint(existing, scenario = 'db_timeout', incidentActive = true) {
  const profile = SCENARIO_PROFILES[scenario] || SCENARIO_PROFILES.db_timeout;
  const factor = incidentActive ? 0.7 + Math.random() * 0.3 : Math.random() * 0.25;
  const last = existing[existing.length - 1] || {};
  const ts = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // Smooth from last value
  const smooth = (prev, target, n) => clamp(
    prev !== undefined
      ? lerp(prev, lerp(profile[n].base, profile[n].spike, factor), 0.3) + noise(profile[n].noise)
      : lerp(profile[n].base, profile[n].spike, factor),
    0, n === 'latency' ? 10000 : n === 'rps' ? 2000 : 100
  );

  return [
    ...existing.slice(-39),
    {
      ts,
      cpu:       Math.round(smooth(last.cpu, null, 'cpu')),
      memory:    Math.round(smooth(last.memory, null, 'memory')),
      latency:   Math.round(smooth(last.latency, null, 'latency')),
      errorRate: parseFloat(smooth(last.errorRate, null, 'errorRate').toFixed(1)),
      rps:       Math.round(smooth(last.rps, null, 'rps')),
    }
  ];
}
