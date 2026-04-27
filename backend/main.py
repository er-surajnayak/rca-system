"""
AI-Powered Root Cause Analysis System
FastAPI Backend — main entry point
"""

import asyncio
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
import uvicorn

from cloudwatch_client import fetch_logs, SCENARIOS
from gemini_client import analyze_with_gemini
from rag_store import store_rca, retrieve_similar_context
from log_parser import parse_and_filter_logs, detect_anomalies

app = FastAPI(
    title="AI RCA System",
    description="Real-time Root Cause Analysis for Cloud Failures",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    log_group:   str  = "/aws/rca-demo/app"
    minutes:     int  = 30
    use_rag:     bool = False
    sample_mode: bool = True
    scenario:    str  = "db_timeout"   # ← new


class RCAResponse(BaseModel):
    root_cause:        str
    reason:            str
    fix:               str
    severity:          str
    anomalies_detected: list
    log_count:         int
    raw_logs_preview:  list
    scenario:          str
    scenario_label:    str


@app.get("/health")
def health():
    return {"status": "ok", "service": "rca-backend", "version": "2.0.0"}


@app.get("/scenarios")
def get_scenarios():
    """Return the list of available simulation scenarios."""
    return {
        "scenarios": [
            {"id": k, "label": v}
            for k, v in SCENARIOS.items()
        ]
    }


@app.get("/logs")
def get_logs(
    log_group:   str  = "/aws/rca-demo/app",
    minutes:     int  = 30,
    sample_mode: bool = True,
    scenario:    str  = "db_timeout"
):
    """Fetch / simulate logs for the given scenario."""
    try:
        raw_logs = fetch_logs(log_group, minutes, sample_mode, scenario)
        parsed   = parse_and_filter_logs(raw_logs)
        anomalies = detect_anomalies(parsed)
        return {
            "log_group":  log_group,
            "scenario":   scenario,
            "minutes":    minutes,
            "total_logs": len(parsed),
            "anomalies":  anomalies,
            "logs":       parsed[:60],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/logs/stream")
async def stream_logs(
    log_group:   str  = "/aws/rca-demo/app",
    minutes:     int  = 30,
    sample_mode: bool = True,
    scenario:    str  = "db_timeout"
):
    """
    SSE endpoint — streams logs one-by-one with a small delay so the
    frontend terminal looks like a live feed.
    """
    raw_logs  = fetch_logs(log_group, minutes, sample_mode, scenario)
    parsed    = parse_and_filter_logs(raw_logs)
    anomalies = detect_anomalies(parsed)

    async def event_generator():
        # First event: metadata
        yield f"data: {json.dumps({'type': 'meta', 'total': len(parsed), 'anomalies': anomalies})}\n\n"
        await asyncio.sleep(0.05)

        for i, log in enumerate(parsed):
            payload = json.dumps({"type": "log", "index": i, "log": log})
            yield f"data: {payload}\n\n"

            # Vary delay to mimic real log bursts:
            # slow during INFO, fast during ERROR storms
            level = log.get("level", "INFO")
            delay = 0.08 if level == "INFO" else 0.04
            await asyncio.sleep(delay)

        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",   # disable nginx buffering
        }
    )


@app.post("/analyze", response_model=RCAResponse)
def analyze(req: AnalyzeRequest):
    """
    Core RCA endpoint:
    1. Simulate / fetch logs for scenario
    2. Detect anomalies
    3. Optional RAG context retrieval
    4. Send to Gemini (or heuristic fallback)
    5. Return structured RCA
    """
    raw_logs = fetch_logs(req.log_group, req.minutes, req.sample_mode, req.scenario)
    if not raw_logs:
        raise HTTPException(status_code=404, detail="No logs found")

    parsed_logs = parse_and_filter_logs(raw_logs)
    anomalies   = detect_anomalies(parsed_logs)

    log_text = "\n".join(
        f"[{l['timestamp']}] [{l['level']}] [{l['service']}] {l['message']}"
        for l in parsed_logs[:80]
    )

    rag_context = ""
    if req.use_rag and anomalies:
        rag_context = retrieve_similar_context(anomalies[0])

    rca = analyze_with_gemini(log_text, rag_context, anomalies)
    store_rca(log_text, rca, anomalies)

    return RCAResponse(
        root_cause=rca["root_cause"],
        reason=rca["reason"],
        fix=rca["fix"],
        severity=rca["severity"],
        anomalies_detected=anomalies,
        log_count=len(parsed_logs),
        raw_logs_preview=parsed_logs[:10],
        scenario=req.scenario,
        scenario_label=SCENARIOS.get(req.scenario, req.scenario),
    )


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
