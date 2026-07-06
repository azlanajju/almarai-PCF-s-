# PCF Template Creation Type 2 — Technical Documentation

**Control name:** `ALMTemplateCreationPCFType2V3`  
**Namespace:** `alm`  
**Project folder:** `TemplateCreationPCF_Type2`  
**Pairs with form:** `LogSheetFormPCF_Type2` → `ALMLogSheetFormPCFType2V4`

Template Creation Type 2 is the **design-time** tool for **row × column matrix** log sheets. You define sections, **row** cells (checklist items), and **column** cells (input types), plus optional header/footer schemas.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Prerequisites](#2-prerequisites)
3. [Extracting the Project from ZIP](#3-extracting-the-project-from-zip)
4. [NPM Package Installation](#4-npm-package-installation)
5. [Project Folder Structure](#5-project-folder-structure)
6. [Build and Development Commands](#6-build-and-development-commands)
7. [Control Manifest — Inputs and Outputs](#7-control-manifest--inputs-and-outputs)
8. [UI Tabs and Workflow](#8-ui-tabs-and-workflow)
9. [Code Architecture](#9-code-architecture)
10. [JSON Data Structures](#10-json-data-structures)
11. [Row and Column Cells](#11-row-and-column-cells)
12. [Supported Cell Field Types](#12-supported-cell-field-types)
13. [Example JSON Files](#13-example-json-files)
14. [Local Testing (Test Harness)](#14-local-testing-test-harness)
15. [Deploying to Power Apps](#15-deploying-to-power-apps)
16. [Pairing with Log Sheet Form Type 2](#16-pairing-with-log-sheet-form-type-2)
17. [Comparison with Other Template Creation Types](#17-comparison-with-other-template-creation-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Build matrix templates: rows = questions, columns = response fields |
| **Modes** | Create (empty inputs) or Edit (JSON pre-load) |
| **Key input** | `cellsJson` (not fieldmaps) |
| **Master input** | `masterInput` (comma-separated categories) |
| **Outputs** | `templatesOutput`, `sectionsOutput`, **`cellsOutput`**, header/footer, `masterItemsOutput` |

See also: `README_EXAMPLES.md` in this folder for JSON format notes.

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF toolchain |
| **npm** | Bundled with Node.js | Dependencies |
| **Power Platform CLI** | Latest | Build and deploy |
| **Visual Studio / VS Code** | Optional | Development |
| **.NET Framework** | 4.6.2+ | MSBuild (`.pcfproj`) |

---

## 3. Extracting the Project from ZIP

1. Obtain `TemplateCreationPCF_Type2.zip`.
2. Extract to your workspace.
3. Confirm root folder **`TemplateCreationPCF_Type2`**.

### Expected layout

```
TemplateCreationPCF_Type2/
├── TemplateCreationPCF_Type2.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── README_EXAMPLES.md
├── TemplateCreationPCFType2/
│   ├── ControlManifest.Input.xml
│   ├── index.ts
│   └── components/
│       ├── types.ts
│       ├── renderer.ts
│       └── utils.ts
└── examples/
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type2"
npm install
npm run build
```

| Package | Role |
|---------|------|
| `pcf-scripts` / `pcf-start` | Build and test harness |
| `typescript` | Compilation |
| `@types/powerapps-component-framework` | PCF typings |

---

## 5. Project Folder Structure

| Path | Description |
|------|-------------|
| `index.ts` | `ALMTemplateCreationPCFType2V3` — template, sections, cells, outputs |
| `components/types.ts` | `Cell` with `celltype: "row" \| "column"` |
| `components/renderer.ts` | Four-tab UI including **Cells (Rows & Columns)** |
| `components/utils.ts` | GUID, `buildMasterItemsOutputCsv`, `getParameterString` |

Default template includes `templatetype: "Type2"`, `revisionnumber`, `headercontent`, `footercontent`.

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Production build → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 7. Control Manifest — Inputs and Outputs

### 7.1 Inputs

| Property | Description |
|----------|-------------|
| `templatesJson` | Template metadata (edit mode) |
| `sectionsJson` | Sections array |
| **`cellsJson`** | Row and column cell definitions |
| **`masterInput`** | Comma-separated master categories (note: not `masterItemsJson`) |
| `fontSize` | Whole number, px |
| `headerFieldsJson` | Header schema |
| `footerFieldsJson` | Footer schema |

### 7.2 Outputs

| Property | Description |
|----------|-------------|
| `templatesOutput` | Template JSON array |
| `sectionsOutput` | Sections JSON array |
| **`cellsOutput`** | All cells (rows + columns) |
| `headerFieldsOutput` | Header fields object |
| `footerFieldsOutput` | Footer fields object |
| `masterItemsOutput` | CSV of master categories from master-type cells + header/footer |

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | Name, revision, type, instructions, header/footer content text |
| **Sections** | Section list with parent/child |
| **Cells (Rows & Columns)** | Define row labels and column field types per section |
| **Header and Footer** | Header/footer field builder |

**Create mode:** All inputs empty → blank template; user builds matrix structure in UI.  
**Edit mode:** Paste JSON into inputs → form pre-populates; all fields remain editable.

---

## 9. Code Architecture

```mermaid
flowchart LR
    index[index.ts] --> renderer[renderer.ts]
    renderer --> DOM[Table builder UI]
    index --> outputs[getOutputs cellsOutput]
```

| File | Role |
|------|------|
| `index.ts` | Loads JSON, maintains `cells[]`, calls `renderer.render`, builds outputs |
| `renderer.ts` | Segmented tabs; separate flows for sections vs cells |
| `utils.ts` | Master CSV includes `cellfieldtype === "master"` and header/footer Master types |

---

## 10. JSON Data Structures

### 10.1 Template

Required: `lstemplateid`, `lstemplatename`, `revisionnumber`, `templatetype`  
Optional: `instructions`, `headercontent`, `footercontent`

### 10.2 Section

```json
{
  "sectionid": "section-001",
  "sectionname": "Personal Hygiene",
  "templateid": "template-001",
  "parentsectionid": null,
  "sortorder": 1
}
```

### 10.3 Cell (row)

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

Row cells **must** include `cellfieldtype` (validated at form runtime).

### 10.4 Cell (column)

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

---

## 11. Row and Column Cells

| celltype | Role |
|----------|------|
| `row` | Checklist question / label (left column in form) |
| `column` | Input definition for each grid column |

The form PCF creates values for each **row × column** pair; column values reference `rowcellid` when multiple rows exist.

**Weekly checklist pattern:** Use column cells named by day (Sun–Sat) and row cells as maintenance items — see `LogSheetFormPCF_Type2/examples/example_weekly_checklist_*.json`.

---

## 12. Supported Cell Field Types

`text`, `textinput`, `multilinetext`, `textarea`, `number`, `continuous`, `date`, `time`, `yesno`, `choice`, `dropdown`, `checkbox`, `attachment`, `file`, `master`

Dropdown/choice: comma-separated `options` (e.g. `"Pass,Fail,Pending Review"`).

---

## 13. Example JSON Files

| File | Property |
|------|----------|
| `examples/example_template.json` | `templatesJson` |
| `examples/example_sections.json` | `sectionsJson` |
| `examples/example_cells.json` | `cellsJson` |
| `README_EXAMPLES.md` | Full usage guide |

---

## 14. Local Testing (Test Harness)

1. `npm install` && `npm run start`
2. **Create mode:** leave all inputs blank; build template in the UI.
3. **Edit mode:** paste `examples/example_template.json`, `example_sections.json`, and `example_cells.json` into the harness property fields.
4. Confirm `cellsOutput` and `masterItemsOutput` update as you add row/column cells.

---

## 15. Deploying to Power Apps

1. `npm run build` → import the solution component.
2. Place on an admin / template management screen.
3. On save, read `templatesOutput`, `sectionsOutput`, `cellsOutput`, `headerFieldsOutput`, `footerFieldsOutput`, and `masterItemsOutput`.
4. Persist to Dataverse or your API; pass the same JSON to the Type 2 form PCF when users fill logs.

---

## 16. Pairing with Log Sheet Form Type 2

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `sectionsOutput` | `sectionsJson` |
| `cellsOutput` | `cellsJson` |
| `masterItemsOutput` | `masterItems` (as JSON in app) |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

See also: `LogSheetFormPCF_Type2/PCF_FORM_TYPE2_TECHNICAL_DOCUMENTATION.md`

---

## 17. Comparison with Other Template Creation Types

| Feature | Type 1 | **Type 2** | Type 3 | Type 4 |
|---------|--------|------------|--------|--------|
| Form layout | Vertical fields | **Row × column matrix** | Time-column grid | Multi-page wizard |
| Field schema | `fieldmapsJson` | **`cellsJson`** (row/column) | `fieldMapsJson` (embedded) | `fieldMapsJson` + `pagesJson` |
| Master input | `masterItemsJson` | **`masterInput`** | `masterItemsJson` | `masterItemsJson` |
| Unique output | — | **`cellsOutput`** | `fieldMapsOutput` | `pagesOutput`, `valuesOutput` |
| Tabs | 3 (combined sections/fields) | **4** (separate Cells tab) | 4 | 4 (Pages tab) |

**Related documentation:**

| Type | Document |
|------|----------|
| Template Creation Type 1 | `TemplateCreationPCF_Type1/PCF_TEMPLATE_CREATION_TYPE1_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 3 | `TemplateCreationPCF_Type3/PCF_TEMPLATE_CREATION_TYPE3_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 4 | `TemplateCreationPCF_Type4/PCF_TEMPLATE_CREATION_TYPE4_TECHNICAL_DOCUMENTATION.md` |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Template Creation Type 2 documentation |
