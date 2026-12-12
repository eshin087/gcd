## ADR-agent-sync — Start independent work from a verified main commit (2026-12-12)

**Context**

Multiple agents share remote refs while their checked-out files and local commits remain independent.
Updating a PR on GitHub cannot refresh an agent's checkout. Some tasks must reproduce an old handoff.

**Decision**

Use one dependency-free helper for Claude and Codex. New work starts at a freshly fetched commit.
An explicit handoff SHA creates a private pin. Startup reports compare both sides from their merge base,
including local edits. Keep integration manual. See [the worktree guide](../agent-sync.md).

**Consequences**

A short-lived lock and last successful main fetch live in the common Git directory.
A startup failure leaves work available with a warning. A failed refresh stops ordinary creation.
Existing folders can use a reviewed external copy without changing the primary checkout.
Overlap stays advisory because two agents can change different functions in the same file.
