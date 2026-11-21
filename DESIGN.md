---
name: KPIs Las Flores
description: Sistema de reporte mensual de KPIs de Corporación Las Flores, built as a data retablo dyed with Ayacucho's natural dyes (eucalyptus frame, white niches on raw wool, retama for the selected, cochineal for alerts).
colors:
  frame-eucalyptus: "#1a2c27"
  frame-eucalyptus-2: "#213731"
  frame-eucalyptus-3: "#2a443c"
  frame-ink: "#e8efec"
  frame-muted: "#a9bdb4"
  eucalyptus: "#2e5e4e"
  eucalyptus-600: "#254c3f"
  eucalyptus-700: "#1c3b31"
  eucalyptus-50: "#e7f0eb"
  eucalyptus-100: "#d1e2d9"
  eucalyptus-200: "#abc8ba"
  eucalyptus-wash: "rgba(46,94,78,0.07)"
  login-glow: "rgb(46 94 78 / 0.5)"
  login-shadow: "rgb(8 18 15 / 0.7)"
  retama: "#e2a81e"
  retama-50: "#fdf5e0"
  retama-100: "#f8e3a6"
  ink: "#18211e"
  ink-2: "#44504b"
  muted: "#5d6964"
  faint: "#a2ada7"
  raw-wool: "#f4f3ee"
  niche-white: "#ffffff"
  tint: "#f8f8f5"
  line: "#dde1db"
  line-2: "#ebede7"
  field-line: "#bac5be"
  field-hover: "#93a39a"
  field-filled: "#7d8e85"
  scrollbar: "#c2cac5"
  ok: "#2f7a43"
  ok-50: "#e6f3ea"
  warn: "#b85a0c"
  warn-50: "#fcede0"
  cochinilla: "#a51c30"
  cochinilla-50: "#fbe9ec"
  company-las-flores: "#b3122e"
  company-umaru: "#a0561c"
  company-mamina: "#5b2333"
typography:
  display:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  figure-md:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  figure-sm:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    fontFeature: "tnum"
  figure-state:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.3
  title-lg:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.35
  title:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 600
    lineHeight: 1.4
  caption:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
  column-head:
    fontFamily: "Onest, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    letterSpacing: "0.05em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  frame: "24px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  niche: "20px"
  section: "24px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.eucalyptus}"
    textColor: "{colors.niche-white}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.eucalyptus-600}"
  button-secondary:
    backgroundColor: "{colors.eucalyptus-50}"
    textColor: "{colors.eucalyptus}"
    rounded: "{rounded.lg}"
    padding: "0 18px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.eucalyptus-100}"
  button-ghost:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.lg}"
    padding: "0 18px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.line-2}"
    textColor: "{colors.ink}"
  button-ok:
    backgroundColor: "{colors.ok}"
    textColor: "{colors.niche-white}"
    rounded: "{rounded.lg}"
    padding: "0 18px"
    height: "44px"
  button-sm:
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  input:
    backgroundColor: "{colors.niche-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 14px"
    height: "44px"
  input-sm:
    rounded: "{rounded.md}"
    height: "36px"
  niche-card:
    backgroundColor: "{colors.niche-white}"
    rounded: "{rounded.xl}"
    padding: "16px 20px"
  medallion:
    backgroundColor: "{colors.eucalyptus-50}"
    textColor: "{colors.eucalyptus}"
    rounded: "{rounded.lg}"
    size: "40px"
  sidebar:
    backgroundColor: "{colors.frame-eucalyptus}"
    textColor: "{colors.frame-ink}"
    width: "232px"
  nav-item-active:
    backgroundColor: "{colors.frame-eucalyptus-3}"
    textColor: "{colors.niche-white}"
    rounded: "{rounded.md}"
  status-badge:
    rounded: "{rounded.pill}"
    padding: "4px 10px"
    typography: "{typography.caption}"
---


# Design System: KPIs Las Flores

## Overview

**Creative North Star: "The Data Retablo, dyed with Ayacucho's tints"**

