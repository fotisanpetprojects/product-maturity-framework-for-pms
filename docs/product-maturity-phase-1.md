# Product Maturity Framework - Phase 1 Blueprint

> Historical note: this document captures the original phase-1 direction. The current repository now implements a shared Cloudflare Worker + D1 deployment in plain HTML/CSS/JS rather than the React/Vite stack proposed here.

## Goal

Build a web-focused, local-first application that lets product managers:

- run a maturity questionnaire for one product team at a time
- save each assessment by quarter and year
- compare one team across multiple quarters
- compare multiple teams in the same quarter
- view results in a spider/radar chart
- keep data locally on the user's machine
- export the project to GitHub as a normal codebase

This phase is focused on feasibility, product shape, and implementation direction, not yet full production delivery.

## Source Questionnaire

The attached PDF appears to contain these major sections:

- Elevator Pitch
- Assessment Overview
- 1. Clarity
- 2. Innovation Capacity
- 3. Operational Efficiency
- 4. Customer Support
- 5. Product Definition & User Perspective
- 5. Relative maturity interpretation
- 6. Priority focus
- Appendix - Interpreting the results

Per request:

- ignore section `5. Product Definition & User Perspective`
- treat the remaining maturity sections as the basis for the app structure

## Feasibility

This is highly feasible as a small web application.

Why it works well:

- questionnaire data is structured and repeatable
- radar charts are a standard chart type supported by modern web libraries
- quarterly snapshots are simple to model in local storage
- overlay comparisons are straightforward once scores are normalized by category
- local-first storage avoids the complexity of accounts, servers, and permissions in the first version

## Recommended Product Direction

Start with a local-first web app, not a desktop app.

Why:

- easier to build and maintain
- can still run locally on a laptop
- can be versioned in GitHub
- can later be wrapped as a desktop app if needed
- keeps the first version accessible to non-technical users

Desktop packaging can be added later with Electron or Tauri if the team wants installers.

## Recommended Tech Stack

### Frontend

- `React`
- `TypeScript`
- `Vite`

Why:

- fast local development
- large ecosystem
- reliable typing as the questionnaire evolves

### Styling

- `Tailwind CSS` or simple CSS modules

Recommendation:

- use Tailwind if we want speed and consistent layout primitives
- use CSS modules if we want a smaller dependency surface

For this product, Tailwind is a good default because the UI is form-heavy and dashboard-like.

### Charts

- `Nivo` or `Recharts`

Recommendation:

- use `Nivo` if design polish and radar chart flexibility matter most
- use `Recharts` if we want a simpler and more common React charting setup

For this app, `Nivo` is the stronger fit because radar charts and multi-series overlays are central to the product.

### Local Data Storage

- `IndexedDB`
- wrapper library: `Dexie`

Why:

- persists data between sessions
- supports more structured records than plain browser local storage
- scales better when storing many teams and many quarterly assessments

### Import/Export

- JSON export for full backup and restore
- CSV export later for spreadsheet analysis

### Optional Later Additions

- `Tauri` or `Electron` for desktop packaging
- cloud sync later using Supabase or Firebase

## Why Not Start With a Backend

A backend is not necessary for phase 1.

If we started with a hosted database now, we would introduce:

- authentication decisions
- permissions and access control
- deployment work
- ongoing hosting and maintenance

None of those are required to prove value in the first release.

## Core Product Concepts

### 1. Product Team

Each team or product being assessed.

Examples:

- Integration Team
- Payments
- Search
- Onboarding

### 2. Assessment Period

Each completed questionnaire is tagged by:

- year
- quarter

Examples:

- 2026 Q1
- 2026 Q2

### 3. Maturity Dimension

The top-level area used in scoring and charting.

Initial dimensions from the PDF structure:

- Clarity
- Innovation Capacity
- Operational Efficiency
- Customer Support

We can also include:

- Relative maturity interpretation
- Priority focus

These are better treated as interpretation and planning outputs, not radar axes.

### 4. Question

Each maturity dimension contains one or more scored questions.

Each question should have:

- stable ID
- label
- help text or guidance
- score scale, likely 1 to 5
- optional weight

### 5. Assessment Snapshot

A saved set of answers for one team in one quarter.

## Recommended Scoring Model

Use a normalized `1-5` score per question and average those into section scores.

Suggested approach:

- each question scored from 1 to 5
- section score = weighted average of questions in that section
- overall maturity score = average of section scores

Why this works:

- easy to explain to non-technical users
- easy to visualize on a radar chart
- easy to compare across teams and quarters

## Radar Chart Design

Radar axes should represent only the true maturity dimensions.

Recommended axes:

- Clarity
- Innovation Capacity
- Operational Efficiency
- Customer Support

Do not use:

- Product Definition & User Perspective

because you asked to ignore that section.

Do not use:

- Relative maturity interpretation
- Priority focus

because they are interpretation layers, not core capability dimensions.

## Comparison Modes

The app should support two primary comparison modes.

### Mode A: One Team Across Time

Example:

