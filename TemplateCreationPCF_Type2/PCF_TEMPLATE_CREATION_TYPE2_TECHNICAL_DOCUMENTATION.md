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
14. [Local Testing and Deployment](#14-local-testing-and-deployment)
15. [Pairing with Log Sheet Form Type 2](#15-pairing-with-log-sheet-form-type-2)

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

| Tool | Purpose |
|------|---------|
| Node.js LTS | npm / PCF |
| Power Platform CLI | Deploy |
| VS Code / Visual Studio | Edit and build |

> **Image placeholder — Prerequisites**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

1. Extract `TemplateCreationPCF_Type2.zip`.
2. Confirm root: **`TemplateCreationPCF_Type2`**.

```
TemplateCreationPCF_Type2/
├── TemplateCreationPCF_Type2.pcfproj
├── package.json
├── README_EXAMPLES.md
├── TemplateCreationPCFType2/
│   ├── ControlManifest.Input.xml
│   ├── index.ts
│   └── components/
└── examples/
```

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of project tree]`

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type2"
npm install
npm run build
```

> **Image placeholder — Build**  
> `[Insert screenshot of successful build]`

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
| `npm run build` | Production build |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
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

> **Image placeholder — Properties**  
> `[Insert screenshot of control properties in maker portal]`

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | Name, revision, type, instructions, header/footer content text |
| **Sections** | Section list with parent/child |
| **Cells (Rows & Columns)** | Define row labels and column field types per section |
| **Header and Footer** | Header/footer field builder |

> **Image placeholder — Cells tab**  
> `[Insert screenshot of row and column cell lists in UI]`

---

## 9. Code Architecture

```mermaid
flowchart LR
    index[index.ts] --> renderer[renderer.ts]
    renderer --> DOM[Table builder UI]
    index --> outputs[getOutputs cellsOutput]
```

- **index.ts:** Loads JSON, maintains `cells[]`, calls `renderer.render`.
- **renderer.ts:** Segmented tabs; separate flows for sections vs cells.
- **utils.ts:** Master CSV includes `cellfieldtype === "master"` and header/footer Master types.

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

**Weekly checklist pattern:** Use column cells named by day (Sun–Sat) and row cells as maintenance items — see `LogSheetFormPCF_Type2` weekly examples.

> **Image placeholder — Matrix preview**  
> `[Insert screenshot of resulting form grid from designed template]`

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

## 14. Local Testing and Deployment

**Harness:** `npm run start` — load three JSON inputs for edit mode.

**Deploy:** Build → solution import → bind outputs on Save to Dataverse/API.

> **Image placeholder — Harness**  
> `[Insert screenshot with templates, sections, cells JSON filled]`

> **Image placeholder — Deployed admin app**  
> `[Insert screenshot of template builder screen]`

---

## 15. Pairing with Log Sheet Form Type 2

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `sectionsOutput` | `sectionsJson` |
| `cellsOutput` | `cellsJson` |
| `masterItemsOutput` | `masterItems` (as JSON in app) |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

See: `LogSheetFormPCF_Type2/PCF_FORM_TYPE2_TECHNICAL_DOCUMENTATION.md`

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Template Creation Type 2 documentation |

**Suggested images:** `TemplateCreationPCF_Type2/docs/images/`
