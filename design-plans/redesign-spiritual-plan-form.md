# Redesign Spiritual Plan Authoring Experience & Clean Visual System

Written against: b4276bf063ff742715a85e54eb3fed0230ad921f

## Evidence chain

- Surface: 
  - `src/features/bible/BiblePlanFormModal.jsx` (Create & Edit Spiritual Plan Modal)
  - `src/features/bible/DaySequenceBuilder.jsx` (Daily Content & Sequence Builder)
  - `src/components/bible/ScripturePicker.jsx` (Passage Selector & Quick Auto-Fill)
  - `src/features/bible/BiblePlans.jsx` (Global & Tenant Plan List & Cards)
- Problem:
  1. **Anti-Icon Slop & Raw Emoji Litter**: Emojis are hard-coded into primary UI controls, buttons, and type toggles (`✍️ Devotional Plan`, `📖 Pure Bible Reading Plan`, `📖 Scripture First`, `✍️ Devotional First`, `⚠️ Could not load reading plans`, `✍️ Devotional`, `📖 Bible Reading`). Random decorative icons (`Sparkles` on standard text input, `Layers` and `BookOpen` awkwardly prefixed to section headers) contradict the calm Nordic steel design system.
  2. **High-Friction Authoring Workflow**:
     - Single-page vertical nesting: Form metadata is stacked above a horizontal strip of day chips. When a plan has 14, 21, 30, or 365 days, horizontal scrolling through dozens of tiny chips is slow, disorienting, and offers no overview of which days are filled or empty.
     - "Russian Nesting Doll" card fatigue: Modal body embeds Section cards, which embed an Active Day card, which embeds Sequence Item cards, which embed a Scripture Picker card, which embeds Passage cards—creating 5 levels of nested borders, padding, and disparate background tints (`bg-slate-50/50`, `bg-white`, `bg-emerald-50/50`, `bg-gray-50`).
     - Manual Day-by-Day Entry Bottleneck: Users wanting to create multi-week or multi-month plans must click through every individual day to add scripture passages. The only bulk tool is "Import JSON", which requires writing raw JSON schemas that admins and church staff cannot practically write.
  3. **Plan Type Disconnect**: When choosing "Pure Bible Reading Plan", devotional prompts ("Add Devotional Reading (Full Article)") and devotional headers remain visible or confusingly arranged.
- Design evidence:
  - CoramDeo Design System in `src/components/ui/Modal.jsx` ("Soft Glass & Calm Light aesthetic: focused slate-950 backdrop blur, crisp white shell, Nordic steel icon badges, Obsidian `#162533` actions, calm slate typography").
  - `tailwind.config.js` church palette (`church-navy: #162533`, `church-charcoal: #1E2E3D`, `church-slate: #476072`, `church-rose/steel: #2C4A60`, `church-ice: #EBF2F7`).
  - Reusable components: `<Modal>`, `<StatusPill>`, `<ModernDatePicker>`, `<ModernDropdown>`.
- Owner: `src/features/bible/`
- Scope and affected surfaces:
  - `src/features/bible/BiblePlanFormModal.jsx`
  - `src/features/bible/DaySequenceBuilder.jsx`
  - `src/components/bible/ScripturePicker.jsx`
  - `src/features/bible/BiblePlans.jsx`
- Uncertainty: None. Canonical data and parsing already exist in `src/constants/bibleCanon.js` (`parseScriptureReference`, `BIBLE_BOOKS`, `BIBLE_BOOKS_BY_ID`).

---

## Design decision

Replace the monolithic scrolling form and emoji-cluttered controls with a **two-phase tabbed authoring workspace** featuring a **master-detail Day Navigator**, a **multi-day quick schedule parser**, and a **purified Nordic visual aesthetic**:

1. **Purify Visual Language (Anti-Icon Slop Removal)**:
   - Eliminate all raw emojis (`✍️`, `📖`, `⚠️`).
   - Replace emoji-laden toggle buttons with a calm segmented control using refined Lucide icons (`BookOpen` for Reading, `FileText` for Devotional) with CoramDeo active states (`bg-church-rose/10 text-church-navy border-church-rose/30`).
   - Remove redundant decorative icons (`Sparkles`, section prefix icons) and unify status badges using canonical `<StatusPill>`.
   - Replace nested cards with clean, flat container hierarchy utilizing subtle dividers (`divide-y divide-slate-100`) and clear typographic rhythm.

