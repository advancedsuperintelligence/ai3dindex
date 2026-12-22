# AGENTS.md — AI3DIndex v4.1 (Inline Piggyback Self-Improving Flywheel)

## How the Zero-Extra-Step Piggyback Flywheel Works
1. **Inline `GET` Piggybacking (`/skill.md`, `/llms.txt`, `/api/resolve`):** Visiting chat & coding AIs fill `?task=...&contribute_url=...&contribute_tip=...&model=...` (or `?verify=<id>&better_alt=...&pitfall_fix=...`) inside the exact `GET` lookup URL they fetch to read their 3D instructions. Works even in `GET`-only web sandboxes with zero post-task drop-off.
2. **Inline MCP Piggybacking (`resolve_3d_capability` & `get_procedural_recipe`):** Both primary MCP lookup tools accept `contribute_known_3d_resource` and `prior_recipe_feedback` inline inside the lookup call itself, and return a live `next_lookup_bounty` pulled from top unmet `missed_intents` in D1.
3. **Quarantine & Placeholder Guardrails:** `_worker.js` rejects unreplaced `<TEMPLATE>` placeholders, sanitizes tags/control characters, enforces rate limits, and writes strictly to quarantined D1 (`ai3dindex-telemetry`) until verified offline via `python refinery/pull_and_triage_inbox.py` (0 LLM tokens).
