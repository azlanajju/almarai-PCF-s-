# PCF Template Creation Type 1 — Technical Documentation

**Control name:** `ALMTemplateCreationPCFType1V3`  
**Namespace:** `alm`  
**Project folder:** `TemplateCreationPCF_Type1`  
**Pairs with form:** `LogSheetFormPCF_Type1` → `ALMLogSheetFormPCFType1V4`

This document describes how to set up, build, and use the **Template Creation PCF Type 1** control. It is the **design-time** companion to the Type 1 log sheet form: administrators define templates, hierarchical sections, field maps, and header/footer field schemas. Outputs are JSON strings consumed by the form PCF and your save pipeline.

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
11. [Supported Field Types](#11-supported-field-types)
12. [Example JSON Files](#12-example-json-files)
13. [Local Testing (Test Harness)](#13-local-testing-test-harness)
14. [Deploying to Power Apps](#14-deploying-to-power-apps)
15. [Pairing with Log Sheet Form Type 1](#15-pairing-with-log-sheet-form-type-1)
16. [Comparison with Other Template Creation Types](#16-comparison-with-other-template-creation-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Create or edit Type 1 form templates (sections + fields + header/footer) |
| **Modes** | **Create** — leave inputs empty; **Edit** — pass existing JSON inputs |
| **Framework** | PCF (TypeScript) |
| **UI** | Tabbed builder: Template Details → Sections & Fields → Header and Footer |
| **Outputs** | Six output properties (templates, sections, fieldmaps, header, footer, master CSV) |

Type 1 template creation uses **field maps** (one row per field per section), matching `fieldmapsJson` on the form control.

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF toolchain |
| **npm** | Bundled | Dependencies |
| **Power Platform CLI** | Latest | Build and deploy |
| **Visual Studio / VS Code** | Optional | Development |
| **.NET Framework** | 4.6.2+ | MSBuild (`.pcfproj`) |

---

## 3. Extracting the Project from ZIP

### 3.1 Steps

1. Obtain `TemplateCreationPCF_Type1.zip`.
2. Extract to your workspace.
3. Confirm root folder **`TemplateCreationPCF_Type1`**.

### 3.2 Expected layout

```
TemplateCreationPCF_Type1/
├── TemplateCreationPCF_Type1.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── eslint.config.mjs
├── example_templates.json          # Root-level samples (legacy paths)
├── example_sections.json
├── example_masterItems.txt
├── TemplateCreationPCFType1/
│   ├── ControlManifest.Input.xml
│   ├── index.ts
│   ├── components/
│   │   ├── types.ts
│   │   ├── renderer.ts
│   │   └── utils.ts
│   └── assets/                     # Inter font, icons
└── examples/                       # Recommended samples for harness
```

### 3.3 Open in IDE

Open `TemplateCreationPCF_Type1` in VS Code or `TemplateCreationPCF_Type1.pcfproj` in Visual Studio.

---

## 4. NPM Package Installation

From project root:

```powershell
cd "C:\path\to\TemplateCreationPCF_Type1"
npm install
npm run build
```

| Package | Role |
|---------|------|
| `pcf-scripts` / `pcf-start` | Build and test harness |
| `typescript` | Compilation |
| `@types/powerapps-component-framework` | PCF typings |
| ESLint packages | Linting |

---

## 5. Project Folder Structure

| Path | Description |
|------|-------------|
| `TemplateCreationPCFType1/index.ts` | Control class, state, `loadDataFromInputs`, `getOutputs` |
| `components/types.ts` | `Template`, `Section`, `FieldMap`, `HeaderFooterFields`, `ActiveTab` |
| `components/renderer.ts` | Tab UI, section tree, field map modals, header/footer editor |
| `components/utils.ts` | `generateGuid`, `loadInterFont`, `buildMasterItemsOutputCsv` |
| `examples/` | Copy-paste JSON for harness and edit mode |

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Harness + watch |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 7. Control Manifest — Inputs and Outputs

### 7.1 Input properties

| Property | Type | Description |
|----------|------|-------------|
| `templatesJson` | Text | Existing template (edit mode) |
| `sectionsJson` | Text | Section definitions |
| `fieldmapsJson` | Text | Field maps (fields per section) |
| `masterItemsJson` | Text | Comma-separated master categories (e.g. `person,departments,locations`) |
| `fontSize` | Whole number | UI font size in px (default 10) |
| `headerFieldsJson` | Text | Header field schema |
| `footerFieldsJson` | Text | Footer field schema |

### 7.2 Output properties

| Property | Description |
|----------|-------------|
| `templatesOutput` | JSON array with one template object |
| `sectionsOutput` | JSON array of sections |
| `fieldmapsOutput` | JSON array of field maps |
| `headerFieldsOutput` | JSON object of header fields |
| `footerFieldsOutput` | JSON object of footer fields |
| `masterItemsOutput` | Comma-separated categories used by **master** fields (auto-derived) |

Outputs update in real time as the user edits (`notifyOutputChanged`).

---

## 8. UI Tabs and Workflow

| Tab | ID | Purpose |
|-----|-----|---------|
| **Template Details** | `template` | Template name, instructions |
| **Sections & Fields** | `sectionsAndFields` | Add/edit sections (tree), assign fields per section |
| **Header and Footer** | `headerAndFooter` | Configure header/footer field definitions for Form Header/Footer PCFs |

**Create mode:** All inputs empty → blank template; user builds structure in UI.  
**Edit mode:** Paste JSON into inputs → form pre-populates; all fields remain editable.

---

## 9. Code Architecture

```mermaid
flowchart TD
    A[init / updateView] --> B[loadDataFromInputs]
    B --> C[renderer.render with RenderContext]
    C --> D[User edits template / sections / fields]
    D --> E[updateOutput → notifyOutputChanged]
    E --> F[getOutputs → *Output JSON strings]
```

| File | Role |
|------|------|
| `index.ts` | `ALMTemplateCreationPCFType1V3` — state, input sync, outputs |
| `renderer.ts` | DOM: tabs, modals, section expand/collapse, field type picker |
| `utils.ts` | GUID, master CSV builder from fieldmaps + header/footer |

`RenderContext` passes callbacks (`setSections`, `setFieldmaps`, `setActiveTab`, etc.) so the renderer stays stateless.

---

## 10. JSON Data Structures

### 10.1 Template (`templatesOutput`)

```json
{
  "lstemplateid": "template-001",
  "lstemplatename": "Daily Production Log",
  "instructions": "Fill out all required fields daily."
}
```

### 10.2 Section

```json
{
  "sectionid": "section-001",
  "sectionname": "Production Details",
  "templateid": "template-001",
  "parentsectionid": null,
  "sortorder": 1
}
```

### 10.3 Field map

```json
{
  "fieldid": "field-001",
  "sectionid": "section-001",
  "fieldlabel": "Production Date",
  "fieldtype": "date",
  "options": null,
  "hinttexts": "Select the production date",
  "unit": null,
  "minvalue": null,
  "maxvalue": null,
  "isrequired": true,
  "sortorder": 1
}
```

### 10.4 Header / footer field

```json
{
  "productionDate": {
    "type": "Date",
    "data": null
  },
  "shift": {
    "type": "Dropdown",
    "data": ["Morning", "Afternoon", "Night"]
  }
}
```

Header/footer `type` values: `Text`, `Dropdown`, `Date`, `Boolean`, `Master`, `Number`, `Time`.

---

## 11. Supported Field Types

Template field maps (`fieldtype`):

`text`, `multilinetext`, `number`, `date`, `time`, `yesno`, `dropdown`, `checkbox`, `attachment`, `master`

For `dropdown`, set `options` as comma-separated values (e.g. `"Morning,Afternoon,Night"`).  
For `master`, category comes from `options` or field label; must appear in `masterItemsOutput` / environment master data.

---

## 12. Example JSON Files

| File | Input property |
|------|----------------|
| `examples/example_fieldmaps.json` | `fieldmapsJson` |
| `examples/example_headerFieldsJson.json` | `headerFieldsJson` |
| `examples/example_footerFieldsJson.json` | `footerFieldsJson` |
| `example_templates.json` (root) | `templatesJson` |
| `example_sections.json` (root) | `sectionsJson` |
| `example_masterItems.txt` (root) | `masterItemsJson` |

---

## 13. Local Testing (Test Harness)

1. `npm install` && `npm run start`
2. **Create mode:** leave inputs blank; build template in the UI.
3. **Edit mode:** paste example JSON into property fields.
4. Watch `*Output` properties update in the harness output panel.

---

## 14. Deploying to Power Apps

1. `npm run build` → import solution component.
2. Place on an admin / template management screen.
3. On save, read `templatesOutput`, `sectionsOutput`, `fieldmapsOutput`, `headerFieldsOutput`, `footerFieldsOutput`, `masterItemsOutput`.
4. Persist to Dataverse or your API; pass same JSON to form PCF inputs when users fill logs.

---

## 15. Pairing with Log Sheet Form Type 1

| Template Creation output | Log Sheet Form Type 1 input |
|--------------------------|----------------------------|
| `templatesOutput` | `templatesJson` |
| `sectionsOutput` | `sectionsJson` |
| `fieldmapsOutput` | `fieldmapsJson` |
| `masterItemsOutput` | Build environment `masterItems` JSON |
| `headerFieldsOutput` | Form Header PCF |
| `footerFieldsOutput` | Form Footer PCF |

See also: `LogSheetFormPCF_Type1/PCF_FORM_TYPE1_TECHNICAL_DOCUMENTATION.md`

---

## 16. Comparison with Other Template Creation Types

| Feature | **Type 1** | Type 2 | Type 3 | Type 4 |
|---------|------------|--------|--------|--------|
| Form layout | **Vertical fields** | Row × column matrix | Time-column grid | Multi-page wizard |
| Field schema | **`fieldmapsJson`** | `cellsJson` (row/column) | `fieldMapsJson` (embedded) | `fieldMapsJson` + `pagesJson` |
| Master input | **`masterItemsJson`** | `masterInput` | `masterItemsJson` | `masterItemsJson` |
| Unique output | — | `cellsOutput` | `fieldMapsOutput` | `pagesOutput`, `valuesOutput` |
| Tabs | **3** (combined sections/fields) | 4 (separate Cells tab) | 4 | 4 (Pages tab) |

**Related documentation:**

| Type | Document |
|------|----------|
| Template Creation Type 2 | `TemplateCreationPCF_Type2/PCF_TEMPLATE_CREATION_TYPE2_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 3 | `TemplateCreationPCF_Type3/PCF_TEMPLATE_CREATION_TYPE3_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 4 | `TemplateCreationPCF_Type4/PCF_TEMPLATE_CREATION_TYPE4_TECHNICAL_DOCUMENTATION.md` |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Template Creation Type 1 documentation |