2. **Two-Phase Tabbed Modal Architecture**:
   - **Tab 1: Plan Details & Overview**: Focuses on title, subtitle, author, plan type, duration, schedule dates, cover image URL, and description.
   - **Tab 2: Curriculum & Days Editor**: A dedicated, distraction-free environment for building the daily reading experience.

3. **Master-Detail Day Workspace (Tab 2)**:
   - **Left Pane (Day Navigator - 260px wide)**:
     - Vertical scrollable day list showing `Day 1`, `Day 2`... with day titles.
     - Visual pill indicators: e.g., `2 Passages`, `Devotional`, or `Empty`.
     - Filter / search or quick jump to any day.
     - Direct "+ Add Day" and quick reordering.
   - **Right Pane (Active Day Content)**:
     - Prominent day header with editable day title.
     - Sequential reading flow with clean order toggles (`Scripture First` vs `Devotional First`).
     - Scripture section with inline canonical scripture chips.
     - Devotional section (auto-hidden if plan type is "Pure Bible Reading Plan").

4. **Multi-Day Quick Outline Generator (Massive UX Productivity Boost)**:
   - Add a "Quick Schedule Import" drawer/modal where users can paste plain text lines, e.g.:
     ```text
     Day 1: Genesis 1-2 | The Creation
     Day 2: Genesis 3-5 | The Fall of Man
     Day 3: Genesis 6-9 | Noah and the Ark
     ```
   - Automatically parses all days, titles, and scripture passages using `parseScriptureReference()` and populates the entire plan in a single click, eliminating hours of repetitive manual data entry.

---

## Reuse

- Canonical Modal: `src/components/ui/Modal.jsx`
- Canonical Status Pill: `src/components/ui/StatusPill.jsx`
- Modern Date Picker: `src/components/ui/ModernDatePicker.jsx`
- Scripture Parsing Engine: `src/constants/bibleCanon.js` (`parseScriptureReference`, `BIBLE_BOOKS_BY_ID`)
- Colors & Tokens: `tailwind.config.js` (`church-navy: #162533`, `church-rose: #2C4A60`, `church-slate: #476072`, `church-canvas: #F8FAFC`, `church-card: #FFFFFF`)
- Exemplars:
  - Modal styling: `src/components/ui/Modal.jsx`
  - Pill badges: `src/components/ui/StatusPill.jsx`

---

## Changes

### 1. `src/features/bible/BiblePlanFormModal.jsx`
- **Change**:
  - Introduce tabbed header navigation: `[ Plan Details | Curriculum & Days (N) ]` inside the modal.
  - Redesign Plan Type Selector: replace emoji blocks with clean segmented cards with `FileText` and `BookOpen` icons, Nordic border tokens, and concise descriptive copy.
  - Restructure Tab 2 into a split-pane Master-Detail layout:
    - Left column: vertical Day Navigator with status tags (`Empty`, `Passages`, `Article`).
    - Right column: active day editor embedding `DaySequenceBuilder`.
  - Add "Paste Multi-Day Schedule" modal/modal action allowing users to paste full multi-day text outlines and batch-create all days instantly.
  - Remove all emoji strings (`✍️`, `📖`).
  - Sanitize header subtitle: replace `System Admin Global Catalog • Managed centrally for all church tenants` with clean contextual indicator `Global Plan Catalog`.
- **Preserve**:
  - Full Firestore schema compatibility: dual-write to `/plans` master doc and subcollection `/plans/{planId}/days/{dayNumber}`, plus legacy `/bible_plans` compatibility.
  - JSON file import/export support.
  - Sample devotional loader (`handleLoadSampleDevotional`).
- **Verify**:
  - Create and edit modals open cleanly with all existing plans.
  - Form validation, duration calculation, and Firestore batch writes persist accurately.

