# PCF Orchestrator Sidebar — Technical Documentation

**Control name:** `OrchestratorSidebarV6`  
**Namespace:** `almarai.Controls`  
**Project folder:** `PCF Orchestrator Sidebar`  
**MSBuild project:** `Orchestrator Sidebar.pcfproj`

This control renders a **folder and process hierarchy tree** for orchestrator / automation navigation. Folders group processes; users select folders or processes and receive path, ID, level, and display value outputs.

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
14. [Comparison with ALM Sidebar](#14-comparison-with-alm-sidebar)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Navigate folder/process hierarchy (orchestrator, templates, automations) |
| **Framework** | PCF (TypeScript, vanilla DOM) |
| **Input** | `hierarchyDataJson` — flat array of folder/process rows |
| **Outputs** | `selectedPath`, `selectedLevel`, `selectedId`, `selectedValue`, `onSelect` |
| **Auto-select** | `activePath` input |
| **Reset** | `resetSelection` = true clears selection |
| **Custom icons** | Optional SVG markup via `folderIconSvg` / `processIconSvg` |
| **Disabled items** | `IsDisabled: true` rows render greyed and non-clickable |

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
PCF Orchestrator Sidebar/
├── Orchestrator Sidebar.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
└── OrchestratorSidebar/
    ├── ControlManifest.Input.xml
    ├── index.ts
    ├── example_hierarchy.json
    ├── css/
    │   └── OrchestratorSidebar.css
    └── Assets/icons/
        ├── folder.svg
        └── process.svg
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\PCF Orchestrator Sidebar"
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
| `hierarchyDataJson` | Text | No | JSON array of folder/process rows (see §8) |
| `fontSize` | Whole number | No | Font size in px (default **10**) |
| `activePath` | Text | No | Path to auto-select (e.g. `Corporate/Hail/createtemplates`) |
| `folderIconSvg` | Text | No | Custom folder icon SVG markup; blank = default |
| `processIconSvg` | Text | No | Custom process icon SVG markup; blank = default |
| `resetSelection` | TwoOptions | No | Set `true` to clear current selection |

### 6.2 Outputs

| Property | Type | Description |
|----------|------|-------------|
| `selectedPath` | Text | Full slash-separated path of selected item |
| `selectedLevel` | Text | `folder` or `process` |
| `selectedId` | Whole number | `ID` from the source JSON row |
| `selectedValue` | Text | Display label (folder name or process name) |
| `onSelect` | Text | Reserved for selection event JSON (currently returns empty string in `getOutputs`; use other outputs for selection data) |

---

## 7. UI Behavior

- **Folders** created from unique `(FolderName, ParentFolder)` pairs.
- **Processes** are leaf nodes under their folder when `ProcessName` is non-empty.
- Rows with **empty `ProcessName`** define folder-only entries (no process leaf).
- Parent folder links inferred from `ParentFolder` field; root folders have `ParentFolder: ""`.
- Children sorted alphabetically by label.
- Click folder with children → toggles expand + selects.
- Click process → selects process leaf.
- Disabled nodes (`IsDisabled: true`) cannot be selected or expanded via click.

---

## 8. Hierarchy JSON Format

Each row describes one folder and optionally one process under it.

```jsonc
[
  {
    "ID": 1,                              // Unique row ID; returned as selectedId
    "FolderName": "SAP User Creation",    // Folder display name
    "ParentFolder": "Corporate",          // Parent folder name; "" = root level
    "ProcessName": "SAP User Creation",   // Process label; "" = folder-only row
    "HierarchyOrder": 10,                 // Sort hint (lower first among siblings)
    "IsDisabled": false                   // true = greyed out, not selectable
  },
  {
    "ID": 8,
    "FolderName": "SOA- Empty",
    "ParentFolder": "Sales",
    "ProcessName": "",                    // Empty folder with no process child
    "HierarchyOrder": 75,
    "IsDisabled": true
  },
  {
    "ID": 9,
    "FolderName": "Supply Chain",
    "ParentFolder": "",                   // Root-level folder
    "ProcessName": "SKUS",
    "HierarchyOrder": 80,
    "IsDisabled": false
  }
]
```

### Row type rules

| ProcessName | Result |
|-------------|--------|
| Non-empty | Process leaf under folder `(FolderName, ParentFolder)` |
| Empty | Folder node only (may still have child folders linked via other rows) |

Multiple rows can share the same folder with different `ProcessName` values (multiple processes per folder).

---

## 9. Path Format

Paths built recursively: `ParentPath/NodeLabel`.

| Example row | Example path |
|-------------|--------------|
| Root folder `Supply Chain` + process `SKUS` | `Supply Chain/SKUS` |
| Nested `Bakery` under `Manufacturing` + process `Variance Reports` | `Manufacturing/Bakery/Variance Reports` |

Use forward slashes. `activePath` must match exactly (case-sensitive label match).

---

## 10. Code Architecture

```mermaid
flowchart TD
    A[updateView] --> B{hierarchyDataJson changed?}
    B -->|yes| C[buildTree]
    C --> D[renderTree]
    A --> E{activePath changed?}
    E --> F[applyActivePathFromInput]
    A --> G{resetSelection?}
    G -->|true| H[clear selection]
    D --> I[selectNode on click]
    I --> J[notifyOutputChanged]
    F --> J
    H --> J
```

| Method | Role |
|--------|------|
| `buildTree` | Parse JSON → folder nodes + process children; assign paths |
| `applyActivePathFromInput` | Select by path; skip disabled nodes |
| `selectNode` | User selection |
| `getOutputs` | Path, level, id, value |

Default icons inlined from `Assets/icons/`; overridden when valid SVG passed via inputs.

---

## 11. Example JSON

Full sample: `OrchestratorSidebar/example_hierarchy.json`

Minimal example:

```json
[
  { "ID": 1, "FolderName": "Corporate", "ParentFolder": "", "ProcessName": "Reports", "HierarchyOrder": 1, "IsDisabled": false },
  { "ID": 2, "FolderName": "Hail", "ParentFolder": "Corporate", "ProcessName": "createtemplates", "HierarchyOrder": 2, "IsDisabled": false }
]
```

Test `activePath`:

```
Corporate/Hail/createtemplates
```

---

## 12. Local Testing (Test Harness)

1. `npm run start`
2. Paste `example_hierarchy.json` into `hierarchyDataJson`.
3. Expand folders and select processes; verify outputs.
4. Set `activePath` to a valid path.
5. Toggle `resetSelection` to clear selection.

---

## 13. Deploying to Power Apps

1. Build and import solution component.
2. Load hierarchy from Dataverse table or API as JSON string into `hierarchyDataJson`.
3. On selection change, read `selectedPath`, `selectedId`, `selectedValue`, and `selectedLevel` to load the matching screen or process.
4. Sync `activePath` from app state for deep-linking.
5. Set `resetSelection` when navigating away or creating a new record.

---

## 14. Comparison with ALM Sidebar

| Feature | ALM Sidebar (`ALMSidebarV3`) | Orchestrator Sidebar (`OrchestratorSidebarV6`) |
|---------|------------------------------|-----------------------------------------------|
| Hierarchy | Location → Site → Plant → Area | Folder → Process |
| JSON shape | `hierarchy_id`, `location`, `site`, `plant`, `area` | `ID`, `FolderName`, `ParentFolder`, `ProcessName` |
| Output ID | `selectedHierarchyId` (area only) | `selectedId` (any node) |
| Disabled items | No | Yes (`IsDisabled`) |
| Custom icons | Fixed per level | Optional SVG inputs |
| Reset input | No | `resetSelection` |

See: `PCF Sidebar/PCF_SIDEBAR_TECHNICAL_DOCUMENTATION.md`

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Orchestrator Sidebar documentation |
