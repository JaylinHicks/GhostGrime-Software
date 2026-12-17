# GhostGrime — Brand Identity & Frontend Design System

> **Purpose:** This document serves as the single source of truth for AI coding agents and frontend engineers building the **GhostGrime** web application and marketing landing page. Follow these exact typography rules, color tokens, SVG asset guidelines, and UI layout patterns to ensure 100% visual consistency with the established brand identity.

---

## 1. Brand Overview & Messaging

* **Product Name:** `GhostGrime` (CamelCase, single word — never `Ghost Grime` or `ghostgrime`).
* **Core Tagline:** *"You clean. We ghost the paperwork."*
* **Value Proposition:** Automated scheduling, instant invoicing, one-click crew payroll, and automated client reminders built specifically for residential and commercial cleaning businesses.
* **Brand Voice:** Crisp, practical, confident, and zero-fluff. Focus on saving cleaning business owners hours of back-office admin work.

---

## 2. Color System (Design Tokens)

Use the exact hex codes extracted from the official vector logo (`GhostGrime-logo.svg`) paired with clean, airy SaaS surface colors.

### Primary & Accent Palette

| Token Name | Color Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--color-brand-teal` | **Fresh Wipe Teal** | `#1BB699` | `rgb(27, 182, 153)` | Ghost icon, `"Grime"` wordmark, active status badges, checkmarks, route lines |
| `--color-brand-teal-hover` | **Deep Wipe Teal** | `#159A81` | `rgb(21, 154, 129)` | Hover/active state for teal interactive elements |
| `--color-brand-navy` | **Midnight Navy** | `#112941` | `rgb(17, 41, 65)` | `"Ghost"` wordmark, primary H1/H2 headings, primary CTA buttons (`Start Free`), dark card headers |
| `--color-brand-navy-hover` | **Darker Navy** | `#0B1C2E` | `rgb(11, 28, 46)` | Hover state for primary navy CTA buttons |
| `--color-mint-tint` | **Soft Mint Wash** | `#E8F8F4` | `rgb(232, 248, 244)` | Pill badges, metric highlight banners, subtle card headers |
| `--color-mint-border` | **Mint Hairline** | `#C6EFE6` | `rgb(198, 239, 230)` | Borders around mint highlight banners and active UI cards |

### Neutral & Surface Palette

| Token Name | Color Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--color-bg-canvas` | **Spotless Canvas** | `#F7FAFA` | Main page background (very subtle cool-mint off-white) |
| `--color-surface-card` | **Pure White** | `#FFFFFF` | Elevated SaaS UI mockup cards, pricing cards, navbar |
| `--color-border-subtle` | **Card Hairline** | `#E2E8F0` | `1px` borders on white cards and inner list rows |
| `--color-text-primary` | **Ink Navy** | `#112941` | Headings, card titles, primary data labels |
| `--color-text-secondary` | **Slate Charcoal** | `#475569` | Hero subheadlines, body copy, secondary descriptions |
| `--color-text-muted` | **Muted Slate** | `#64748B` | Captions, timestamps, trust micro-copy (`No credit card required`) |

### CSS Custom Properties Snippet
```css
:root {
  --color-brand-teal: #1BB699;
  --color-brand-teal-hover: #159A81;
  --color-brand-navy: #112941;
  --color-brand-navy-hover: #0B1C2E;
  --color-mint-tint: #E8F8F4;
  --color-mint-border: #C6EFE6;
  --color-bg-canvas: #F7FAFA;
  --color-surface-card: #FFFFFF;
  --color-border-subtle: #E2E8F0;
  --color-text-primary: #112941;
  --color-text-secondary: #475569;
  --color-text-muted: #64748B;
}
```

---

## 3. Typography & Wordmark Replication

The `GhostGrime` logo uses a custom-kerned **geometric grotesque / neo-grotesque sans-serif** characterized by:
* **Circular bowls** (`o`, `e`, `G`) with clean, uniform stroke thickness.
* **Flat horizontal terminals** on the `G` crossbar and `t` crossbar.
* **Left-aligned vertical stem on the `t`** (flush left on the crossbar, extending right—a signature geometric detail).
* **Tight tracking** (`-0.025em` to `-0.03em`) with zero space between `"Ghost"` (`#112941`) and `"Grime"` (`#1BB699`).

### Recommended Web Fonts (Exact Visual Match)
Use **Plus Jakarta Sans** (primary recommendation) or **Outfit** / **Poppins** from Google Fonts so the UI headings and any HTML-rendered brand text match the logo's geometric curves and bold weight seamlessly.

* **Primary Display & Headings:** `'Plus Jakarta Sans', sans-serif`
* **Body & UI Controls:** `'Inter', 'Plus Jakarta Sans', sans-serif`