### 2. `src/features/bible/DaySequenceBuilder.jsx`
- **Change**:
  - Replace emoji preset buttons (`📖 Scripture First`, `✍️ Devotional First`) with a refined segmented control toggle (`ArrowDownUp` icon + "Scripture First" / "Devotional First").
  - Remove redundant colored badges (`bg-emerald-100`, `bg-amber-600`); use uniform typography with clean tag styling.
  - Flatten nested cards into clean sections with subtle borders and clear grouping.
  - Conditional rendering: If plan type is `bible_reading`, hide devotional article prompts unless user explicitly converts day to include a devotional.
  - For Devotional items: include estimated read time calculation based on word count (e.g. `~3 min read`).
- **Preserve**:
  - Array item reordering (`handleMoveUp`, `handleMoveDown`, `handleDeleteItem`).
  - Scripture passage updates and scripture picker integration.
- **Verify**:
  - Reordering shifts items in state correctly.
  - Inputs for title, author, reflection text, and scripture references remain fully controlled.

### 3. `src/components/bible/ScripturePicker.jsx`
- **Change**:
  - Remove `Sparkles` icon from quick paste bar; use clean `BookPlus` or `Search` icon.
  - Redesign the quick auto-fill input into a sleek inline action bar: input + "Add Passages" button with helpful placeholder (`e.g. Genesis 1-3; Romans 8:1-17`).
  - Replace heavy card boxes per scripture with clean list items featuring book tags, chapter/verse range badges, and subtle remove buttons.
  - Remove raw emoji or mismatched colors.
- **Preserve**:
  - Interactive book, chapter, and verse dropdown/stepper controls for manual adjustments.
  - Accurate USFM range generation and display formatting.
- **Verify**:
  - Quick parse handles single books, multi-chapter ranges, and verse spans.

### 4. `src/features/bible/BiblePlans.jsx`
- **Change**:
  - Remove emoji tags: replace `{isDevotional ? '✍️ Devotional' : '📖 Bible Reading'}` with clean `<StatusPill>` variants or icon badges (`FileText` / `BookOpen`).
  - Replace error state `⚠️ Could not load reading plans` with standard `AlertCircle` icon and clean error card.
  - Ensure action buttons ("Create Plan", "Import JSON", "Export JSON") align with the CoramDeo button hierarchy.
- **Preserve**:
  - Triple-fallback real-time Firestore queries (`/plans`, `/bible_plans`, `/churches/{id}/bible_plans`).
  - Selection, bulk export, and deletion workflows.
- **Verify**:
  - Plan cards render cleanly without emoji or visual glitches.

---

## Scope

- Inherit:
  - All tenants and administrators managing Bible and Devotional reading plans.
- Verify:
  - Mobile app consumers (`churchmobileflutter`) reading `/plans` and `/plans/{id}/days` subcollection.
  - Legacy web consumers reading root `/bible_plans`.
- Exclude:
  - Mobile app Flutter source code.
  - Database schema alterations (all data structures and USFM ranges remain 100% backwards-compatible).

---

## Validation

- Product:
  - Admin can create a 7-day, 21-day, or 30-day plan without scrolling fatigue.
  - Admin can paste a 7-day text outline and have all 7 days automatically populated in seconds.
  - Interface renders with 0 raw emojis and 0 icon clutter.
- Interface:
  - Test Plan Details tab, Curriculum tab, Day Navigator, Day Title editing, Scripture Picker, and Devotional editing.
  - Test both `devotional` and `bible_reading` plan types.
  - Test responsive layout on both desktop and tablet screens.
- System:
  - Check that all components conform to CoramDeo tokens (`church-navy`, `church-rose`, `church-slate`, `church-ice`).
- Repository:
  - `npm run build` or `npm test` → 0 syntax or build errors.

---

## Stop conditions

- Stop if Firestore schema changes are required that would break existing `churchmobileflutter` mobile readers.
- Stop if the dual-write backwards compatibility layer cannot be preserved.

---

## Design documentation

- Record accepted UI/UX pattern in `design-plans/redesign-spiritual-plan-form.md`.
