# Briefloop — Implementation Plan

**Status:** Aligned to [TASKS.md](TASKS.md) (source of truth) · 15 December 2026

This document is a **high-level five-day narrative**. Sequencing, dependencies, and progress are maintained only in **TASKS.md**.

## Approved milestone sequence

| Milestone | Focus | Exit (see TASKS for detail) |
|-----------|--------|------------------------------|
| **1 — Foundation** | Next.js, SQLite, auth, URL policy, contract schemas, Docker + **early deploy**, app shell | Login on host; DB migrated; cases.json obtained or blocker logged |
| **2 — Vertical slice** | **Worker queue first**, one competitor, collect, deck, viewer + thumbnails, manual run | Usable product for one competitor without keeping tab open |
| **3 — Reliable data** | Three competitors, evidence, compare/baseline, decision engine, **replay**, stale/unavailable UI | Honest pricing claims; T07 fixed; replay path works |
| **4 — Automation** | Competitor CRUD, schedule UI, scheduler, unattended proof, delete/baseline rules | AC09 with real scheduled run on host |
| **5 — Release** | CLI, full AC/T matrix, README, DECISIONS/SPOTTED evidence, video | Submission-ready |

## What changed from the original day-by-day draft

- **SQLite and auth are Milestone 1**, not day 3–4.
- **Basic worker queue is Milestone 2** (before manual generation API), not Milestone 4.
- **UI shell starts Milestone 1**; viewer/thumbnails in Milestone 2, polish in Milestone 5.
- **`cases.json` validation starts Milestone 1** (blocker documented if missing).
- **Replay in Milestone 3**, not only at the end.
- **Early deployment** is required in Milestone 1, not only local Docker.

## Five-day mapping (targets, not guarantees)

| Day | TASKS milestones (primary) |
|-----|----------------------------|
| 1 | M1.* |
| 2 | M2.* |
| 3 | M3.* |
| 4 | M4.* |
| 5 | M5.* |

## Test matrix

T01–T14 and AC01–AC12 are mapped to tasks in [TASKS.md § Coverage matrix](TASKS.md#coverage-matrix-must-be-satisfied-by-milestones-above).

## Cut order (unchanged)

Do not cut: hosted app, unattended run, shared decision engine, zero-key proof, real public collection, evidence honesty, signal accounting.

Defer: email (P1), OCR, runtime LLM, extra infrastructure.

## Gates (honest reporting)

- No feature marked done without verify command evidence in TASKS.md.
- Controlled fixtures labeled; never presented as live competitor events.
- Official `cases.json` required before claiming full AC10 compliance.