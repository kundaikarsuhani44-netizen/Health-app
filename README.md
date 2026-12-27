# Thoda

**Suhani Madhu Kundaikar** · Roll No. **PGDM-AI-25-13** · MAI-594 Introduction to Vibe Coding · AY 2026–27

> **For a home cook in Goa whose doctor says her sugar is borderline: Thoda gives her one small food change at a time, and adjusts it from whatever she tells it, until her next test.**

- **Live app:** https://kundaikarsuhani44-netizen.github.io/Health-app/
- **Report:** [REPORT.pdf](REPORT.pdf) (same text in [REPORT.md](REPORT.md))

Student project. Use made-up data only. Not medical advice.

## Try it in two minutes

1. Tap a made-up person on the first screen, then **Yes, start**.
2. Send a message about the day, in any language mix.
3. Open **Reviewer tools** at the bottom, tap **Load a sample week**, then **Skip to tomorrow** twice. Thoda changes the plan without being asked.

## Run and deploy

- **Vercel (live AI):** import this repository, no build settings needed. Add `GEMINI_API_KEY` in Settings → Environment Variables, then redeploy. The key stays on the server.
- **GitHub Pages (demo mode):** works as it is, but simple rules answer instead of AI. The app says so at the bottom.
- **On your computer:** `npx vercel dev`, or `python3 -m http.server` for demo mode.

## Test

`npm test` checks the demo rules. `node tests/run-tests.mjs https://your-app.vercel.app` checks the live AI and prints a table for the report.

## Where things are

| File | What it does |
|---|---|
| `api/agent.js` | The AI prompt and the call to Gemini |
| `js/guard.js` | Limits on what the AI may do or say |
| `js/safety.js` | Emergency rules that run before any AI |
| `js/changes.js` | The eight changes the AI may choose from |
| `js/rules.js` | Demo mode, keyword rules without AI |
| `js/app.js`, `js/thali.js`, `js/store.js` | Screens, the drawn plate, storage in the browser |

## Credits

Google Gemini API. Baloo 2 and Mukta by Ek Type (SIL Open Font License), from Google Fonts. The thali drawings are original code. Built with Claude.
