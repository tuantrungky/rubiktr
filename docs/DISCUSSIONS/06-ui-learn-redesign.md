# Learn Page UI/UX Redesign Plan

## Current Issues
1. Buttons scattered across screen — must scroll down to see cube, then up to click
2. Large buttons obstruct the rubik cube view
3. No color coding or intuitive labels for kids
4. Step notation (U U' F F') not displayed in context
5. No mobile/responsive consideration
6. No user customization of button positions

## Redesign Goals
1. **Group buttons by function** into collapsible side panels
2. **Keep cube always visible** — no obstruction
3. **Add step notation display** inside/near cube frame showing current algorithm (U U' F F')
4. **Color-code by function**: navigation=blue, action=green, settings=orange
5. **Mobile-first**: bottom tab bar for tiny screens (375×812)
6. **User customization**: toggle visibility, drag position, save preferences to SQLite `/api/state`
7. **Lightweight icons** — use existing SVGs or simple CSS-generated icons

## Layout Structure

### Desktop (1280×900+)
```
┌────────────────────────────────────────────────────┐
│ header: nav + sound + theme                          │
├────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌────────────────────────┐      │
│  │  LEFT PANEL │  │     CUBE VIEWPORT      │      │
│  │             │  │  + step notation bar   │      │
│  │  (collapsed │  │                        │      │
│  │   by default)│  │                        │      │
│  └─────────────┘  └────────────────────────┘      │
│  ┌─────────────┐  ┌────────────────────────┐      │
│  │  RIGHT PANEL│  │                        │      │
│  │ (expanded)  │  │  step controls +       │      │
│  │             │  │  face labels + speed   │      │
│  └─────────────┘  └────────────────────────┘      │
│  ┌──────────────────────────────────────────────┤
│  │          BOTTOM: progress + lesson nav       │
└────────────────────────────────────────────────────┘
```

### Mobile (375×812)
```
│ header: tab bar [Home|Learn|Freeplay|Timer|History] │
│                                                                 │
│  ┌───────────────────────────────────────────────┐ │
│  │                 CUBE                          │ │
│  │  + step notation at top                       │ │
│  │                                                                 │ │
│  │  [Lesson cards grid]                          │ │
│  │                                                                 │ │
│  │  [Bottom: prev step│next step]              │ │
│  └───────────────────────────────────────────────┘ │
```

## Panel Details

### Left Panel (Navigation + Actions) — collapsed by default
- **Prev step** button (←) — blue background
- **Play/Pause** button — green background when playing
- **Reset lesson** button — green background
- **Random scramble** — green background with 🎲
- **Step indicator** — shows current step number out of total

### Right Panel (Settings + Controls) — expanded
- **Face labels toggle** — "Hiện nhãn mặt U D L R F B" — orange toggle
- **Speed picker** — orange setting
- **Step forward** button (→) — blue background
- **Step notation display** — small bar showing current algorithm: `U U' F F'` etc.

### Step Notation Bar (above cube or in header)
- Shows current step's algorithm notation
- Format: `R U R' U'` or `algo-sune: R U R' U R U2 R'`
- Click to copy, or click to replay

### Bottom Tab Bar (mobile only)
- [Prev] [Step #/Total] [Next]
- Large touch targets

## Technical Implementation

### Files to Modify
1. `src/App.tsx` — restructure learn-workspace layout, add side panels
2. `src/components/Stepper.tsx` or create `StepNotationBar.tsx` — new component for step notation
3. `src/components/LessonQuiz.tsx` — may need adjustments
4. `server/db.ts` / `server/routes.ts` — add user preference endpoints for button layout
5. `src/components/ControlBar.tsx` — adapt existing control bar for new layout

### New Components to Create
1. `src/components/StepNotationBar.tsx` — displays current step algorithm
2. `src/components/LearnSidePanels.tsx` — left + right panel layout
3. `src/components/ButtonCustomizationModal.tsx` — modal for toggling/hiding buttons

### State Management
- Store button visibility/position preferences in SQLite via `/api/state`
- Preferences persist across sessions
- Default: left panel collapsed, right panel expanded, all buttons visible

### CSS Changes
- Add `.side-panel` class for collapsible panels
- Add `.step-notation` class for notation display
- Color variables: `--nav-blue`, `--action-green`, `--setting-orange`
- Media queries for mobile breakpoint at 768px

## Acceptance Criteria
- [ ] Cube always visible — no button obscures the rubik 3D view
- [ ] Step notation displays current algorithm (e.g., "U U' F F'")
- [ ] Left panel: prev/play/reset/random/step indicator (collapsible)
- [ ] Right panel: face labels/toggle + speed setting
- [ ] Color-coding: navigation=blue, action=green, settings=orange
- [ ] Mobile: bottom tab bar works at 375×812
- [ ] User preferences persist (toggle remembers next session)
- [ ] No Axe accessibility violations
- [ ] `npm run verify` passes fully
- [ ] Build succeeds with only chunk size warning (not error)

## Risks & Mitigations
- **Risk**: Collapsing panels hide important buttons
  - **Mitigation**: Keep essential buttons (prev/next) always visible; secondary settings in collapsible panel
- **Risk**: Mobile layout too compact
  - **Mitigation**: Bottom tab bar for absolute essentials; expandable side panels on landscape
- **Risk**: Customization preferences get corrupted
  - **Mitigation**: JSON schema validation on save; fallback to defaults on parse error

## Next Steps (Delegate to saq)
1. Create `StepNotationBar.tsx` component
2. Create `LearnSidePanels.tsx` component  
3. Create `ButtonCustomizationModal.tsx` component
4. Restructure `src/App.tsx` learn-workspace layout
5. Add preference storage in `/api/state`
6. Update CSS with new layout and color variables
7. Test on desktop (1280×900) and mobile (375×812)
8. Run full verify gate