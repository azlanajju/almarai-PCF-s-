# PCF Form Type 3 — Technical Documentation

**Control name:** `ALMLogSheetFormPCFType3V4`  
**Namespace:** `LogSheet`  
**Project folder:** `LogSheetFormPCF_Type3`  
**Layout:** Dynamic column grid (one label, multiple time-slot inputs)

This document describes how to set up, build, and understand the **Log Sheet Form PCF Type 3** control. Type 3 is designed for **hourly / periodic checklists**: each field has one label (row) and **multiple editable columns** (e.g. time slots). Users can add or remove columns per section at runtime.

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
10. [Dynamic Columns Model](#10-dynamic-columns-model)
11. [Supported Field Types](#11-supported-field-types)
12. [Example JSON Files](#12-example-json-files)
13. [Local Testing (Test Harness)](#13-local-testing-test-harness)
14. [Deploying to Power Apps](#14-deploying-to-power-apps)
15. [Comparison with Other Form Types](#15-comparison-with-other-form-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Checklists where each field is captured at multiple times (columns) within sections (e.g. Hourly vs Every 4 Hours) |
| **Framework** | Power Apps Component Framework (PCF) |
| **Language** | TypeScript |
| **UI** | Wide HTML tables; Inter font; resizable column headers |
| **Modes** | `edit` (default), `view`, or `readonly` |
| **Records** | Multiple records per control |

**Key difference from Type 1:** Type 1 has one input per field. Type 3 repeats each field **per column** (`columnId`), with **per-section column lists** (`sectionColumns`).

**Key difference from Type 2:** Type 2 defines fixed row/column cells in JSON. Type 3 defines **fields** and lets users **add/remove time columns** in the UI.

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF toolchain |
| **npm** | Bundled with Node.js | Dependencies |
| **Power Platform CLI** | Latest | Build and deploy |
| **Visual Studio / VS Code** | Optional | Development |
| **.NET Framework** | 4.6.2+ | MSBuild (Visual Studio) |

> **Image placeholder — Prerequisites check**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

### 3.1 Receive and extract

1. Obtain `LogSheetFormPCF_Type3.zip`.
2. Extract to your workspace.
3. Confirm root folder **`LogSheetFormPCF_Type3`**.

> **Image placeholder — ZIP file**  
> `[Insert screenshot of ZIP in File Explorer]`

> **Image placeholder — Extract dialog**  
> `[Insert screenshot of Extract All]`

### 3.2 Expected root layout

```
LogSheetFormPCF_Type3/
├── LogSheetFormPCF_Type3.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── eslint.config.mjs
├── LogSheetFormPCFType3/
└── examples/
```

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of LogSheetFormPCF_Type3 in Explorer]`

### 3.3 Open in IDE

Open `LogSheetFormPCF_Type3` in VS Code or `LogSheetFormPCF_Type3.pcfproj` in Visual Studio.

> **Image placeholder — VS Code Explorer**  
> `[Insert screenshot of project tree]`

---

## 4. NPM Package Installation

From project root:

```powershell
cd "C:\path\to\LogSheetFormPCF_Type3"
npm install
npm run build
```

| Package | Role |
|---------|------|
| `pcf-scripts` / `pcf-start` | Build and test harness |
| `typescript` | Compilation |
| `@types/powerapps-component-framework` | PCF API types |
| ESLint packages | Linting |

> **Image placeholder — Build success**  
> `[Insert screenshot of successful npm run build]`

---

## 5. Project Folder Structure

### 5.1 Root

| Path | Description |
|------|-------------|
| `LogSheetFormPCF_Type3.pcfproj` | MSBuild project |
| `examples/` | templates, sections, fieldmaps, values, master items |
| `package.json` | npm scripts (same pattern as Type 1/2) |

### 5.2 `LogSheetFormPCFType3/`

| Path | Description |
|------|-------------|
| `ControlManifest.Input.xml` | `templatesJson`, `sectionsJson`, `fieldMapsJson` |
| `index.ts` | `ALMLogSheetFormPCFType3V4` — structure, columns, records, outputs |
| `components/types.ts` | `Field`, `FieldMap`, `FieldValue` with **`columnId`** |
| `components/renderer.ts` | Table UI, `addColumn`, `removeColumn`, column rename |
| `components/utils.ts` | `fieldValueHasValue`, fonts, attachments |
| `generated/ManifestTypes.ts` | Auto-generated types |

> **Image placeholder — Source highlight**  
> `[Insert screenshot highlighting renderer.ts and types.ts]`

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Harness + watch |
| `npm run rebuild` | Clean build |
| `npm run lint` | ESLint |

> **Image placeholder — Hourly checklist UI**  
> `[Insert screenshot of Type 3 table with time columns]`

---

## 7. Control Manifest and Properties

### 7.1 Input properties

| Property | Type | Description |
|----------|------|-------------|
| `templatesJson` | Text | Template metadata (**required**) |
| `sectionsJson` | Text | Hierarchical sections (**required**) |
| `fieldMapsJson` | Text | Section–field maps **and** field definitions (**required**) |
| `displayMode` | Text | `"edit"`, `"view"`, or `"readonly"` |
| `valuesJson` | Text | Records with `columns`, `sectionColumns`, and per-column values |
| `masterItems` | Text | Attachment / lookup data |
| `showRequiredBorders` | TwoOptions | Highlight missing required cells |
| `isOnline` | TwoOptions | Online/offline attachment behavior |
| `fontSize` | Text | 6–72 px (default 10) |

All three JSON inputs (`templatesJson`, `sectionsJson`, `fieldMapsJson`) are required to load the form.

### 7.2 Output properties

| Property | Type | Description |
|----------|------|-------------|
| `outputData` | Text | Full JSON output including `columns` and `sectionColumns` |
| `recordCount` | Whole number | Record count |
| `isDirty` | TwoOptions | Dirty flag |
| `allRequiredFieldsFilled` | TwoOptions | Required validation |
| `requiredControlHeight` | Whole number | Layout height for host |

> **Image placeholder — Properties panel**  
> `[Insert screenshot of Type 3 PCF properties in maker portal]`

---

## 8. Code Architecture

### 8.1 High-level flow

```mermaid
flowchart TD
    A[updateView] --> B{structureChanged?}
    B -->|yes| C[loadTemplateStructure]
    C --> D[Parse templates + sections + fieldMaps]
    D --> E[Extract unique fields from fieldMaps]
    B --> F{valuesChanged?}
    F -->|yes| G[loadValuesFromJson]
    G --> H[Restore columns and sectionColumns]
    C --> I[renderForm - section tables]
    G --> I
    I --> J[User adds/removes/renames column]
    J --> K[addColumn / removeColumn in renderer]
    K --> L[getOutputs with columnId per value]
```

### 8.2 `index.ts`

**Class:** `ALMLogSheetFormPCFType3V4`

| Area | Details |
|------|---------|
| Structure load | Requires all three JSON inputs; builds `sections`, `fields`, `fieldMaps` |
| Field definitions | Parsed from `fieldMapsJson` entries (`fieldlabel`, `fieldtype`, `isrequired`, etc.) |
| Records | Multiple; each has `values[]`, `columns[]`, `sectionColumns` |
| Focus preservation | `focusedElementId` + `restoreFocus` on value-driven re-render |
| Outputs | PascalCase in internal maps; serialized with `columnId` on each value |

### 8.3 `components/types.ts`

| Type | Notable fields |
|------|----------------|
| `FieldValue` | `sectionId`, `fieldId`, `fieldLabel`, **`columnId`**, `value` |
| `FormRecord` | `columns?: string[]`, `sectionColumns?: Record<string, string[]>` |
| `FieldMap` | Links `sectionId` + `fieldId` + `sortOrder` |
| `FormStructure` | `sections`, `fields`, `fieldMaps` (flat section list, not nested tree in UI) |

### 8.4 `components/renderer.ts`

| Export | Purpose |
|--------|---------|
| `renderForm` | Section-grouped tables: field label column + dynamic time columns |
| `addColumn` | Adds a column to a section; initializes values for all fields in section |
| `removeColumn` | Removes column and associated values |
| `showError` | Missing/invalid JSON |

Column headers are editable `<input>` elements (rename column id). Min widths are enforced for section name, field label, and value columns.

### 8.5 `components/utils.ts`

`fieldValueHasValue`, `loadInterFont`, attachment helpers, text limits — aligned with other form types.

> **Image placeholder — Add column**  
> `[Insert screenshot showing Add Column button and new time slot column]`

---

## 9. Data Flow and JSON Inputs

### 9.1 Template JSON

```json
{
  "templateid": "template-001",
  "templatename": "Hourly & 4-Hour Checklist",
  "description": "Production checks"
}
```

### 9.2 Sections JSON

Hierarchical sections (parent groups like "Hourly", "Every 4 Hours"):

```json
{
  "sectionid": "section-product-details-hourly",
  "sectionname": "Product Details",
  "templateid": "template-001",
  "parentsectionid": "section-hourly",
  "sortorder": 1
}
```

### 9.3 Field maps JSON

Each entry maps a field to a section **and** carries field metadata:

```json
{
  "sectionfieldmapid": "map-001",
  "sectionid": "section-product-details-hourly",
  "fieldid": "field-product-name",
  "sortorder": 1,
  "fieldlabel": "Product Name",
  "fieldtype": "attachment",
  "placeholders": "Text",
  "isrequired": false
}
```

Unique `fieldid` values are deduplicated into the `fields` array at load time.

### 9.4 Values JSON

Record shape:

```json
{
  "entryid": "entry-001",
  "templatename": "Hourly & 4-Hour Checklist",
  "columns": ["09:00 AM", "09:10 AM", "04:26 PM"],
  "sectioncolumns": {
    "section-product-details-hourly": ["09:00 AM", "09:10 AM"],
    "section-packing-details-hourly": ["04:26 PM"]
  },
  "values": [
    {
      "sectionid": "section-product-details-hourly",
      "sectionname": "Product Details",
      "fieldid": "field-product-temperature",
      "fieldlabel": "Product Temperature",
      "fieldtype": "number",
      "columnid": "09:00 AM",
      "value": 4
    }
  ]
}
```

### 9.5 Output JSON

`outputData` preserves `columns`, `sectionColumns`, and each value’s `columnId` for round-tripping to Dataverse or Canvas variables.

> **Image placeholder — Filled hourly grid**  
> `[Insert screenshot with multiple time columns and field rows]`

---

## 10. Dynamic Columns Model

| Concept | Description |
|---------|-------------|
| **Global `columns`** | Optional list of all column ids on the record |
| **`sectionColumns`** | Per-section list of column ids (preferred for section-scoped tables) |
| **`columnId`** | On each `FieldValue` — which time slot the value belongs to |
| **Add column** | UI adds a new column name to section; creates empty values for every field in that section |
| **Rename column** | Header input renames id; updates all matching values and `sectionColumns` |
| **Remove column** | Deletes column and values for that section |

Sections are rendered in parent-child order; each leaf section with field maps gets its own table block.

---

## 11. Supported Field Types

From `renderer.ts` switch on `fieldType`:

| fieldtype | Aliases | Notes |
|-----------|---------|-------|
| `text` | — | Single-line |
| `multilinetext` | `textarea` | Multi-line |
| `number` | — | Numeric |
| `continuous` | — | Numeric |
| `date` | — | Date picker |
| `time` | — | Time input |
| `yesno` | — | Yes/No |
| `dropdown` | `choice` | Options string |
| `checkbox` | — | Checkbox |
| `attachment` | `file` | Per-column attachment; uses `masterItems` |

---

## 12. Example JSON Files

Under `examples/`:

| File | Property |
|------|----------|
| `example_templates.json` | `templatesJson` |
| `example_sections.json` | `sectionsJson` |
| `example_fieldmaps.json` | `fieldMapsJson` |
| `example_values.json` | `valuesJson` (columns + sectionColumns) |
| `example_master_items.json` | `masterItems` |

---

## 13. Local Testing (Test Harness)

1. `npm install` && `npm run start`
2. Provide all three structure JSON inputs.
3. Optionally load `example_values.json` into `valuesJson`.
4. In edit mode, use **Add Column** on a section table and enter values per time slot.

> **Image placeholder — Harness**  
> `[Insert screenshot of harness with three JSON inputs filled]`

---

## 14. Deploying to Power Apps

1. Build and import the control solution.
2. Pass JSON from your template service / Dataverse.
3. On submit, parse `outputData` and store:
   - `columns` / `sectionColumns` for layout restoration
   - `values` array keyed by `fieldid` + `columnid`
4. Use `allRequiredFieldsFilled` before allowing save.

> **Image placeholder — Production app**  
> `[Insert screenshot of Type 3 in live Canvas app]`

---

## 15. Comparison with Other Form Types

| Feature | Type 1 | Type 2 | **Type 3** | Type 4 |
|---------|--------|--------|------------|--------|
| Layout | Vertical form | Row×column matrix | **Time-column grid** | Paged form |
| Column definition | N/A | Fixed in `cellsJson` | **Dynamic in UI** | N/A |
| Value key | section + field label | cell + rowCellId | **field + columnId** | section + field label |
| Schema | fieldmaps | cells | fieldMaps (combined) | fieldmaps + pages |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Type 3 technical documentation |

**Suggested image folder:** `LogSheetFormPCF_Type3/docs/images/`
