"""
Log Parser & Anomaly Detector
Parses raw log strings → structured dicts, then flags anomaly patterns.
"""

import re
from typing import List, Dict
from datetime import datetime

# Regex to parse common log formats
LOG_PATTERN = re.compile(
    r"(?P<timestamp>\d{4}-\d{2}-\d{2}T[\d:Z.]+)\s+"
    r"(?P<level>DEBUG|INFO|WARN|WARNING|ERROR|CRITICAL|FATAL)\s+"
    r"(?:\[(?P<service>[^\]]+)\]\s+)?"
    r"(?P<message>.+)"
)

# Error keywords for basic classification
CRITICAL_KEYWORDS = ["critical", "fatal", "panic", "oom", "killed", "segfault"]
ERROR_KEYWORDS    = ["error", "exception", "failed", "failure", "timeout",
                     "refused", "unavailable", "503", "500"]
WARN_KEYWORDS     = ["warn", "warning", "slow", "high", "spike", "approaching", "retry"]


def parse_and_filter_logs(raw_logs: List[str]) -> List[Dict]:
    """
    Parse raw log lines → list of structured dicts.
    Returns only WARN / ERROR / CRITICAL lines plus every 10th INFO for context.
    """
    parsed = []
    info_counter = 0

    for line in raw_logs:
        line = line.strip()
        if not line:
            continue

        m = LOG_PATTERN.match(line)
        if m:
            level   = m.group("level").upper()
            service = m.group("service") or "unknown"
            msg     = m.group("message").strip()
            ts      = m.group("timestamp")
        else:
            # Fallback: best-effort classify unstructured lines
            level   = _infer_level(line)
            service = "unknown"
            msg     = line
            ts      = datetime.utcnow().isoformat() + "Z"

        entry = {
            "timestamp": ts,
            "level":     level,
            "service":   service,
            "message":   msg,
            "raw":       line
        }

        # Always include non-INFO logs; sample INFO logs
        if level == "INFO":
            info_counter += 1
            if info_counter % 10 == 0:
                parsed.append(entry)
        else:
            parsed.append(entry)

    return parsed


def detect_anomalies(parsed_logs: List[Dict]) -> List[str]:
    """
    Scan structured logs for known failure patterns.
    Returns a de-duplicated list of human-readable anomaly strings.
    """
    anomalies = set()
    error_count    = 0
    timeout_count  = 0
    critical_count = 0

    for log in parsed_logs:
        msg_lower = log["message"].lower()
        lvl       = log["level"]

        if lvl in ("ERROR", "CRITICAL", "FATAL"):
            error_count += 1

        if lvl in ("CRITICAL", "FATAL"):
            critical_count += 1

        # Specific pattern detection
        if "timeout" in msg_lower:
            timeout_count += 1
            anomalies.add("Database/service timeouts detected")

        if "connection pool exhausted" in msg_lower or "pool exhausted" in msg_lower:
            anomalies.add("Connection pool exhaustion")

        if "cpu" in msg_lower and any(c.isdigit() for c in msg_lower):
            # Extract CPU % if present
            nums = re.findall(r"(\d+)%", msg_lower)
            if nums and int(nums[0]) > 80:
                anomalies.add(f"CPU spike detected ({nums[0]}%)")

        if "memory" in msg_lower:
            nums = re.findall(r"(\d+)%", msg_lower)
            if nums and int(nums[0]) > 85:
                anomalies.add(f"High memory utilization ({nums[0]}%)")

        if "503" in msg_lower or "service unavailable" in msg_lower:
            anomalies.add("503 Service Unavailable cascade")

        if "health check failed" in msg_lower:
            anomalies.add("Health check failures on dependent service")

        if "dead letter" in msg_lower or "max retries" in msg_lower:
            anomalies.add("Messages being dropped to dead-letter queue")

        if "oom" in msg_lower or "out of memory" in msg_lower:
            anomalies.add("Out-of-memory (OOM) condition")

        if "read replica" in msg_lower or "auto-scaling" in msg_lower:
            anomalies.add("Auto-scaling triggered (system attempting recovery)")

    if error_count > 5:
        anomalies.add(f"High error rate: {error_count} error events")
    if timeout_count > 2:
        anomalies.add(f"Repeated timeouts: {timeout_count} occurrences")
    if critical_count > 0:
        anomalies.add(f"{critical_count} CRITICAL-level events")

    return sorted(anomalies)


def _infer_level(line: str) -> str:
    """Guess severity from unstructured log text."""
    lower = line.lower()
    if any(k in lower for k in CRITICAL_KEYWORDS):
        return "CRITICAL"
    if any(k in lower for k in ERROR_KEYWORDS):
        return "ERROR"
    if any(k in lower for k in WARN_KEYWORDS):
        return "WARN"
    return "INFO"