- Integration Team in Q1 2026
- Integration Team in Q2 2026
- Integration Team in Q3 2026

Use case:

- see whether the team is improving over time

### Mode B: Multiple Teams in One Period

Example:

- Integration Team in Q2 2026
- Payments in Q2 2026
- Search in Q2 2026

Use case:

- compare current maturity across product teams

## Filters

The comparison screen should support:

- team selector
- multi-team selector
- year filter
- quarter filter
- compare mode toggle

## Recommended Screens For V1

### 1. Home / Dashboard

Purpose:

- quick entry point
- view recent assessments
- start a new questionnaire

Content:

- button: `New Assessment`
- recently completed assessments
- saved teams list

### 2. Teams Management

Purpose:

- create and edit teams/products

Content:

- team name
- optional owner
- optional notes

### 3. Questionnaire Runner

Purpose:

- complete one assessment

Content:

- select team
- select year and quarter
- section-by-section questionnaire
- 1 to 5 scoring controls
- optional comments per section
- save draft
- submit assessment

### 4. Results View

Purpose:

- show the result of a single completed assessment

Content:

- radar chart
- section scores
- overall score
- notes
- quick summary

### 5. Comparison View

Purpose:

- overlay assessments

Content:

- compare by team over time
- compare teams in one period
- color-coded series
- legend
- filter controls

### 6. History View

Purpose:

- browse past saved assessments

Content:

- table or cards
- filters by team, year, quarter
- open or delete an assessment

## Suggested Information Architecture

```text
App
|- Dashboard
|- Teams
|- New Assessment
|- Results
|- Compare
|- History
|- Settings
```

## Suggested Data Model

### Team

```ts
type Team = {
  id: string;
  name: string;
  owner?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};
```

### Dimension

```ts
type Dimension = {
  id: string;
  name: string;
  description?: string;
  order: number;
  active: boolean;
};
```

### Question

```ts
type Question = {
  id: string;
  dimensionId: string;
  label: string;
  helpText?: string;
  weight: number;
  minScore: 1;
  maxScore: 5;
  order: number;
  active: boolean;
};
```

### Assessment

```ts
type Assessment = {
  id: string;
  teamId: string;
  year: number;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  questionnaireVersion: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
};
```

### Answer

```ts
type Answer = {
  id: string;
  assessmentId: string;
  questionId: string;
  score: number;
  comment?: string;
};
```

### Computed Section Score

```ts
type DimensionScore = {
  dimensionId: string;
  score: number;
};
```

## Local Storage Strategy

Use `IndexedDB` with `Dexie`.

Store:

- teams
- dimensions
- questions
- assessments
- answers
- questionnaire versions

Benefits:

- works offline
- survives browser refresh and restart
- supports future growth better than `localStorage`

## Questionnaire Versioning

This matters because your questions may evolve over time.

Recommendation:

- assign a `questionnaireVersion` to every assessment
- preserve old questions for historical integrity
- do not recalculate old quarters against a changed question set unless explicitly requested

This prevents broken comparisons later.

## Phase 1 Scope

Phase 1 should deliver:

- web app scaffold
- local data persistence
- team management
- questionnaire runner
- save completed assessments
- single assessment radar chart
- comparison view with overlays
- filter by year, quarter, and team
- JSON export and import

## Explicitly Out Of Scope For Phase 1

- user logins
- cloud sync
- shared multi-user editing
- permission controls
- PDF report generation
- advanced analytics
- AI recommendations
- custom questionnaire builder UI

## Proposed Build Phases

### Phase 1A - Foundation

- scaffold React + TypeScript + Vite app
- set up routing
- set up local storage with Dexie
- define schema and seed questionnaire structure

### Phase 1B - Data Entry

- build team management
- build questionnaire runner
- support saving assessments

### Phase 1C - Visualization

- build single assessment radar chart
- build comparison mode
- add filtering

### Phase 1D - Safeguards

- add import/export
- add questionnaire version handling
- improve empty states and onboarding text

## Risks And How We Reduce Them

### Risk: Question structure changes over time

Mitigation:

- version the questionnaire

### Risk: Local-only data can be lost

Mitigation:

- add JSON export and import early

### Risk: Too many overlays become unreadable

Mitigation:

- cap visible comparison series
- use strong color mapping
- add clear legends and selection controls

### Risk: Interpretation sections distort charts

Mitigation:

- only chart true maturity dimensions
- keep interpretation sections in text summaries

## Recommendation Summary

Build this as a local-first web app with:

- React
- TypeScript
- Vite
- Dexie + IndexedDB
- Nivo radar charts

This is the fastest, safest, and most flexible path to a useful first product.

## Next Step

The next practical step is to create the actual application scaffold and convert your questionnaire into a structured data file.

Because the PDF text extraction was only partially clean in this environment, the safest next move is:

- use the visible section headings above
- manually enter the exact questions from sections 1 to 4 and 6 into a seed file
- continue ignoring section 5 as requested

Once that seed is in place, the app can be built around your real framework instead of a generic placeholder.
