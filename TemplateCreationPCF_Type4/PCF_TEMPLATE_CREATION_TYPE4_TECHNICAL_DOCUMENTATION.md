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
15. [Local Testing and Deployment](#15-local-testing-and-deployment)
16. [Pairing with Log Sheet Form Type 4](#16-pairing-with-log-sheet-form-type-4)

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

---

## 2. Prerequisites

Node.js LTS, npm, Power Platform CLI, .NET 4.6.2+ for Visual Studio builds.

> **Image placeholder — Prerequisites**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

1. Extract `TemplateCreationPCF_Type4.zip`.
2. Root: **`TemplateCreationPCF_Type4`**.

```
TemplateCreationPCF_Type4/
├── TemplateCreationPCF_Type4.pcfproj
├── package.json
├── TemplateCreationPCFType4/
│   ├── ControlManifest.Input.xml
│   ├── index.ts              # Control + main UI (~4k+ lines)
│   └── components/
│       ├── types.ts
│       ├── renderer.ts       # Modular render helpers
│       └── utils.ts
└── examples/
```

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of project tree]`

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type4"
npm install
npm run build
```

> **Image placeholder — Build**  
> `[Insert screenshot of successful build]`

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
| `npm run build` | Build to `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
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

> **Image placeholder — Outputs in harness**  
> `[Insert screenshot showing pagesOutput and valuesOutput]`

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | `templateid`, `templatename`, instructions/description |
| **Pages** | Add/reorder pages (`pagename`, `sortorder`) |
| **Sections & Fields** | Sections per page; nested sections; field maps |
| **Header and Footer** | Header/footer field definitions |

Section editor assigns each section to a **page** via `pageid`. Expanded section state tracked in `expandedSections` Set.

> **Image placeholder — Pages tab**  
> `[Insert screenshot of page list with add/edit]`

> **Image placeholder — Sections on Page 1**  
> `[Insert screenshot of sections linked to page-001]`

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

> **Image placeholder — Page / section / field hierarchy**  
> `[Insert diagram: Template → Pages → Sections → Fields]`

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

> **Image placeholder — valuesOutput in harness**  
> `[Insert screenshot of valuesOutput JSON preview]`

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

## 15. Local Testing and Deployment

1. `npm run start`
2. **Create:** empty inputs → add pages, sections, fields in UI.
3. **Edit:** load all example JSON files including optional `valuesJson`.
4. Confirm `pagesOutput` and `valuesOutput` on save.
5. Deploy; wire save flow to Dataverse custom tables or API.

> **Image placeholder — Admin builder**  
> `[Insert screenshot of Template Creation Type 4 in Canvas app]`

---

## 16. Pairing with Log Sheet Form Type 4

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `pagesOutput` | `pagesJson` |
| `sectionsOutput` | `sectionsJson` |
| `fieldMapsOutput` | `fieldMapsJson` |
| `valuesOutput` | Initial / default `valuesJson` (optional) |
| `masterItemsOutput` | `masterItems` |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

See: `LogSheetFormPCF_Type4/PCF_FORM_TYPE4_TECHNICAL_DOCUMENTATION.md`

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Template Creation Type 4 documentation |

**Suggested images:** `TemplateCreationPCF_Type4/docs/images/`
