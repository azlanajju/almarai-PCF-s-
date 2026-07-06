# PCF Sidebar — Technical Documentation

**Control name:** `ALMSidebarV3`  
**Namespace:** `alm.Controls`  
**Project folder:** `PCF Sidebar`  
**MSBuild project:** `PCF Sidebar.pcfproj`

This control renders a **four-level hierarchy tree** (Location → Site → Plant → Area) from flat JSON rows. Users expand/collapse nodes and select a leaf or branch; selection outputs path, level, and hierarchy ID.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Prerequisites](#2-prerequisites)
3. [Project Folder Structure](#3-project-folder-structure)
4. [NPM Package Installation](#4-npm-package-installation)
5. [Build and Development Commands](#5-build-and-development-commands)
6. [Control Manifest — Inputs and Outputs](#6-control-manifest--inputs-and-outputs)
7. [UI Behavior](#7-ui-behavior)
8. [Hierarchy JSON Format](#8-hierarchy-json-format)
9. [Path Format](#9-path-format)
10. [Code Architecture](#10-code-architecture)
11. [Example JSON](#11-example-json)
12. [Local Testing (Test Harness)](#12-local-testing-test-harness)
13. [Deploying to Power Apps](#13-deploying-to-power-apps)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Navigate organizational hierarchy (location / site / plant / area) |
| **Framework** | PCF (TypeScript, vanilla DOM) |
| **Input** | `hierarchyDataJson` — flat array of hierarchy rows |
| **Outputs** | `selectedPath`, `selectedLevel`, `selectedHierarchyId` |
| **Auto-select** | `activePath` input expands parents and selects matching node |
| **Icons** | SVG per level (location, site, plant, area) |

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF toolchain |
| **npm** | Bundled | Dependencies |
| **Power Platform CLI** | Latest | Build and deploy |
| **Visual Studio / VS Code** | Optional | Development |

---

## 3. Project Folder Structure

```
PCF Sidebar/
├── PCF Sidebar.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── examples/
│   └── example_hierarchyData.json
└── Sidebar/
    ├── ControlManifest.Input.xml
    ├── index.ts
    ├── css/
    │   └── Sidebar.css
    └── assets/icons/
        ├── chevronDown.svg
        ├── location.svg
        ├── site.svg
        ├── plant.svg
        └── area.svg
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\PCF Sidebar"
npm install
npm run build
```

---

## 5. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Harness + watch |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 6. Control Manifest — Inputs and Outputs

### 6.1 Inputs

| Property | Type | Required | Description |
|----------|------|----------|-------------|
| `hierarchyDataJson` | Text | **Yes** | JSON array of hierarchy rows (see §8) |
| `fontSize` | Whole number | No | Font size in px (default **10**) |
| `activePath` | Text | No | Path to auto-select; expands ancestor nodes |

### 6.2 Outputs

| Property | Type | Description |
|----------|------|-------------|
| `selectedPath` | Text | Slash-separated path (e.g. `India/Bangalore/Electronics/Assembly`) |
| `selectedLevel` | Text | `location`, `site`, `plant`, or `area` |
| `selectedHierarchyId` | Whole number | `hierarchy_id` from JSON (only on **area** level nodes) |

---

## 7. UI Behavior

- Tree built from flat rows; duplicate location/site/plant keys are merged.
- Click chevron or parent row to expand/collapse.
- Click any node to select it (not limited to leaves).
- Selected node highlighted; ancestors auto-expanded.
- Empty input shows *"No hierarchy data available"*.
- Container resizes with `trackContainerResize` when allocated height/width change.

### Level tooltips

| Level | Tooltip |
|-------|---------|
| `location` | Location |
| `site` | Site/Business Unit |
| `plant` | Plant/Region |
| `area` | Area/Department |

---

## 8. Hierarchy JSON Format

Each row represents one **area** (leaf). Parent levels are derived automatically.

```jsonc
[
  {
    "hierarchy_id": 1,              // Unique ID; returned as selectedHierarchyId for area nodes
    "location": "India",            // Level 1
    "site": "Bangalore",            // Level 2
    "plant": "Electronics",         // Level 3
    "area": "Assembly"              // Level 4 (leaf label); empty string = no area node
  },
  {
    "hierarchy_id": 2,
    "location": "India",
    "site": "Bangalore",
    "plant": "Electronics",
    "area": "Quality Control"
  }
]
```

**Rules:**

- All four string fields should be present on each row.
- Rows with the same `location` / `site` / `plant` share tree nodes.
- If `area` is empty or whitespace, no area leaf is created for that row (intermediate nodes only).
- `hierarchy_id` is attached only to **area** level nodes.

---

## 9. Path Format

Paths use forward slashes `/` (backslashes in input are normalized).

| Selected node | Example `selectedPath` |
|---------------|------------------------|
| Location | `India` |
| Site | `India/Bangalore` |
| Plant | `India/Bangalore/Electronics` |
| Area | `India/Bangalore/Electronics/Assembly` |

Set `activePath` to the same format to programmatically select a node on load or when navigating from another screen.

---

## 10. Code Architecture

```mermaid
flowchart TD
    A[updateView] --> B{hierarchyDataJson changed?}
    B -->|yes| C[buildTree]
    C --> D[renderTree DOM]
    A --> E{activePath changed?}
    E -->|yes| F[applyActivePathFromInput]
    F --> G[notifyOutputChanged]
    D --> H[User click selectNode]
    H --> G
```

| Method | Role |
|--------|------|
| `buildTree` | Parse JSON → nested `TreeNode[]` with maps for location/site/plant |
| `applyActivePathFromInput` | Find node by path, select, expand parents |
| `selectNode` | User selection → update outputs |
| `getOutputs` | Return path, level, hierarchyId |

Styling: `Sidebar.css` + inline styles; primary selection color `#002581`.

---

## 11. Example JSON

Full sample: `examples/example_hierarchyData.json`

Minimal example:

```json
[
  { "hierarchy_id": 1, "location": "India", "site": "Bangalore", "plant": "Electronics", "area": "Assembly" },
  { "hierarchy_id": 2, "location": "USA", "site": "Texas", "plant": "Oil Refinery", "area": "Safety" }
]
```

Harness: paste into `hierarchyDataJson`. Test `activePath`:

```
India/Bangalore/Electronics/Assembly
```

---

## 12. Local Testing (Test Harness)

1. `npm run start`
2. Paste `examples/example_hierarchyData.json` into `hierarchyDataJson`.
3. Click tree nodes; verify outputs in harness panel.
4. Set `activePath` to a valid path and confirm auto-selection.

---

## 13. Deploying to Power Apps

1. Build and import the control.
2. Pass JSON from Dataverse/API into `hierarchyDataJson` (use `JSON()` in Canvas if building from tables).
3. Read `selectedPath`, `selectedLevel`, and `selectedHierarchyId` on change to filter forms or log sheets.
4. Sync `activePath` from app navigation state to restore selection when returning to the screen.

**Related control:** `OrchestratorSidebarV6` (folder/process tree) — see `PCF Orchestrator Sidebar/PCF_ORCHESTRATOR_SIDEBAR_TECHNICAL_DOCUMENTATION.md`

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Sidebar documentation |
