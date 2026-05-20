/**
 * logSimulator.js — Realistic live log simulation engine
 * Generates varied, realistic log entries that feel alive
 * Used when backend is offline or for permanent streaming feel
 */

const SERVICES = [
  'api-gateway', 'auth-service', 'db-service', 'order-service',
  'payment-service', 'cache-service', 'worker', 'scheduler',
  'notif-service', 'analytics', 'ingress', 'k8s-proxy',
];

const ENDPOINTS = [
  'GET /api/v2/users', 'POST /api/v2/orders', 'GET /api/v2/products',
  'PUT /api/v2/cart', 'DELETE /api/v2/session', 'POST /api/v2/checkout',
  'GET /api/v2/metrics', 'POST /api/v2/auth/login', 'GET /api/v2/health',
];

const SCENARIO_TEMPLATES = {
  db_timeout: [
    { level: 'INFO',     svc: 'db-service',      msg: () => `Connection pool: ${rnd(8,20)}/50 active, idle: ${rnd(28,40)}` },
    { level: 'INFO',     svc: 'api-gateway',     msg: () => `${pick(ENDPOINTS)} 200 ${rnd(18,80)}ms` },
    { level: 'WARN',     svc: 'db-service',      msg: () => `Slow query detected: ${rnd(1200,3500)}ms — SELECT * FROM orders WHERE status='pending'` },
    { level: 'WARN',     svc: 'db-service',      msg: () => `Connection pool filling: ${rnd(38,47)}/50 active` },
    { level: 'ERROR',    svc: 'db-service',      msg: () => `Query timeout after 5000ms on replica-${rnd(1,3)}: SELECT * FROM users WHERE id=${rnd(1000,9999)}` },
    { level: 'ERROR',    svc: 'db-service',      msg: () => `Connection pool exhausted: 50/50 active — rejecting new connections` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `503 Service Unavailable — upstream db-service timeout after 5001ms` },
    { level: 'CRITICAL', svc: 'order-service',   msg: () => `Failed to process order #${rnd(10000,99999)}: db connection refused — DLQ enqueued` },
    { level: 'CRITICAL', svc: 'payment-service', msg: () => `Payment gateway unreachable — cannot confirm txn TXN-${rnd(100000,999999)}` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `Health check FAILED for db-service (attempt ${rnd(1,3)}/3) — response: 503` },
    { level: 'WARN',     svc: 'cache-service',   msg: () => `Cache miss rate elevated: ${rnd(72,94)}% — fallback to DB` },
    { level: 'INFO',     svc: 'db-service',      msg: () => `Read replica replica-${rnd(2,4)} coming online — redistributing load` },
  ],
  cpu_spike: [
    { level: 'INFO',     svc: 'system',          msg: () => `CPU: ${rnd(18,35)}% | Mem: ${rnd(42,58)}% | Load: ${(Math.random()*1.5+0.5).toFixed(2)}` },
    { level: 'INFO',     svc: 'api-gateway',     msg: () => `${pick(ENDPOINTS)} 200 ${rnd(22,65)}ms` },
    { level: 'WARN',     svc: 'system',          msg: () => `CPU utilization rising: ${rnd(68,79)}% (threshold 80%)` },
    { level: 'WARN',     svc: 'system',          msg: () => `CPU utilization: ${rnd(83,91)}% — performance may degrade` },
    { level: 'WARN',     svc: 'api-gateway',     msg: () => `Request latency increasing: p99=${rnd(450,890)}ms` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `Request timeout after 5000ms — worker threads exhausted (${rnd(64,128)}/${rnd(64,128)})` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `503 Service Unavailable — no available worker threads` },
    { level: 'CRITICAL', svc: 'system',          msg: () => `CPU: ${rnd(94,99)}% — system near-unresponsive, scheduling latency: ${rnd(800,2200)}ms` },
    { level: 'ERROR',    svc: 'worker',          msg: () => `Job queue depth: ${rnd(4500,8900)} — processing rate below ingestion rate` },
    { level: 'WARN',     svc: 'scheduler',       msg: () => `${rnd(3,12)} scheduled jobs delayed — workers saturated` },
    { level: 'INFO',     svc: 'system',          msg: () => `Auto-scaling triggered — launching instance i-${Math.random().toString(16).slice(2,10)}` },
    { level: 'INFO',     svc: 'system',          msg: () => `CPU normalizing: ${rnd(54,68)}% — new instance absorbing load` },
  ],
  bad_deploy: [
    { level: 'INFO',     svc: 'deploy',          msg: () => `Deployment v2.${rnd(3,9)}.${rnd(1,15)} started — rolling update strategy` },
    { level: 'INFO',     svc: 'deploy',          msg: () => `Rolling update: ${rnd(1,3)}/${rnd(5,8)} instances updated` },
    { level: 'INFO',     svc: 'api-gateway',     msg: () => `${pick(ENDPOINTS)} 200 ${rnd(20,55)}ms` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `500 Internal Server Error — POST /api/v2/checkout NullPointerException at CheckoutService.java:${rnd(140,280)}` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `500 Internal Server Error — GET /api/v2/users AttributeError: 'NoneType' has no attribute 'profile'` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `500 Internal Server Error — ${pick(ENDPOINTS)} UnhandledPromiseRejection` },
    { level: 'CRITICAL', svc: 'alerting',        msg: () => `Error rate: ${rnd(62,89)}% — SLA threshold BREACHED (threshold: 5%)` },
    { level: 'CRITICAL', svc: 'alerting',        msg: () => `PagerDuty P1 alert fired: error-rate-critical (runbook: https://wiki/incidents/p1)` },
    { level: 'WARN',     svc: 'deploy',          msg: () => `Rollback evaluation: ${rnd(3,6)} consecutive health check failures` },
    { level: 'INFO',     svc: 'deploy',          msg: () => `Auto-rollback to v2.${rnd(1,3)}.${rnd(0,9)} initiated` },
    { level: 'INFO',     svc: 'deploy',          msg: () => `Rollback complete — error rate normalizing: ${rnd(2,8)}%` },
    { level: 'INFO',     svc: 'api-gateway',     msg: () => `Health checks passing — service restored` },
  ],
  network: [
    { level: 'WARN',     svc: 'ingress',         msg: () => `Packet loss detected: ${rnd(2,18)}% on az-${pick(['us-east-1a','us-east-1b','us-east-1c'])}` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `Connection refused to auth-service:8081 — ECONNREFUSED` },
    { level: 'ERROR',    svc: 'k8s-proxy',       msg: () => `Pod ${pick(['auth','order','payment'])}-${rnd(1,5)}-${Math.random().toString(36).slice(2,7)} unreachable — timeout after ${rnd(3000,8000)}ms` },
    { level: 'CRITICAL', svc: 'ingress',         msg: () => `AZ isolation detected: us-east-1b partitioned — rerouting ${rnd(34,67)}% traffic` },
    { level: 'WARN',     svc: 'api-gateway',     msg: () => `Cross-AZ latency elevated: ${rnd(280,950)}ms (expected: <20ms)` },
    { level: 'ERROR',    svc: 'order-service',   msg: () => `Cannot reach payment-service after ${rnd(3,7)} retries — circuit breaker OPEN` },
    { level: 'INFO',     svc: 'k8s-proxy',       msg: () => `Traffic rerouted to healthy AZs — failover in progress` },
    { level: 'WARN',     svc: 'notif-service',   msg: () => `${rnd(140,650)} queued notifications delayed — downstream connectivity issue` },
    { level: 'INFO',     svc: 'ingress',         msg: () => `Network partition healing — connectivity restoring to us-east-1b` },
  ],
  cascade: [
    { level: 'WARN',     svc: 'auth-service',    msg: () => `Token validation latency: ${rnd(320,890)}ms (SLA: 100ms)` },
    { level: 'ERROR',    svc: 'api-gateway',     msg: () => `Auth timeout — ${pick(ENDPOINTS)} blocked for ${rnd(5000,12000)}ms` },
    { level: 'ERROR',    svc: 'order-service',   msg: () => `Cannot authenticate user ${rnd(1000,9999)} — auth-service 503` },
    { level: 'ERROR',    svc: 'payment-service', msg: () => `Authorization failed — auth-service unhealthy` },
    { level: 'CRITICAL', svc: 'order-service',   msg: () => `Thread pool exhausted: ${rnd(250,512)}/512 threads blocked on auth` },
    { level: 'CRITICAL', svc: 'analytics',       msg: () => `Event ingestion stopped — upstream services unreachable` },
    { level: 'ERROR',    svc: 'cache-service',   msg: () => `Redis connection pool: ${rnd(48,64)}/64 — near exhaustion` },
    { level: 'CRITICAL', svc: 'alerting',        msg: () => `Cascade failure detected: ${rnd(4,7)} services degraded simultaneously` },
    { level: 'INFO',     svc: 'auth-service',    msg: () => `Horizontal pod autoscale triggered: ${rnd(3,5)} → ${rnd(8,15)} replicas` },
    { level: 'INFO',     svc: 'api-gateway',     msg: () => `Circuit breaker HALF-OPEN — testing auth-service recovery` },
    { level: 'INFO',     svc: 'auth-service',    msg: () => `Auth-service latency recovering: ${rnd(90,180)}ms` },
  ],
};

