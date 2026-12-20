# Wellness

A personal workout and nutrition tracker, built as a home-screen web app for iPhone.

- The app lives in `docs/` and is plain HTML, CSS and JavaScript with no build step.
- All logs are stored on the device. Nothing is uploaded except food-database lookups (Open Food Facts) and, when you tap Analyze, a food photo sent to Anthropic with your own API key.
- `tools/` holds dev-only scripts: a local preview server (`node tools/serve.mjs`), the icon generator and the vendor bundles.
