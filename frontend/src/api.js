// api.js — centralised API calls to the FastAPI backend
import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({ baseURL: BASE, timeout: 30000 });

export async function getScenarios() {
  const { data } = await api.get('/scenarios');
  return data.scenarios; // [{id, label}, ...]
}

export async function getLogs(logGroup, minutes, sampleMode, scenario) {
  const { data } = await api.get('/logs', {
    params: { log_group: logGroup, minutes, sample_mode: sampleMode, scenario }
  });
  return data;
}

export async function analyzeLogs(params = {}) {
  const { logGroup = '/aws/rca-demo/app', minutes = 30, useRag = false, sampleMode = true, scenario = 'db_timeout' } = params;
  const { data } = await api.post('/analyze', {
    log_group: logGroup, minutes, use_rag: useRag, sample_mode: sampleMode, scenario
  });
  return data;
}

export async function healthCheck() {
  const { data } = await api.get('/health');
  return data;
}

/**
 * Stream logs via Server-Sent Events.
 * Calls onLog(logEntry) for each log line, onMeta({total, anomalies}) once at start,
 * onDone() when stream ends.
 */
export function streamLogs({ logGroup, minutes, sampleMode, scenario, onMeta, onLog, onDone, onError }) {
  const params = new URLSearchParams({
    log_group:   logGroup || '/aws/rca-demo/app',
    minutes:     minutes  || 30,
    sample_mode: sampleMode ? 'true' : 'false',
    scenario:    scenario || 'db_timeout',
  });

  const url = `${BASE}/logs/stream?${params}`;
  const es  = new EventSource(url);

  es.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'meta') { onMeta?.(msg); }
      else if (msg.type === 'log') { onLog?.(msg.log); }
      else if (msg.type === 'done') { onDone?.(); es.close(); }
    } catch (err) {
      // ignore parse errors
    }
  };

  es.onerror = (e) => {
    onError?.(e);
    es.close();
  };

  return () => es.close(); // return cleanup fn
}
