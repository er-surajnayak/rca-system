#!/usr/bin/env python3
"""
AWS Failure Simulation Scripts
Run these on your EC2 instance to generate real CloudWatch logs.
Each function simulates a different failure scenario.

Usage:
  python3 simulate_failures.py cpu        # CPU spike
  python3 simulate_failures.py db         # DB timeout cascade
  python3 simulate_failures.py api        # API 5xx errors
  python3 simulate_failures.py all        # All scenarios sequentially
"""

import sys
import time
import math
import boto3
import random
import threading
from datetime import datetime, timezone

# ── Config ─────────────────────────────────────────────────────────────────────
import os
LOG_GROUP  = os.getenv("SIM_LOG_GROUP", "/aws/rca-demo/app")
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")

cw_logs = boto3.client("logs", region_name=AWS_REGION)


def ensure_log_group_and_stream(stream_name: str):
    """Create log group + stream if they don't exist."""
    try:
        cw_logs.create_log_group(logGroupName=LOG_GROUP)
    except cw_logs.exceptions.ResourceAlreadyExistsException:
        pass
    try:
        cw_logs.create_log_stream(logGroupName=LOG_GROUP, logStreamName=stream_name)
    except cw_logs.exceptions.ResourceAlreadyExistsException:
        pass


def put_log(stream: str, level: str, service: str, message: str):
    ts = int(datetime.now(timezone.utc).timestamp() * 1000)
    log_line = f"{datetime.utcnow().isoformat()}Z {level} [{service}] {message}"
    print(f"  LOG → {log_line}")
    cw_logs.put_log_events(
        logGroupName=LOG_GROUP,
        logStreamName=stream,
        logEvents=[{"timestamp": ts, "message": log_line}]
    )
    time.sleep(0.1)  # avoid throttling


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 1: CPU Spike
# ──────────────────────────────────────────────────────────────────────────────
def simulate_cpu_spike():
    """
    Burn CPU on all cores for 60 seconds while logging warnings.
    Also writes corresponding logs to CloudWatch.
    """
    stream = "sim-cpu-spike"
    ensure_log_group_and_stream(stream)
    print("\n🔥 Simulating CPU spike...")

    # Log the buildup
    put_log(stream, "INFO",     "system",      "Normal operations — CPU: 22%")
    put_log(stream, "INFO",     "api-gateway", "GET /api/data 200 45ms")
    put_log(stream, "WARN",     "system",      "CPU utilization rising: 65%")
    put_log(stream, "WARN",     "system",      "CPU utilization: 81% (threshold: 80%)")
    put_log(stream, "WARN",     "system",      "CPU utilization: 94% — performance degrading")
    put_log(stream, "ERROR",    "api-gateway", "Request timeout after 5000ms — worker threads exhausted")
    put_log(stream, "ERROR",    "api-gateway", "503 Service Unavailable — no available worker")
    put_log(stream, "CRITICAL", "system",      "CPU utilization: 99% — system near unresponsive")
    put_log(stream, "ERROR",    "api-gateway", "Health check failed — response time >10s")

    # Actually spike CPU (optional — comment out if running on a shared machine)
    stop_event = threading.Event()
    def cpu_burn():
        while not stop_event.is_set():
            math.factorial(50000)  # pure CPU work

    threads = [threading.Thread(target=cpu_burn) for _ in range(4)]
    for t in threads: t.start()

    print("  CPU burning on 4 threads for 20 seconds...")
    time.sleep(20)
    stop_event.set()
    for t in threads: t.join()

    put_log(stream, "INFO",  "system",      "CPU spike subsiding: 45%")
    put_log(stream, "INFO",  "api-gateway", "Health check PASSED")
    print("✅ CPU spike simulation complete.")


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 2: Database Timeout Cascade
# ──────────────────────────────────────────────────────────────────────────────
def simulate_db_timeout():
    """Simulate database timeout → connection pool exhaustion → API cascade."""
    stream = "sim-db-timeout"
    ensure_log_group_and_stream(stream)
    print("\n🗄️  Simulating DB timeout cascade...")

    logs = [
        ("INFO",     "db-service",      "Connection pool: 10/50 active"),
        ("INFO",     "api-gateway",     "GET /api/orders 200 55ms"),
        ("WARN",     "db-service",      "Slow query detected: 1800ms (threshold: 1000ms)"),
        ("WARN",     "db-service",      "Slow query detected: 3200ms — SELECT * FROM orders WHERE status='pending'"),
        ("WARN",     "db-service",      "Connection pool: 42/50 active — approaching limit"),
        ("ERROR",    "db-service",      "Query timeout after 5000ms: SELECT * FROM orders"),
        ("ERROR",    "db-service",      "Query timeout after 5000ms: SELECT * FROM users WHERE id=1042"),
        ("ERROR",    "db-service",      "Connection pool exhausted: 50/50 active"),
        ("ERROR",    "api-gateway",     "503 Service Unavailable — upstream db-service timeout"),
        ("ERROR",    "api-gateway",     "503 Service Unavailable — upstream db-service timeout"),
        ("CRITICAL", "order-service",   "Failed to create order for user 1042: db connection refused"),
        ("CRITICAL", "payment-service", "Payment processing halted — cannot reach db-service"),
        ("WARN",     "system",          "CPU utilization: 88% (connection retries causing load)"),
        ("ERROR",    "api-gateway",     "Health check failed for db-service (attempt 1/3)"),
        ("ERROR",    "api-gateway",     "Health check failed for db-service (attempt 2/3)"),
        ("ERROR",    "api-gateway",     "Health check failed for db-service (attempt 3/3) — marking UNHEALTHY"),
        ("WARN",     "order-service",   "Retry attempt 1 for order-5523"),
        ("ERROR",    "order-service",   "Max retries exceeded for order-5523 — dead letter queue"),
        ("CRITICAL", "alerting",        "PagerDuty alert triggered: db-service DOWN"),
        ("INFO",     "db-service",      "Auto-scaling triggered: adding read replica"),
        ("INFO",     "db-service",      "New read replica online — redistributing connections"),
        ("INFO",     "api-gateway",     "db-service health check PASSED — service restored"),
    ]

    for level, service, msg in logs:
        put_log(stream, level, service, msg)
        time.sleep(random.uniform(0.3, 1.0))

    print("✅ DB timeout cascade simulation complete.")


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 3: API Error Storm
# ──────────────────────────────────────────────────────────────────────────────
def simulate_api_errors():
    """Simulate 5xx API errors from a bad deployment."""
    stream = "sim-api-errors"
    ensure_log_group_and_stream(stream)
    print("\n🌐 Simulating API error storm (bad deploy)...")

    put_log(stream, "INFO",  "deploy",      "Deployment v2.3.1 started")
    put_log(stream, "INFO",  "deploy",      "Rolling update: 2/5 instances updated")
    put_log(stream, "INFO",  "deploy",      "Rolling update: 4/5 instances updated")
    put_log(stream, "INFO",  "deploy",      "Deployment v2.3.1 complete")
    put_log(stream, "ERROR", "api-gateway", "500 Internal Server Error — POST /api/checkout NullPointerException")
    put_log(stream, "ERROR", "api-gateway", "500 Internal Server Error — POST /api/checkout NullPointerException")
    put_log(stream, "ERROR", "api-gateway", "500 Internal Server Error — GET /api/users/profile AttributeError: 'NoneType'")
    for _ in range(8):
        put_log(stream, "ERROR", "api-gateway",
                f"500 Internal Server Error — {random.choice(['POST /api/checkout','GET /api/users','PUT /api/orders'])}")
    put_log(stream, "CRITICAL", "alerting", "Error rate 78% — SLA threshold breached")
    put_log(stream, "CRITICAL", "alerting", "Triggering auto-rollback to v2.3.0")
    put_log(stream, "INFO",     "deploy",   "Rollback to v2.3.0 complete — error rate normalizing")

    print("✅ API error storm simulation complete.")


# ──────────────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    scenario = sys.argv[1] if len(sys.argv) > 1 else "db"

    if scenario == "cpu":
        simulate_cpu_spike()
    elif scenario == "db":
        simulate_db_timeout()
    elif scenario == "api":
        simulate_api_errors()
    elif scenario == "all":
        simulate_db_timeout()
        time.sleep(5)
        simulate_cpu_spike()
        time.sleep(5)
        simulate_api_errors()
    else:
        print(f"Unknown scenario: {scenario}. Use: cpu | db | api | all")
        sys.exit(1)
