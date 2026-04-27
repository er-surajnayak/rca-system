"""
Google Gemini API Client
Sends parsed logs to Gemini and parses structured RCA response.
"""

import os
import re
import json
import requests
from typing import Dict, List

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL   = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")  # fast + free tier
GEMINI_URL     = (
    f"https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
)


def analyze_with_gemini(
    log_text: str,
    rag_context: str = "",
    anomalies: List[str] = None
) -> Dict[str, str]:
    """
    Send log data to Gemini and return structured RCA dict:
    {root_cause, reason, fix, severity}
    Falls back to heuristic analysis if Gemini API is unavailable.
    """
    if not GEMINI_API_KEY:
        return _heuristic_fallback(log_text, anomalies or [])

    prompt = _build_prompt(log_text, rag_context, anomalies or [])

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,        # Low temp → deterministic, factual
            "maxOutputTokens": 1024,
            "topP": 0.8
        }
    }

    try:
        resp = requests.post(GEMINI_URL, json=payload, timeout=15)
        resp.raise_for_status()
        data = resp.json()

        raw_text = (
            data["candidates"][0]["content"]["parts"][0]["text"]
            if data.get("candidates") else ""
        )
        return _parse_rca_response(raw_text, anomalies or [])

    except requests.exceptions.Timeout:
        return _heuristic_fallback(log_text, anomalies or [],
                                   note="Gemini API timed out — heuristic analysis used")
    except requests.exceptions.HTTPError as e:
        return _heuristic_fallback(log_text, anomalies or [],
                                   note=f"Gemini API error ({e}) — heuristic analysis used")
    except Exception as e:
        return _heuristic_fallback(log_text, anomalies or [],
                                   note=f"Unexpected error: {e}")


def _build_prompt(log_text: str, rag_context: str, anomalies: List[str]) -> str:
    anomaly_block = "\n".join(f"  - {a}" for a in anomalies) if anomalies else "  None detected"
    rag_block = f"\n\n### Previous Similar Incidents (context):\n{rag_context}" if rag_context else ""

    return f"""You are a senior Site Reliability Engineer (SRE) with deep expertise in cloud infrastructure, distributed systems, and production incident management.

Analyze the following cloud service logs and detected anomalies, then provide a structured Root Cause Analysis (RCA).

### Detected Anomalies:
{anomaly_block}
{rag_block}

### Log Data:
```
{log_text}
```

Respond ONLY in this exact format (no extra text, no markdown headers outside this format):

Root Cause: <one concise sentence identifying the primary root cause>
Reason: <2-3 sentences explaining WHY this happened — the technical chain of events>
Fix: <3-5 actionable bullet points to fix and prevent recurrence, each on a new line starting with •>
Severity: <exactly one of: CRITICAL | HIGH | MEDIUM | LOW>

Guidelines:
- Be specific and technical, not generic
- Reference actual service names and error patterns from the logs
- Severity should reflect blast radius: CRITICAL=data loss/full outage, HIGH=major degradation, MEDIUM=partial impact, LOW=minor/isolated
- Fix steps must be immediately actionable by an on-call engineer
"""


def _parse_rca_response(text: str, anomalies: List[str]) -> Dict[str, str]:
    """Extract structured fields from Gemini's text response."""
    result = {
        "root_cause": "",
        "reason": "",
        "fix": "",
        "severity": "HIGH"
    }

    # Extract each field using regex
    patterns = {
        "root_cause": r"Root Cause:\s*(.+?)(?=\nReason:|$)",
        "reason":     r"Reason:\s*(.+?)(?=\nFix:|$)",
        "fix":        r"Fix:\s*(.+?)(?=\nSeverity:|$)",
        "severity":   r"Severity:\s*(CRITICAL|HIGH|MEDIUM|LOW)"
    }

    for field, pattern in patterns.items():
        m = re.search(pattern, text, re.DOTALL | re.IGNORECASE)
        if m:
            result[field] = m.group(1).strip()

    # Fallback if parsing failed
    if not result["root_cause"]:
        result["root_cause"] = "Unable to parse Gemini response — see raw log anomalies"
        result["reason"]     = text[:500] if text else "No response from LLM"
        result["fix"]        = "• Review logs manually\n• Check service dependencies\n• Escalate to on-call team"
        result["severity"]   = _infer_severity(anomalies)

    return result


def _heuristic_fallback(log_text: str, anomalies: List[str], note: str = "") -> Dict[str, str]:
    """
    Rule-based RCA when Gemini is unavailable.
    Good enough for offline demos.
    """
    lower = log_text.lower()
    severity = _infer_severity(anomalies)

    if "connection pool exhausted" in lower or "pool exhausted" in lower:
        root_cause = "Database connection pool exhaustion caused by a slow-query cascade"
        reason = (
            "Long-running queries held connections open, consuming the entire pool. "
            "Downstream services could not acquire new connections, triggering 503s. "
            "The retry storm from client services amplified the problem."
        )
        fix = (
            "• Immediately increase connection pool size (pool_size → 100)\n"
            "• Kill long-running queries via pg_terminate_backend()\n"
            "• Add query timeout (statement_timeout = 3000ms)\n"
            "• Enable PgBouncer connection pooler to manage load\n"
            "• Add circuit breaker in API services to stop retry storms"
        )
    elif "cpu" in lower and "9" in lower:
        root_cause = "CPU saturation on application host causing request queue buildup"
        reason = (
            "CPU utilization exceeded 90%, causing the OS scheduler to throttle processes. "
            "Request latency increased, leading to client timeouts and cascading failures."
        )
        fix = (
            "• Immediately scale horizontally (add instances via Auto Scaling)\n"
            "• Identify top CPU consumers with 'top' / CloudWatch Insights\n"
            "• Profile application for hot loops or inefficient queries\n"
            "• Set Auto Scaling alarm at 70% CPU (not 90%)\n"
            "• Enable request shedding / load shedding in the API gateway"
        )
    elif "503" in lower or "service unavailable" in lower:
        root_cause = "Upstream dependency failure causing service unavailability cascade"
        reason = (
            "A dependent service became unreachable, causing the API gateway to return 503s. "
            "Without circuit breakers, all in-flight requests accumulated, exhausting thread pools."
        )
        fix = (
            "• Implement circuit breaker pattern (Hystrix / Resilience4j)\n"
            "• Add health check endpoints to all services\n"
            "• Configure ALB to route away from unhealthy targets immediately\n"
            "• Implement graceful degradation (return cached data on failure)\n"
            "• Set up PagerDuty alerts for error rate > 5%"
        )
    else:
        root_cause = "Multiple service errors detected — likely dependency or resource issue"
        reason = "Elevated error rates and anomalies indicate cascading failures in one or more services."
        fix = (
            "• Check service dependency map for failing upstreams\n"
            "• Review recent deployments for regressions\n"
            "• Inspect resource utilization (CPU, memory, disk)\n"
            "• Enable verbose logging temporarily for root service"
        )

    prefix = f"[Note: {note}]\n\n" if note else ""
    return {
        "root_cause": prefix + root_cause,
        "reason":     reason,
        "fix":        fix,
        "severity":   severity
    }


def _infer_severity(anomalies: List[str]) -> str:
    text = " ".join(anomalies).lower()
    if "critical" in text or "oom" in text or "data loss" in text:
        return "CRITICAL"
    if "exhausted" in text or "cascade" in text or "high error" in text:
        return "HIGH"
    if "slow" in text or "timeout" in text:
        return "MEDIUM"
    return "LOW"
