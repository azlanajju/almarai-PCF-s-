# PCF Template Creation Type 4 — Technical Documentation

**Control name:** `ALMTemplateCreationPCFType4V3`  
**Namespace:** `alm.Controls`  
**Project folder:** `TemplateCreationPCF_Type4`  
**Pairs with form:** `LogSheetFormPCF_Type4` → `ALMLogSheetFormPCFType4V4`

Template Creation Type 4 designs **multi-page** survey-style templates: pages, hierarchical sections (assigned to pages), field maps, header/footer, and an auto-generated **`valuesOutput`** skeleton for the form PCF.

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
11. [Pages, Sections, and Fields](#11-pages-sections-and-fields)
12. [valuesOutput Generation](#12-valuesoutput-generation)
13. [Supported Field Types](#13-supported-field-types)
14. [Example JSON Files](#14-example-json-files)
15. [Local Testing (Test Harness)](#15-local-testing-test-harness)
16. [Deploying to Power Apps](#16-deploying-to-power-apps)
17. [Pairing with Log Sheet Form Type 4](#17-pairing-with-log-sheet-form-type-4)
18. [Comparison with Other Template Creation Types](#18-comparison-with-other-template-creation-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Build paged templates (employee survey, onboarding, multi-step logs) |
| **Modes** | Create / Edit |
| **Tabs** | Template Details, **Pages**, Sections & Fields, Header and Footer |
| **Unique output** | **`valuesOutput`** — empty value scaffold for form PCF |
| **Unique input** | Optional `valuesJson` for edit (structure preview) |
| **UI code** | Primary logic in `index.ts` (large file); `components/types.ts` + `utils.ts` |

Type 4 field maps use a narrower type set including **`selections`** (multi-option UI on the form).

**Key difference from Type 1:** Type 4 adds a **pages** layer and generates a **values scaffold** automatically.

**Key difference from Type 3:** Type 3 targets time-column grids; Type 4 targets **multi-page wizards** with one field value per row (no dynamic columns).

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

1. Obtain `TemplateCreationPCF_Type4.zip`.
2. Extract to your workspace.
3. Confirm root folder **`TemplateCreationPCF_Type4`**.

### Expected layout

```
TemplateCreationPCF_Type4/
├── TemplateCreationPCF_Type4.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── TemplateCreationPCFType4/
│   ├── ControlManifest.Input.xml
│   ├── index.ts              # Control + main UI (~4k+ lines)
│   └── components/
│       ├── types.ts
│       ├── renderer.ts       # Modular render helpers
│       └── utils.ts
└── examples/
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type4"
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
| `index.ts` | `ALMTemplateCreationPCFType4V3` — pages, sections, fieldmaps, `generateValuesJson()`, render |
| `components/types.ts` | `Page`, `Section`, `FieldMap`, `RenderContext` |
| `components/utils.ts` | Master CSV, text limits, helpers |
| `components/renderer.ts` | Supplemental render/export utilities |

Primary brand color in UI: `#002581`.

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build to `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 7. Control Manifest — Inputs and Outputs

### 7.1 Inputs

| Property | Description |
|----------|-------------|
| `templatesJson` | Template metadata |
| **`pagesJson`** | Ordered pages |
| `sectionsJson` | Sections (`pageid`, `parentsectionid`) |
| `fieldMapsJson` | Fields per section |
| **`valuesJson`** | Optional existing values scaffold (edit) |
| `masterItemsJson` | Comma-separated master categories |
| `fontSize` | Whole number (px) |
| `headerFieldsJson` | Header schema |
| `footerFieldsJson` | Footer schema |

### 7.2 Outputs

| Property | Description |
|----------|-------------|
| `templatesOutput` | Template array JSON |
| **`pagesOutput`** | Pages array JSON |
| `sectionsOutput` | Sections array JSON |
| `fieldMapsOutput` | Field maps array JSON |
| **`valuesOutput`** | Single record with `values[]` placeholders (`null` values) |
| `headerFieldsOutput` | Header object |
| `footerFieldsOutput` | Footer object |
| `masterItemsOutput` | Master categories CSV |

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | `templateid`, `templatename`, instructions/description |
| **Pages** | Add/reorder pages (`pagename`, `sortorder`) |
| **Sections & Fields** | Sections per page; nested sections; field maps |
| **Header and Footer** | Header/footer field definitions |

Section editor assigns each section to a **page** via `pageid`. Expanded section state tracked in `expandedSections` Set.

**Create mode:** All inputs empty → blank template; user builds pages, sections, and fields in UI.  
**Edit mode:** Paste JSON into inputs → form pre-populates; all fields remain editable.

---

## 9. Code Architecture

```mermaid
flowchart TD
    A[loadDataFromInputs] --> B[template pages sections fieldmaps]
    B --> C[render - tabbed UI]
    C --> D[getOutputs]
    D --> E[fieldMapsOutput]
    D --> F[valuesOutput via generateValuesJson]
```

| Method | Role |
|--------|------|
| `loadDataFromInputs` | Parse all JSON inputs; edit mode hydration |
| `render` | Build segmented tabs and tab content |
| `generateValuesJson` | Build empty `values` array for form PCF |
| `getOutputs` | Stringify all tables + values scaffold |
| `buildMasterItemsOutputCsv` | From fieldmaps + header/footer Master types |

---

## 10. JSON Data Structures

### 10.1 Template

```json
{
  "templateid": "template-001",
  "templatename": "Employee Survey",
  "instructions": "Complete all pages"
}
```

### 10.2 Page

```json
{
  "pageid": "page-001",
  "pagename": "Page 1: Personal Information",
  "templateid": "template-001",
  "sortorder": 1
}
```

### 10.3 Section

```json
{
  "sectionid": "section-001",
  "sectionname": "Personal Information",
  "templateid": "template-001",
  "pageid": "page-001",
  "parentsectionid": null,
  "sortorder": 1
}
```

### 10.4 Field map

```json
{
  "fieldid": "field-001",
  "sectionid": "section-001",
  "fieldlabel": "Full Name",
  "fieldtype": "text",
  "hinttexts": "Enter your full name",
  "isrequired": true,
  "sortorder": 1
}
```

---

## 11. Pages, Sections, and Fields

| Layer | Description |
|-------|-------------|
| **Page** | Top-level wizard step (dropdown on form PCF) |
| **Section** | Group on a page; may nest under `parentsectionid` |
| **Field map** | Input on form; tied to `sectionid` |

Deleting a page should remove or reassign dependent sections in the UI before save.

Hierarchy: **Template → Pages → Sections → Field maps**

---

## 12. valuesOutput Generation

`generateValuesJson()` builds a **single record** object:

```json
{
  "entryid": "",
  "templatename": "Employee Survey",
  "submittedat": "",
  "submittedby": "",
  "remarks": "",
  "values": [
    { "sectionname": "Personal Information", "fieldlabel": "Full Name", "value": null },
    { "sectionname": "Personal Information", "fieldlabel": "Full Name - Note", "value": null },
    { "sectionname": "Personal Information", "fieldlabel": "Full Name - Attachment", "value": null }
  ]
}
```

For each field map, the generator adds:

1. Main field row  
2. `{fieldlabel} - Note`  
3. `{fieldlabel} - Attachment`  

Use this scaffold as a starting point for `valuesJson` on the form PCF or for documentation of expected value keys.

---

## 13. Supported Field Types

Template / field map `fieldtype` (Type 4 subset):

`text`, `number`, `dropdown`, **`selections`**, `checkbox`, `date`, `time`

- **`selections`:** Multi-option field; `options` comma-separated.  
- **`dropdown`:** Single select from `options`.  
- **`checkbox`:** Boolean-style input.

Form PCF Type 4 implements the same types for end users.

---

## 14. Example JSON Files

| File | Property |
|------|----------|
| `examples/example_templates.json` | `templatesJson` |
| `examples/example_pages.json` | `pagesJson` |
| `examples/example_sections.json` | `sectionsJson` |
| `examples/example_fieldMaps.json` | `fieldMapsJson` (includes `selections`) |

---

## 15. Local Testing (Test Harness)

1. `npm install` && `npm run start`
2. **Create mode:** empty inputs → add pages, sections, fields in UI.
3. **Edit mode:** load all example JSON files including optional `valuesJson`.
4. Confirm `pagesOutput` and `valuesOutput` update in the harness output panel.

---

## 16. Deploying to Power Apps

1. `npm run build` → import solution component.
2. Place on an admin / template management screen.
3. On save, read all output properties including `pagesOutput` and `valuesOutput`.
4. Persist to Dataverse custom tables or your API; pass structure JSON to the Type 4 form PCF when users fill logs.

---

## 17. Pairing with Log Sheet Form Type 4

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `pagesOutput` | `pagesJson` |
| `sectionsOutput` | `sectionsJson` |
| `fieldMapsOutput` | `fieldMapsJson` |
| `valuesOutput` | Initial / default `valuesJson` (optional) |
| `masterItemsOutput` | `masterItems` |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

See also: `LogSheetFormPCF_Type4/PCF_FORM_TYPE4_TECHNICAL_DOCUMENTATION.md`

---

## 18. Comparison with Other Template Creation Types

| Feature | Type 1 | Type 2 | Type 3 | **Type 4** |
|---------|--------|--------|--------|------------|
| Form layout | Vertical fields | Row × column matrix | Time-column grid | **Multi-page wizard** |
| Field schema | `fieldmapsJson` | `cellsJson` | `fieldMapsJson` (embedded) | **`fieldMapsJson` + `pagesJson`** |
| Pages layer | No | No | No | **Yes (`pagesJson`)** |
| Values scaffold | No | No | No | **`valuesOutput`** |
| Field types | Full set | Cell field types | Full set | **Subset (+ selections)** |
| Tabs | 3 | 4 | 4 | **4 (Pages tab)** |

**Related documentation:**

| Type | Document |
|------|----------|
| Template Creation Type 1 | `TemplateCreationPCF_Type1/PCF_TEMPLATE_CREATION_TYPE1_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 2 | `TemplateCreationPCF_Type2/PCF_TEMPLATE_CREATION_TYPE2_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 3 | `TemplateCreationPCF_Type3/PCF_TEMPLATE_CREATION_TYPE3_TECHNICAL_DOCUMENTATION.md` |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Template Creation Type 4 documentation |
