"""
Simulation Engine — replaces AWS CloudWatch for demo/project purposes.

Five realistic failure scenarios, each with:
  - A healthy baseline (normal traffic)
  - A trigger event (failure begins)
  - Escalation / cascade phase
  - Critical peak
  - Recovery

Logs are timestamped relative to NOW so the timeline chart always looks live.
"""

import os
import boto3
from datetime import datetime, timedelta, timezone
from typing import List, Dict

AWS_REGION     = os.getenv("AWS_REGION", "us-east-1")
AWS_ACCESS_KEY = os.getenv("AWS_ACCESS_KEY_ID")
AWS_SECRET_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")

# Registry exposed to frontend for the scenario picker
SCENARIOS = {
    "db_timeout": "DB Connection Pool Exhaustion",
    "cpu_spike":  "CPU Spike & Memory Pressure",
    "bad_deploy": "Bad Deployment → 500 Error Storm",
    "network":    "Network Partition & AZ Isolation",
    "cascade":    "Microservice Cascade Failure",
}


def fetch_logs(
    log_group: str = "/aws/rca-demo/app",
    minutes: int = 30,
    sample_mode: bool = False,
    scenario: str = "db_timeout"
) -> List[str]:
    """
    Main entry point.
    Returns simulated logs when sample_mode=True or AWS creds are absent.
    Falls through to real CloudWatch otherwise.
    """
    if sample_mode or not (AWS_ACCESS_KEY and AWS_SECRET_KEY):
        return _simulate(scenario)

    # Real CloudWatch path
    try:
        client = boto3.client(
            "logs", region_name=AWS_REGION,
            aws_access_key_id=AWS_ACCESS_KEY,
            aws_secret_access_key=AWS_SECRET_KEY
        )
        end_time   = datetime.now(timezone.utc)
        start_time = end_time - timedelta(minutes=minutes)
        streams_resp = client.describe_log_streams(
            logGroupName=log_group, orderBy="LastEventTime",
            descending=True, limit=5
        )
        streams = [s["logStreamName"] for s in streams_resp.get("logStreams", [])]
        if not streams:
            return []
        all_events = []
        for stream in streams:
            resp = client.get_log_events(
                logGroupName=log_group, logStreamName=stream,
                startTime=int(start_time.timestamp() * 1000),
                endTime=int(end_time.timestamp() * 1000),
                limit=200
            )
            for event in resp.get("events", []):
                all_events.append(event.get("message", ""))
        return all_events
    except Exception:
        return _simulate(scenario)


def _ts(minutes_ago: float = 0, seconds_offset: int = 0) -> str:
    """Return ISO timestamp relative to now."""
    t = datetime.now(timezone.utc) - timedelta(
        minutes=minutes_ago, seconds=seconds_offset
    )
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def _simulate(scenario: str) -> List[str]:
    return {
        "db_timeout": _scenario_db_timeout,
        "cpu_spike":  _scenario_cpu_spike,
        "bad_deploy": _scenario_bad_deploy,
        "network":    _scenario_network,
        "cascade":    _scenario_cascade,
    }.get(scenario, _scenario_db_timeout)()