The app is built as an Ayacucho retablo dyed with the region's three natural dyes. The application itself is the box: a deep eucalyptus frame that holds the navigation and the single business selector; every area, company and report block sits inside it as a white niche set on raw-wool ground. Retama (broom-yellow) is the gilding: it marks what is selected or active and edges the frame, and does nothing else. Cochinilla (cochineal red) is the alarm: it appears only for observed / negative status and alerts, and as the red flower of the corporation, which stays a seal (the round corporate logo in the frame, the full logo on the login niche), never interface chrome.

Density is that of an office tool read by area heads once a month and by Gerencia constantly: generous niches (20px internal padding, 16px corners) holding compact, ruled content (rows divided by hairlines, tabular figures, 13–15px text). Hierarchy comes from figure size and weight, not from color; color is reserved for state (ok / warn / bad) and for telling the three companies apart. The system refuses the generic dashboard of identical stat cards and refuses the crimson and charcoal of the corporation's Logística system, so the KPI system has a color of its own.

Fields are visibly fields: a marked 1.5px border and a faint inner shadow make an input read as a hollow to fill, distinct from the flat niches that hold read-only results. An empty field is "pending", a typed 0 is a verified zero, and the interface says so in its copy ("Sin dato", "Esperando datos", "No calculable").

**Key Characteristics:**
- Dark eucalyptus frame (sidebar, mobile top bar, login backdrop) around white niches on raw wool.
- Eucalyptus is also the one action color: primary buttons, links, focus, single-series charts.
- Retama only for selection and active markers, plus the frame's dyed edge.
- Cochinilla only for alerts, observed / negative status and the red-flower seal.
- Onest throughout, tabular figures for every number.
- Ruled rows inside niches instead of grids of equal cards.
- Fields sunken and bordered; results flat and tinted.

## Colors

Three natural dyes on undyed wool: a green-black eucalyptus frame and eucalyptus action color, broom-yellow retama used sparingly for selection, cochineal red held back for alarms, and neutrals carrying a faint eucalyptus cast.

