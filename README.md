# ⚡ AI-Powered Root Cause Analysis System

> Real-time cloud failure detection + LLM-powered diagnosis using AWS CloudWatch & Google Gemini

---

## 🏗️ Architecture

```
Browser (React)
    │
    │ POST /analyze   GET /logs
    ▼
FastAPI Backend
    ├── boto3 → AWS CloudWatch (fetch logs)
    ├── log_parser → detect anomalies
    ├── gemini_client → Google Gemini API (RCA)
    └── rag_store → ChromaDB (optional context)
```

**Flow:**
1. Frontend triggers "Analyze Logs"
2. Backend fetches logs from CloudWatch (or uses sample logs)
3. Parser extracts ERROR/WARN/CRITICAL lines, detects patterns
4. Logs + anomalies sent to Gemini with SRE expert prompt
5. Gemini returns: Root Cause · Reason · Fix · Severity
6. Frontend renders severity-coloured RCA panel + timeline chart

---

## 📦 Project Structure

```
rca-system/
├── backend/
│   ├── main.py               # FastAPI app, routes
│   ├── cloudwatch_client.py  # AWS boto3 integration + sample logs
│   ├── log_parser.py         # Log parsing + anomaly detection
│   ├── gemini_client.py      # Gemini API + heuristic fallback
│   ├── rag_store.py          # Optional ChromaDB RAG layer
│   ├── simulate_failures.py  # AWS failure simulation scripts
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── public/index.html
    ├── package.json
    └── src/
        ├── index.js
        ├── index.css
        ├── api.js              # API calls to FastAPI
        ├── pages/
        │   └── Dashboard.jsx   # Main page
        └── components/
            ├── ControlPanel.jsx  # Settings + buttons
            ├── LogViewer.jsx     # Terminal-style log display
            ├── RCAPanel.jsx      # AI analysis result
            ├── MetricsChart.jsx  # Error timeline (recharts)
            └── SeverityBadge.jsx # Colour-coded badge
```

---

## 🚀 Quick Start (5 minutes)

### Prerequisites
- Python 3.10+
- Node.js 18+
- Google Gemini API key (free at https://aistudio.google.com/app/apikey)
- AWS credentials (optional — use Sample Mode without them)

---

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env → add your GEMINI_API_KEY

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Backend runs at: http://localhost:8000
API docs at: http://localhost:8000/docs

---

### 2. Frontend Setup

```bash
cd frontend
npm install
npm start
```

Dashboard opens at: http://localhost:3000

---

### 3. Quick Test (no AWS needed)

1. Open the dashboard
2. Make sure **Sample Mode** is toggled ON (it is by default)
3. Click **⚡ Analyze Logs**
4. Watch the AI analyze a DB timeout cascade scenario

---

## 🔌 AWS Setup (for real logs)

### Step 1: Create IAM user with CloudWatch read access

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": [
      "logs:GetLogEvents",
      "logs:DescribeLogStreams",
      "logs:DescribeLogGroups",
      "logs:FilterLogEvents",
      "logs:PutLogEvents",
      "logs:CreateLogGroup",
      "logs:CreateLogStream"
    ],
    "Resource": "*"
  }]
}
```

### Step 2: Add credentials to `.env`

```
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=us-east-1
```

### Step 3: Create a log group

```bash
aws logs create-log-group --log-group-name /aws/rca-demo/app
```

### Step 4: Simulate failures (optional)

```bash
# Simulate DB timeout cascade (generates real CloudWatch logs)
python3 simulate_failures.py db

# Simulate CPU spike
python3 simulate_failures.py cpu

# Simulate bad deployment → API error storm
python3 simulate_failures.py api

# All three scenarios
python3 simulate_failures.py all
```

### Step 5: Disable Sample Mode in the dashboard and analyze

---

## 🔑 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | ✅ Yes | Google Gemini API key |
| `GEMINI_MODEL` | No | Default: `gemini-1.5-flash` |
| `AWS_ACCESS_KEY_ID` | If not using IAM role | AWS access key |
| `AWS_SECRET_ACCESS_KEY` | If not using IAM role | AWS secret key |
| `AWS_REGION` | No | Default: `us-east-1` |
| `RAG_ENABLED` | No | Set `true` to enable ChromaDB |
| `CHROMA_DIR` | No | Default: `./chroma_store` |

---

## 🧪 API Reference

### `GET /logs`
Fetch recent logs from CloudWatch.

```
GET /logs?log_group=/aws/rca-demo/app&minutes=30&sample_mode=true
```

Response:
```json
{
  "total_logs": 28,
  "anomalies": ["Connection pool exhaustion", "503 cascade"],
  "logs": [{ "timestamp": "...", "level": "ERROR", "service": "db", "message": "..." }]
}
```

### `POST /analyze`
Run full AI RCA.

```json
{
  "log_group": "/aws/rca-demo/app",
  "minutes": 30,
  "use_rag": false,
  "sample_mode": true
}
```

Response:
```json
{
  "root_cause": "Database connection pool exhaustion...",
  "reason": "Long-running queries held connections...",
  "fix": "• Increase pool size\n• Kill slow queries\n• Add circuit breaker",
  "severity": "CRITICAL",
  "anomalies_detected": ["Connection pool exhaustion", "503 cascade"],
  "log_count": 28,
  "raw_logs_preview": [...]
}
```

---

## ⚡ Optional: Enable RAG Layer

The RAG layer stores past RCA results in ChromaDB and retrieves relevant context before each analysis — making Gemini's output more accurate over time.

```bash
pip install chromadb sentence-transformers langchain
```

Set in `.env`:
```
RAG_ENABLED=true
```

---

## 🎨 UI Features

- **Dark terminal aesthetic** — Space Mono + DM Sans fonts
- **Severity-based colors**: CRITICAL (red) · HIGH (orange) · MEDIUM (yellow) · LOW (green)
- **Ambient background glow** — changes color based on active severity
- **Anomaly pattern pills** — shown above log stream
- **Timeline chart** — errors/warnings plotted over time
- **Loading states** — spinner for Gemini, terminal cursor for logs
- **Toggle controls** — Sample Mode, RAG, time window

---

## 🏆 Demo Script (for interviews/hackathons)

1. **Open dashboard** — explain the layout (logs left, RCA right)
2. **Show Sample Mode ON** — "No AWS needed, built-in realistic scenario"
3. **Click Fetch Logs** — walk through the log stream, point out ERROR/CRITICAL lines
4. **Point to anomaly pills** — "System already detected 5 patterns automatically"
5. **Click Analyze Logs** — explain Gemini prompt engineering while it loads
6. **Show RCA result** — walk through Root Cause → Reason → Fix → Severity
7. **Point to ambient glow** — "UI responds to severity level"
8. **Switch to real AWS** (if set up) — disable Sample Mode, run simulate_failures.py
9. **Show architecture diagram** — explain the full flow

---

## 🔧 Troubleshooting

| Issue | Fix |
|---|---|
| `CORS error` | Make sure backend is running on port 8000 |
| `Gemini API error 401` | Check GEMINI_API_KEY in .env |
| `CloudWatch ResourceNotFoundException` | Create log group first, or use Sample Mode |
| `Module not found` | Run `pip install -r requirements.txt` |
| `Port 8000 in use` | `lsof -ti:8000 \| xargs kill` |

---

*Built for reliability · FastAPI + React + AWS CloudWatch + Google Gemini*