# ── Scenario 1: DB Connection Pool Exhaustion ─────────────────────────────────
def _scenario_db_timeout() -> List[str]:
    return [
        f"{_ts(30)}    INFO     [api-gateway]        GET /api/users 200 42ms",
        f"{_ts(29)}    INFO     [api-gateway]        POST /api/orders 201 118ms",
        f"{_ts(29,30)} INFO     [db-service]         Connection pool: 8/50 active",
        f"{_ts(28)}    INFO     [api-gateway]        GET /api/products 200 35ms",
        f"{_ts(27)}    INFO     [db-service]         Query executed: 210ms — SELECT * FROM users",
        f"{_ts(26)}    INFO     [api-gateway]        GET /api/dashboard 200 67ms",
        f"{_ts(25)}    INFO     [db-service]         Connection pool: 11/50 active",

        f"{_ts(20)}    WARN     [db-service]         Slow query detected: 1240ms (threshold: 1000ms) — SELECT * FROM orders WHERE status='pending'",
        f"{_ts(19)}    WARN     [db-service]         Slow query detected: 2180ms — EXPLAIN shows full table scan on orders (500k rows)",
        f"{_ts(18)}    WARN     [db-service]         Connection pool: 31/50 active — load increasing",
        f"{_ts(17)}    WARN     [db-service]         Slow query detected: 3900ms — missing index on orders.user_id",
        f"{_ts(16)}    WARN     [api-gateway]        Response time degrading: P99=2300ms (SLA=1000ms)",

        f"{_ts(10)}    ERROR    [db-service]         Query timeout after 5000ms: SELECT * FROM orders WHERE status='pending'",
        f"{_ts(10,10)} ERROR    [db-service]         Query timeout after 5000ms: SELECT * FROM users WHERE id=1042",
        f"{_ts(9,30)}  ERROR    [db-service]         Query timeout after 5000ms: UPDATE orders SET status='processing' WHERE id=8821",
        f"{_ts(9)}     ERROR    [db-service]         Connection pool exhausted: 50/50 active — new requests queuing",
        f"{_ts(8,50)}  ERROR    [api-gateway]        503 Service Unavailable — upstream db-service timeout",
        f"{_ts(8,40)}  ERROR    [api-gateway]        503 Service Unavailable — upstream db-service timeout",
        f"{_ts(8,30)}  ERROR    [api-gateway]        503 Service Unavailable — upstream db-service timeout",
        f"{_ts(8,20)}  CRITICAL [order-service]      Failed to create order for user 1042: db connection refused after 3 retries",
        f"{_ts(8,10)}  CRITICAL [payment-service]    Payment processing halted — cannot reach db-service",
        f"{_ts(8)}     CRITICAL [inventory-service]  Stock reservation failed — db unavailable",

        f"{_ts(7,30)}  WARN     [system]             CPU utilization: 91% (retry storms causing load)",
        f"{_ts(7,20)}  WARN     [system]             Memory utilization: 84%",
        f"{_ts(7,10)}  ERROR    [api-gateway]        Health check FAILED for db-service (attempt 1/3)",
        f"{_ts(7)}     ERROR    [api-gateway]        Health check FAILED for db-service (attempt 2/3)",
        f"{_ts(6,50)}  ERROR    [api-gateway]        Health check FAILED for db-service (attempt 3/3) — marking UNHEALTHY",
        f"{_ts(6,40)}  WARN     [order-service]      Retry attempt 1/3 for order-5523",
        f"{_ts(6,30)}  WARN     [order-service]      Retry attempt 2/3 for order-5523",
        f"{_ts(6,20)}  ERROR    [order-service]      Max retries exceeded for order-5523 — routing to dead-letter queue",
        f"{_ts(6,10)}  CRITICAL [alerting]           PagerDuty P1 alert fired: db-service DOWN — 847 users affected",
        f"{_ts(6)}     CRITICAL [alerting]           Error rate: 78% (SLA threshold: 5%) — SLA BREACH",

        f"{_ts(3)}     INFO     [db-service]         DBA intervention: killing long-running queries (18 terminated)",
        f"{_ts(2,30)}  INFO     [db-service]         Auto-scaling triggered: provisioning read replica (us-east-1b)",
        f"{_ts(2)}     INFO     [db-service]         Read replica online — redistributing read traffic",
        f"{_ts(1,30)}  INFO     [db-service]         Connection pool: 22/80 active (pool expanded)",
        f"{_ts(1)}     INFO     [api-gateway]        db-service health check PASSED",
        f"{_ts(0,30)}  INFO     [api-gateway]        GET /api/orders 200 198ms — service restored",
        f"{_ts(0,10)}  INFO     [alerting]           PagerDuty P1 resolved — error rate back to 0.3%",
    ]


