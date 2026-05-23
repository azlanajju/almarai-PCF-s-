# PCF Form Type 1 — Technical Documentation

**Control name:** `ALMLogSheetFormPCFType1V4`  
**Namespace:** `LogSheet`  
**Project folder:** `LogSheetFormPCF_Type1`

This document describes how to set up, build, and understand the **Log Sheet Form PCF Type 1** control. Type 1 is a section-based dynamic form: template metadata, sections, and field maps are passed in as JSON, and the control renders editable or read-only records with multiple field types.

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
10. [Supported Field Types](#10-supported-field-types)
11. [Example JSON Files](#11-example-json-files)
12. [Local Testing (Test Harness)](#12-local-testing-test-harness)
13. [Deploying to Power Apps](#13-deploying-to-power-apps)
14. [Related Documentation](#14-related-documentation)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Render log sheet forms from template/section/field-map JSON; capture one or more records; output serialized form data to the host app |
| **Framework** | Power Apps Component Framework (PCF) |
| **Language** | TypeScript |
| **UI** | DOM-based rendering (no React); Inter font and inline styles |
| **Modes** | `edit` (default) and `view` |

Type 1 forms are **hierarchical**: sections can have parent sections, and each section contains fields defined in field maps. Users can add/delete records in edit mode.

---

## 2. Prerequisites

Install the following before working with the project:

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | `npm` scripts and PCF toolchain |
| **npm** | Bundled with Node.js | Install dev dependencies |
| **Power Platform CLI** | Latest | Build, push, and test PCF (`pac`) |
| **Visual Studio / VS Code** | Optional | Edit TypeScript; VS with Power Apps workload for `.pcfproj` |
| **.NET Framework** | 4.6.2+ | MSBuild when building via Visual Studio |

> **Image placeholder — Prerequisites check**  
> Add a screenshot showing Node.js and `pac` versions from the terminal, for example:  
> `node -v`, `npm -v`, `pac --version`

---

## 3. Extracting the Project from ZIP

### 3.1 Receive and extract

1. Obtain the project archive (e.g. `LogSheetFormPCF_Type1.zip`).
2. Choose a working directory (avoid paths with special characters if possible).
3. Right-click the ZIP → **Extract All** (Windows) or use your preferred unzip tool.
4. Confirm the root folder name is **`LogSheetFormPCF_Type1`**.

> **Image placeholder — ZIP file**  
> `[Insert screenshot of the ZIP file in File Explorer]`

> **Image placeholder — Extract dialog**  
> `[Insert screenshot of Windows "Extract All" dialog]`

### 3.2 Expected root layout after extraction

After extraction, the top level should look like this:

```
LogSheetFormPCF_Type1/
├── LogSheetFormPCF.pcfproj      # Visual Studio / MSBuild PCF project
├── package.json                 # npm scripts and devDependencies
├── pcfconfig.json               # PCF output directory config
├── tsconfig.json                # TypeScript config (extends pcf-scripts base)
├── eslint.config.mjs            # ESLint rules
├── LogSheetFormPCF/             # PCF control source (see Section 5)
├── example/                     # Sample JSON for local testing
└── VALUES_EXAMPLES.md           # valuesJson / displayMode examples
```

> **Image placeholder — Extracted folder**  
> `[Insert screenshot of LogSheetFormPCF_Type1 folder expanded in File Explorer]`

### 3.3 Open in IDE

- **VS Code:** File → Open Folder → select `LogSheetFormPCF_Type1`.
- **Visual Studio:** Open `LogSheetFormPCF.pcfproj`.

> **Image placeholder — Project in VS Code**  
> `[Insert screenshot of VS Code Explorer showing the folder tree]`

---

## 4. NPM Package Installation

All npm commands must be run from the **project root** (`LogSheetFormPCF_Type1`), where `package.json` lives.

### 4.1 Install dependencies

```powershell
cd "C:\path\to\LogSheetFormPCF_Type1"
npm install
```

This installs dev dependencies defined in `package.json`, including:

| Package | Role |
|---------|------|
| `pcf-scripts` | Build, start, lint, clean PCF control |
| `pcf-start` | Local test harness |
| `typescript` | Compile TypeScript |
| `@types/powerapps-component-framework` | PCF API typings |
| `@types/node` | Node typings |
| ESLint packages | Linting (`npm run lint`) |

Runtime `dependencies` are empty; the control has no extra npm runtime libraries.

> **Image placeholder — npm install**  
> `[Insert screenshot of terminal after successful npm install]`

### 4.2 Verify installation

```powershell
npm run build
```

A successful build produces output under `out/controls/` (configured in `pcfconfig.json`).

> **Image placeholder — Successful build**  
> `[Insert screenshot of terminal showing build completed without errors]`

### 4.3 Common issues

| Issue | Action |
|-------|--------|
| `npm` not recognized | Install Node.js LTS and restart the terminal |
| Permission errors on Windows | Run terminal as administrator or change folder permissions |
| `node_modules` missing | Re-run `npm install` from project root |
| Build fails after clone | Delete `node_modules`, run `npm install`, then `npm run rebuild` |

---

## 5. Project Folder Structure

### 5.1 Root-level files

| File / folder | Description |
|---------------|-------------|
| `LogSheetFormPCF.pcfproj` | MSBuild project; references `Microsoft.PowerApps.MSBuild.Pcf`; output → `out/controls` |
| `package.json` | npm scripts: `build`, `start`, `start:watch`, `clean`, `lint`, etc. |
| `pcfconfig.json` | Sets `"outDir": "./out/controls"` |
| `tsconfig.json` | Extends `pcf-scripts` base config; type roots for `@types` |
| `eslint.config.mjs` | ESLint configuration for the PCF project |
| `example/` | Sample `templates`, `sections`, `fieldmaps`, `values`, `master_items` JSON |
| `VALUES_EXAMPLES.md` | Detailed `valuesJson` and `displayMode` examples |

### 5.2 Control source: `LogSheetFormPCF/`

| Path | Description |
|------|-------------|
| `ControlManifest.Input.xml` | PCF manifest: control name, input/output properties, entry `index.ts` |
| `index.ts` | Main control class `ALMLogSheetFormPCFType1V4` — lifecycle, parsing, state, outputs |
| `components/types.ts` | TypeScript interfaces: `FormStructure`, `Section`, `Field`, `FormRecord`, `RenderContext`, etc. |
| `components/renderer.ts` | DOM UI: sections, fields, record tabs, modals, loading/error states |
| `components/utils.ts` | Helpers: validation, master items, attachments, text limits, fonts, icons |
| `utils.ts` | Re-exports / shared helpers at control root (legacy path; logic also in `components/utils.ts`) |
| `assets/Inter/` | Inter font license and readme |
| `assets/icons/` | SVG assets (e.g. `bin.svg`, `chevronDown.svg`) |
| `generated/ManifestTypes.ts` | Auto-generated after build — `IInputs`, `IOutputs` (do not edit manually) |

> **Image placeholder — Source tree**  
> `[Insert diagram or screenshot of LogSheetFormPCF/ expanded with index.ts and components/ highlighted]`

### 5.3 Build output

| Path | Description |
|------|-------------|
| `out/controls/` | Compiled control bundle for import into a solution |
| `node_modules/` | npm packages (not committed; created by `npm install`) |

---

## 6. Build and Development Commands

Run from `LogSheetFormPCF_Type1`:

| Command | Description |
|---------|-------------|
| `npm install` | Install dev dependencies |
| `npm run build` | Production build → `out/controls` |
| `npm run rebuild` | Clean + build |
| `npm run clean` | Remove build artifacts |
| `npm run start` | Start PCF test harness (browser) |
| `npm run start:watch` | Test harness with watch |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Auto-fix lint issues where possible |
| `npm run refreshTypes` | Regenerate manifest types |

> **Image placeholder — Test harness**  
> `[Insert screenshot of browser test harness with Type 1 control loaded]`

---

## 7. Control Manifest and Properties

Defined in `LogSheetFormPCF/ControlManifest.Input.xml`.

### 7.1 Input properties

| Property | Type | Required | Description |
|----------|------|----------|-------------|
| `templatesJson` | Text | Yes* | Template metadata (single object or array with one template) |
| `sectionsJson` | Text | No | Section definitions (flat list; tree built via `parentsectionid`) |
| `fieldmapsJson` | Text | No | Field definitions per section |
| `displayMode` | Text | No | `"edit"` (default) or `"view"` |
| `valuesJson` | Text | No | Existing record(s) to display |
| `masterItems` | Text | No | JSON for dropdown/master/attachment lookups |
| `sectionBackgroundColor` | Text | No | Section header/card background (CSS color) |
| `showRequiredBorders` | TwoOptions | No | Highlight missing required fields |
| `isOnline` | TwoOptions | No | Affects attachment behavior when offline/online |
| `fontSize` | Text | No | Base font size in px (6–72, default 10) |

\*At least `templatesJson` is required; sections and field maps are needed for a usable form.

### 7.2 Output properties

| Property | Type | Description |
|----------|------|-------------|
| `outputData` | Text | JSON string: template id/name, all records, dirty flag |
| `recordCount` | Whole number | Number of records |
| `isDirty` | TwoOptions | True if any record was modified |
| `allRequiredFieldsFilled` | TwoOptions | Validation across all records |
| `requiredControlHeight` | Whole number | Measured DOM height for host layout |

> **Image placeholder — Control properties in maker portal**  
> `[Insert screenshot of PCF control properties panel in Power Apps]`

---

## 8. Code Architecture

### 8.1 High-level flow

```mermaid
flowchart TD
    A[init / updateView] --> B[loadTemplateStructure]
    B --> C[Parse templatesJson sectionsJson fieldmapsJson]
    C --> D[buildFormStructure - section tree]
    D --> E[loadValuesFromJson optional]
    E --> F[renderForm]
    F --> G[User edits fields]
    G --> H[updateOutput debounced]
    H --> I[getOutputs - outputData isDirty etc]
```

### 8.2 `index.ts` — Control class

**Class:** `ALMLogSheetFormPCFType1V4` implements `ComponentFramework.StandardControl<IInputs, IOutputs>`.

| Responsibility | Key methods / areas |
|----------------|---------------------|
| Lifecycle | `init`, `updateView`, `getOutputs`, `destroy` |
| Parse JSON inputs | `loadTemplateStructure`, `buildFormStructure`, `loadValuesFromJson` |
| Records | `createNewRecord`, `initializeEmptyValues` |
| Validation | `checkAllRequiredFieldsFilled`, `recordHasMissingRequired` |
| Rendering bridge | `buildRenderContext`, `renderForm` |
| Height for host | `updateRequiredControlHeight`, `scheduleDeferredHeightChecks` |
| Change detection | `hasFormDataChanged` — re-loads when template JSON changes |

State held in the class includes `formStructure`, `records`, `currentRecordIndex`, and cached JSON strings for change detection.

### 8.3 `components/types.ts` — Data model

Core interfaces:

- **`FormStructure`** — template id, name, nested `sections`
- **`Section`** — section metadata, `fields[]`, optional `children[]`
- **`Field`** — label, type, options, required, min/max, sort order
- **`FormRecord`** — one log entry with `values: FieldValue[]`
- **`FieldValue`** — per-field value; optional `_fileData` for attachments
- **`RenderContext`** — bundle passed to renderer (mode, records, callbacks)

### 8.4 `components/renderer.ts` — UI layer

| Export | Purpose |
|--------|---------|
| `showLoading` / `showError` | Initial and error states |
| `renderForm` | Main layout: record selector, form content, actions |
| `renderRecordSections` | Recursive section/field rendering |
| `setupResizeHandlers` | `ResizeObserver` + window resize for `requiredControlHeight` |
| `showDeleteConfirmationModal` | Confirm record delete |

Field widgets are created per `fieldType` (switch in renderer). Styling is mostly inline; Inter font loaded via `loadInterFont()`.

### 8.5 `components/utils.ts` — Shared helpers

| Area | Examples |
|------|----------|
| IDs | `generateGuid()` |
| Master data | `getMasterStringItems`, `getFileLinkFromMaster`, `getFileNameFromMaster` |
| Validation | `fieldHasValue`, text length clamps, attachment size (10 MB max) |
| Field type checks | `isSingleLineTextFieldType`, `isMultiLineTextFieldType` |
| UI assets | `BIN_ICON_SVG`, `loadInterFont()` |

### 8.6 `ControlManifest.Input.xml`

Registers the control for the platform compiler:

- **constructor** must match class name in `index.ts`
- **property** nodes define maker-portal inputs/outputs
- **resources** → `code path="index.ts"`

After changing properties, run `npm run build` and refresh types if needed (`npm run refreshTypes`).

> **Image placeholder — Architecture diagram**  
> `[Insert custom diagram: index.ts ↔ renderer.ts ↔ utils.ts ↔ Power Apps host]`

---

## 9. Data Flow and JSON Inputs

### 9.1 Template JSON (`templatesJson`)

Single template object or array with one item. Example keys:

- `lstemplateid` / `templateid`
- `lstemplatename` / `templatename`
- `revisionnumber`, `instructions`, `headercontent`, `footercontent`, `templatetype`

### 9.2 Sections JSON (`sectionsJson`)

Array of sections. Tree structure uses `parentsectionid` (null = root):

```json
{
  "sectionid": "sec-001",
  "sectionname": "Production Details",
  "templateid": "template-001",
  "parentsectionid": null,
  "sortorder": 1
}
```

### 9.3 Field maps JSON (`fieldmapsJson`)

Array linking fields to sections:

```json
{
  "fieldid": "field-001",
  "sectionid": "sec-001",
  "fieldlabel": "Production Date",
  "fieldtype": "date",
  "options": null,
  "hinttexts": "Select date",
  "unit": null,
  "minvalue": null,
  "maxvalue": null,
  "isrequired": true,
  "sortorder": 1
}
```

### 9.4 Values JSON (`valuesJson`)

One record or array of records. See `VALUES_EXAMPLES.md` for full edit/view examples.

### 9.5 Output JSON (`outputData`)

`getOutputs()` serializes records (including attachment metadata) into `outputData`. Host apps (Canvas/Power Automate) typically parse this string on save.

> **Image placeholder — Form rendered with sample data**  
> `[Insert screenshot of the control showing sections and fields filled with example JSON]`

---

## 10. Supported Field Types

Handled in `renderer.ts` (case-insensitive):

| fieldtype | Aliases | UI behavior |
|-----------|---------|-------------|
| `text` | `textinput` | Single-line input (max 255 chars) |
| `multilinetext` | `textarea` | Multi-line (max 2500 chars) |
| `number` | — | Numeric input with min/max validation |
| `continuous` | — | Numeric (continuous) |
| `date` | — | Date picker |
| `time` | — | Time input |
| `dropdown` | `choice` | Select from `options` |
| `yesno` | — | Yes/No control |
| `checkbox` | — | Checkbox |
| `master` | — | Items from `masterItems` JSON category |
| `attachment` | `file` | File upload; base64 in output; 10 MB limit |

---

## 11. Example JSON Files

Located under `example/`:

| File | Maps to property |
|------|------------------|
| `example_templates.json` | `templatesJson` |
| `example_sections.json` | `sectionsJson` |
| `example_fieldmaps.json` | `fieldmapsJson` |
| `example_values.json` | `valuesJson` |
| `example_master_items.json` | `masterItems` |

Use these when configuring the **test harness** (`npm run start`) or when wiring default property values in a Canvas app.

---

## 12. Local Testing (Test Harness)

1. `npm install`
2. `npm run start`
3. Browser opens the PCF test page.
4. Paste example JSON into the harness property fields (or configure defaults in the harness config if present).
5. Toggle `displayMode`, `showRequiredBorders`, and theme properties to verify behavior.

> **Image placeholder — Harness property inputs**  
> `[Insert screenshot of test harness with JSON pasted into templatesJson / sectionsJson / fieldmapsJson]`

Watch the browser console for parse errors; invalid JSON shows the in-control error UI via `showError()`.

---

## 13. Deploying to Power Apps

Typical workflow (high level):

1. `npm run build` — produces `out/controls`
2. Use **Power Platform CLI** or Visual Studio to create/import a solution component
3. Add the control to a Canvas app screen
4. Bind input properties to variables/collections (JSON strings)
5. Bind outputs (`outputData`, `isDirty`, `allRequiredFieldsFilled`, etc.) to save/validation logic

> **Image placeholder — Solution import**  
> `[Insert screenshot of pac solution import or control added to solution]`

> **Image placeholder — Canvas app with control**  
> `[Insert screenshot of Canvas app screen using ALMLogSheetFormPCFType1V4]`

---

## 14. Related Documentation

| Document | Location | Contents |
|----------|----------|----------|
| Values & display mode examples | `VALUES_EXAMPLES.md` | `valuesJson` structure, edit vs view |
| Example JSON payloads | `example/*.json` | Copy-paste samples for harness and apps |

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | _[Add date]_ | Initial technical documentation for PCF Form Type 1 |

**Author / maintainer:** _[Add name]_  

**Image assets folder (suggested):** `LogSheetFormPCF_Type1/docs/images/` — place screenshots referenced above and link them in this file when ready.
