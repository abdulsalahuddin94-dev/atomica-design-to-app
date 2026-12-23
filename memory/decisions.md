---
name: decisions
description: Index of Abdul's standing decisions - the rules that always apply, and which topic file in memory/decisions/ to read before which work
type: feedback
updated: 2026-12-23
---

# Standing decisions (Abdul): index

This index loads in every session. The full decisions are in `memory/decisions/<topic>.md`, word for word. **Read the topic file before the work in its row, once per session.** Skip files whose work is not in this session. A reference such as "`decisions.md` > Alpha colors" means the section with that name; the table says which file holds it.

## Topic files
| Read before | File in `memory/decisions/` | Sections |
|---|---|---|
| Changing the intake, a skill step, a checkpoint or the token budget; the end of a phase | `workflow.md` | Entry flow, Lessons log, Token budget, Workflow improvements, Adopted from public agent-skill repos |
| A hook blocks or asks something you do not understand; changing a hook | `automatic-checks.md` | Automatic checks |
| Installing a tool, `/contribute`, changing hooks or repo setup | `team-and-repo.md` | Team contributions, Tooling and repo |
| Changing or explaining the dashboard | `dashboard.md` | Dashboard |
| The first Figma connection of a session, a tool problem or switch, Figma comments | `figma-tools.md` | Figma tool choice, Figma comments |
| Building, changing or auditing variables, styles, icons, components or docs pages | `build-rules.md` | Build order, Atomic design, App Icon page, One docs source, Lessons from Astryx, Radio vs Select, Alpha colors, Group placement, File structure, No hover on mobile, Quality and verification |
| Building, changing or auditing screens, placing photos | `screens.md` | Usability review, Reference fidelity, Measured fidelity, Design file audit, Multi-screen flows, Screen fidelity, Design direction round, Screen sizes, Photos for screens |
| Discover, Scenario C or D, a style, a reference design system, a mobile setup | `paths-and-platforms.md` | Discover stage, Scenario C (both), Scenario D, Style library, Reference library, Platforms |
| Live prototype, publishing it, backend, handoff, Code first or Vibe code | `prototype-and-handoff.md` | Publishing the live prototype, Live prototype / Backend / Handoff / Code first (1A to 5A) |
| Storybook, a project's GitHub repo or hand-off, team sync, linked Figma files, publish / Accept updates | `storybook.md` | Storybook |

## Always apply
**Working with the user**
- Every full job starts with `Design_System_Intake_Skill/SKILL.md`; one question per message, in English. No Figma work before the Intake Summary gets a "yes". Quick mode skips the questions, never the rules or the audit.
- Every question answered by picking uses AskUserQuestion: recommended option first, "Back" last (never on the first question of a flow). Rules: Intake section 0.
- Checkpoints in order: Foundation, Components, Screens, each with Light and Dark screenshots. Inside a phase, get approval for each token table and each component before writing it, one per question. Never approve a checkpoint yourself.
- Say in one line before a step that will use many tokens. One phase per session, with the handoff written to the project files.
- Never install anything, publish, push, or create a repo without the user's yes. The workflow repo is public: no client names, keys or machine paths in it.

**Building**
- Order: Primitives, Semantics (alias Primitives only, Light / Dark), Spacing / Radius / Size / Typography variables, styles, icons and ➜ App Icon, components, linked docs pages, audit, project skills.
- Atoms, then Molecules, Organisms, Patterns. Build a missing lower tier first. State the tier, dependencies and structure map before building.
- Search for an existing component, icon, pattern or frame first (DS file, linked library and the Design file's other screens) and reuse it with its default icon and color.
- Bind every value to a variable or style. A raw value with no match is proposed for approval, never silently snapped. Never detach an instance. Never edit an original reference template.
- Real icons only, as instances with a swap property. No Hover state on mobile. Radio groups hold 2 to 6 options, more use Select.
- Groups: foundations and docs in ⭐Setup, data entry in ⭐Form Elements, actions and anything that navigates in ⭐Navigation, information in ⭐Data Display.
- Screens: Mobile 375 x 812; Desktop 1440 wide, at least 900 high. Match the source exactly where there is one; accessibility floors stay.
- Audit after every build step and report the numbers. Something that could not be measured is Incomplete, never a match.

**Figma**
- FigCli Yolo is the main tool; the Desktop Bridge only for what it cannot do, or when it is the only one installed. The official Figma MCP only when the user chose it. Never FigCli Safe or Browser mode.
- Set `FIGMA_FILE` on every FigCli command and check the file's name or key before the first write; on a mismatch write nothing.
- After DS changes: ask the user to Publish, then Accept updates in the linked Design files, and log it in the project's `CHANGELOG.md`.

**Keeping the rules**
- A new or changed decision goes into its topic file and, in the same change, into the skill or step that runs it. Add a line here only when it applies to every session. A new topic file gets a row in the table.
- A fixed mistake gets an entry in `memory/lessons.md` in the same session, plus the fix in the matching skill or tool. In a teammate's session offer `/contribute` instead.
- Check the size of what loads in every session with `node tools/context_budget.cjs` (it fails over the budget, or when a topic file has no row here).