# ── Scenario 2: CPU Spike & Memory Pressure ───────────────────────────────────
def _scenario_cpu_spike() -> List[str]:
    return [
        f"{_ts(30)}    INFO     [system]             CPU: 18% | Memory: 42% | Disk: 31%",
        f"{_ts(29)}    INFO     [api-gateway]        GET /api/recommendations 200 88ms",
        f"{_ts(28)}    INFO     [ml-service]         Model inference batch: 50 items in 340ms",
        f"{_ts(27)}    INFO     [api-gateway]        POST /api/search 200 210ms",
        f"{_ts(26)}    INFO     [system]             CPU: 22% | Memory: 44%",

        f"{_ts(20)}    INFO     [batch-processor]    Nightly reindex job started: 2.4M documents",
        f"{_ts(19)}    WARN     [system]             CPU: 61% — batch job consuming resources",
        f"{_ts(18)}    WARN     [system]             CPU: 79% — approaching threshold (80%)",
        f"{_ts(17)}    WARN     [system]             CPU: 88% — threshold breached",
        f"{_ts(16)}    WARN     [system]             Memory: 71% — GC pressure increasing",
        f"{_ts(15)}    WARN     [api-gateway]        Request latency rising: P50=890ms P99=4200ms",

        f"{_ts(12)}    ERROR    [system]             CPU: 96% — worker threads starving",
        f"{_ts(11,40)} ERROR    [system]             Memory: 89% — JVM heap near limit",
        f"{_ts(11,20)} ERROR    [api-gateway]        Request queue depth: 1240 (max: 500) — shedding load",
        f"{_ts(11)}    ERROR    [api-gateway]        504 Gateway Timeout — GET /api/recommendations",
        f"{_ts(10,40)} ERROR    [api-gateway]        504 Gateway Timeout — POST /api/search",
        f"{_ts(10,20)} ERROR    [ml-service]         OOM warning: heap 94% — emergency GC triggered",
        f"{_ts(10)}    CRITICAL [system]             CPU: 99% — system near unresponsive",
        f"{_ts(9,40)}  CRITICAL [ml-service]         OutOfMemoryError: Java heap space — process killed by OOM killer",
        f"{_ts(9,20)}  CRITICAL [api-gateway]        Upstream ml-service unreachable — all recommendations failing",
        f"{_ts(9)}     CRITICAL [alerting]           CloudWatch alarm: CPUUtilization > 90% for 10 minutes",
        f"{_ts(8,40)}  CRITICAL [alerting]           CloudWatch alarm: MemoryUtilization > 85%",
        f"{_ts(8,20)}  ERROR    [api-gateway]        Health check FAILED: ml-service (no response in 5s)",
        f"{_ts(7)}     ERROR    [api-gateway]        GET /api/homepage 503 — ml-service dependency down",
        f"{_ts(6,40)}  WARN     [batch-processor]    Batch job paused — CPU quota exceeded",
        f"{_ts(6)}     ERROR    [cache-service]      Redis evictions: 12,000/sec — memory pressure",

        f"{_ts(4)}     INFO     [autoscaling]        Scale-out triggered: launching 2 additional EC2 t3.xlarge instances",
        f"{_ts(3)}     INFO     [system]             New instances registered in ALB target group",
        f"{_ts(2,30)}  INFO     [system]             CPU: 44% — load distributed across 3 instances",
        f"{_ts(2)}     INFO     [ml-service]         Process restarted on new instance — heap: 31%",
        f"{_ts(1,30)}  INFO     [api-gateway]        ml-service health check PASSED",
        f"{_ts(1)}     INFO     [api-gateway]        GET /api/recommendations 200 95ms — restored",
        f"{_ts(0,20)}  INFO     [alerting]           CloudWatch alarms resolved",
    ]


