# Standing decisions: Live prototype, backend, handoff, Code first

Part of `memory/decisions.md` (the index). Loaded only when its topic comes up.

## Publishing the live prototype (Abdul, 2026-10-28)
- Must work the same for any project and anyone given the workflow. Every publish runs the preflight first (`tools/publish_checks.cjs`: packages, Git, the repo through git, write access, Pages, gh optional) and shows each problem with its plain fix; an auth or network error is never reported as a missing repo. The repo comes from the project (`prototype/data/publish.json`, `status.json > prototype.repo / url`), never hardcoded; a project without one gets "Create the repo and publish", which needs the user's click. The dashboard runs publish, gh and git with the user's full environment, however it was started. Tests: `node --test tools/tests/publish_dashboard.test.mjs` before changing any of this.

## Live prototype, Backend, Handoff and Code first (Abdul, 2026-11-03; the Live Prototype work merged into master 2026-11-04)
- The full intake stays as it is; three stages are added after Screens: Live prototype (link, comments, sync with Figma), Backend (Supabase wizard, optional) and Handoff (one repo for developers). The order Claude runs them in (terminal and dashboard alike) is `Design_System_Intake_Skill/steps/live-prototype.md` (section 18, checkpoint 4); the prototype reuses the project's Storybook components, so a missing Storybook is offered first (2026-11-24).
- (1A) A new intake question "How far should this project go?" comes right after 2.1 and replaces 0.8: "All the way" / "Design system and screens" / "Design system only" / Back. The Intake Summary shows the whole plan ("Goes to", "Data").
- (2A) "All the way" is the Recommended option on every path; in Scenario D the repo itself is the live prototype.
- (3A) One Supabase project per app; the comments project is reused only when the free plan is full.
- (4B) Backend starts with the manual 5-step Supabase wizard; Claude creating the Supabase project itself is a later phase.
- (5A) Code first: Greenfield + All the way asks "Where do you design first?" "Figma first (Recommended)" / "Code first (vibe code + Storybook)". Code first gets tokens.json, DESIGN.md and AGENTS.md from the chosen reference or style before coding; Figma comes later through Scenario D, which reads the Storybook as a source; one complex component can go Figma -> code (code + story updated, style_parity 0); each component has one owner (code or figma) in status.json so the sync never overwrites.
