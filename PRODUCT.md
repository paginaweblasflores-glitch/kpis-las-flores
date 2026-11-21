# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Area heads** (Ventas, Marketing, Sistemas, Inocuidad, Producción, Contabilidad, Administración, Logística, Chef ejecutivo): once a month they enter only their own area's figures for each company and attach evidence. They are not analysts, so the form has to be obvious.
- **Administración**: also validates or returns (observa) each area's monthly close.
- **Gerencia General** (Mijail Rodríguez): checks every area in real time, compares companies and approves goals. Today these reports reach him on paper.
- **Sistemas**: manages users and security without changing approved figures.
- They work mostly at a computer in the office; the phone is for quick lookups.

## Product Purpose
This is the monthly KPI reporting system of Corporación Las Flores S.A.C. (Huamanga, Ayacucho). Each area enters raw data. The system calculates variation, growth, percentages, accumulated totals and 12-month charts, raises alerts and builds the consolidated view for Gerencia. Success means every area reports on time, with evidence, and Gerencia reads the state of the corporation without asking anyone.

## Positioning
A KPI catalog designed by the corporation's own management (Propuesta V.03) with strict data rules:
- An empty field means "pending"; 0 means a verified zero.
- When the previous month is missing or zero, the result is "No calculable", never 0 %.
- Validated figures cannot be edited.
- The three companies are compared side by side and never added together.

## Operating Context
- Companies: Restaurante Las Flores, Hotel Umaru and Restobar Mamina. Each has its own logo and color.
- Work cycle: register → send → Administración validates or observes → Gerencia reviews.
- Monthly close: reports for the previous month.
- Reports are downloaded as Excel and PDF.
- The corporation runs other internal systems, such as Logística, which use crimson and charcoal.

## Capabilities and Constraints
- Stack: Next.js 16 + Supabase, as specified by the client. Server-side authentication with users per area.
- 28 indicators across 9 areas. Calculation types: valor, ratio, saldo and rating.
- Goals and traffic lights only turn on after Gerencia approves them.
- Planned but not decided: integrations with CRM, POS and web analytics.

## Brand Commitments
- The corporate logo is the red flower ("Restaurante turístico desde 1980"). The company logos are in `public/logos/`.
- The KPI system must have **its own color**, different from the Logística system's crimson and charcoal. The red flower stays as the corporate seal but does not dominate the interface. (Confirmed by the user.)
- Requested tone: elegant, modern, legible and corporate.
- All interface text is in Spanish (Peru).

## Evidence on Hand
- `doc/PROPUESTA DE SISTEMA KPIS.pdf` (indicator catalog and rules)
- `doc/trascripcion-de-la-reunion.txt`
- `doc/Usuarios.txt`
- Demo data in `database/03_datos_demo.sql`. It is synthetic: there is no real data yet.

## Product Principles
1. Ask only for what the area knows; the system calculates the rest.
2. Never confuse a missing value with a zero.
3. Each screen answers one question: what is missing, how we are doing, or what changed.
4. One single context control: the selected business governs the whole app.
5. Validated figures are untouchable; every change leaves a trace.
