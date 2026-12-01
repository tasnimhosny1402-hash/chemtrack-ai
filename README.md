# ChemTrack AI

A smart national platform for tracking and managing hazardous chemicals in Oman, from port receipt to final delivery. Built as an interactive prototype for the Omantel hackathon.

## What the prototype shows

- Live shipment tracking on a map of Oman, with the connection switching from 5G to satellite outside mobile coverage
- Temperature and gas alerts, with an AI-style explanation and recommended action
- Shipment registration, electronic permits and QR-based verification
- A Smart Storage Advisor (8 substances) that rates storage as safe, safe with conditions, or dangerous
- A Document Reader that extracts substance data from an SDS (simulated) and pre-fills a shipment
- A 5G-to-satellite connectivity indicator on the tracking page
- A weekly regulator report with a Copy button
- AI agent spotlight: a logistics chat that answers temperature limits and cooling questions, a panel linking truck sensors to the agent, and an AI Agent tab on the Roadmap page
- A regulator dashboard and automatic weekly reports
- A Roadmap & Market page: 3 development phases (17 weeks), MVP scope, market size, competitors and judges Q&A
- Per-material safe temperature limits and an offline store-and-forward note on the tracking page
- Arabic and English interface, with a calmer, smoother look

## Run it

Open `index.html` in any modern browser. No build step and no server needed.

## Files

- `index.html` - the full bilingual prototype (Arabic / English)
- `v1-arabic-prototype/index.html` - the first Arabic-only prototype
- `ChemTrack_Handoff.md` - project context and decisions (Arabic)

## Notes

- All data is sample data for demonstration. No real government integration exists.
- Storage rules and chemical information are simplified and must be reviewed by a chemical engineer before real use.
- The AI features are simulated in this version. Never put API keys in this repository.