#### Google Fonts Import
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
```

### Type Scale & Styling Rules

| Element | Font Family | Weight | Desktop Size | Line Height | Letter Spacing | Color |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Wordmark (if rendered in HTML)** | `Plus Jakarta Sans` | `700` (Bold) | `1.5rem` (`24px`) | `1.0` | `-0.03em` | `Ghost` `#112941` / `Grime` `#1BB699` |
| **Hero H1** | `Plus Jakarta Sans` | `700` (Bold) | `3.5rem` (`56px`) | `1.12` | `-0.025em` | `#112941` |
| **Section H2** | `Plus Jakarta Sans` | `700` (Bold) | `2.25rem` (`36px`) | `1.2` | `-0.02em` | `#112941` |
| **Card Title H3** | `Plus Jakarta Sans` | `700` (Bold) | `1.25rem` (`20px`) | `1.3` | `-0.015em` | `#112941` |
| **Hero Subheadline** | `Inter` | `400` (Regular) | `1.125rem` (`18px`) | `1.6` | `-0.005em` | `#475569` |
| **UI Card Row / Body** | `Inter` | `500` (Medium) | `0.9375rem` (`15px`) | `1.5` | `0em` | `#112941` / `#475569` |
| **Pill Badges & Tags** | `Inter` | `600` (SemiBold) | `0.75rem` (`12px`) | `1.0` | `0.01em` | `#112941` or `#159A81` |

---

## 4. Logo Assets & Implementation Rules

Always render the official vector SVG files rather than recreating the logo with text alone whenever possible.

1. **Full Horizontal Logo (`GhostGrime-logo.svg`):**
   * **ViewBox:** `0 0 1593.23 403.44` (Aspect Ratio `~3.95 : 1`)
   * **Usage:** Top navigation bar (`height: 32px` to `36px`), footer, and authentication pages.
   * **Clear Space:** Maintain minimum padding equal to the height of the ghost's eye (`~12px` on desktop) on all sides.
2. **Square Icon Mark (`GhostGrime-icon.svg`):**
   * **ViewBox:** `0 0 512 512` (Aspect Ratio `1 : 1`)
   * **Usage:** Browser `<link rel="icon">`, mobile app icon, collapsed sidebar logo, and avatar badges.
3. **Transparency & Background Rules:**
   * Both SVGs have transparent backgrounds and `fill-rule="evenodd"` eye cutouts.
   * **Light Mode:** Place directly on `#FFFFFF` or `#F7FAFA`.
   * **Dark Mode (`#112941` background):** Keep the ghost icon `#1BB699` and `"Grime"` `#1BB699`, and override `#wordmark-ghost` fill to `#FFFFFF`.

---

## 5. Landing Page Aesthetic & Component Architecture

The landing page follows a **modern, tactile SaaS card aesthetic** that showcases live product UI previews directly in the layout:

### Visual & Layout Patterns
* **Rounded Card Containers:** Use `border-radius: 16px` (`rounded-2xl`) for main feature and UI preview cards, `12px` (`rounded-xl`) for inner list rows, and `9999px` (`rounded-full`) for primary CTA buttons and status pills.
* **Subtle Elevation:** Combine a crisp `1px solid #E2E8F0` border with a soft diffused shadow:
  `box-shadow: 0 12px 32px -8px rgba(17, 41, 65, 0.08), 0 4px 12px -2px rgba(17, 41, 65, 0.04);`
* **Signature UI Preview Card Anatomy (Hero & Features):**
  * **Top Bar:** Dark Midnight Navy (`#112941`) header bar (`height: 44px`) with three subtle window dots, title text in white (`GhostGrime Dispatch • Crew #2`), and a glowing teal-bordered status pill (`• Live Sync`).
  * **AI / Automation Metric Strip:** Soft Mint Wash (`#E8F8F4`) sub-banner directly below the dark header featuring a sparkle icon (`✦`), bold stat copy (e.g., *"Auto-ghosted 5.5 hrs of admin today"*), and a compact Midnight Navy pill action button.
  * **Interactive Route / Workflow Graphic:** Clean light-gray grid canvas with dashed `#112941` route curves and numbered circular nodes alternating between `#112941` (completed) and `#1BB699` (active/optimized).
  * **Stacked Action Rows:** White rounded rows (`border: 1px solid #E2E8F0`, `padding: 12px 16px`) with a numbered circular badge on the left, job title + timestamp in the middle, and a status pill on the right (`Invoice Sent ✓` in `#E8F8F4`, `Payroll Synced` in `#112941`, or `SMS Reminder Sent` in `#E8F8F4`).

### Recommended Landing Page Section Order
1. **Sticky Navbar:** `GhostGrime-logo.svg` on the left, clean links (`Features`, `Pricing`, `Login`) centered, and a solid `#112941` pill button (`Start Free`) on the right.
2. **2-Column Hero Section:**
   * **Left Column:** Mint pill badge (`✦ Automated Admin for Cleaning Businesses`), bold H1 (`You clean. We ghost the paperwork.`), subheadline (`Scheduling, invoicing, payroll and client reminders for cleaning businesses, handled automatically.`), solid `#112941` pill CTA (`Get Started Free →`), and inline teal-checkmark trust bullets (`14-day free trial • No credit card required • Set up in minutes`).
   * **Right Column:** Interactive/animated **GhostGrime Dispatch UI Card** demonstrating live route optimization and automated status triggers.
3. **2×2 Core Features Grid (`Every back-office task, handled automatically`):**
   * **Card 1:** *Smart Crew Scheduling* (Route optimization map & time saved)
   * **Card 2:** *Instant Client Invoicing* (Auto-paid invoice feed & weekly total)
   * **Card 3:** *One-Click Crew Payroll* (Verified crew hours & direct deposit queue)
   * **Card 4:** *Automated Client Reminders* (24hr SMS confirmations & On-The-Way ETA alerts)
4. **Pricing & Final CTA Section:** Clean 2-tier or 3-tier white cards on `#F7FAFA` with `#1BB699` checkmarks and a dark `#112941` bottom conversion banner.