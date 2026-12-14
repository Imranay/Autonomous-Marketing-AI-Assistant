# 🤖 Autonomous Marketing AI Agent

> **A production-grade, autonomous marketing system** that acts as a Growth & Performance Marketing Team in a Box — powered by LLM reasoning, Thompson Sampling budget optimization, and statistical A/B testing.

---

## 🚀 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- (Optional) OpenAI / Gemini / Ollama API key

### 1. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate   # Windows
# source venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
copy ..\*.env.example .env
# Edit .env to add your LLM API key (optional — works without one)

# Start the server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

API docs available at: **http://localhost:8000/docs**

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Dashboard at: **http://localhost:5173**

---

## 🧠 System Architecture

```
React Dashboard (Vite)
    ↕ REST + WebSocket
FastAPI Backend
    ├── AI Agent Core
    │   ├── LLM Reasoner (LiteLLM — OpenAI/Gemini/Ollama)
    │   ├── Budget Optimizer (Thompson Sampling)
    │   ├── Experiment Engine (chi-squared / z-test)
    │   └── Creative Generator (ad copy variants)
    ├── Platform Adapters
    │   ├── Meta Ads (stub + simulation)
    │   ├── Google Ads (stub + simulation)
    │   └── TikTok Ads (stub + simulation)
    └── SQLite Database (SQLAlchemy ORM)
```

---

## 🔑 Key Features

| Feature | Description |
|---------|-------------|
| **Thompson Sampling** | Multi-armed bandit budget allocation — reallocates spend toward high performers |
| **A/B Testing** | Chi-squared/z-test significance at 95% confidence, auto-declares winners |
| **LLM Reasoning** | GPT-4o/Gemini generates structured `{insight, action, confidence}` decisions |
| **Creative Generation** | Produces multiple ad copy variants with different psychological angles |
| **Autonomous Loop** | Runs every 6 hours (configurable) without human intervention |
| **Human-in-the-Loop** | Routes decisions to approval queue when confidence < 70% |
| **Live Dashboard** | WebSocket-powered real-time agent activity feed |
| **Simulation Mode** | Works without real ad credentials — realistic data simulator included |

---

## ⚙️ Configuration (.env)

```env
# LLM Provider
LLM_PROVIDER=openai          # openai | gemini | anthropic | ollama
LLM_MODEL=gpt-4o
OPENAI_API_KEY=sk-...        # Required for OpenAI

# Agent Behavior
AGENT_LOOP_INTERVAL_HOURS=6
EXPLORATION_BUDGET_PCT=0.20  # 20% for new creative exploration
CONFIDENCE_THRESHOLD=0.70    # Below this → human approval required
STAT_SIGNIFICANCE_THRESHOLD=0.95  # A/B test winner threshold
```

---

## 📊 Dashboard Views

1. **Command Center** — KPI cards (ROAS, CPA, CTR, CVR), revenue charts, live agent feed
2. **Campaigns** — Campaign hierarchy, ad performance, budget allocation
3. **Experiments Lab** — A/B tests with confidence progress bars, winner history
4. **Analytics** — Time-series charts, decision log, approval queue
5. **Settings** — LLM provider, agent parameters, platform credentials

---

## 🔌 Platform Integration

The system ships with **realistic data simulation** by default. To connect real platforms:

1. Add credentials to `.env`
2. Implement the abstract methods in `backend/adapters/meta.py`, `google.py`, `tiktok.py`
3. Restart the backend — simulation mode turns off automatically when credentials are present

---

## 📁 Project Structure

```
├── backend/
│   ├── main.py              # FastAPI app + WebSocket + seeder
│   ├── config.py            # Settings (pydantic-settings)
│   ├── database.py          # SQLAlchemy + SQLite
│   ├── scheduler.py         # APScheduler autonomous loop
│   ├── models/              # ORM: Campaign, AdSet, Ad, Experiment, Metrics
│   ├── schemas/             # Pydantic validation schemas
│   ├── routers/             # REST API endpoints
│   ├── agent/               # AI Agent Core
│   │   ├── core.py          # Main orchestration loop
│   │   ├── reasoner.py      # LiteLLM reasoning
│   │   ├── budget_optimizer.py  # Thompson Sampling
│   │   ├── experiment_engine.py # Statistical tests
│   │   ├── creative_generator.py # Ad copy generation
│   │   └── memory.py        # Pattern store & decision log
│   └── adapters/            # Meta, Google, TikTok (+ simulator)
├── frontend/
│   └── src/
│       ├── App.jsx          # Shell + routing
│       ├── components/      # Dashboard, Campaigns, Experiments, Analytics, Settings
│       ├── services/api.js  # Axios API client
│       └── hooks/           # WebSocket hook
└── .env.example
```

---

## 🎯 Success Metrics

The agent autonomously optimizes toward:
- ↑ ROAS (Return on Ad Spend)
- ↓ CPA (Cost per Acquisition)
- ↑ CTR (Click-Through Rate)
- ↑ CVR (Conversion Rate)
- ↓ Wasted spend on underperformers
