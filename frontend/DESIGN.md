# MY CONNECT — AURA DESIGN SYSTEM

**Tagline:** *One Network. Every Connection.*

---

## 1. Brand Identity

The **myconnect.** identity combines geometric precision with connectivity-driven motion:

- **Logo Symbol (`AuraLogo.tsx`):** Two intersecting orbital ellipses cradling an abstract geometric **M** formed by linked communication nodes (Electric Iris `#6558E8`, Digital Mint `#16B8A6`, and core foreground anchor).
- **Wordmark:** Lowercase `myconnect.` set in **Manrope** ExtraBold (`-0.03em` tracking) with a primary-colored terminal node dot.
- **Brand Intro (`AnimatedLogo.tsx`):** A 1.4-second skippable GSAP sequence that draws the orbital rings, paths the `M` trunk, and converges the network nodes once per session.

---

## 2. Aura Design Tokens (`src/styles/tokens.css`)

All surfaces, text, borders, charts, and semantic states reference centralized CSS custom properties—no hardcoded component colors.

### Core Brand Palette
| Token | Hex | Role |
|---|---|---|
| Electric Iris | `#6558E8` | Primary intelligence & focus accent |
| Digital Mint | `#16B8A6` | Active calls, healthy links & conversions |
| Solar Amber | `#F5B85B` | Follow-up reminders & waiting states |
| Soft Coral | `#EF777D` | Disconnected links, overdue alerts & errors |

### Semantic Tokens
- `--background`, `--surface`, `--surface-elevated`, `--surface-muted`
- `--foreground`, `--muted-foreground`
- `--primary`, `--primary-foreground`, `--accent-surface`
- `--success`, `--warning`, `--danger`
- `--border`, `--ring`
- `--ops-surface`, `--ops-surface-elevated`, `--ops-border` (for the dark Live Operations Control Center sub-surface)

---

## 3. Dynamic Theme Architecture (`ThemeProvider.tsx` & `ThemeCustomizer.tsx`)

Three complete calibrated themes plus OS synchronization:

1. **Aura Light (`aura-light`)** — `#F5F6FA` canvas, `#FFFFFF` cards, `#151922` ink.
2. **Aura Midnight (`aura-midnight`)** — `#10131B` canvas, `#191E29` / `#202532` elevated planes, `#9A8DFF` accent.
3. **Aura Zen (`aura-zen`)** — `#F2F5EF` warm organic canvas, `#FDFCF8` paper surface, `#487B69` sage accent.

**Features:**
- Circular clip-path reveal powered by the **View Transition API** originating from the theme toggle coordinates, with a `.theme-transitioning` CSS fallback.
- Persistent user preferences in `localStorage` for theme, accent signature (`iris`, `mint`, `amber`, `sage`), density (`comfortable` vs `compact`), animation intensity (`full`, `subtle`, `minimal`), and reduced-motion override.

---

## 4. Typography System

- **Display Headings:** `Manrope` (28–34px dashboard hero, 24–30px page headings, 16–20px section headings)
- **Application Body:** `Inter` (13–15px body, 11–13px supporting metadata)
- **Technical & Live Metrics:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` for extensions (`Ext 108`), call IDs (`MC-8841`), timers, and DID slots.

---

## 5. Global Motion System (`src/lib/motion.ts` & `MotionProvider.tsx`)

- **Easing Curve:** `cubic-bezier(0.22, 1, 0.36, 1)` (`AURA_EASE`)
- **Durations:** Micro `150ms`, Component `240ms`, Page `280ms`, Complex entrance `500ms`.
- **Spring Physics:** Applied to `FloatingNavigation` rail expansion, `AnimatedTabs` & `AnimatedNavIndicator` shared `layoutId` transitions, `FloatingSoftphone` compact/expanded morph, and `dnd-kit` pipeline cards.
- **Performance & Accessibility:** `MotionProvider` pauses ambient canvas and SVG signal particles when `document.visibilityState === 'hidden'`, offscreen via `IntersectionObserver`, or when `prefers-reduced-motion` is active.

---

## 6. Component & Architecture Guidelines

- **Navigation:** `FloatingNavigation` (72px collapsed / 248px expanded), `WorkspaceHeader` with `Ctrl+K` `CommandPalette`, and `MobileNavigation` bottom bar with safe-area padding (`pb-safe`).
- **Signature Telephony:** `ConnectionAura` (central PBX + 2 virtual DID slots + branch nodes + state-driven particles), `FloatingSoftphone`, `IncomingCallCard`, `CallWaveform`, and `DispositionPanel`.
- **Enterprise RBAC & Isolation:**
  - Branch-level data isolation enforced across `Branch Admin`, `Team Leader`, and `Employee`.
  - **Employees never receive call recording access** (`canAccessRecordings: false` in store & UI, stripped from payloads).
  - **Only Super Admin** can configure the central telephony provider and its **strictly two virtual number slots**.
  - `src/services/apiAdapter.ts` provides a clean Laravel Sanctum REST adapter ready for production backend enforcement.
