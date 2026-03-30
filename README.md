# Social Agent Web App

A web app that:

- Generates social post options with OpenAI
- Lets you pick/edit a final post
- Publishes to multiple social platforms in one click

## Supported platforms

- X
- LinkedIn
- Facebook Pages
- Threads

## Setup

1. Copy `.env.example` to `.env` (optional, for server-side fallback).
2. Run:

```bash
npm start
```

Windows one-click option:

```bat
run-local.bat
```

3. Open the URL printed in terminal (auto-ports if 3000 busy).
4. **Enter your OpenAI API key in the UI** (under API Credentials) to generate posts. It's stored locally in browser.

**Get OpenAI key**: https://platform.openai.com/api-keys

## How it works

- `POST /api/generate`: creates 3 AI post options.
- `POST /api/generate-image`: DALL-E 3 poster from post text.
- `POST /api/publish/all`: publishes to platforms.

## Credentials

Platform tokens and IDs are entered in the UI and stored in browser local storage for convenience. For production, move credential storage to a secure backend secret store and implement OAuth login flows.

## Notes

- Successful publishing depends on each platform token having the required write scopes.
- APIs for social platforms change often, so endpoint versions may need periodic updates.