### Primary
- **Eucalyptus Frame** (frame-eucalyptus #1a2c27, the `side` token): the box of the retablo. Sidebar, mobile top bar, login backdrop, mobile overlay scrim (at 60%), and the table head of PDF / Excel exports. Its two lifted steps (frame-eucalyptus-2 #213731, frame-eucalyptus-3 #2a443c) are the business selector / user plate and the active nav item. Text on the frame is frame-ink #e8efec, secondary text frame-muted #a9bdb4.
- **Eucalyptus Action** (eucalyptus #2e5e4e, the `brand` token; `info` is the same value): the one action color. Primary buttons, links ("Ver detalle"), focus outline, caret, fieldset legends, medallion icons, single-series charts, the sparkline default and the Excel export title. Hover deepens to eucalyptus-600 #254c3f (eucalyptus-700 #1c3b31 is the deepest step); eucalyptus-50 / 100 / 200 (#e7f0eb / #d1e2d9 / #abc8ba) are its tints for secondary buttons, medallion grounds and rings, option hover and the filled-field hover border.
- **Eucalyptus wash** (rgba(46,94,78,0.07)): the chart tooltip cursor band.
- **Login glow** (rgb(46 94 78 / 0.5)): the radial eucalyptus glow behind the login niche; **login shadow** (rgb(8 18 15 / 0.7)) is the deep drop shadow under that niche.

### Secondary
- **Retama** (retama #e2a81e, the `gold` token): the dyed gilding. The 3px marker on the active nav item and its icon, the 3px sill under the selected month, the check on the chosen business, the selector border on hover / open (at 60–70%), the frame's top edge (3px on the desktop sidebar, 2px under the mobile bar, 4px across the top of the login card), the two frame lines around the login (at 30% / 15%), the logo ring (70%) and the 1.5pt rule under the PDF export header. Tints: retama-50 #fdf5e0 for the selected option row in the business list, retama-100 #f8e3a6 for text selection.

### Tertiary (state signals)
- **Validated Green** (ok #2f7a43 / ok-50 #e6f3ea): validated status, complete blocks, favorable trend, the dashed "Meta" reference line in charts, and the approve button.
- **Review Orange** (warn #b85a0c / warn-50 #fcede0): "En revisión", partially complete blocks (the partial segments of the Tu reporte progress bar and their dashed-circle icon), near-goal traffic light, medium alerts. It is a burnt orange so it never reads as retama.
- **Cochinilla** (cochinilla #a51c30 / cochinilla-50 #fbe9ec, the `bad` tokens): "Observado", unfavorable trend, out-of-goal light, high alerts, required-field asterisks, error notices, and the Observado cell in Excel exports.

### Company identity (data only)
- **Las Flores Crimson** (company-las-flores #b3122e), **Umaru Ochre** (company-umaru #a0561c), **Mamina Wine** (company-mamina #5b2333): values come from the `empresas` table. They are series colors in multi-company charts (comparativo, area detail in "Toda la corporación") and 8px identity dots when a company has no icon.

### Neutral
- **Raw Wool** (raw-wool #f4f3ee, the `canvas` token): the page ground behind every niche.
- **Niche White** (niche-white #ffffff, the `card` and `field` tokens): cards, fields, popovers.
- **Tint** (tint #f8f8f5): read-only zones inside a niche (the "Resultado automático" panel, the month strip, unit segments of number fields, table footer rows, row hover) and the alternate rows of the PDF export.
- **Eucalyptus Ink** (ink #18211e) for primary text, **ink-2** #44504b for secondary text, **muted** #5d6964 for captions, placeholders, empty-value figures and chart axis labels, **faint** #a2ada7 for future months, the "Sin enviar" dot and separators.
- **Line** (line #dde1db) for card and popover borders and the chart axis line; **line-2** #ebede7 for internal dividers, ruled rows and the chart grid; **field-line** #bac5be for the resting border of inputs.
- **Field hover** (field-hover #93a39a): the border of an empty input / select / number field on hover. **Field filled** (field-filled #7d8e85): the resting border of a number field that holds a value, so filled and empty read differently at a glance.
- **Scrollbar** (scrollbar #c2cac5): thin scrollbar thumb on light surfaces; on the frame it is white at 16%.

### Named Rules
**The Retama Rule.** Retama marks the selected thing (active nav item, chosen month, chosen business) and edges the eucalyptus frame. It is never a button, never a fill behind text, never text on white, and never a status: partial / in-review is warn orange, not retama.

**The Cochinilla Rule.** Cochineal red means alarm: observed, unfavorable, off goal, error, required. Besides that it lives only in the red-flower seal. It never paints chrome, buttons, the menu or headers.

**The Company Color Rule.** Company colors appear only to tell companies apart: as series in multi-company charts and as small identity dots. A single-series chart uses Eucalyptus Action. Company colors never paint buttons, borders, checkboxes, headers or any other chrome.

**The Signal Rule.** Green, orange and cochineal mean validated / in review / observed (or favorable / near / off goal). Unsubmitted states (Sin enviar, Borrador) stay neutral grey, never eucalyptus, so a draft can't be mistaken for validated green. Signal colors are never decorative, and a semáforo is shown only when Gerencia has approved the goal.

## Typography

**Display Font:** Onest (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Onest
**Label/Mono Font:** Onest with tabular figures (`font-variant-numeric: tabular-nums`) for every number

**Character:** One humanist-geometric sans for everything, loaded at 400 / 500 / 600 / 700. Personality comes from the figures: large, bold, tightly tracked numbers with tabular alignment so months and companies line up column by column.

### Hierarchy
- **Display** (700, 30px, -0.02em, tabular): the single headline figure of the status band ("12 / 27 reportes enviados").
- **Headline** (700, 28px, -0.02em): page titles (PageHeader). Login uses 26px.
- **Figure** (700, 26px / 22px / 20px, -0.01em, tabular): the main result of a KPI ("Resultado automático", ruled KPI rows, company results). When there is no value it drops to 16–18px semibold in muted ("Esperando datos", "No calculable").
- **Title** (600, 16–17px): card headers (16px), section titles (17px), report block titles (16.5px).
- **Body** (400–500, 15px): inputs and primary reading text; 14–14.5px for nav items and notices; 13–13.5px for table cells and subtitles.
- **Label** (600, 13.5px): field labels and fieldset legends (legends in Eucalyptus Action).
- **Caption** (400, 12.5px): helper text, legends, alert metadata; status badges and Tendencia chips at 12px semibold.
- **Column head** (600, 11.5px, uppercase, 0.05em tracking, muted): table column headers only.

### Named Rules
**The Tabular Figures Rule.** Every number (results, counts, badges, month figures, years) is set with tabular figures so values align across rows and months.

**The Empty Is Not Zero Rule.** A missing value is never rendered as 0 or 0 %. Number fields show the placeholder "Sin dato"; results show "Esperando datos", "Faltan datos" or "No calculable" in muted, smaller type; series cells show an em dash.

## Layout

The app is a two-part retablo: a fixed 232px eucalyptus frame on the left (sticky, full height from 1024px) and a content column on raw wool. Below 1024px the frame collapses into a 56px sticky eucalyptus top bar with a retama bottom edge, and the sidebar slides in as a drawer over a 60% frame-eucalyptus scrim.

Content padding steps 16px → 24px (640px) → 32px (1024px), with 24px top (32px from 1024px) and 64px bottom. Pages cap at 1180–1240px and center. Page headers sit 28px above content; sections are separated by 40px with 12px between a section title and its niche; niches stack with 16–24px gaps.

Inside niches, content is ruled rather than gridded: header bands at 20px / 16px padding with a line-2 rule below, and list or table rows separated by line-2 hairlines with 10–16px vertical padding. Dashboard KPI rows are three-column (name / figure / last six months) from 1024px, two-column from 640px, stacked below.

Registrar uses a 300px sticky "Tu reporte" column beside the report blocks from 1024px (sticky at 24px from top); below that the column stacks on top and Send / Draft move into a sticky bottom action bar (white at 95% with backdrop blur). Each report block puts its fields and its read-only result side by side only from 1536px (result panel 280px).

The month strip is twelve equal cells from 1024px; below that it scrolls horizontally with 74px cells, a 28px edge fade on both sides, and the selected month centered on load, so a partial neighboring month peeks under the fade.

## Elevation & Depth

Depth is mostly structural: white niches lift off raw wool with a hairline border plus a very soft two-layer shadow, and fields sink with an inner shadow. Stronger shadows are reserved for things that float (popovers, tooltips), the primary action, and the login niche over its dark frame. Shadows are tinted with the eucalyptus ink or frame, never neutral black.

### Shadow Vocabulary
- **Niche** (`box-shadow: 0 1px 2px rgb(24 33 30 / 0.05), 0 2px 6px -2px rgb(24 33 30 / 0.06)`): every card / niche at rest.
- **Raise** (`box-shadow: 0 6px 18px -6px rgb(26 44 39 / 0.22)`): the primary button, and the business-choice cards on hover.
- **Pop** (`box-shadow: 0 16px 40px -12px rgb(26 44 39 / 0.35)`): the business selector list and chart tooltips.
- **Sunken field** (`box-shadow: inset 0 1px 2px rgb(24 33 30 / 0.06)`): every input, select and segmented number field; removed when disabled.
- **Ok button** (`box-shadow: 0 6px 18px -8px rgb(47 122 67 / 0.5)`): the approve / validate button.
- **Login niche** (`box-shadow: 0 30px 80px -20px rgb(8 18 15 / 0.7)`): the login card over the eucalyptus backdrop and its radial glow.

### Named Rules
**The Sunken Field Rule.** Anything the user types into is sunken (1.5px border plus inner shadow); anything the system computes is flat on tint. A result panel never gets a field border.

## Shapes

Soft rectangles, one step rounder for larger containers: niches and notices 16px, fields, buttons, medallions and the selector 12px, small buttons, small fields and nav items 8px, the trend chip 6px, and badges, dots and progress bars fully round. The login niche and its two retama frame lines use 24–28px. Borders are 1px hairlines for containers and 1.5px for fields; dashed 1px rules separate the evidence row from a block's figures. Markers are flat bars: a 3px retama bar on the left edge of the active nav item, a 3px retama sill at the bottom of the selected month, a 3px retama edge across the top of the frame.

## Components

### Buttons
Calm, solid and few: one primary action per screen.
- **Shape:** gently rounded (12px; 8px for the small size), 44px tall (36px small), 600 weight, 14px (13px small).
- **Primary:** Eucalyptus Action fill, white text, Raise shadow; hover deepens to eucalyptus-600.
- **Secondary:** eucalyptus-50 fill with Eucalyptus Action text; hover to eucalyptus-100. It is a tinted fill, not an outline.
- **Ghost:** ink-2 text, no fill; hover gets a line-2 wash and ink text.
- **Ok:** green fill, white text, the Ok button shadow; used for approve / validate.
- **States:** 150ms transitions on color and shadow; press nudges down 1px; disabled at 55% opacity with no pointer events. Focus uses the global 2px eucalyptus outline at 2px offset.

### Status badges
- **EstadoBadge:** pill with a 6px dot, 12px semibold: Sin enviar (line-2 / ink-2, faint dot), Borrador (neutral: line-2 ground, ink text, 1px inset line ring, ink-2 dot), En revisión (warn-50 / warn), Observado (cochinilla-50 / cochinilla), Validado (ok-50 / ok).
- **SemaforoBadge:** a 10px dot with a 2px white ring, optionally labeled (En meta / Cerca de la meta / Fuera de meta).
- **Tendencia:** 6px-rounded chip with an arrow and tabular change text; green on ok-50 when favorable, cochinilla on cochinilla-50 when not, ink-2 on line-2 when undetermined.

### Cards / Containers (niches)
- **Corner Style:** 16px.
- **Background:** Niche White on Raw Wool.
- **Shadow Strategy:** Niche shadow (see Elevation & Depth).
- **Border:** 1px line.
- **Internal Padding:** 20px horizontal, 16px vertical for header bands and rows; 20px for body.
- **Header:** optional 40px Medallion (eucalyptus-50 ground, eucalyptus icon, 1px inset eucalyptus-100 ring, 12px corners), 16px semibold title, 13px muted subtitle, line-2 rule below.

### Inputs / Fields
- **Style:** white, 1.5px field-line border, 12px corners, 44px tall, 15px text, Sunken field shadow, muted placeholder, eucalyptus caret.
- **Hover:** border darkens to field-hover (#93a39a).
- **Focus:** border turns Eucalyptus Action with a 4px eucalyptus ring at 15%.
- **Disabled:** line border on tint, ink-2 text, no inner shadow.
- **Segmented number field:** the same shell with the unit as a tinted segment ("S/" or "N.º" on the left, "de 5" on the right) divided by a line rule; placeholder "Sin dato"; a filled field holds the darker field-filled border (#7d8e85) and on hover warms to eucalyptus-200. No spinner arrows.

### Navigation (the frame)
- **Sidebar:** frame-eucalyptus, 232px, retama top edge. Brand plate: round corporate logo (the red-flower seal) with a retama ring at 70%, "KPIs Las Flores" in 16px bold white.
- **Business selector:** the only context control. Labeled "Negocio activo"; a frame-eucalyptus-2 plate with a white 12% border and a white logo tile; border warms to retama on hover / open and the plate lifts to frame-eucalyptus-3; its list is a white popover with the Pop shadow, options hover to eucalyptus-50, the active option on retama-50 with a retama check.
- **Items:** 14.5px frame-muted text, 8px corners; hover a 6% white wash; active on frame-eucalyptus-3, white semibold, retama icon and a 3px retama bar on the left edge. Count badges are white at 15% with white tabular text. The Indicadores group nests area links behind a 1px white-12% rule.
- **Mobile:** 56px sticky top bar in frame-eucalyptus with a 2px retama bottom edge; the sidebar becomes a slide-in drawer (300ms, cubic-bezier(0.16, 1, 0.3, 1)).

### Login
The login is the frame turned outward: a full-bleed frame-eucalyptus backdrop with a radial login-glow, two inset rounded frame lines in retama (30% and 15%), and a 400px white niche (24px corners, Login niche shadow) with a 4px retama edge across its top, the full corporate logo, and the 26px headline.

### Month niches (signature)
A tinted strip of twelve sunken cells under the business header. Each cell shows the short month name and a status dot. The selected month becomes a white cell with an inset line border, bold label and a 3px retama sill along its bottom; future months are faint and inert.

### Tu reporte (signature)
The sticky progress column for registering: title with EstadoBadge, a segmented progress bar of one pill per block (ok complete, warn orange partial, line empty), a block checklist with status icons (warn dashed circle for partial) and "faltan N", the responsible-person field, and the Send / Draft pair. A muted note restates the rule: empty means pending, 0 only for a verified zero.

### BandaEstado (signature)
The dashboard's status band: one niche with the Display figure "sent / total", a 12px-tall segmented bar (validated, in review, observed, not sent) whose segments are separated by 2px white gaps, and a four-column legend with 20px tabular counts.

### Charts
Recharts on white: horizontal line-2 (#ebede7) grid only, 11.5px muted (#5d6964) axis labels, a line (#dde1db) axis line, no tick marks, 2.2px monotone lines with 2.5px dots, bars with 5px top corners (max 28px wide), area fills fading from 22% to 0, gaps left as gaps (no connected nulls), dashed ok-green (#2f7a43) "Meta" reference line, eucalyptus-wash tooltip cursor with a line stroke, tooltip as a white 12px-rounded popover with Pop shadow showing "Sin dato" for nulls. Single-series charts and the sparkline default to Eucalyptus Action (#2e5e4e). Legend only when there is more than one series.

### Exports (PDF / Excel)
Exports carry the frame onto paper: the title "CORPORACIÓN LAS FLORES S.A.C." (Excel title in Eucalyptus Action), a 1.5pt retama rule under the PDF header, a frame-eucalyptus table head with white bold text, tint alternate rows, and status cells colored cochinilla (Observado) or ok (Validado) in Excel.

## Do's and Don'ts

### Do:
- **Do** keep the eucalyptus frame (frame-eucalyptus) as the only dark surface; all content sits in white niches on Raw Wool.
- **Do** use Eucalyptus Action for the one primary action, links, focus and any single-series chart.
- **Do** reserve retama for the active nav marker, the selected month sill, the chosen business, the selector hover border and the frame's top edge.
- **Do** use warn orange (#b85a0c) for in-review and partial progress, so status never borrows retama.
- **Do** keep Borrador and Sin enviar neutral (line-2 / ink, ink-2 dot) so a draft never reads as validated green.
- **Do** reserve cochinilla for observed / negative status, alerts, errors, required marks and the red-flower seal.
- **Do** set every number with tabular figures and render missing values as "Sin dato", "Esperando datos", "No calculable" or an em dash, never as 0.
- **Do** make inputs sunken (1.5px field-line border plus inner shadow), give a filled number field the field-filled border, and keep computed results flat on tint.
- **Do** list KPIs as ruled rows inside one niche (line-2 hairlines) rather than as a grid of equal stat cards.
- **Do** use company colors only as series colors in multi-company charts and as 8px identity dots.

### Don't:
- **Don't** use crimson or charcoal as interface color; that is the Logística system's world, and the red flower stays a seal.
- **Don't** use cochinilla for chrome, buttons, the menu, headers or decoration.
- **Don't** paint buttons, borders, checkboxes or headers with a company color, and don't color a single-company chart with its company color.
- **Don't** use retama as a button fill, as text on white, as a status color, or to mean anything other than selected / active.
- **Don't** color a status badge with eucalyptus; next to leaf-green Validado it reads as approved.
- **Don't** use green, orange or cochineal decoratively, or show a semáforo for a goal Gerencia has not approved.
- **Don't** add a second context control; the "Negocio activo" selector governs the whole app.
- **Don't** set figures at 800 weight; Onest is loaded at 400–700 and heavier weights are synthesized.
