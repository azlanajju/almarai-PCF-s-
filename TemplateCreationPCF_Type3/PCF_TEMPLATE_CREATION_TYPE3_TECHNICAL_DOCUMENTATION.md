# PCF Template Creation Type 3 — Technical Documentation

**Control name:** `ALMTemplateCreationPCFType3V3`  
**Namespace:** `alm`  
**Project folder:** `TemplateCreationPCF_Type3`  
**Pairs with form:** `LogSheetFormPCF_Type3` → `ALMLogSheetFormPCFType3V4`

Template Creation Type 3 designs **hourly / multi-column** checklists: sections (with parent groups), **field maps with embedded field properties**, and header/footer schemas. Output format matches `LogSheetFormPCF_Type3` `fieldMapsJson` and the form's column model at runtime.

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
11. [Field Maps with Embedded Fields](#11-field-maps-with-embedded-fields)
12. [Supported Field Types](#12-supported-field-types)
13. [Example JSON Files](#13-example-json-files)
14. [Local Testing (Test Harness)](#14-local-testing-test-harness)
15. [Deploying to Power Apps](#15-deploying-to-power-apps)
16. [Pairing with Log Sheet Form Type 3](#16-pairing-with-log-sheet-form-type-3)
17. [Comparison with Other Template Creation Types](#17-comparison-with-other-template-creation-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Define Type 3 templates: sections + field maps (time-column forms) |
| **Modes** | Create (empty) / Edit (JSON inputs) |
| **Tabs** | Template Details, Sections, Field Maps, Header & Footer |
| **Output format** | `fieldMapsOutput` embeds field properties (same as form PCF) |
| **UI code** | Primary rendering in `index.ts`; `components/renderer.ts` also defines `render()` |

See `README_EXAMPLES.md` for detailed JSON notes.

**Key difference from Type 1:** Type 1 uses separate field map rows with flat field metadata. Type 3 field maps **embed** full field properties (`fieldlabel`, `fieldtype`, etc.) in each map row, matching the form PCF schema.

**Key difference from Type 2:** Type 2 uses row/column **cells**. Type 3 uses **field maps** per section; time **columns** are added at form runtime, not in template creation.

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

1. Obtain `TemplateCreationPCF_Type3.zip`.
2. Extract to your workspace.
3. Confirm root folder **`TemplateCreationPCF_Type3`**.

### Expected layout

```
TemplateCreationPCF_Type3/
├── TemplateCreationPCF_Type3.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── README_EXAMPLES.md
├── TemplateCreationPCFType3/
│   ├── ControlManifest.Input.xml
│   ├── index.ts              # Main control + UI rendering
│   └── components/
│       ├── types.ts
│       ├── renderer.ts       # Alternate/modular render (export render)
│       └── utils.ts
└── examples/
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type3"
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
| `index.ts` | Large control file: state, `loadDataFromInputs`, `render()`, `getOutputs`, field map modals |
| `components/types.ts` | `Field`, `FieldMap`, `RenderContext` |
| `components/utils.ts` | `buildMasterItemsOutputCsv`, text limits, colors, `FIELD_TYPES` |
| `components/renderer.ts` | Modular tab UI (mirror of index render patterns) |

Default template: `templatetype: "Type3"`. Primary brand color in UI: `#002581`.

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build control → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 7. Control Manifest — Inputs and Outputs

### 7.1 Inputs

| Property | Description |
|----------|-------------|
| `templatesJson` | Template object |
| `sectionsJson` | Sections (hierarchical via `parentsectionid`) |
| **`fieldMapsJson`** | Field maps with embedded field metadata |
| `masterItemsJson` | Comma-separated master categories |
| `fontSize` | Whole number (px) |
| `headerFieldsJson` | Header schema |
| `footerFieldsJson` | Footer schema |

### 7.2 Outputs

| Property | Description |
|----------|-------------|
| `templatesOutput` | `[template]` JSON |
| `sectionsOutput` | Sections array |
| **`fieldMapsOutput`** | Field maps with embedded `fieldlabel`, `fieldtype`, `options`, etc. |
| `headerFieldsOutput` | Header object |
| `footerFieldsOutput` | Footer object |
| `masterItemsOutput` | CSV of referenced master categories |

`getOutputs()` merges live `fields[]` definitions back into each field map entry before stringify.

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | `templateid`, `templatename`, `description`, `templatetype` |
| **Sections** | Parent/child sections (e.g. Hourly → Product Details) |
| **Field Maps** | Map fields to sections; edit label, type, options, required |
| **Header & Footer** | Header/footer field builder (create vs existing field UI) |

Internal `fields[]` array is synced from field maps via `syncFieldsFromFieldMaps()` for the Fields tab UX.

**Create mode:** All inputs empty → blank template; user builds sections and field maps in UI.  
**Edit mode:** Paste JSON into inputs → form pre-populates; all fields remain editable.

---

## 9. Code Architecture

```mermaid
flowchart TD
    A[index.ts loadDataFromInputs] --> B[Parse fieldMaps → fields + fieldMaps]
    B --> C[index.ts render - tabs]
    C --> D[User edits sections / field maps]
    D --> E[syncFieldsFromFieldMaps]
    E --> F[getOutputs - fieldMapsOutput embedded]
```

| Concern | Location |
|---------|----------|
| State | `template`, `sections`, `fields`, `fieldMaps`, `headerFields`, `footerFields` |
| Scroll memory | `scrollByTab` per tab |
| Master CSV | `buildMasterItemsOutputCsv` in utils |
| Primary color | `#002581` (hardcoded in index) |

---

## 10. JSON Data Structures

### 10.1 Template

```json
{
  "templateid": "template-001",
  "templatename": "Hourly & 4-Hour Checklist",
  "description": "Production checks",
  "templatetype": "Type3"
}
```

### 10.2 Section

```json
{
  "sectionid": "section-product-details-hourly",
  "sectionname": "Product Details",
  "templateid": "template-001",
  "parentsectionid": "section-hourly",
  "sortorder": 1
}
```

### 10.3 Field map (output / input)

```json
{
  "sectionfieldmapid": "map-001",
  "sectionid": "section-product-details-hourly",
  "fieldid": "field-product-temperature",
  "sortorder": 2,
  "fieldlabel": "Product Temperature",
  "fieldtype": "number",
  "options": null,
  "placeholders": "Value",
  "unit": "°C",
  "minvalue": null,
  "maxvalue": null,
  "isrequired": false
}
```

Note: API uses `placeholders` in field maps (form Type 3 accepts this key).

---

## 11. Field Maps with Embedded Fields

| Concept | Description |
|---------|-------------|
| **Embedded properties** | Each field map row carries `fieldlabel`, `fieldtype`, etc. |
| **Reused fieldid** | Same `fieldid` may appear in multiple maps with different section/sort |
| **UI Fields tab** | Manages definitions; output still serializes via embedded maps |
| **Form runtime** | Users add **columns** (time slots) in the form PCF — not in template creation |

Template creation defines **which fields exist per section**; the form PCF defines **how many time columns** at runtime via `columns` / `sectionColumns` in `valuesJson`.

---

## 12. Supported Field Types

`text`, `textinput`, `multilinetext`, `textarea`, `number`, `continuous`, `date`, `time`, `yesno`, `choice`, `dropdown`, `checkbox`, `attachment`, `file`, `master`

For `dropdown` / `choice`, set `options` as comma-separated values.  
For `master`, category must appear in `masterItemsOutput` and environment master data.

---

## 13. Example JSON Files

| File | Property |
|------|----------|
| `examples/example_template.json` | `templatesJson` |
| `examples/example_sections.json` | `sectionsJson` |
| `examples/example_fieldmaps.json` | `fieldMapsJson` |
| `README_EXAMPLES.md` | Usage and concepts |

---

## 14. Local Testing (Test Harness)

1. `npm install` && `npm run start`
2. **Create mode:** leave inputs blank; add sections and field maps in UI.
3. **Edit mode:** load `example_template.json`, `example_sections.json`, and `example_fieldmaps.json`.
4. Verify `fieldMapsOutput` updates when adding or editing a field map.

---

## 15. Deploying to Power Apps

1. `npm run build` → import solution component.
2. Place on an admin / template management screen.
3. On save, read `templatesOutput`, `sectionsOutput`, `fieldMapsOutput`, `headerFieldsOutput`, `footerFieldsOutput`, and `masterItemsOutput`.
4. Persist to Dataverse or your API; pass structure JSON to the Type 3 form PCF. Form `valuesJson` (columns + values) is created at runtime by users, not by template creation.

---

## 16. Pairing with Log Sheet Form Type 3

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `sectionsOutput` | `sectionsJson` |
| `fieldMapsOutput` | `fieldMapsJson` |
| `masterItemsOutput` | `masterItems` |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

Form `valuesJson` is created at runtime (columns + values), not by template creation.

See also: `LogSheetFormPCF_Type3/PCF_FORM_TYPE3_TECHNICAL_DOCUMENTATION.md`

---

## 17. Comparison with Other Template Creation Types

| Feature | Type 1 | Type 2 | **Type 3** | Type 4 |
|---------|--------|--------|------------|--------|
| Form layout | Vertical fields | Row × column matrix | **Time-column grid** | Multi-page wizard |
| Field schema | `fieldmapsJson` | `cellsJson` | **`fieldMapsJson` (embedded)** | `fieldMapsJson` + `pagesJson` |
| Column definition | N/A | Fixed in `cellsJson` | **Dynamic in form UI** | N/A |
| Unique output | — | `cellsOutput` | **`fieldMapsOutput`** | `pagesOutput`, `valuesOutput` |
| Tabs | 3 | 4 | **4** | 4 (Pages tab) |

**Related documentation:**

| Type | Document |
|------|----------|
| Template Creation Type 1 | `TemplateCreationPCF_Type1/PCF_TEMPLATE_CREATION_TYPE1_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 2 | `TemplateCreationPCF_Type2/PCF_TEMPLATE_CREATION_TYPE2_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 4 | `TemplateCreationPCF_Type4/PCF_TEMPLATE_CREATION_TYPE4_TECHNICAL_DOCUMENTATION.md` |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Template Creation Type 3 documentation |