# ── Scenario 3: Bad Deployment → 500 Error Storm ──────────────────────────────
def _scenario_bad_deploy() -> List[str]:
    return [
        f"{_ts(30)}    INFO     [api-gateway]        GET /api/checkout 200 145ms",
        f"{_ts(29)}    INFO     [api-gateway]        POST /api/checkout 201 320ms",
        f"{_ts(28)}    INFO     [deploy]             Pre-deployment smoke tests: PASSED (v2.3.0)",
        f"{_ts(27)}    INFO     [api-gateway]        Error rate: 0.1% — nominal",

        f"{_ts(20)}    INFO     [deploy]             Deployment v2.3.1 started — rolling update strategy",
        f"{_ts(19,30)} INFO     [deploy]             Rolling update: 1/4 instances updated (i-0abc123)",
        f"{_ts(19)}    INFO     [deploy]             Rolling update: 2/4 instances updated (i-0def456)",
        f"{_ts(18,30)} INFO     [deploy]             Rolling update: 3/4 instances updated (i-0ghi789)",
        f"{_ts(18)}    INFO     [deploy]             Rolling update: 4/4 complete — v2.3.1 fully live",

        f"{_ts(17,50)} ERROR    [api-gateway]        500 Internal Server Error — POST /api/checkout",
        f"{_ts(17,45)} ERROR    [checkout-service]   NullPointerException: Cannot invoke 'User.getCart()' because user is null",
        f"{_ts(17,40)} ERROR    [api-gateway]        500 Internal Server Error — GET /api/cart/summary",
        f"{_ts(17,35)} ERROR    [checkout-service]   AttributeError: 'NoneType' object has no attribute 'items'",
        f"{_ts(17,30)} ERROR    [checkout-service]   Unhandled exception: cart.getItems() returned null — breaking change in UserSession v2.3.1",
        f"{_ts(17,20)} ERROR    [api-gateway]        500 Internal Server Error — POST /api/payment/initiate",
        f"{_ts(17,10)} WARN     [deploy]             Post-deployment health check: error rate 34% (threshold: 5%)",
        f"{_ts(17)}    ERROR    [api-gateway]        500 Internal Server Error — GET /api/user/profile",
        f"{_ts(16,50)} ERROR    [api-gateway]        500 Internal Server Error — POST /api/checkout",
        f"{_ts(16,40)} ERROR    [api-gateway]        500 Internal Server Error — POST /api/checkout",
        f"{_ts(16,30)} CRITICAL [deploy]             Post-deployment check FAILED — error rate 67% (SLA: <5%)",
        f"{_ts(16,20)} CRITICAL [alerting]           P1 alert: checkout service error rate 67% post-deploy v2.3.1",
        f"{_ts(16,10)} CRITICAL [alerting]           Revenue impact estimated: $12,000/min",
        f"{_ts(16)}    CRITICAL [checkout-service]   1,240 checkout requests failed in last 60 seconds",
        f"{_ts(15,40)} CRITICAL [alerting]           SLA breach: error rate 71% — auto-rollback threshold exceeded",

        f"{_ts(15)}    INFO     [deploy]             Auto-rollback initiated: v2.3.1 → v2.3.0",
        f"{_ts(14,30)} INFO     [deploy]             Rolling rollback: 1/4 instances reverted",
        f"{_ts(14)}    INFO     [deploy]             Rolling rollback: 2/4 instances reverted",
        f"{_ts(13,30)} INFO     [deploy]             Rolling rollback: 3/4 instances reverted",
        f"{_ts(13)}    INFO     [deploy]             Rolling rollback: 4/4 complete — v2.3.0 active",
        f"{_ts(12,30)} INFO     [api-gateway]        Error rate dropping: 45% → 12% → 2%",
        f"{_ts(12)}    INFO     [api-gateway]        POST /api/checkout 201 310ms — restored",
        f"{_ts(11,30)} INFO     [alerting]           P1 alert resolved — error rate 0.2%",
        f"{_ts(11)}    INFO     [deploy]             Post-incident: null-check removed in commit a3f9b2c — fix in progress",
    ]


