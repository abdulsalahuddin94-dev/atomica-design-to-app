# Standing decisions: Contributions, tooling, installs and the repo

Part of `memory/decisions.md` (the index). Loaded only when its topic comes up.

## Team contributions (Abdul, 2026-10-14)
- Every teammate can develop the whole workflow through `/contribute` (`CONTRIBUTING.md`): lessons, rules, reference design systems (via `/study-reference-ds`), icon libraries (`tools/icon_libraries.json`), improvements to skills, steps and tools, new ones, adopted guides. Claude does the git work on a `contrib/` branch (a fork when they cannot push, so no invitation is needed), keeps the workflow's rules, removes anything private (the repo is public), shows the diff and opens a draft PR (label `contribution`) only after "Send it for review". Issue forms in `.github/ISSUE_TEMPLATE/` for people without an AI tool. Nothing reaches `master` before Abdul accepts it with `/contribute review` (Accept / Fix, then accept / Ask for changes / Decline); docs pages are updated when users would see the change.
- In a teammate's session (the `gh` login is not the repo owner), a fixed mistake is not written into the local `memory/` files; Claude offers `/contribute` with the lesson prefilled instead, so their next pull has no conflicts. Abdul's own sessions keep the Lessons log rule above.

## Tooling and repo
- Figma access through figma-cli (FigCli, Yolo mode only, Recommended; never Safe or Browser mode) or figma-console-mcp (Desktop Bridge). Find nodes by name; node IDs are only valid in their original file.
- Never install tools or packages on Abdul's behalf; show the steps or ask first.
- Paths in skills, briefs, memory and data are relative to the Root. A hook blocks absolute machine paths.
- Hooks are Node.js only (`.claude/hooks/*.cjs`, run with `node`), never Python: a fresh Windows machine has no Python and its `python` alias fails (2026-10-07). A hook that uses an optional tool skips that part silently when it is missing.
- Machine setup (Abdul, 2026-10-07): the tools a machine needs are listed once in `tools/dependencies.json`, checked at session start until all are found, then recorded per machine and not checked again. Missing ones are offered as one "Set up now" menu (intake 0b check 0, `steps/machine-setup.md`) and installed only after the user's yes.
- Local git repo only; do not push or create a remote without asking.
