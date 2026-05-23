# PCF Form Type 4 — Technical Documentation

**Control name:** `ALMLogSheetFormPCFType4V4`  
**Namespace:** `LogSheet`  
**Project folder:** `LogSheetFormPCF_Type4`  
**Layout:** Multi-page form with sections and fields

This document describes how to set up, build, and understand the **Log Sheet Form PCF Type 4** control. Type 4 extends the section-based model (similar to Type 1) with **pages**, **page navigation**, theme colors, and specialized field types such as **`selections`**. It manages a **single record** per control instance with Previous/Next page flow.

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
10. [Pages and Navigation](#10-pages-and-navigation)
11. [Supported Field Types](#11-supported-field-types)
12. [Example JSON Files](#12-example-json-files)
13. [Local Testing (Test Harness)](#13-local-testing-test-harness)
14. [Deploying to Power Apps](#14-deploying-to-power-apps)
15. [Comparison with Other Form Types](#15-comparison-with-other-form-types)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Long forms split across pages (e.g. surveys, onboarding, multi-step logs) |
| **Framework** | Power Apps Component Framework (PCF) |
| **Language** | TypeScript |
| **UI** | DOM sections; Inter font; page selector and Prev/Next footer |
| **Modes** | `edit` (default) and `view` |
| **Records** | **Single** record (`recordCount` is 0 or 1) |

**Compared to Type 1:**

| Aspect | Type 1 | Type 4 |
|--------|--------|--------|
| Pages | No | **Yes** (`pagesJson`) |
| Records | Multiple add/delete | **One** record |
| Theme | `sectionBackgroundColor` | **`primaryButtonColor`** + `sectionBackgroundColor` |
| Extra field types | Standard set | Includes **`selections`** |
| Navigation | Record tabs | **Page dropdown + Prev/Next** |

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF |
| **npm** | Bundled | Dependencies |
| **Power Platform CLI** | Latest | Deploy |
| **Visual Studio / VS Code** | Optional | IDE |
| **.NET Framework** | 4.6.2+ | MSBuild |

> **Image placeholder — Prerequisites**  
> `[Insert screenshot: node -v, npm -v, pac --version]`

---

## 3. Extracting the Project from ZIP

### 3.1 Receive and extract

1. Obtain `LogSheetFormPCF_Type4.zip`.
2. Extract to workspace.
3. Confirm folder **`LogSheetFormPCF_Type4`**.

> **Image placeholder — ZIP**  
> `[Insert screenshot of archive]`

> **Image placeholder — Extract**  
> `[Insert screenshot of Extract All]`

### 3.2 Expected root layout

```
LogSheetFormPCF_Type4/
├── LogSheetFormPCF_Type4.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── eslint.config.mjs
├── LogSheetFormPCFType4/
│   ├── components/
│   └── assets/          # Inter font, icons (attachment, file)
└── examples/
```

> **Image placeholder — Extracted tree**  
> `[Insert screenshot of LogSheetFormPCF_Type4 in Explorer]`

### 3.3 Open in IDE

Open folder or `LogSheetFormPCF_Type4.pcfproj`.

> **Image placeholder — VS Code**  
> `[Insert screenshot of project Explorer]`

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\LogSheetFormPCF_Type4"
npm install
npm run build
```

Same devDependency stack as other types (`pcf-scripts`, `pcf-start`, `typescript`, ESLint).

> **Image placeholder — Build**  
> `[Insert screenshot of successful build]`

---

## 5. Project Folder Structure

### 5.1 Root

| Path | Description |
|------|-------------|
| `LogSheetFormPCF_Type4.pcfproj` | MSBuild PCF project |
| `examples/` | templates, **pages**, sections, fieldMaps, values, masterItems |

### 5.2 `LogSheetFormPCFType4/`

| Path | Description |
|------|-------------|
| `ControlManifest.Input.xml` | Includes **`pagesJson`**, theme colors |
| `index.ts` | `ALMLogSheetFormPCFType4V4` — single `record`, `selectedPageId` |
| `components/types.ts` | `Page`, nested `Section`, `Field`, `FieldValue` |
| `components/renderer.ts` | Page bar, section cards, field widgets, navigation buttons |
| `components/utils.ts` | Validation, `selections` defaults, attachments, icons |
| `assets/icons/` | `attachment.svg`, `file.svg` |
| `assets/Inter/` | Font license files |

> **Image placeholder — Assets and components**  
> `[Insert screenshot highlighting assets/ and components/]`

---

## 6. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install packages |
| `npm run build` | Output to `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Watch mode |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

> **Image placeholder — Multi-page UI**  
> `[Insert screenshot showing page selector and form sections]`

---

## 7. Control Manifest and Properties

### 7.1 Input properties

| Property | Type | Description |
|----------|------|-------------|
| `templatesJson` | Text | Template metadata |
| **`pagesJson`** | Text | Ordered pages for the template |
| `sectionsJson` | Text | Sections (each may reference `pageid`) |
| `fieldMapsJson` | Text | Fields per section |
| `displayMode` | Text | `"edit"` or `"view"` |
| `valuesJson` | Text | Single record values |
| `masterItems` | Text | Lookups / attachment links |
| **`primaryButtonColor`** | Text | Prev/Next and primary actions (default `#004687`) |
| **`sectionBackgroundColor`** | Text | Section header background (default `#004687`) |
| `showRequiredBorders` | TwoOptions | Required field highlighting |
| `isOnline` | TwoOptions | Attachment behavior |
| `fontSize` | Text | 6–72 px (default 10) |

### 7.2 Output properties

| Property | Type | Description |
|----------|------|-------------|
| `outputData` | Text | JSON with one record in `records[]` |
| `recordCount` | Whole number | `0` or `1` |
| `isDirty` | TwoOptions | Record dirty state |
| `allRequiredFieldsFilled` | TwoOptions | All required fields on all pages |
| `requiredControlHeight` | Whole number | Host layout height |

> **Image placeholder — Theme properties**  
> `[Insert screenshot of primaryButtonColor and sectionBackgroundColor in app]`

---

## 8. Code Architecture

### 8.1 High-level flow

```mermaid
flowchart TD
    A[init / updateView] --> B[loadTemplateStructure]
    B --> C[Parse templates pages sections fieldMaps]
    C --> D[buildFormStructure - pages + section tree]
    D --> E[loadValuesFromJson or create record]
    E --> F[renderForm]
    F --> G[filterSectionsByPage selectedPageId]
    G --> H[User Prev/Next or page dropdown]
    H --> I[setSelectedPageId - re-render]
    F --> J[getOutputs - single record outputData]
```

### 8.2 `index.ts`

**Class:** `ALMLogSheetFormPCFType4V4`

| State | Description |
|-------|-------------|
| `record` | Single `FormRecord` (not an array) |
| `selectedPageId` | Active page for filtered sections |
| `formStructure` | `pages[]` + hierarchical `sections[]` |

| Method | Role |
|--------|------|
| `loadTemplateStructure` | Parses four JSON inputs; builds section tree with fields |
| `buildFormStructure` | Maps pages, nests sections by `parentsectionid`, attaches fields from field maps |
| `getOutputs` | Always `recordCount: 1` when record exists |
| `checkAllRequiredFieldsFilled` | Across **all pages**, not only visible page |

### 8.3 `components/types.ts`

| Interface | Notes |
|-----------|-------|
| `Page` | `pageId`, `pageName`, `sortOrder` |
| `Section` | `pageId`, `fields[]`, optional `children[]` |
| `RenderContext` | Includes `primaryButtonColor`, `sectionBackgroundColor`, `setSelectedPageId` |
| `FormRecord` | Same value shape as Type 1 (`sectionName`, `fieldLabel`, etc.) |

### 8.4 `components/renderer.ts`

| Function | Role |
|----------|------|
| `showLoading` / `showError` | Load and error states |
| `renderForm` | Page selector, “Page X of Y”, section cards, navigation footer |
| `filterSectionsByPage` | Shows only sections for `selectedPageId` (includes child sections on page) |
| `renderRecordSections` | Recursive section/field layout |

Navigation footer shows **Previous** / **Next** when multiple pages exist; buttons use `primaryButtonColor`.

### 8.5 `components/utils.ts`

Shared helpers plus `selections`-specific default value (`""`). SVG icons for file/attachment fields.

> **Image placeholder — Page navigation**  
> `[Insert screenshot of Page 2 of 3 with Previous/Next buttons]`

---

## 9. Data Flow and JSON Inputs

### 9.1 Template JSON (`templatesJson`)

```json
{
  "lstemplateid": "template-001",
  "lstemplatename": "Employee Survey",
  "instructions": "Complete all pages"
}
```

### 9.2 Pages JSON (`pagesJson`)

```json
{
  "pageid": "page-001",
  "pagename": "Page 1: Personal Information",
  "templateid": "template-001",
  "sortorder": 1
}
```

### 9.3 Sections JSON (`sectionsJson`)

Sections link to a page via `pageid` and can nest with `parentsectionid`:

```json
{
  "sectionid": "section-003",
  "sectionname": "Work Location",
  "templateid": "template-001",
  "pageid": "page-001",
  "parentsectionid": "section-002",
  "sortorder": 1
}
```

### 9.4 Field maps JSON (`fieldMapsJson`)

Same structure as Type 1:

```json
{
  "fieldid": "field-001",
  "sectionid": "section-001",
  "fieldlabel": "Full Name",
  "fieldtype": "text",
  "hinttexts": "Enter your name",
  "isrequired": true,
  "sortorder": 1
}
```

### 9.5 Values JSON (`valuesJson`)

Single record object (not an array requirement, but array of one is accepted):

```json
{
  "entryid": "entry-001",
  "templatename": "Employee Survey",
  "submittedat": "2024-01-15T10:00:00Z",
  "values": [
    {
      "sectionname": "Personal Information",
      "fieldlabel": "Full Name",
      "value": "Jane Doe"
    }
  ]
}
```

### 9.6 Output JSON (`outputData`)

```json
{
  "templateId": "template-001",
  "templateName": "Employee Survey",
  "records": [ { "entryId": "...", "values": [ ... ], "isDirty": false } ],
  "recordCount": 1,
  "isDirty": false
}
```

> **Image placeholder — Selections field**  
> `[Insert screenshot of selections field with multiple selectable chips/options]`

---

## 10. Pages and Navigation

| UI element | Behavior |
|------------|----------|
| **Page dropdown** | Lists all pages from `pagesJson`; changes `selectedPageId` |
| **Page indicator** | Text: `Page X of Y` |
| **Previous / Next** | Walks `formStructure.pages` by sort order |
| **Section filter** | Only sections (and children) belonging to current `pageId` render |
| **Validation** | `allRequiredFieldsFilled` checks fields on **all pages**, including hidden ones |

When only one page exists, navigation controls are simplified.

> **Image placeholder — Page dropdown**  
> `[Insert screenshot of page selector open with three pages]`

---

## 11. Supported Field Types

From `renderer.ts`:

| fieldtype | Aliases | Description |
|-----------|---------|-------------|
| `text` | `textinput` | Single-line text |
| `multilinetext` | `textarea` | Multi-line |
| `number` | — | Numeric |
| `continuous` | — | Numeric |
| `date` | — | Date |
| `time` | — | Time |
| `dropdown` | `choice` | Select list |
| `yesno` | — | Yes/No toggle |
| **`selections`** | — | Multi-option selection UI (options from `options` string) |
| `checkbox` | — | Checkbox |
| `master` | — | Master list lookup |
| `attachment` | `file` | File upload |

`selections` uses a custom div-based UI; labels and required styling differ slightly from standard inputs in view mode.

---

## 12. Example JSON Files

Under `examples/`:

| File | Property |
|------|----------|
| `example_templates.json` | `templatesJson` |
| `example_pages.json` | `pagesJson` |
| `example_sections.json` | `sectionsJson` |
| `example_fieldMaps.json` | `fieldMapsJson` (includes `selections` examples) |
| `example_values.json` | `valuesJson` |
| `example_masterItems.json` | `masterItems` |

---

## 13. Local Testing (Test Harness)

1. `npm install`
2. `npm run start`
3. Load all four structure files: templates, **pages**, sections, fieldMaps.
4. Optionally set `valuesJson`, `primaryButtonColor`, `sectionBackgroundColor`.
5. Step through pages with Prev/Next and verify `outputData` on change.

> **Image placeholder — Harness with pages**  
> `[Insert screenshot of harness showing pagesJson input]`

---

## 14. Deploying to Power Apps

1. Build: `npm run build`
2. Import into solution and add to Canvas app.
3. Wire four JSON inputs from your template API.
4. Use `outputData` for save pipelines (single record).
5. Use `allRequiredFieldsFilled` before final submit — remember it validates **all pages**.
6. Set `requiredControlHeight` on the host container if the app uses dynamic height.

> **Image placeholder — Deployed survey**  
> `[Insert screenshot of Type 4 survey in production Canvas app]`

---

## 15. Comparison with Other Form Types

| Feature | Type 1 | Type 2 | Type 3 | **Type 4** |
|---------|--------|--------|--------|------------|
| Pages | No | No | No | **Yes** |
| Records | Multiple | Multiple | Multiple | **Single** |
| Layout | Vertical | Matrix | Time columns | **Paged vertical** |
| Extra inputs | sectionBackgroundColor | — | — | **pagesJson**, **primaryButtonColor** |
| Special fields | — | — | — | **`selections`** |

For values JSON examples similar to Type 1, refer to `LogSheetFormPCF_Type1/VALUES_EXAMPLES.md` (display mode behavior is analogous).

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial Type 4 technical documentation |

**Suggested image folder:** `LogSheetFormPCF_Type4/docs/images/`
