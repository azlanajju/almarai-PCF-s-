# PCF Form Type 2 — Technical Documentation

**Control name:** `ALMLogSheetFormPCFType2V42`  
**Namespace:** `LogSheet`  
**Project folder:** `LogSheetFormPCF_Type2`  
**Layout:** Row-based matrix (table)

This document describes how to set up, build, and understand the **Log Sheet Form PCF Type 2** control. Type 2 renders forms as a **grid**: **row** cells define checklist questions or labels, and **column** cells define the input types at each intersection. It supports standard compliance tables and **weekly checklist** layouts (day columns).

---

## Table of Contents

1. [Overview](#1-overview)
2. [Prerequisites](#2-prerequisites)
3. [Extracting the Project from ZIP](#3-extracting-the-project-from-zip)
4. [NPM Package Installation](#4-npm-package-installation)
5. [Project Folder Structure](#5-project-folder-structure)
6. [Build and Development Commands](#6-build-and-development-commands)
7. [Control Manifest and Properties](#7-control-manifest-and-properties)
8. [Code Architecture](#8-code-architecture)
9. [Data Flow and JSON Inputs](#9-data-flow-and-json-inputs)
10. [Row / Column Model](#10-row--column-model)
11. [Supported Cell Field Types](#11-supported-cell-field-types)
12. [Example JSON Files](#12-example-json-files)
13. [Local Testing (Test Harness)](#13-local-testing-test-harness)
14. [Deploying to Power Apps](#14-deploying-to-power-apps)
15. [Comparison with Other Form Types](#15-comparison-with-other-form-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Matrix-style log sheets: rows = items to check, columns = response fields (Yes/No, comments, attachments, etc.) |
| **Framework** | Power Apps Component Framework (PCF) |
| **Language** | TypeScript |
| **UI** | HTML table layout; DOM rendering |
| **Modes** | `edit` (default), `view`, or `readonly` |
| **Records** | Multiple records per control instance |

**Key difference from Type 1:** Type 1 uses **sections + field maps** in a vertical form. Type 2 uses **sections + cells** in a **row × column** table.

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm scripts and PCF toolchain |
| **npm** | Bundled with Node.js | Install dev dependencies |
| **Power Platform CLI** | Latest | Build, push, test PCF |
| **Visual Studio / VS Code** | Optional | Edit and build `.pcfproj` |
| **.NET Framework** | 4.6.2+ | MSBuild via Visual Studio |

> **Image placeholder — Prerequisites check**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

### 3.1 Receive and extract

1. Obtain `LogSheetFormPCF_Type2.zip` (or equivalent archive).
2. Extract to your working directory (e.g. `C:\Projects\Almarai\`).
3. Confirm the root folder is **`LogSheetFormPCF_Type2`**.

> **Image placeholder — ZIP file**  
> `[Insert screenshot of ZIP in File Explorer]`

> **Image placeholder — Extract dialog**  
> `[Insert screenshot of Extract All dialog]`

### 3.2 Expected root layout after extraction

```
LogSheetFormPCF_Type2/
├── LogSheetFormPCF_Type2.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── eslint.config.mjs
├── LogSheetFormPCFType2/          # PCF control source
└── examples/                      # Sample JSON (standard + weekly checklist)
```

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of LogSheetFormPCF_Type2 expanded in File Explorer]`

### 3.3 Open in IDE

- **VS Code:** Open folder `LogSheetFormPCF_Type2`
- **Visual Studio:** Open `LogSheetFormPCF_Type2.pcfproj`

> **Image placeholder — Project in VS Code**  
> `[Insert screenshot of Explorer tree]`

---

## 4. NPM Package Installation

Run from **`LogSheetFormPCF_Type2`** (folder containing `package.json`).

### 4.1 Install dependencies

```powershell
cd "C:\path\to\LogSheetFormPCF_Type2"
npm install
```

| Package | Role |
|---------|------|
| `pcf-scripts` | Build, start, lint, clean |
| `pcf-start` | Local test harness |
| `typescript` | Compile TypeScript |
| `@types/powerapps-component-framework` | PCF typings |
| ESLint packages | `npm run lint` |

### 4.2 Verify installation

```powershell
npm run build
```

Output: `out/controls/`

> **Image placeholder — npm install & build**  
> `[Insert screenshot of successful npm install and build]`

### 4.3 Common issues

| Issue | Action |
|-------|--------|
| `npm` not found | Install Node.js LTS |
| Build errors | `npm run rebuild` after clean `node_modules` |
| Wrong directory | Ensure `package.json` is in current path |

---

## 5. Project Folder Structure

### 5.1 Root-level files

| File / folder | Description |
|---------------|-------------|
| `LogSheetFormPCF_Type2.pcfproj` | MSBuild PCF project → `out/controls` |
| `package.json` | npm scripts |
| `pcfconfig.json` | `"outDir": "./out/controls"` |
| `examples/` | Standard and weekly-checklist sample JSON |

### 5.2 Control source: `LogSheetFormPCFType2/`

| Path | Description |
|------|-------------|
| `ControlManifest.Input.xml` | Properties: `templatesJson`, `sectionsJson`, **`cellsJson`** |
| `index.ts` | Class `ALMLogSheetFormPCFType2V42` — structure load, matrix values, outputs |
| `components/types.ts` | `Cell`, `CellValue`, `FormStructure`, `Section`, `RenderContext` |
| `components/renderer.ts` | Table UI, row/column headers, cell widgets |
| `components/utils.ts` | `cellHasValue`, `countsTowardRequiredRowValidation`, GUID, attachments |
| `generated/ManifestTypes.ts` | Auto-generated `IInputs` / `IOutputs` |

> **Image placeholder — Source tree**  
> `[Insert screenshot highlighting LogSheetFormPCFType2/ and components/]`

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dev dependencies |
| `npm run build` | Production build |
| `npm run rebuild` | Clean + build |
| `npm run start` | PCF test harness |
| `npm run start:watch` | Harness with watch |
| `npm run lint` / `lint:fix` | ESLint |
| `npm run refreshTypes` | Regenerate manifest types |

> **Image placeholder — Test harness**  
> `[Insert screenshot of Type 2 matrix form in browser harness]`

---

## 7. Control Manifest and Properties

Defined in `LogSheetFormPCFType2/ControlManifest.Input.xml`.

### 7.1 Input properties

| Property | Type | Description |
|----------|------|-------------|
| `templatesJson` | Text | Template metadata |
| `sectionsJson` | Text | Section list (grouping for the table) |
| **`cellsJson`** | Text | Row and column cell definitions |
| `displayMode` | Text | `"edit"`, `"view"`, or `"readonly"` |
| `valuesJson` | Text | Saved record(s) with cell values |
| `masterItems` | Text | Lookup data (attachments, master dropdowns) |
| `showRequiredBorders` | TwoOptions | Highlight missing required cells |
| `isOnline` | TwoOptions | Attachment / online behavior |
| `fontSize` | Text | Base font size (6–72 px, default 10) |

### 7.2 Output properties

| Property | Type | Description |
|----------|------|-------------|
| `outputData` | Text | JSON: template + records with cell values |
| `recordCount` | Whole number | Number of records |
| `isDirty` | TwoOptions | Any record modified |
| `allRequiredFieldsFilled` | TwoOptions | Row/column required rules satisfied |
| `requiredControlHeight` | Whole number | Measured height for host layout |

> **Image placeholder — Maker portal properties**  
> `[Insert screenshot of Type 2 PCF properties in Power Apps]`

---

## 8. Code Architecture

### 8.1 High-level flow

```mermaid
flowchart TD
    A[init / updateView] --> B{structureChanged?}
    B -->|yes| C[loadTemplateStructure]
    C --> D[Parse templates sections cells]
    D --> E[buildFormStructure]
    B -->|no| F{valuesChanged?}
    F -->|yes| G[loadValuesFromJson]
    E --> H[renderForm - table matrix]
    G --> H
    H --> I[getOutputs - outputData]
```

### 8.2 `index.ts` — Control class

**Class:** `ALMLogSheetFormPCFType2V42`

| Area | Responsibility |
|------|----------------|
| Lifecycle | `init`, `updateView`, `getOutputs`, `destroy` |
| Structure | `loadTemplateStructure` — parses templates, sections, **cells** |
| Values | `loadValuesFromJson` — maps values to row/column intersections via `rowCellId` |
| Matrix init | `initializeEmptyValues` — Cartesian product of row cells × column cells per section |
| Validation | `checkAllRequiredFieldsFilled` — row-level required rules with column pairing |
| Focus | `restoreFocus` — preserves focus across re-renders when values update |
| Height | `requiredControlHeight` measurement (deferred timers) |

### 8.3 `components/types.ts`

| Interface | Purpose |
|-----------|---------|
| `Cell` | `cellType`: `"row"` or `"column"`; `cellFieldType` for column inputs |
| `CellValue` | Value at intersection; optional `rowCellId` links column value to a row |
| `Section` | Flat section metadata (no nested fields) |
| `FormStructure` | `templateId`, `sections[]`, `cells[]` |
| `FormRecord` | `values: CellValue[]` |

### 8.4 `components/renderer.ts`

| Export | Purpose |
|--------|---------|
| `renderForm` | Builds section tables with row headers and column inputs |
| `showError` | Invalid/missing JSON message |
| `showInfoModal` | User messages |

Renders each **column** cell type in table body cells; row cells typically display as row labels (first column).

### 8.5 `components/utils.ts`

| Helper | Purpose |
|--------|---------|
| `cellHasValue` | Required-field validation for a cell value |
| `countsTowardRequiredRowValidation` | Whether a column participates in a row’s required check |
| `getDefaultValue` | Defaults by `cellFieldType` |
| Attachment helpers | Size limits, master file links |

> **Image placeholder — Architecture**  
> `[Insert diagram: index.ts → renderer table → row/column cells]`

---

## 9. Data Flow and JSON Inputs

### 9.1 Template JSON (`templatesJson`)

```json
{
  "lstemplateid": "template-001",
  "lstemplatename": "Hygiene Checklist",
  "revisionnumber": 1,
  "instructions": "Complete all rows"
}
```

### 9.2 Sections JSON (`sectionsJson`)

```json
{
  "sectionid": "section-001",
  "sectionname": "Personal Hygiene",
  "templateid": "template-001",
  "parentsectionid": null,
  "sortorder": 1
}
```

### 9.3 Cells JSON (`cellsJson`)

Array of **row** and **column** cells.

**Row cell** (label / question — `cellfieldtype` required):

```json
{
  "cellid": "row-001",
  "celltype": "row",
  "cellname": "Staff are washing their hands?",
  "sectionid": "section-001",
  "sortorder": 1,
  "cellfieldtype": "text",
  "isrequired": true
}
```

**Column cell** (input definition for the grid):

```json
{
  "cellid": "column-001",
  "celltype": "column",
  "cellname": "Compliance (Yes/No)",
  "sectionid": "section-001",
  "sortorder": 1,
  "cellfieldtype": "yesno",
  "hinttexts": "Select Yes or No",
  "isrequired": true
}
```

> **Image placeholder — Matrix layout**  
> `[Insert screenshot of row labels with Yes/No and Comments columns]`

### 9.4 Values JSON (`valuesJson`)

Each value identifies **section**, **column cell**, and optionally **row**:

```json
{
  "sectionid": "section-001",
  "sectionname": "Personal Hygiene",
  "cellid": "column-001",
  "cellname": "Compliance (Yes/No)",
  "cellfieldtype": "yesno",
  "value": true,
  "rowcellid": "row-001"
}
```

Output uses lowercase keys: `sectionid`, `cellid`, `rowcellid`, etc.

### 9.5 Output JSON (`outputData`)

```json
{
  "templateId": "template-001",
  "templateName": "Hygiene Checklist",
  "records": [ { "entryid": "...", "values": [ ... ] } ],
  "recordCount": 1,
  "isDirty": false
}
```

---

## 10. Row / Column Model

| Concept | Description |
|---------|-------------|
| **Row cell** | Left column: checklist item text. Must have `celltype: "row"` and `cellfieldtype`. |
| **Column cell** | Header + input type for each column. `celltype: "column"`. Default `cellfieldtype` is `"text"` if omitted. |
| **Intersection** | One `CellValue` per row × column pair; `rowCellId` ties column value to the row. |
| **Weekly checklist** | Column cells named by day (Sun–Sat); row cells are maintenance items. See `example_weekly_checklist_*.json`. |
| **Required rows** | Row `isrequired` + column rules validated via `countsTowardRequiredRowValidation`. |

> **Image placeholder — Weekly checklist**  
> `[Insert screenshot of weekly maintenance grid with day columns]`

---

## 11. Supported Cell Field Types

Handled in `renderer.ts` (`cellfieldtype`, case-insensitive):

| cellfieldtype | Aliases | UI |
|---------------|---------|-----|
| `text` | `textinput` | Single-line text |
| `multilinetext` | `textarea` | Multi-line text |
| `number` | — | Numeric input |
| `continuous` | — | Numeric (continuous) |
| `date` | — | Date |
| `time` | — | Time |
| `yesno` | — | Yes/No |
| `dropdown` | `choice` | Select from `options` |
| `checkbox` | — | Checkbox |
| `master` | — | Items from `masterItems` (category from `options` or cell name) |
| `attachment` | `file` | File upload (10 MB limit) |

---

## 12. Example JSON Files

Under `examples/`:

| File | Use case |
|------|----------|
| `example_templates.json` | `templatesJson` |
| `example_cells.json` | Standard hygiene matrix (`cellsJson`) |
| `example_values.json` | Weekly checklist values (large sample) |
| `example_master_items.json` | `masterItems` |
| `example_weekly_checklist_templates.json` | Weekly template |
| `example_weekly_checklist_sections.json` | Weekly sections |
| `example_weekly_checklist_cells.json` | Day columns + maintenance rows |
| `example_weekly_checklist_values.json` | Weekly saved values |

> **Note:** There is no `example_sections.json` in the standard set; sections are included in weekly checklist examples or your Dataverse export.

---

## 13. Local Testing (Test Harness)

1. `npm install`
2. `npm run start`
3. Paste JSON into harness properties:
   - `templatesJson`
   - `sectionsJson`
   - `cellsJson`
   - Optional: `valuesJson`, `masterItems`
4. Toggle `displayMode`, `showRequiredBorders`, `fontSize`.

> **Image placeholder — Harness inputs**  
> `[Insert screenshot of harness with cellsJson configured]`

---

## 14. Deploying to Power Apps

1. `npm run build`
2. Import control into solution (PAC CLI or Visual Studio)
3. Add **ALMLogSheetFormPCFType2V42** to Canvas app
4. Bind JSON strings from collections / Dataverse
5. On save, parse `outputData` and persist `values` array

> **Image placeholder — Canvas app**  
> `[Insert screenshot of Type 2 control on a Canvas screen]`

---

## 15. Comparison with Other Form Types

| Feature | Type 1 | **Type 2** | Type 3 | Type 4 |
|---------|--------|------------|--------|--------|
| Layout | Vertical sections | **Row × column table** | Multi-column time grid | Pages + sections |
| Schema key | `fieldmapsJson` | **`cellsJson`** | `fieldMapsJson` | `fieldMapsJson` + `pagesJson` |
| Records | Multiple | Multiple | Multiple | Single |
| Dynamic columns | No | Fixed columns in JSON | **User-added columns** | No |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Type 2 technical documentation |

**Suggested image folder:** `LogSheetFormPCF_Type2/docs/images/`
