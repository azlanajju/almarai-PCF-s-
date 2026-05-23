# PCF Template Creation Type 3 — Technical Documentation

**Control name:** `ALMTemplateCreationPCFType3V3`  
**Namespace:** `alm`  
**Project folder:** `TemplateCreationPCF_Type3`  
**Pairs with form:** `LogSheetFormPCF_Type3` → `ALMLogSheetFormPCFType3V4`

Template Creation Type 3 designs **hourly / multi-column** checklists: sections (with parent groups), **field maps with embedded field properties**, and header/footer schemas. Output format matches `LogSheetFormPCF_Type3` `fieldMapsJson` and `valuesJson` column model.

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
14. [Local Testing and Deployment](#14-local-testing-and-deployment)
15. [Pairing with Log Sheet Form Type 3](#15-pairing-with-log-sheet-form-type-3)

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

---

## 2. Prerequisites

Node.js LTS, npm, Power Platform CLI, optional Visual Studio for `.pcfproj`.

> **Image placeholder — Prerequisites**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

1. Extract `TemplateCreationPCF_Type3.zip`.
2. Root folder: **`TemplateCreationPCF_Type3`**.

```
TemplateCreationPCF_Type3/
├── TemplateCreationPCF_Type3.pcfproj
├── package.json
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

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of Explorer tree]`

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\TemplateCreationPCF_Type3"
npm install
npm run build
```

> **Image placeholder — Build**  
> `[Insert screenshot of successful build]`

---

## 5. Project Folder Structure

| Path | Description |
|------|-------------|
| `index.ts` | Large control file: state, `loadDataFromInputs`, `render()`, `getOutputs`, field map modals |
| `components/types.ts` | `Field`, `FieldMap`, `RenderContext` |
| `components/utils.ts` | `buildMasterItemsOutputCsv`, text limits, colors, `FIELD_TYPES` |
| `components/renderer.ts` | Modular tab UI (mirror of index render patterns) |

Default template: `templatetype: "Type3"`.

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm run build` | Build control |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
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

> **Image placeholder — Properties**  
> `[Insert screenshot of maker portal I/O properties]`

---

## 8. UI Tabs and Workflow

| Tab | Purpose |
|-----|---------|
| **Template Details** | `templateid`, `templatename`, `description`, `templatetype` |
| **Sections** | Parent/child sections (e.g. Hourly → Product Details) |
| **Field Maps** | Map fields to sections; edit label, type, options, required |
| **Header & Footer** | Header/footer field builder (create vs existing field UI) |

Internal `fields[]` array is synced from field maps via `syncFieldsFromFieldMaps()` for the Fields tab UX.

> **Image placeholder — Field Maps tab**  
> `[Insert screenshot of field map list and edit modal]`

> **Image placeholder — Section hierarchy**  
> `[Insert screenshot of Hourly / Every 4 Hours parent sections]`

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

> **Image placeholder — Form with columns**  
> `[Insert screenshot of LogSheetFormPCF_Type3 with time columns after template deploy]`

---

## 12. Supported Field Types

`text`, `textinput`, `multilinetext`, `textarea`, `number`, `continuous`, `date`, `time`, `yesno`, `choice`, `dropdown`, `checkbox`, `attachment`, `file`, `master`

---

## 13. Example JSON Files

| File | Property |
|------|----------|
| `examples/example_template.json` | `templatesJson` |
| `examples/example_sections.json` | `sectionsJson` |
| `examples/example_fieldmaps.json` | `fieldMapsJson` |
| `README_EXAMPLES.md` | Usage and concepts |

---

## 14. Local Testing and Deployment

1. `npm run start`
2. Load all three structure JSON files for edit mode.
3. Verify `fieldMapsOutput` updates when adding a field map.
4. Deploy to admin app; on save, persist outputs to your template store.

> **Image placeholder — Harness**  
> `[Insert screenshot of harness with fieldMapsJson]`

---

## 15. Pairing with Log Sheet Form Type 3

| Template Creation output | Form input |
|--------------------------|------------|
| `templatesOutput` | `templatesJson` |
| `sectionsOutput` | `sectionsJson` |
| `fieldMapsOutput` | `fieldMapsJson` |
| `masterItemsOutput` | `masterItems` |
| `headerFieldsOutput` / `footerFieldsOutput` | Header/Footer PCFs |

Form `valuesJson` is created at runtime (columns + values), not by template creation.

See: `LogSheetFormPCF_Type3/PCF_FORM_TYPE3_TECHNICAL_DOCUMENTATION.md`

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Template Creation Type 3 documentation |

**Suggested images:** `TemplateCreationPCF_Type3/docs/images/`
