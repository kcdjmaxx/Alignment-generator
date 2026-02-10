# Alignment Interview

**[Try it live](https://kcdjmaxx.github.io/Alignment-generator/)**

A browser-based tool that interviews you about your values, preferences, and boundaries, then synthesizes the results into an alignment profile any AI assistant can use to understand how to work with you.

## Quick Start

1. **[Use the hosted version](https://kcdjmaxx.github.io/Alignment-generator/)** — no install needed

   Or run locally by opening `index.html` in your browser

   If buttons don't respond, run a local server instead:
   ```bash
   cd alignment-app && python3 -m http.server 8000
   ```
   Then go to `http://localhost:8000`

2. Enter your name and an API key from any supported provider:
   - **OpenRouter** (default) — [openrouter.ai](https://openrouter.ai)
   - **Anthropic** — [console.anthropic.com](https://console.anthropic.com)
   - **OpenAI** — [platform.openai.com](https://platform.openai.com)

3. Walk through 10 interview domains (60 questions + AI-generated follow-ups)

4. Review and edit your answers, then generate your profile

## What You Get

- **Universal Alignment Profile** — comprehensive markdown document covering your communication style, decision-making, values under tension, boundaries, and more
- **SOUL.md Section** — compact version optimized for pasting into AI agent system prompts

Both can be copied to clipboard or downloaded as `.md` files from the export screen.

## Privacy

Everything runs in your browser. Your API key and interview answers are stored in localStorage and sent only to the LLM provider you choose. There is no backend server.

## Requirements

- A modern browser (Chrome, Safari, Firefox, Edge)
- An API key from one of the supported providers
