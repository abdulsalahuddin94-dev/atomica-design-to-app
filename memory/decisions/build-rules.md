# Standing decisions: Foundations, components and quality

Part of `memory/decisions.md` (the index). Loaded only when its topic comes up.

## Build order (always)
1. Primitives (raw values). 2. Semantic variables aliasing Primitives (Light/Dark). 3. Spacing, Radius (scale + role aliases), Size and Typography variables. 4. Text and effect styles built from those variables. 5. Icons + the ➜ App Icon page. 6. Components built only on those variables and styles: Atoms, Molecules, Organisms, Patterns. 7. Linked docs pages. 8. Audit. 9. Project skills.

## Atomic design (strict)
- Never build a complex component or screen if its sub-components do not exist yet; build the missing lower tier first as separate main components.
- Before building: state the tier, check dependencies, post the atomic structure map, expose nested booleans, text and instance swaps up the hierarchy.

## App Icon page (Abdul, 2026-10-05)
- Every DS file gets a standard `➜ App Icon` page in ⭐Setup after ➜ Icons, always created with the foundations (Web replaces the reference's `➜ Favicon` in ⭐Data Display). It starts as labeled drop zones plus the platform guidelines; when the user drops an icon, Claude checks it and presents it the platform's standard way: iOS 1024 master with Default/Dark/Tinted, masked previews and the size ladder; Android adaptive layers (108 dp, 66 dp safe zone, Foreground/Background/Monochrome), masks, themed preview and Play Store 512; Web favicon, icon.svg, apple-touch 180, PWA 192/512 and maskable. Previews are instances of an `App Icon` component, every size frame exports its file, docs list where each file goes in code. Storybook gets `Foundations/App Icon` only when the user chose Storybook. Rules: Intake section 7h (`steps/app-icon.md`), platform Main Skill section 5b, `tools/app_icon_specs.json`.

## One docs source per component (Abdul, 2026-10-05, idea from Astryx `*.doc.mjs`)
- Each component's docs live once, in its registry `docs` block (overview, when to use / not use with the alternative, anatomy, do/don't, accessibility rows per part with WCAG criterion, ratio and states, keywords), written while the component is built. The Figma description (`tools/component_docs.py figma` + `tools/apply_descriptions.figma.js`), the `components.md` usage lines (`... skills`) and the Storybook Docs page are generated from it; nobody edits them by hand. `... check` must be 0 missing at the Components checkpoint. Rules: Storybook_Design_System_Skill section 4b.

## Lessons from Astryx (Abdul, 2026-10-06)
- Studied as a Web reference (`references.json > astryx-web`, not the default). Adopted in all three platform Main Skills: (1) content areas are SLOT properties, variants only for anatomy and state; (2) a Size collection binds control, row and icon heights; (3) role radius aliases (`radius/role/inner, element, container, page, full`) that components bind instead of scale steps; (4) the component description adds `Code:` (file or import + main props) when a code counterpart exists. Web only: (5) optional Metadata List, Tree List, Command Palette and the Chat kit (Message, Prompt Input, Thread), offered at the gap table. Not adopted: Astryx's missing Primitive tier, ALL_SCOPES, component-specific color tokens and variant bloat.

## Radio vs Select (Abdul, 2026-09-30)
- Radio groups hold 2 to 6 options; 7 or more use Select / Dropdown. Both component descriptions state the same number.

## Alpha colors (Abdul, 2026-10-01)
- A raw color with alpha < 100% is flattened on its real background (color*alpha + bg*(1-alpha)), matched to the nearest opaque Semantic by OKLCH deltaE, rechecked in the other mode; same token in both modes with deltaE < 2 -> bind, else `needs decision`. Scrims/overlays, elements over images and hover/pressed state layers stay transparent; a new alpha token needs approval. Rule: Design_System_Intake_Skill section 7 step 4; helper `tools/flatten_alpha.py`.

## Group placement (Figma pages and skill files)
- Foundations -> ⭐Setup / Foundation_Skill.
- Anything the user enters data with -> ⭐Form Elements / Form_Elements_Skill.
- Actions, buttons, links, tabs, anything that moves between places -> ⭐Navigation / Navigation_Skill.
- Anything that displays information -> ⭐Data Display / Data_Display_Skill.
- A component skill documents only its own group; foundation and build rules live in Foundation_Skill.

## File structure
Follow the reference page layout (default Web entry in `references.json`): Cover, ⭐Setup, then ⭐ groups with ➜ topic pages. Foundation docs pages are always linked: ➜ Colors swatches bound to variables (Light/Dark frames use the matching mode), ➜ Typography samples use text styles bound to Typography variables.

## No hover on mobile (Abdul, 2026-10-28)
- **No Hover on mobile (Abdul, 2026-10-28):** phones and tablets have no pointer, so mobile components (Android, iOS, cross-platform, Mobile Adaptive) have no Hover / Hovered state or variant; tap feedback is the Pressed state (Android: state layer / ripple; iOS: highlighted, pressed opacity), plus Focused where the platform has keyboard focus. Hover is for Web (and desktop pointers) only. Check: `node tools/check_no_hover.cjs "My Projects/<Project>"` (0 findings). Applies to new components, Storybook states and prototypes; existing Hovered variants in a mobile DS are reported and removed only after the user's approval (Figma first, then Storybook), and are listed in `status.json > prototype.pending_figma_sync` until then.

## Quality and verification
- Screenshot every variant in Light and Dark, not structure only (structure missed opacity-based disabled states, dashed borders, variant meanings).
- Real icons always, as instances of an Icon component with a swap property and color bound to icon tokens.
- Icon library (Abdul, 2026-10-06): intake 0.6b asks which set: the platform default (Recommended: Lucide Web, SF Symbols style iOS, Material Symbols Android), "Already in the Figma project" (reuse the DS file's or a linked library's icon components; recommended when a file with icons is known), or another free library (Phosphor, Tabler, Heroicons, Remix Icon, or a typed one after a license check). All allow commercial use; Remix Icon may not be used as a logo or app icon. The workflow fetches the SVGs and builds the set itself. Saved in `status.json > icons`; details in `tools/icon_libraries.json`.
- Audit (ds-auditor / audit-design-system) after every build step; report numbers.
- Impeccable skills guide visual quality; Figma work goes through figma-use / figma-generate-library / figma-generate-design.
- Platform quality skills (Abdul, 2026-10-05, never installed for the user): iOS = the Figma-relevant rules of heyimjames `the-final-5-percent`, kept in the repo as `iOS_Design_System_Skill/references/ios-polish.md` (the full plugin is about 35K tokens per load and auto-loads on common words, so it is installed only when asked); Android = skydashnet material-design-3-ui (small, loads its references one at a time; the user runs its installer); Android only: if it loads in Web or iOS work it is ignored, and repo rules, `references.json` and the platform Main Skill win over it everywhere. They guide component choice, states, docs text and screen review; their values still snap to our tokens, and their component-token tier is not adopted. Exact M3 values can be checked in material-components-android `tokens.xml` (Views library, maintenance mode since I/O 2026; Compose Material 3 is current). Not adopted: compose-hig and liquid_glass_widgets (code libraries for developers), LibreTube (an app, not a DS). Details: section 11 of the iOS and Android Main Skills.
