# PCF Image Annotator — Technical Documentation

**Control name:** `ALMImageAnnotatorV2`  
**Namespace:** `ImageControls`  
**Project folder:** `PCF Image Annotator`  
**MSBuild project:** `PCF Advaced Camera Control.pcfproj`

This control captures photos from the device camera (or file upload), then lets users annotate images with draw, shapes, text, and crop tools. The final image is exported as a **base64 PNG data URL** bound to `annotatedImage`.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Prerequisites](#2-prerequisites)
3. [Project Folder Structure](#3-project-folder-structure)
4. [NPM Package Installation](#4-npm-package-installation)
5. [Build and Development Commands](#5-build-and-development-commands)
6. [Control Manifest — Inputs and Outputs](#6-control-manifest--inputs-and-outputs)
7. [UI Workflow](#7-ui-workflow)
8. [Code Architecture](#8-code-architecture)
9. [Property Reference](#9-property-reference)
10. [Reset Behavior](#10-reset-behavior)
11. [Local Testing (Test Harness)](#11-local-testing-test-harness)
12. [Deploying to Power Apps](#12-deploying-to-power-apps)

---

## 1. Overview

| Item | Detail |
|------|--------|
| **Purpose** | Capture and annotate images for log sheets, inspections, attachments |
| **Framework** | PCF (TypeScript + React 19) |
| **Canvas library** | Fabric.js 6 (`fabric`) |
| **Modes** | Camera capture → Image editor |
| **Output** | Base64 PNG string (`data:image/png;base64,...`) on `annotatedImage` |
| **Camera** | Optional via `showCamera`; supports device switching and file upload fallback |

---

## 2. Prerequisites

| Tool | Recommended version | Purpose |
|------|---------------------|---------|
| **Node.js** | LTS (18.x or 20.x) | npm / PCF toolchain |
| **npm** | Bundled | Dependencies |
| **Power Platform CLI** | Latest | Build and deploy |
| **Visual Studio / VS Code** | Optional | Development |
| **.NET Framework** | 4.6.2+ | MSBuild (`.pcfproj`) |

**Runtime:** Browser with camera access (`getUserMedia`) for live capture, or file upload when camera is unavailable.

---

## 3. Project Folder Structure

```
PCF Image Annotator/
├── PCF Advaced Camera Control.pcfproj
├── package.json
├── pcfconfig.json
├── tsconfig.json
├── eslint.config.mjs
└── ImageAnnotator/
    ├── ControlManifest.Input.xml
    ├── index.ts                    # PCF control class
    └── components/
        ├── MainControl.tsx         # Camera ↔ Editor mode switch
        ├── CameraCapture.tsx       # Webcam / upload
        └── ImageEditor.tsx         # Fabric.js annotation tools
```

---

## 4. NPM Package Installation

```powershell
cd "C:\path\to\PCF Image Annotator"
npm install
npm run build
```

| Package | Role |
|---------|------|
| `react` / `react-dom` | UI components |
| `fabric` | Canvas drawing, shapes, crop |
| `pcf-scripts` / `pcf-start` | Build and test harness |
| `typescript` | Compilation |

---

## 5. Build and Development Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npm run build` | Build → `out/controls` |
| `npm run start` | Test harness |
| `npm run start:watch` | Harness + watch |
| `npm run rebuild` | Clean + build |
| `npm run lint` | ESLint |

---

## 6. Control Manifest — Inputs and Outputs

### 6.1 Bound properties

| Property | Type | Required | Description |
|----------|------|----------|-------------|
| `sampleProperty` | Text | Yes | Bound field (template legacy; bind to a text column) |
| `annotatedImage` | Text | No | **Output field** — base64 PNG data URL of captured/annotated image |

### 6.2 Input properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `themeColor` | Text | `#0078d4` | Primary button / tool color |
| `buttonTextColor` | Text | `#ffffff` | Button label color |
| `buttonRadius` | Whole number | `4` | Button border radius (px) |
| `resetControl` | TwoOptions | — | Pulse `true` to reset (Model-driven apps) |
| `resetToken` | Text | — | Change value to trigger reset (recommended for Canvas apps) |
| `showCamera` | TwoOptions | — | `false` hides camera; upload-only mode |

### 6.3 Outputs (`getOutputs`)

| Property | Description |
|----------|-------------|
| `annotatedImage` | Latest base64 PNG string; cleared on reset and when camera opens |

---

## 7. UI Workflow

```mermaid
flowchart LR
    A[Camera / Upload] -->|Capture| B[Image Editor]
    B -->|Save annotations| C[annotatedImage output]
    B -->|Cancel| A
    D[resetControl / resetToken] --> A
```

### Camera mode (`CameraCapture.tsx`)

- Lists available video input devices; user can switch cameras.
- Captures frame to base64 JPEG/PNG.
- File upload fallback when camera unavailable or `showCamera` is false.

### Editor mode (`ImageEditor.tsx`)

| Tool | Description |
|------|-------------|
| **Draw** | Freehand pencil (Fabric `PencilBrush`) |
| **Rectangle** | Add rectangle shape |
| **Circle** | Add circle shape |
| **Text** | Add editable text (IText) |
| **Crop** | Draw crop region and apply |
| **Select** | Move/modify objects |

Annotations auto-save to output with 500ms debounce. Color picker uses `themeColor` as default stroke color.

---

## 8. Code Architecture

```mermaid
flowchart TD
    index[index.ts ALMImageAnnotatorV2] --> root[React createRoot]
    root --> MainControl[MainControl.tsx]
    MainControl --> Camera[CameraCapture]
    MainControl --> Editor[ImageEditor]
    Editor --> Fabric[Fabric.js Canvas]
    index --> outputs[getOutputs annotatedImage]
```

| File | Role |
|------|------|
| `index.ts` | PCF lifecycle, theme/reset handling, debounced `notifyOutputChanged` |
| `MainControl.tsx` | State machine: `camera` ↔ `editor` |
| `CameraCapture.tsx` | `getUserMedia`, device enumeration, capture |
| `ImageEditor.tsx` | Fabric canvas init, tools, crop, live PNG export |

Container dimensions come from `context.mode.allocatedWidth/Height` for responsive canvas sizing.

---

## 9. Property Reference

### Theme example (Canvas app inputs)

```
themeColor:       "#002581"
buttonTextColor:  "#ffffff"
buttonRadius:     8
showCamera:       true
```

### Output format

`annotatedImage` value example (truncated):

```
data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...
```

Store in a Dataverse text column or pass to an attachment upload flow. Empty string when reset or camera opens.

---

## 10. Reset Behavior

Two reset mechanisms (use one or both):

| Input | Best for | Behavior |
|-------|----------|----------|
| `resetControl` | Model-driven | Rising edge `false → true` clears image and returns to camera |
| `resetToken` | Canvas apps | Any **change** to non-empty token triggers reset (avoids missed boolean pulses) |

On reset: `annotatedImage` → `""`, UI returns to camera mode, `resetKey` increments for React remount.

---

## 11. Local Testing (Test Harness)

1. `npm run start`
2. Grant camera permission in the browser when prompted.
3. Capture an image, annotate, and verify `annotatedImage` in bound/output field.
4. Test `resetToken` by changing its value in harness properties.

---

## 12. Deploying to Power Apps

1. `npm run build` → import solution component.
2. Bind `annotatedImage` to a text column (stores base64) or handle in `OnChange`.
3. Set theme inputs to match app branding.
4. In Canvas apps, wire `resetToken` to `GUID()` or a counter to clear the control between records.

**Note:** Large base64 strings may hit column size limits; consider uploading to SharePoint/Dataverse file storage and storing a URL instead.

---

## Document revision

| Version | Date | Notes |
|---------|------|-------|
| 1.0 | May 2026 | Initial Image Annotator documentation |
