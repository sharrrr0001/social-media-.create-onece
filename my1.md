                ┌────────────────────────────┐
                │        FRONTEND (SPA)     │
                │  (HTML + JS + CSS)        │
                │ - Onboarding Page         │
                │ - Post Generator UI       │
                └──────────┬────────────────┘
                           │
                           ▼
                ┌────────────────────────────┐
                │       API SERVER           │
                │      (server.js)          │
                │ - Routes (/generate)      │
                │ - Prompt Builder          │
                │ - AI Calls                │
                └──────────┬────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼

┌────────────────┐  ┌────────────────┐  ┌────────────────┐
│ LOCAL STORAGE  │  │  AI SERVICE    │  │ PUBLISH LAYER  │
│ (Browser)      │  │ (OpenAI API)   │  │ (APIs)         │
│                │  │                │  │                │
│ - Company Data │  │ - Generate     │  │ - LinkedIn     │
│ - Tokens       │  │ - Improve      │  │ - Facebook     │
│ - Settings     │  │ - Review       │  │ - Twitter      │
└────────────────┘  └────────────────┘  └────────────────┘