# ── Scenario 4: Network Partition & AZ Isolation ─────────────────────────────
def _scenario_network() -> List[str]:
    return [
        f"{_ts(30)}    INFO     [api-gateway]        GET /api/users 200 38ms",
        f"{_ts(29)}    INFO     [api-gateway]        Upstream latency P99: 120ms — nominal",
        f"{_ts(28)}    INFO     [network]            VPC flow: us-east-1a ↔ us-east-1b — healthy",

        f"{_ts(20)}    WARN     [network]            Packet loss detected us-east-1a → us-east-1b: 0.8%",
        f"{_ts(19)}    WARN     [api-gateway]        Upstream latency spike: P99=1800ms (was 120ms)",
        f"{_ts(18)}    WARN     [network]            Packet loss: 4.2% — AZ interconnect degraded",
        f"{_ts(17)}    ERROR    [db-service]         Replication lag to standby: 8400ms (threshold: 500ms)",
        f"{_ts(16)}    ERROR    [api-gateway]        Request timeouts: 12% of traffic — cross-AZ calls failing",
        f"{_ts(15)}    ERROR    [network]            Packet loss: 18% — AZ interconnect severely degraded",
        f"{_ts(14)}    ERROR    [db-service]         Replication lag: 45000ms — standby falling behind",
        f"{_ts(13)}    CRITICAL [network]            AZ partition detected: us-east-1b isolated from us-east-1a",
        f"{_ts(12,30)} CRITICAL [db-service]         Automatic failover initiated — promoting standby in us-east-1c",
        f"{_ts(12)}    CRITICAL [api-gateway]        50% of requests failing — hitting isolated AZ instances",
        f"{_ts(11,30)} CRITICAL [alerting]           Network partition: split-brain risk on db cluster",
        f"{_ts(11)}    ERROR    [cache-service]      Cache invalidation failing across AZs — stale data risk",
        f"{_ts(10)}    ERROR    [api-gateway]        503 errors: cross-AZ service discovery failing",

        f"{_ts(5)}     INFO     [network]            AWS support: replacing degraded hardware in us-east-1b",
        f"{_ts(4)}     INFO     [network]            Packet loss: 0.1% — interconnect recovering",
        f"{_ts(3)}     INFO     [db-service]         Failover complete — new primary in us-east-1c",
        f"{_ts(2)}     INFO     [api-gateway]        Cross-AZ latency normalizing: P99=180ms",
        f"{_ts(1)}     INFO     [alerting]           Network partition resolved — all AZs reachable",
    ]


# ── Scenario 5: Microservice Cascade Failure ──────────────────────────────────
def _scenario_cascade() -> List[str]:
    return [
        f"{_ts(30)}    INFO     [api-gateway]        All services healthy — latency nominal",
        f"{_ts(29)}    INFO     [auth-service]       Token validation: 8ms avg",
        f"{_ts(28)}    INFO     [user-service]       GET /users/1042 200 22ms",

        f"{_ts(20)}    WARN     [notification-svc]   External SMTP provider latency: 2800ms (was 200ms)",
        f"{_ts(19)}    WARN     [notification-svc]   SMTP queue depth: 4800 (max: 5000)",
        f"{_ts(18)}    ERROR    [notification-svc]   SMTP connection pool exhausted — email queue blocked",
        f"{_ts(17)}    ERROR    [user-service]       POST /users/register hanging — awaiting notification-svc ACK",
        f"{_ts(16)}    ERROR    [user-service]       Thread pool: 98/100 threads blocked on notification-svc",
        f"{_ts(15)}    CRITICAL [user-service]       Thread pool exhausted — user-service unresponsive",
        f"{_ts(14,40)} ERROR    [auth-service]       POST /auth/register 503 — upstream user-service down",
        f"{_ts(14,20)} ERROR    [auth-service]       Token refresh failing — user-service dependency unavailable",
        f"{_ts(14)}    CRITICAL [auth-service]       Auth service degraded — cannot create new sessions",
        f"{_ts(13,40)} ERROR    [api-gateway]        POST /api/register 503",
        f"{_ts(13,20)} ERROR    [api-gateway]        POST /api/login 503 — auth-service circuit open",
        f"{_ts(13)}    CRITICAL [api-gateway]        63% of API endpoints returning 503",
        f"{_ts(12,30)} CRITICAL [alerting]           Cascade failure: notification → user → auth → api-gateway",
        f"{_ts(12)}    CRITICAL [alerting]           P0 incident declared — all hands on deck",

        f"{_ts(6)}     INFO     [notification-svc]   Circuit breaker OPEN — async email queue, no longer blocking",
        f"{_ts(5)}     INFO     [user-service]       Thread pool freed — circuit breaker released notification dependency",
        f"{_ts(4)}     INFO     [auth-service]       user-service responding — recovering",
        f"{_ts(3)}     INFO     [api-gateway]        Services recovering — error rate dropping",
        f"{_ts(1)}     INFO     [alerting]           Cascade resolved — root cause: missing circuit breaker on notification-svc",
    ]