// Utility helpers
function rnd(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateTimestamp() {
  const now = new Date();
  // Slight random jitter of 0–3 seconds behind
  now.setSeconds(now.getSeconds() - rnd(0, 3));
  return now.toISOString();
}

/**
 * Generate a single realistic log entry for a given scenario.
 * @param {string} scenario
 * @returns {{ timestamp, level, service, message }}
 */
export function generateLogEntry(scenario = 'db_timeout') {
  const templates = SCENARIO_TEMPLATES[scenario] || SCENARIO_TEMPLATES.db_timeout;
  
  // Weighted selection: ERRORs are less frequent than INFOs
  const weights = templates.map(t => {
    switch (t.level) {
      case 'CRITICAL': return 0.08;
      case 'ERROR':    return 0.18;
      case 'WARN':     return 0.28;
      default:         return 0.46;
    }
  });
  
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * totalWeight;
  let template = templates[0];
  
  for (let i = 0; i < templates.length; i++) {
    r -= weights[i];
    if (r <= 0) { template = templates[i]; break; }
  }

  return {
    timestamp: generateTimestamp(),
    level:     template.level,
    service:   template.svc,
    message:   template.msg(),
  };
}

/**
 * Creates a rolling 30-second log simulation loop.
 * Calls onLog(entry) every interval ms.
 * Returns a cleanup fn.
 */
export function startLogSimulation({ scenario = 'db_timeout', onLog, minInterval = 600, maxInterval = 1800 }) {
  let active = true;
  let timeoutId = null;

  function scheduleNext() {
    if (!active) return;
    const delay = rnd(minInterval, maxInterval);
    timeoutId = setTimeout(() => {
      if (!active) return;
      onLog(generateLogEntry(scenario));
      scheduleNext();
    }, delay);
  }

  scheduleNext();

  return () => {
    active = false;
    if (timeoutId) clearTimeout(timeoutId);
  };
}

/**
 * Generate a burst of N historical log entries (for initial population)
 */
export function generateLogBurst(scenario = 'db_timeout', count = 25) {
  const result = [];
  const now = new Date();
  
  for (let i = count; i >= 0; i--) {
    const entry = generateLogEntry(scenario);
    // Space them out backwards in time
    const t = new Date(now.getTime() - i * rnd(3000, 12000));
    entry.timestamp = t.toISOString();
    result.push(entry);
  }
  
  return result;
}
