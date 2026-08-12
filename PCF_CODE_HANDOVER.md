# Almarai PCF Controls — Code Handover Guide

**Audience:** Client developers / maintainers taking over this codebase  
**Scope:** All Power Apps Component Framework (PCF) controls in this repository  
**Last updated:** July 2026

This document is a **general handover** for the entire Almarai PCF suite. It explains the repository layout, what each folder and file is for, and **which files to change** when adding features (for example a new property). Per-control technical details (JSON schemas, field types, etc.) live in each project’s own `PCF_*_TECHNICAL_DOCUMENTATION.md` where present.

---

## Table of Contents

1. [What This Repository Contains](#1-what-this-repository-contains)
2. [Prerequisites](#2-prerequisites)
3. [Repository Root Layout](#3-repository-root-layout)
4. [Standard Structure Inside Every PCF Project](#4-standard-structure-inside-every-pcf-project)
5. [Control Source Folder Explained](#5-control-source-folder-explained)
6. [How the Code Is Organized (Architecture)](#6-how-the-code-is-organized-architecture)
7. [Common Functions and Helpers](#7-common-functions-and-helpers)
8. [How to Add or Change Features](#8-how-to-add-or-change-features)
9. [Build, Test, and Deploy](#9-build-test-and-deploy)
10. [Solution Folders (ALM / CDS)](#10-solution-folders-alm--cds)
11. [Per-Control Reference](#11-per-control-reference)
12. [Related Documentation](#12-related-documentation)

---

## 1. What This Repository Contains

This repo holds **custom PCF controls** used in Almarai Power Apps (Canvas / model-driven) for log sheets, template creation, navigation sidebars, headers/footers, image annotation, and related helpers.

| Category | Project folder | Control constructor (class name) | Purpose |
|----------|----------------|----------------------------------|---------|
| Log sheet form | `LogSheetFormPCF_Type1` | `ALMLogSheetFormPCFType1V4` | Section-based dynamic form (hierarchical sections + fields) |
| Log sheet form | `LogSheetFormPCF_Type2` | `ALMLogSheetFormPCFType2V42` | Row / cell-based form layout |
| Log sheet form | `LogSheetFormPCF_Type3` | `ALMLogSheetFormPCFType3V4` | Dynamic columns (one label, multiple inputs) |
| Log sheet form | `LogSheetFormPCF_Type4` | `ALMLogSheetFormPCFType4V4` | Page + section + field form |
| Template builder | `TemplateCreationPCF_Type1` | `ALMTemplateCreationPCFType1V3` | Create/edit Type 1 templates |
| Template builder | `TemplateCreationPCF_Type2` | `ALMTemplateCreationPCFType2V3` | Create/edit Type 2 templates |
| Template builder | `TemplateCreationPCF_Type3` | `ALMTemplateCreationPCFType3V3` | Create/edit Type 3 templates |
| Template builder | `TemplateCreationPCF_Type4` | `ALMTemplateCreationPCFType4V3` | Create/edit Type 4 templates |
| Form chrome | `LogsheetFormHeader` | `ALMFormHeaderV11` | Dynamic form header fields |
| Form chrome | `LogsheetFormFooter` | `ALMLSFormFooterV12` | Dynamic form footer fields |
| Navigation | `PCF Sidebar` | `ALMSidebarV3` | Location / site / plant / area hierarchy sidebar |
| Media | `PCF Image Annotator` | `ALMImageAnnotatorV2` | Camera / image annotation control |
| Utility | `LogsheetJSONData` | `LogsheetJSONData` | Builds report/summary JSON from form inputs |
| Utility | `QR-From-Git/QR_Code_Generator` | `ALMQRCodeGeneratorV1` | QR code generation control |

Most form and template controls are **DOM-based TypeScript** (no React). The **Image Annotator** and **QR Code Generator** use **React**.

---

## 2. Prerequisites

| Tool | Purpose |
|------|---------|
| **Node.js** (LTS 18.x or 20.x) | npm scripts and PCF toolchain |
| **npm** | Install dependencies per project |
| **Power Platform CLI (`pac`)** | Build, push, test harness, solution packaging |
| **MSBuild** (Visual Studio / Build Tools) | Build `.cdsproj` solution packages |
| **VS Code or Visual Studio** | Edit and debug TypeScript |

Publisher used for solutions in this repo: **`ALMQD`** / prefix **`almqd`** (see `Build.txt` and `Build-All.ps1`).

---

## 3. Repository Root Layout

```
Almarai/
├── LogSheetFormPCF_Type1/          # Form Type 1
├── LogSheetFormPCF_Type2/          # Form Type 2
├── LogSheetFormPCF_Type3/          # Form Type 3
├── LogSheetFormPCF_Type4/          # Form Type 4
├── TemplateCreationPCF_Type1/      # Template designer Type 1
├── TemplateCreationPCF_Type2/      # Template designer Type 2
├── TemplateCreationPCF_Type3/      # Template designer Type 3
├── TemplateCreationPCF_Type4/      # Template designer Type 4
├── LogsheetFormHeader/             # Header PCF
├── LogsheetFormFooter/             # Footer PCF
├── LogsheetJSONData/               # JSON / report helper PCF
├── PCF Sidebar/                    # Hierarchy sidebar
├── PCF Image Annotator/            # Image / camera annotator
├── QR-From-Git/                    # QR code generator
│
├── Build-All.ps1                   # Build all solutions (batch)
├── Build-LogSheets.ps1             # Build log sheet solutions only
├── Build-Templates.ps1             # Build template solutions only
├── Build-HeaderFooter.ps1          # Build header/footer solutions
├── Build.txt                       # Manual pac/msbuild commands reference
├── createAndBuiltDefault.txt       # Notes for creating new PCF + solution
└── PCF_CODE_HANDOVER.md            # This document
```

Each **project folder** is an independent npm + PCF project. You typically `cd` into one folder, run `npm install`, then develop that control in isolation.

---

## 4. Standard Structure Inside Every PCF Project

Almost every control follows the same pattern. Example using Type 1 form:

```
LogSheetFormPCF_Type1/
├── package.json                    # npm scripts (build, start, lint, refreshTypes)
├── package-lock.json               # Locked dependency versions
├── pcfconfig.json                  # PCF output / build config
├── tsconfig.json                   # TypeScript compiler options
├── eslint.config.mjs               # Lint rules
├── LogSheetFormPCF.pcfproj         # MSBuild PCF project (name varies per control)
│
├── LogSheetFormPCF/                # ★ CONTROL SOURCE (name varies — see below)
│   ├── ControlManifest.Input.xml
│   ├── index.ts
│   ├── components/
│   ├── assets/                     # (optional) fonts, icons
│   ├── css/                        # (optional) stylesheets
│   └── generated/
│       └── ManifestTypes.d.ts      # Auto-generated — do not edit by hand
│
├── example/  or  examples/         # Sample JSON for local testing / docs
├── ALM…SolutionV…/                 # Power Platform solution project(s) for packaging
└── PCF_*_TECHNICAL_DOCUMENTATION.md  # (where present) control-specific docs
```

### Root-level files (same meaning in every project)

| File / folder | What it is | When you touch it |
|---------------|------------|-------------------|
| `package.json` | Scripts and npm dependencies | Adding a library (e.g. React helper); rarely otherwise |
| `pcfconfig.json` | PCF toolchain config | Almost never |
| `tsconfig.json` | TypeScript settings | Almost never |
| `eslint.config.mjs` | Lint rules | Only if changing lint policy |
| `*.pcfproj` | Visual Studio / MSBuild entry for the control | Referenced by solution projects; rarely edited |
| `example/` / `examples/` | Sample input JSON | When documenting or testing new JSON shapes |
| `ALM*Solution*/` | Solution packaging for import into Dataverse | When creating a new solution version or packaging a build |
| `PCF_*_TECHNICAL_DOCUMENTATION.md` | Deep dive for that control | Read for JSON contracts and field behaviour |

### Control source folder names (by project)

| Project | Source folder name |
|---------|-------------------|
| `LogSheetFormPCF_Type1` | `LogSheetFormPCF/` |
| `LogSheetFormPCF_Type2` | `LogSheetFormPCFType2/` |
| `LogSheetFormPCF_Type3` | `LogSheetFormPCFType3/` |
| `LogSheetFormPCF_Type4` | `LogSheetFormPCFType4/` |
| `TemplateCreationPCF_Type1` | `TemplateCreationPCFType1/` |
| `TemplateCreationPCF_Type2` | `TemplateCreationPCFType2/` |
| `TemplateCreationPCF_Type3` | `TemplateCreationPCFType3/` |
| `TemplateCreationPCF_Type4` | `TemplateCreationPCFType4/` |
| `LogsheetFormHeader` | `FormHeader/` |
| `LogsheetFormFooter` | `FormFooter/` |
| `LogsheetJSONData` | `LogsheetJSONData/` |
| `PCF Sidebar` | `Sidebar/` |
| `PCF Image Annotator` | `ImageAnnotator/` |
| `QR-From-Git/QR_Code_Generator` | `QRCodeGenerator/` |

---

## 5. Control Source Folder Explained

Inside the control source folder (e.g. `LogSheetFormPCF/`):

```
ControlSource/
├── ControlManifest.Input.xml   # Declares control name, properties, resources
├── index.ts                    # Main PCF class (init / updateView / getOutputs / destroy)
├── components/
│   ├── types.ts                # TypeScript interfaces (JSON shapes, field models)
│   ├── utils.ts                # Helpers (parse, validate, GUID, etc.)
│   └── renderer.ts             # DOM UI: build HTML, wire events, styles
├── assets/                     # Static files (icons SVG, Inter font, etc.)
├── css/                        # External CSS (Sidebar, etc.)
└── generated/
    └── ManifestTypes.d.ts      # IInputs / IOutputs — regenerated from the manifest
```

| Path | Role |
|------|------|
| **`ControlManifest.Input.xml`** | Contract with Power Apps: input/output properties, CSS/images, control version/name |
| **`index.ts`** | Lifecycle and state. Reads `context.parameters.*`, calls renderer, returns outputs via `getOutputs()` |
| **`components/types.ts`** | Data models for templates, sections, fields, values, master items |
| **`components/utils.ts`** | Pure helpers shared by index and renderer |
| **`components/renderer.ts`** | All UI rendering and most user-interaction handlers |
| **`assets/`** | Icons, fonts; must also be listed under `<resources>` in the manifest if used as PCF resources |
| **`css/`** | Stylesheets referenced from the manifest |
| **`generated/ManifestTypes.d.ts`** | Typed `IInputs` / `IOutputs`. **Never edit manually** — run `npm run refreshTypes` after manifest changes |

**Image Annotator difference:** uses React under `ImageAnnotator/components/` (e.g. `MainControl.tsx`) instead of a single `renderer.ts` DOM builder.

---

## 6. How the Code Is Organized (Architecture)

Typical data flow for form / template controls:

```
Power Apps (Canvas / host)
    │  binds input properties (JSON strings, flags, colors…)
    ▼
ControlManifest.Input.xml   ← property definitions
    ▼
index.ts
    │  parse JSON → types.ts models
    │  hold state (records, dirty flag, height…)
    │  call notifyOutputChanged()
    ▼
renderer.ts                 ← build DOM / handle clicks / inputs
    │
    ▼
getOutputs()                ← output properties back to Power Apps
```

- **Inputs** are usually large JSON strings (`templatesJson`, `sectionsJson`, `fieldmapsJson`, `valuesJson`, `masterItems`, etc.).
- **Outputs** are usually `outputData`, `isDirty`, `recordCount`, `allRequiredFieldsFilled`, `requiredControlHeight`, or selection paths (sidebars).
- Sample payloads for testing live in each project’s `example/` or `examples/` folder.

---

## 7. Common Functions and Helpers

There is **no shared npm package** across controls. The same helper names are **copied into each project**. When you change behaviour (e.g. text max length), update that project’s `components/utils.ts` (or equivalent) — changes do not propagate automatically.

### 7.1 Lifecycle methods (`index.ts` — every control)

| Method | Role | File |
|--------|------|------|
| `init(...)` | Store `notifyOutputChanged`, container; load font; first render | `index.ts` |
| `updateView(context)` | Detect input changes → reload data / re-render | `index.ts` |
| `getOutputs()` | Return output properties to Power Apps | `index.ts` |
| `destroy()` | Clear timers, observers, React root | `index.ts` |

### 7.2 Orchestration helpers (`index.ts`)

| Function / pattern | Role | Where to look |
|--------------------|------|----------------|
| `notifyOutputChanged` | Framework callback after state changes | All controls (`index.ts`) |
| `updateOutput()` | Debounce then call `notifyOutputChanged` | Forms, Templates, Header, Footer |
| `loadDataFromInputs()` | Parse all `*Json` inputs into in-memory model | **Template** controls |
| `loadTemplateStructure()` | Parse templates / sections / fieldmaps\|cells\|pages + values | **Log sheet form** controls |
| `hasFormDataChanged()` | Compare last-seen JSON strings to avoid unnecessary reloads | Forms (esp. Type 1, 4) |
| `buildRenderContext()` | Assemble `RenderContext` (data + callbacks) for the renderer | Forms, Header |
| `renderForm()` / `render()` | Call `renderer.ts` or private DOM builders | Forms / Templates / Header / Footer |
| `checkAllRequiredFieldsFilled()` | Drive `allRequiredFieldsFilled` output | Forms 1–4 |
| `updateRequiredControlHeight()` | Measure DOM → `requiredControlHeight` | Forms 1–4 |
| `getParameterString(...)` | Safe string from a PCF property `.raw` | Templates; Header; Footer (sometimes private) |
| `getFontSizePx` / `fontSize` | Resolve `fontSize` input (default 10) | Most DOM controls |
| `buildTree` / `renderTree` | Build and paint hierarchy UI | Sidebar only (`index.ts`) |

### 7.3 Shared utilities (`components/utils.ts`)

| Function / constant | Role | Typical projects |
|---------------------|------|------------------|
| `generateGuid()` | New IDs for sections, fields, cells, files | Forms 1–4; Templates 1–2 (Templates 3–4 often private in `index.ts`) |
| `loadInterFont()` | Inject Inter `@font-face` once | Forms, Templates, Header, Footer |
| `SINGLE_LINE_TEXT_MAX_LENGTH` / `MULTI_LINE_TEXT_MAX_LENGTH` | Caps (255 / 2500) | Forms, Templates, Header, Footer |
| `applySingleLineTextMaxLength` / `applyMultiLineTextMaxLength` | Set `maxLength` on inputs | Same |
| `clampSingleLineText` / `clampMultiLineText` / `clampFormTextValue` | Truncate values to caps | Forms; Header/Footer |
| `isSingleLineTextFieldType` / `isMultiLineTextFieldType` | Field-type checks | Forms |
| `PRIMARY_COLOR` / `DANGER_COLOR` | Brand blue / required-error red | Templates (`#002581`); Forms often `#004687` |
| `getFileLinkFromMaster` / `getFileNameFromMaster` | Resolve attachment link/name from master “Attachments” | Forms 1–4 |
| `fieldHasValue` / `fieldValueHasValue` / `cellHasValue` | Required-field emptiness checks | Forms (Type 2 uses `cellHasValue`) |
| `getDefaultValue(fieldType)` | Default empty value by type | Forms 2–4 |
| `isAttachmentFileTooLarge` / `MAX_ATTACHMENT_SIZE_*` | Attachment size guard (~10 MB) | Forms 1–4 |
| `buildMasterItemsOutputCsv(...)` | CSV of master categories used by fields + header/footer | **Templates only** |
| `FIELD_TYPES` | Allowed field-type list for designers | Templates |
| `formatFieldName` | CamelCase → display label | Header, Footer |

### 7.4 UI rendering (`components/renderer.ts`)

| Function | Role | Where |
|----------|------|--------|
| `renderForm(container, ctx)` | Paint the log sheet form | Forms 1–4 |
| `render(container, ctx)` | Paint template / header / footer UI | Templates, Header, Footer |
| `showError(container, message, …)` | Error state UI | Forms |
| `showLoading(...)` | Loading placeholder | Forms (some types) |
| `showAlert` / `showConfirm` | Modal dialogs | Templates (esp. 1–2) |
| `addColumn` / `removeColumn` | Dynamic time columns | **Form Type 3 only** |
| `syncRequiredBorders` / `syncRequiredUI` | Refresh required borders without full re-render | Header |

**Pattern:** Renderer builds DOM; callbacks (`updateOutput`, setters) come from `RenderContext` defined in `components/types.ts` and filled in `index.ts`.

**Exception:** Template Types **3 and 4** still may export `render`, but much of the UI is implemented as **private methods on the class in `index.ts`** (large files).

### 7.5 React controls (different pattern)

| Control | Entry | Key handlers / components | Output |
|---------|-------|---------------------------|--------|
| Image Annotator | `index.ts` → `createRoot` | `MainControl.tsx`, `CameraCapture.tsx`, `ImageEditor.tsx`; `handleSave`, `handleCapture`, `_triggerReset`, `_debouncedNotify` | `annotatedImage` |
| QR Generator | `index.ts` → ReactDOM | `QRCodeGenerator.tsx` (`ButtonAnchor`); QR canvas + panel | `qrCodeBase64Output` |

These do **not** use the form `utils.ts` / `renderer.ts` / GUID / master-item helpers.

### 7.6 Quick “where do I change X?”

| You want to change… | Start in |
|---------------------|----------|
| GUID / font / text limits / attachment size | `components/utils.ts` |
| Field widgets / layout / modals | `components/renderer.ts` (or Template 3/4 `index.ts`) |
| Parse inputs, outputs, validation orchestration | `index.ts` |
| Data model / `RenderContext` shape | `components/types.ts` |
| Property names exposed to Power Apps | `ControlManifest.Input.xml` → `npm run refreshTypes` |
| Hierarchy tree behaviour | Sidebar `index.ts` (`buildTree`, `renderTree`) |
| Camera / annotation / QR UI | React components under that control’s `components/` (or `QRCodeGenerator.tsx`) |

### 7.7 Type-specific data helpers (forms / templates)

| Type | Structure key | Look for |
|------|---------------|----------|
| **1** | Sections + **fieldmaps** | `fieldmapsJson` / `fieldHasValue` |
| **2** | Sections + **cells** (row × column) | `cellsJson` / `cellHasValue` |
| **3** | Fieldmaps + **dynamic columns** | `addColumn` / `removeColumn` in renderer |
| **4** | **Pages** + sections + fieldmaps | `pagesJson` / page navigation in renderer or `index.ts` |

---

## 8. How to Add or Change Features

Use this as a checklist. Paths are relative to the **control source folder** unless noted.

### 8.1 Add a new input or output property

**Example:** add an input `themeAccentColor` (text) and an output `hasErrors` (boolean).

| Step | File | What to do |
|------|------|------------|
| 1 | `ControlManifest.Input.xml` | Add a `<property … />` with `usage="input"` or `usage="output"`, correct `of-type` |
| 2 | Terminal (project root) | Run `npm run refreshTypes` so `generated/ManifestTypes.d.ts` updates |
| 3 | `index.ts` | Read the new input from `this.context.parameters.themeAccentColor?.raw`; for outputs, store state and return it from `getOutputs()` |
| 4 | `components/renderer.ts` (if UI) | Pass the value via render context / use it when building DOM |
| 5 | Power Apps | After redeploy, bind the new property on the control in the app |

**Common `of-type` values:**

| Type | Use for |
|------|---------|
| `SingleLine.Text` | JSON strings, colors, modes, paths |
| `TwoOptions` | Booleans (true/false) |
| `Whole.None` | Integers (counts, heights, IDs) |

**Property snippet (manifest):**

```xml
<property
  name="themeAccentColor"
  display-name-key="ThemeAccentColor_Display"
  description-key="ThemeAccentColor_Desc"
  of-type="SingleLine.Text"
  usage="input"
  required="false" />
```

**Output snippet in `index.ts`:**

```typescript
public getOutputs(): IOutputs {
    return {
        // …existing outputs
        hasErrors: this.hasErrors,
    };
}
```

After changing the manifest, always:

```powershell
npm run refreshTypes
npm run build
```

### 8.2 Change how a property is used (no new property)

| Change | Files |
|--------|--------|
| Default value / parsing / validation | `index.ts` (getters) and/or `components/utils.ts` |
| Visual effect (color, font, layout) | `components/renderer.ts` and/or `css/*.css` |
| Output calculation | `index.ts` → `getOutputs()` |

### 8.3 Add a new field type (forms / templates)

| Step | File | What to do |
|------|------|------------|
| 1 | `components/types.ts` | Extend field-type unions / interfaces if needed |
| 2 | `components/renderer.ts` | Add a branch that renders the new control (input, select, file, etc.) and wires `onchange` |
| 3 | `components/utils.ts` | Add validation / “has value” logic if required fields must treat the new type correctly |
| 4 | `index.ts` | Ensure value is stored in records and included in `outputData` |
| 5 | `examples/` | Add a sample field map / values JSON showing the new type |

### 8.4 Change form layout or styling

| Goal | Primary file(s) |
|------|-----------------|
| Structure (sections, rows, pages) | `components/renderer.ts` |
| Inline styles / theme from properties | `components/renderer.ts` + getters in `index.ts` |
| External CSS | `css/*.css` + ensure `<css path="…" />` in `ControlManifest.Input.xml` |
| Icons | Add SVG under `assets/icons/`, register with `<img path="…" />` in the manifest, reference in renderer |

### 8.5 Change JSON input/output shape

| Step | File | What to do |
|------|------|------------|
| 1 | `components/types.ts` | Update interfaces |
| 2 | `index.ts` | Update parse / serialize logic |
| 3 | `components/renderer.ts` | Consume new fields when rendering |
| 4 | `examples/` | Update sample JSON |
| 5 | Host Power App / flows | Update anything that builds or consumes that JSON |

### 8.6 Add a CSS file or image resource

1. Place the file under `css/` or `assets/`.
2. Register it in `ControlManifest.Input.xml` under `<resources>`:

```xml
<css path="css/MyControl.css" order="1" />
<img path="assets/icons/my-icon.svg" />
```

3. Rebuild the control.

### 8.7 Rename the control / bump identity

In `ControlManifest.Input.xml`, the `<control>` attributes `constructor`, `display-name-key`, and `version` identify the control. The **class name in `index.ts` must match `constructor`**. Changing the constructor name is a breaking change for apps already using the old control — prefer a new versioned name only when intentionally shipping a new control identity.

### 8.8 Quick “where do I edit?” map

| You want to… | Edit these files |
|--------------|------------------|
| Expose a new property to Power Apps | `ControlManifest.Input.xml` → `npm run refreshTypes` → `index.ts` (+ renderer if UI) |
| Read an existing input differently | `index.ts` |
| Change UI / layout / field widgets | `components/renderer.ts` |
| Change TypeScript data models | `components/types.ts` |
| Add shared helpers | `components/utils.ts` |
| Change what is written back to the app | `index.ts` → `getOutputs()` |
| Fix sample data for testing | `example/` or `examples/` |
| Add npm package | `package.json` → `npm install` |
| Package for Dataverse import | Solution folder `ALM*Solution*` + `msbuild` (see §9–10) |

---

## 9. Build, Test, and Deploy

All commands below run from the **individual project root** (the folder that contains `package.json`), unless noted.

### 9.1 Install dependencies

```powershell
cd "C:\path\to\Almarai\LogSheetFormPCF_Type1"
npm install
```

### 9.2 Local test harness

```powershell
npm start
# or live reload:
npm run start:watch
```

Opens the PCF test harness in the browser. Paste sample JSON from `examples/` into input properties as needed.

### 9.3 Build the control

```powershell
npm run build
npm run rebuild   # clean + build
npm run lint
npm run refreshTypes   # after ControlManifest.Input.xml changes
```

### 9.4 Push to an environment (dev)

```powershell
pac pcf push --publisher-prefix almqd
```

(Requires `pac auth` against the target environment.)

### 9.5 Build a solution package (importable `.zip`)

See `Build.txt` for per-control commands. Pattern:

```powershell
cd "…\ProjectFolder\ALM…SolutionV…"
pac solution init --publisher-name "ALMQD" --publisher-prefix "almqd"   # first time only
pac solution add-reference --path "..\YourControl.pcfproj"             # first time only
msbuild /t:build /restore
```

Or from the repo root, use the batch scripts:

| Script | Builds |
|--------|--------|
| `Build-All.ps1` | Most controls listed in the script |
| `Build-LogSheets.ps1` | Log sheet form solutions |
| `Build-Templates.ps1` | Template creation solutions |
| `Build-HeaderFooter.ps1` | Header and footer solutions |

Built solution zips are typically under the solution project’s `bin\` / `pkg\` output folders after MSBuild succeeds. Import that zip into the target Dataverse environment via Power Platform / Solutions.

---

## 10. Solution Folders (ALM / CDS)

Many projects contain one or more folders named like:

- `ALMLogSheetFormType1SolutionV1`
- `ALMTemplateCreationType3SolutionV2`
- `ALMLSFormFooterSolutionV1`

These are **Power Platform solution projects** (`.cdsproj`), not the control source.

| Item | Meaning |
|------|---------|
| Multiple `…SolutionV1`, `V2`, `V3`… | Historical packaging versions; use the latest intended for release |
| `src/Other/Customizations.xml` (etc.) | Solution metadata generated/managed by tooling |
| `*.cdsproj` | MSBuild project that packages the referenced PCF into a solution |

**Do not put business logic here.** Logic stays in the control source folder (`index.ts`, `components/`, etc.). Solution folders are only for packaging and ALM.

---

## 11. Per-Control Reference

### Log sheet forms (Type 1–4)

| | Type 1 | Type 2 | Type 3 | Type 4 |
|--|--------|--------|--------|--------|
| **Layout** | Hierarchical sections | Row / cell grid | Label + multi-column inputs | Pages → sections → fields |
| **Typical inputs** | `templatesJson`, `sectionsJson`, `fieldmapsJson`, `valuesJson`, `masterItems`, `displayMode` | Similar + cell-oriented JSON | Similar | Adds `pages`-style structure |
| **Typical outputs** | `outputData`, `recordCount`, `isDirty`, `allRequiredFieldsFilled`, `requiredControlHeight` | Same pattern | Same pattern | Same pattern |
| **Docs** | `PCF_FORM_TYPE1_TECHNICAL_DOCUMENTATION.md` | `PCF_FORM_TYPE2_…` | `PCF_FORM_TYPE3_…` | `PCF_FORM_TYPE4_…` |

### Template creation (Type 1–4)

Designers that produce the JSON consumed by the matching form control. Same file roles (`index.ts`, `components/*`, manifest). See each project’s `PCF_TEMPLATE_CREATION_TYPE*_TECHNICAL_DOCUMENTATION.md` and `README_EXAMPLES.md` where present.

### Header / Footer

| Project | Source | Role |
|---------|--------|------|
| `LogsheetFormHeader` | `FormHeader/` | Renders header fields from JSON |
| `LogsheetFormFooter` | `FormFooter/` | Renders footer fields from JSON |

Same architecture: manifest → `index.ts` → `components/renderer.ts`.

### Sidebar

| Project | Source | Notes |
|---------|--------|-------|
| `PCF Sidebar` | `Sidebar/` | Uses `css/Sidebar.css` and SVG icons under `assets/icons/` |

### Image Annotator

| Project | Source | Notes |
|---------|--------|-------|
| `PCF Image Annotator` | `ImageAnnotator/` | React-based (`components/MainControl.tsx`); properties for theme, reset, camera, annotated image |

### LogsheetJSONData

Utility control: accepts form-type + various JSON inputs and outputs report/summary-related properties (`reportSummary`, `recordCount`, `downloadFormat`).

### QR-From-Git

| Project | Source | Notes |
|---------|--------|-------|
| `QR-From-Git/QR_Code_Generator` | `QRCodeGenerator/` | React-based (`QRCodeGenerator.tsx`); control `ALMQRCodeGeneratorV1`; namespace `PCFGallerySamples` |

See `QR-From-Git/QR_Code_Generator/PCF_QR_CODE_GENERATOR_TECHNICAL_DOCUMENTATION.md`. Packaged via its own solution under that folder (see `Build.txt` / `Build-All.ps1`).

---

## 12. Related Documentation

| Document | Location |
|----------|----------|
| This handover (all controls) | `PCF_CODE_HANDOVER.md` (repo root) |
| Form Type 1–4 technical docs | `LogSheetFormPCF_Type*/PCF_FORM_TYPE*_TECHNICAL_DOCUMENTATION.md` |
| Template Type 1–4 technical docs | `TemplateCreationPCF_Type*/PCF_TEMPLATE_CREATION_TYPE*_TECHNICAL_DOCUMENTATION.md` |
| Template input values reference | `TemplateCreationvalues.md` (repo root) |
| Image Annotator | `PCF Image Annotator/PCF_IMAGE_ANNOTATOR_TECHNICAL_DOCUMENTATION.md` |
| Sidebar | `PCF Sidebar/PCF_SIDEBAR_TECHNICAL_DOCUMENTATION.md` |
| QR Code Generator | `QR-From-Git/QR_Code_Generator/PCF_QR_CODE_GENERATOR_TECHNICAL_DOCUMENTATION.md` |
| Example JSON notes | `examples/` / `example/` and `README_EXAMPLES.md` / `VALUES_EXAMPLES.md` where present |
| Manual build commands | `Build.txt` |
| New PCF + solution notes | `createAndBuiltDefault.txt` |

**Note:** Header, Footer, and `LogsheetJSONData` do not have separate technical documentation; use this handover plus each control’s `ControlManifest.Input.xml` and source.

---

## Appendix A — First-time setup checklist (one control)

1. Install Node.js, `pac`, and MSBuild.
2. Open the project folder (e.g. `LogSheetFormPCF_Type1`).
3. Run `npm install`.
4. Run `npm start` and verify the harness loads.
5. Read that control’s technical documentation (if any) and the JSON under `examples/`.
6. Make a small change (e.g. a label in `renderer.ts`), run `npm run build`, confirm it compiles.
7. For deployment, use `pac pcf push` (dev) or build the `ALM*Solution*` project and import the zip.

---

## Appendix B — Safe change workflow

1. Branch / backup before large changes.
2. Prefer changing **one concern** at a time (manifest vs UI vs JSON schema).
3. After any manifest edit: `npm run refreshTypes` → fix TypeScript errors → `npm run build`.
4. Update `examples/` so the next developer can test without the live app.
5. Rebuild and re-import the solution (or push) so Power Apps sees new properties.
6. In Canvas apps, re-select / re-bind new properties on the control instance.

---

*End of handover document. For control-specific JSON contracts and field-type lists, use the per-project technical documentation files.*
