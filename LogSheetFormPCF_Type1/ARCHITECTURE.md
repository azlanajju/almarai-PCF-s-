# LogSheet Form PCF - Architecture Documentation

## Table of Contents
1. [Overview](#overview)
2. [Project Structure](#project-structure)
3. [Component Architecture](#component-architecture)
4. [Data Flow](#data-flow)
5. [Core Components](#core-components)
6. [Implementation Details](#implementation-details)
7. [Build and Deployment](#build-and-deployment)
8. [Configuration Files](#configuration-files)

---

## Overview

The **LogSheet Form PCF** is a Power Apps Component Framework (PCF) control that dynamically generates forms based on JSON input data. It supports hierarchical sections, multiple field types, and multi-record management with a tabbed interface.

### Key Features
- **Dynamic Form Generation**: Builds forms from JSON template structure
- **Hierarchical Sections**: Supports parent-child section relationships
- **Multiple Field Types**: Text, Number, Date, Dropdown, Yes/No
- **Multi-Record Support**: Create and manage multiple form records with tabs
- **Real-Time Updates**: Output updates automatically as users type
- **Theme Customization**: Customizable button and accent colors
- **Snapshot Data Storage**: Stores complete field values independently

---

## Project Structure

```
LogSheetFormPCF/
├── LogSheetFormPCF/                    # Main control directory
│   ├── ControlManifest.Input.xml       # PCF manifest (defines properties)
│   ├── index.ts                        # Main TypeScript implementation
│   └── generated/
│       └── ManifestTypes.d.ts          # Auto-generated type definitions
├── LogSheetFormPCFSolutionV6/          # Dataverse solution package
│   ├── src/Other/                      # Solution metadata
│   └── bin/Debug/                      # Compiled solution ZIP
├── out/controls/LogSheetFormPCF/        # Compiled output
│   ├── LogSheetFormPCF.js              # Bundled JavaScript
│   └── ControlManifest.xml             # Compiled manifest
├── node_modules/                       # NPM dependencies
├── package.json                        # NPM configuration
├── tsconfig.json                       # TypeScript configuration
├── pcfconfig.json                      # PCF build configuration
├── eslint.config.mjs                   # ESLint configuration
└── test_*.json                         # Test data files
```

---

## Component Architecture

### PCF Control Lifecycle

The control follows the standard PCF lifecycle:

```typescript
1. constructor()          // Object instantiation
2. init()                 // Initial setup and DOM mounting
3. updateView()           // Called when inputs change
4. getOutputs()           // Returns current output values
5. destroy()              // Cleanup on unmount
```

### Class Structure

```12:929:LogSheetFormPCF/LogSheetFormPCF/index.ts
export class LogSheetFormPCFV6 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged: () => void;
    private container: HTMLDivElement;
    
    // State
    private formStructure: FormStructure | null = null;
    private records: FormRecord[] = [];
    private currentRecordIndex = 0;
    private isInitialized = false;
    private updateTimer: number | null = null;
    private lastParsedJson: string = "";
    private lastTemplateJson: string = "";
    private lastSectionsJson: string = "";
    private lastFieldsJson: string = "";
    private lastMappingsJson: string = "";
    
    // Theme colors (with defaults)
    private get primaryButtonColor(): string {
        return this.context.parameters.primaryButtonColor?.raw?.trim() || "#0078d4";
    }
    
    private get dangerButtonColor(): string {
        return this.context.parameters.dangerButtonColor?.raw?.trim() || "#d13438";
    }
    
    private get underlineColor(): string {
        return this.context.parameters.underlineColor?.raw?.trim() || "#0078d4";
    }
    
    private get tabActiveColor(): string {
        return this.context.parameters.tabActiveColor?.raw?.trim() || "#0078d4";
    }
```

### Data Interfaces

The control uses TypeScript interfaces to define data structures:

```4:60:LogSheetFormPCF/LogSheetFormPCF/index.ts
interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    sections: Section[];
}

interface Section {
    sectionId: string;
    sectionName: string;
    parentSectionId: string | null;
    parentSectionName: string | null;
    sortOrder: number;
    fields: Field[];
    children?: Section[];
}

interface Field {
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    options?: string;
    placeholderText?: string;
    unit?: string;
    isRequired: boolean;
    minValue?: string;
    maxValue?: string;
    sortOrder: number;
}

interface FieldValue {
    sectionName: string;
    sectionSortOrder: number;
    parentSectionName: string | null;
    fieldLabel: string;
    fieldType: string;
    fieldSortOrder: number;
    value: string | number | null;
}

interface FormRecord {
    entryId: string | null;
    templateName: string;
    submittedAt: string;
    submittedBy?: string;
    remarks?: string;
    values: FieldValue[];
    isDirty: boolean;
}

interface OutputData {
    templateId: string;
    templateName: string;
    records: FormRecord[];
    recordCount: number;
    isDirty: boolean;
}
```

---

## Data Flow

### Input Processing Flow

```
1. JSON Inputs (templateJson, sectionsJson, fieldsJson, mappingsJson)
   ↓
2. Parse JSON strings → JavaScript objects
   ↓
3. Build hierarchical form structure (buildFormStructure)
   ↓
4. Create initial empty record (createNewRecord)
   ↓
5. Initialize field values (initializeEmptyValues)
   ↓
6. Render form UI (renderForm)
```

### User Interaction Flow

```
User Input (typing, selecting)
   ↓
Field value updated in FormRecord.values[]
   ↓
record.isDirty = true
   ↓
updateOutput() [debounced 300ms]
   ↓
notifyOutputChanged()
   ↓
Power Apps receives updated outputData
```

### Output Generation

```179:195:LogSheetFormPCF/LogSheetFormPCF/index.ts
    public getOutputs(): IOutputs {
        const templateId = this.formStructure?.templateId || "";
            
        const output: OutputData = {
            templateId: templateId,
            templateName: this.formStructure?.templateName || "",
            records: this.records,
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty)
        };

        return {
            outputData: JSON.stringify(output),
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty)
        };
    }
```

---

## Core Components

### 1. Initialization (`init`)

```144:168:LogSheetFormPCF/LogSheetFormPCF/index.ts
    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        
        // Set container to fill available height and enable scrolling
        this.container.style.cssText = `
            height: 100%;
            width: 100%;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        `;
        
        // Initialize with empty output
        this.updateOutput();
        
        // Load template structure
        this.loadTemplateStructure();
    }
```

**Responsibilities:**
- Store PCF context and callbacks
- Configure container styling
- Initialize output
- Load template structure from JSON inputs

### 2. Template Loading (`loadTemplateStructure`)

```219:392:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Load template structure from separate JSON inputs
    private loadTemplateStructure(): void {
        try {
            this.showLoading();

            const templateJson = this.context.parameters.templateJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldsJson = this.context.parameters.fieldsJson?.raw?.trim() || "";
            const mappingsJson = this.context.parameters.mappingsJson?.raw?.trim() || "";

            // If no JSON provided, show error
            if (!templateJson && !sectionsJson && !fieldsJson && !mappingsJson) {
                this.showError("No JSON inputs provided. Please provide at least Template JSON.");
                return;
            }

            // Parse each JSON separately
            let template: ComponentFramework.WebApi.Entity;
            let sections: ComponentFramework.WebApi.Entity[] = [];
            let fields: Array<{
                logfieldid: string;
                fieldlabel: string;
                fieldtype: string;
                options?: string | null;
                placeholdertext?: string | null;
                unit?: string | null;
                isrequired: boolean | number;
                minvalue?: string | null;
                maxvalue?: string | null;
            }> = [];
            let mappings: ComponentFramework.WebApi.Entity[] = [];

            // Parse template JSON
            if (templateJson) {
                try {
                    const templateData = JSON.parse(templateJson);
                    // Handle both single object and array
                    const templateObj = Array.isArray(templateData) ? templateData[0] : templateData;
                    template = {
                        logsheettemplateid: templateObj.logsheettemplateid || templateObj.templateid || "json-template-001",
                        templatename: templateObj.templatename || templateObj.templatename || "",
                        description: templateObj.description || undefined,
                        createdby: templateObj.createdby || undefined
                    };
                } catch (parseError) {
                    console.error("Invalid template JSON:", parseError);
                    this.showError(`Invalid template JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            } else {
                this.showError("Template JSON is required.");
                return;
            }

            // Parse sections JSON
            if (sectionsJson) {
                try {
                    const sectionsData = JSON.parse(sectionsJson);
                    sections = (Array.isArray(sectionsData) ? sectionsData : [sectionsData]).map((s: {
                        logsectionid?: string;
                        sectionid?: string;
                        sectionname: string;
                        parentsectionid?: string | null;
                        sortorder: number;
                        _logsheettemplate_value?: string;
                    }) => ({
                        logsectionid: s.logsectionid || s.sectionid || "",
                        sectionname: s.sectionname,
                        parentsectionid: s.parentsectionid || null,
                        sortorder: s.sortorder || 0,
                        _logsheettemplate_value: s._logsheettemplate_value || template.logsheettemplateid || "json-template-001"
                    }));
                } catch (parseError) {
                    console.error("Invalid sections JSON:", parseError);
                    this.showError(`Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Parse fields JSON
            if (fieldsJson) {
                try {
                    const fieldsData = JSON.parse(fieldsJson);
                    fields = Array.isArray(fieldsData) ? fieldsData : [fieldsData];
                } catch (parseError) {
                    console.error("Invalid fields JSON:", parseError);
                    this.showError(`Invalid fields JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Parse mappings JSON
            if (mappingsJson) {
                try {
                    const mappingsData = JSON.parse(mappingsJson);
                    const mappingsArray = Array.isArray(mappingsData) ? mappingsData : [mappingsData];
                    
                    // Build mappings with expanded field references
                    mappings = mappingsArray.map((m: {
                        logsectionfieldmapid?: string;
                        sectionfieldmapid?: string;
                        _logsection_value: string;
                        logfield?: {
                            logfieldid: string;
                            fieldlabel: string;
                            fieldtype: string;
                            options?: string | null;
                            placeholdertext?: string | null;
                            unit?: string | null;
                            isrequired: boolean | number;
                            minvalue?: string | null;
                            maxvalue?: string | null;
                        };
                        sortorder: number;
                    }) => {
                        // Find the field from fields array if not provided in mapping
                        const fieldId = m.logfield?.logfieldid || "";
                        const field = fields.find(f => f.logfieldid === fieldId);
                        
                        return {
                            logsectionfieldmapid: m.logsectionfieldmapid || m.sectionfieldmapid || `map-${m._logsection_value}-${fieldId}`,
                            _logsection_value: m._logsection_value,
                            logfield: m.logfield || (field ? {
                                logfieldid: field.logfieldid,
                                fieldlabel: field.fieldlabel,
                                fieldtype: field.fieldtype,
                                options: field.options || null,
                                placeholdertext: field.placeholdertext || null,
                                unit: field.unit || null,
                                isrequired: field.isrequired,
                                minvalue: field.minvalue || null,
                                maxvalue: field.maxvalue || null
                            } : null),
                            sortorder: m.sortorder || 0
                        };
                    });
                } catch (parseError) {
                    console.error("Invalid mappings JSON:", parseError);
                    this.showError(`Invalid mappings JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Store parsed JSONs for change detection
            this.lastTemplateJson = templateJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldsJson = fieldsJson;
            this.lastMappingsJson = mappingsJson;

            // Build form structure
            this.formStructure = this.buildFormStructure(
                template,
                sections,
                mappings,
                "logsheettemplate",
                "logsection",
                "logfield"
            );

            // Initialize with one empty record
            if (this.records.length === 0) {
                this.createNewRecord();
            }

            // Render form
            this.renderForm();
            this.isInitialized = true;

        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            this.showError(`Error loading template: ${errorMessage}`);
        }
    }
```

**Key Features:**
- Parses four separate JSON inputs (template, sections, fields, mappings)
- Handles both array and single object formats
- Validates JSON structure
- Merges field data from mappings and fields arrays
- Tracks JSON changes for re-rendering

### 3. Form Structure Building (`buildFormStructure`)

```394:495:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Build hierarchical form structure
    private buildFormStructure(
        template: ComponentFramework.WebApi.Entity,
        sections: ComponentFramework.WebApi.Entity[],
        mappings: ComponentFramework.WebApi.Entity[],
        templateTableName: string,
        sectionTableName: string,
        fieldTableName: string
    ): FormStructure {
        // Ensure table names are strings
        const safeTemplateTableName = String(templateTableName || "logsheettemplate");
        const safeSectionTableName = String(sectionTableName || "logsection");
        const safeFieldTableName = String(fieldTableName || "logfield");
        
        const sectionIdKey = `${safeSectionTableName}id`;
        const fieldIdKey = `${safeFieldTableName}id`;

        // Group sections by parent
        const sectionsByParent = new Map<string | null, ComponentFramework.WebApi.Entity[]>();
        sections.forEach(section => {
            const parentId = section.parentsectionid || null;
            if (!sectionsByParent.has(parentId)) {
                sectionsByParent.set(parentId, []);
            }
            sectionsByParent.get(parentId)!.push(section);
        });

        // Build tree recursively
        const buildTree = (parentId: string | null): Section[] => {
            const children = sectionsByParent.get(parentId) || [];
            
            return children
                .sort((a, b) => (a.sortorder || 0) - (b.sortorder || 0))
                .map(section => {
                    // Get fields for this section
                    const sectionRelationshipKey = `_${safeSectionTableName}_value`;
                    const fieldRelationshipKey = safeFieldTableName; // Expanded relationship
                    
                    const sectionFields = mappings
                        .filter((m) => {
                            const mappingSectionId = String(m[sectionRelationshipKey] || m._logsection_value || "");
                            const currentSectionId = String(section[sectionIdKey] || section.logsectionid || "");
                            return mappingSectionId === currentSectionId;
                        })
                        .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                        .map((m) => {
                            const field = m[fieldRelationshipKey] || m[safeFieldTableName] || m.logfield || {};
                            const fieldLabelKey = `${safeFieldTableName}label`;
                            const fieldTypeKey = `${safeFieldTableName}type`;
                            
                            return {
                                fieldId: String(field[fieldIdKey] || field.logfieldid || ""),
                                fieldLabel: String(field[fieldLabelKey] || field.fieldlabel || ""),
                                fieldType: String(field[fieldTypeKey] || field.fieldtype || "text"),
                                options: field.options ? String(field.options) : undefined,
                                placeholderText: field.placeholdertext ? String(field.placeholdertext) : undefined,
                                unit: field.unit ? String(field.unit) : undefined,
                                isRequired: field.isrequired === true || field.isrequired === 1,
                                minValue: field.minvalue ? String(field.minvalue) : undefined,
                                maxValue: field.maxvalue ? String(field.maxvalue) : undefined,
                                sortOrder: Number(m.sortorder || 0)
                            } as Field;
                        });

                    const parentSection = parentId 
                        ? sections.find(s => {
                            const sId = String(s[sectionIdKey] || s.logsectionid || "");
                            return sId === String(parentId);
                        })
                        : null;

                    const sectionNameKey = `${safeSectionTableName}name`;
                    
                    return {
                        sectionId: String(section[sectionIdKey] || section.logsectionid || ""),
                        sectionName: String(section[sectionNameKey] || section.sectionname || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        parentSectionName: parentSection ? String(parentSection[sectionNameKey] || parentSection.sectionname || "") : null,
                        sortOrder: Number(section.sortorder || 0),
                        fields: sectionFields,
                        children: buildTree(String(section[sectionIdKey] || section.logsectionid || ""))
                    } as Section;
                });
        };

        const rootSections = buildTree(null);

        const templateIdKey = `${safeTemplateTableName}id`;
        const templateNameKey = `${safeTemplateTableName}name`;
        
        // Try multiple possible field name formats (Dataverse style and JSON style)
        const templateId = template[templateIdKey] || template.logsheettemplateid || template.templateid || "";
        const templateName = template[templateNameKey] || template.templatename || "";
        const templateDescription = template.description || template.templatedescription || undefined;
        
        return {
            templateId: String(templateId),
            templateName: String(templateName),
            description: templateDescription ? String(templateDescription) : undefined,
            sections: rootSections
        };
    }
```

**Key Features:**
- Builds hierarchical section tree using recursive function
- Groups sections by parent ID using Map
- Maps fields to sections via mapping table
- Handles multiple field name formats (Dataverse vs JSON)
- Sorts sections and fields by sortOrder

### 4. Form Rendering (`renderForm`)

```565:657:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Render form
    private renderForm(): void {
        if (!this.formStructure) {
            return;
        }

        this.container.innerHTML = "";

        // Create main container with scrollable content
        const mainDiv = document.createElement("div");
        mainDiv.style.cssText = `
            height: 100%;
            width: 100%;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        `;

        // Header (fixed at top)
        const header = document.createElement("div");
        header.style.cssText = `
            flex-shrink: 0;
            padding: 20px 20px 10px 20px;
            border-bottom: 2px solid ${this.underlineColor};
            background: white;
        `;
        header.innerHTML = `
            <h2 style="margin: 0; color: #323130; font-size: 24px;">${this.formStructure.templateName}</h2>
            ${this.formStructure.description ? `<p style="margin: 5px 0 0 0; color: #605e5c; font-size: 14px;">${this.formStructure.description}</p>` : ""}
        `;
        mainDiv.appendChild(header);

        // Control buttons section (fixed)
        const controlsDiv = document.createElement("div");
        controlsDiv.style.cssText = `
            flex-shrink: 0;
            padding: 10px 20px;
            border-bottom: 1px solid #edebe9;
            background: white;
        `;

        // Tabs for records
        if (this.records.length > 1) {
            const tabsDiv = this.createTabs();
            controlsDiv.appendChild(tabsDiv);
        }

        // Add Record button
        const addButton = document.createElement("button");
        addButton.textContent = "+ Add Record";
        addButton.style.cssText = `margin-bottom: 10px; padding: 8px 16px; background: ${this.primaryButtonColor}; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px;`;
        addButton.onclick = () => {
            this.createNewRecord();
            this.renderForm();
            this.updateOutput();
        };
        controlsDiv.appendChild(addButton);

        // Delete current record button (if more than one)
        if (this.records.length > 1) {
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete Current Record";
            deleteButton.style.cssText = `margin-bottom: 10px; padding: 8px 16px; background: ${this.dangerButtonColor}; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px;`;
            deleteButton.onclick = () => {
                if (confirm("Are you sure you want to delete this record?")) {
                    this.records.splice(this.currentRecordIndex, 1);
                    if (this.currentRecordIndex >= this.records.length) {
                        this.currentRecordIndex = this.records.length - 1;
                    }
                    this.renderForm();
                    this.updateOutput();
                }
            };
            controlsDiv.appendChild(deleteButton);
        }

        mainDiv.appendChild(controlsDiv);

        // Scrollable form content area
        const formDiv = document.createElement("div");
        formDiv.id = "form-content";
        formDiv.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 20px;
        `;
        this.renderRecordForm(formDiv, this.records[this.currentRecordIndex]);
        mainDiv.appendChild(formDiv);

        this.container.appendChild(mainDiv);
    }
```

**UI Structure:**
```
┌─────────────────────────────────┐
│ Header (Template Name)          │ ← Fixed
├─────────────────────────────────┤
│ Tabs | Add Record | Delete      │ ← Fixed
├─────────────────────────────────┤
│                                 │
│  Scrollable Form Content        │ ← Scrollable
│  - Remarks                      │
│  - Sections (collapsible)       │
│    - Fields                     │
│                                 │
└─────────────────────────────────┘
```

### 5. Field Rendering (`renderField`)

```798:897:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Render field
    private renderField(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const fieldDiv = document.createElement("div");
        fieldDiv.style.cssText = "margin-bottom: 15px;";

        const label = document.createElement("label");
        label.textContent = field.fieldLabel + (field.isRequired ? " *" : "");
        label.style.cssText = "display: block; margin-bottom: 5px; font-weight: 500; color: #323130;";

        let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

        switch (field.fieldType.toLowerCase()) {
            case "text":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).placeholder = field.placeholderText || "";
                break;

            case "number":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                if (field.minValue) (input as HTMLInputElement).min = field.minValue;
                if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
                break;

            case "date":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "date";
                break;

            case "dropdown": {
                input = document.createElement("select");
                const options = field.options?.split(",") || [];
                options.forEach(opt => {
                    const option = document.createElement("option");
                    option.value = opt.trim();
                    option.textContent = opt.trim();
                    (input as HTMLSelectElement).appendChild(option);
                });
                break;
            }

            case "yesno": {
                input = document.createElement("select");
                const yesOption = document.createElement("option");
                yesOption.value = "Yes";
                yesOption.textContent = "Yes";
                const noOption = document.createElement("option");
                noOption.value = "No";
                noOption.textContent = "No";
                (input as HTMLSelectElement).appendChild(yesOption);
                (input as HTMLSelectElement).appendChild(noOption);
                break;
            }

            default:
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
        }

        input.style.cssText = `
            width: 100%;
            padding: 8px;
            border: 1px solid #8a8886;
            border-radius: 4px;
            font-size: 14px;
            box-sizing: border-box;
        `;

        // Set value
        if (field.fieldType.toLowerCase() === "date" && fieldValue.value) {
            const dateValue = typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
            (input as HTMLInputElement).value = dateValue.split("T")[0];
        } else {
            input.value = fieldValue.value ? String(fieldValue.value) : "";
        }

        // Update on change
        input.oninput = () => {
            if (field.fieldType.toLowerCase() === "date") {
                fieldValue.value = (input as HTMLInputElement).value ? new Date((input as HTMLInputElement).value).toISOString() : "";
            } else {
                fieldValue.value = input.value;
            }
            record.isDirty = true;
            this.updateOutput();
        };

        fieldDiv.appendChild(label);
        fieldDiv.appendChild(input);

        if (field.unit) {
            const unitSpan = document.createElement("span");
            unitSpan.textContent = ` (${field.unit})`;
            unitSpan.style.cssText = "color: #605e5c; font-size: 12px;";
            label.appendChild(unitSpan);
        }

        return fieldDiv;
    }
```

**Supported Field Types:**
- **text**: Standard text input
- **number**: Number input with min/max validation
- **date**: Date picker (converts to ISO format)
- **dropdown**: Select with comma-separated options
- **yesno**: Select with Yes/No options

---

## Implementation Details

### Change Detection

The control tracks JSON input changes to avoid unnecessary re-renders:

```203:215:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Check if any JSON input changed
    private hasFormDataChanged(): boolean {
        const currentTemplateJson = this.context.parameters.templateJson?.raw?.trim() || "";
        const currentSectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const currentFieldsJson = this.context.parameters.fieldsJson?.raw?.trim() || "";
        const currentMappingsJson = this.context.parameters.mappingsJson?.raw?.trim() || "";
        
        // Check if any input changed
        return currentTemplateJson !== this.lastTemplateJson ||
               currentSectionsJson !== this.lastSectionsJson ||
               currentFieldsJson !== this.lastFieldsJson ||
               currentMappingsJson !== this.lastMappingsJson;
    }
```

### Output Debouncing

Output updates are debounced to prevent excessive Power Apps updates:

```899:909:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Update output (with debouncing)
    private updateOutput(): void {
        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
        }

        this.updateTimer = window.setTimeout(() => {
            this.notifyOutputChanged();
            this.updateTimer = null;
        }, 300);
    }
```

### Record Management

```497:511:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Create new record
    private createNewRecord(): void {
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure?.templateName || "",
            submittedAt: new Date().toISOString(),
            submittedBy: this.context.userSettings.userName,
            remarks: "",
            values: this.initializeEmptyValues(),
            isDirty: false
        };

        this.records.push(newRecord);
        this.currentRecordIndex = this.records.length - 1;
    }
```

### Empty Value Initialization

```513:547:LogSheetFormPCF/LogSheetFormPCF/index.ts
    // Initialize empty values for all fields
    private initializeEmptyValues(): FieldValue[] {
        const values: FieldValue[] = [];

        const collectFields = (sections: Section[], parentSectionName: string | null = null) => {
            sections.forEach(section => {
                section.fields.forEach(field => {
                    values.push({
                        sectionName: section.sectionName,
                        sectionSortOrder: section.sortOrder,
                        parentSectionName: parentSectionName,
                        fieldLabel: field.fieldLabel,
                        fieldType: field.fieldType,
                        fieldSortOrder: field.sortOrder,
                        value: this.getDefaultValue(field.fieldType)
                    });
                });

                if (section.children) {
                    collectFields(section.children, section.sectionName);
                }
            });
        };

        if (this.formStructure) {
            collectFields(this.formStructure.sections);
        }

        return values.sort((a, b) => {
            if (a.sectionSortOrder !== b.sectionSortOrder) {
                return a.sectionSortOrder - b.sectionSortOrder;
            }
            return a.fieldSortOrder - b.fieldSortOrder;
        });
    }
```

---

## Build and Deployment

### Development Build

```bash
npm run build
```

Compiles TypeScript to JavaScript and bundles with webpack.

### Local Testing

```bash
npm start
```

Starts the PCF test harness for local development.

### Production Build

```bash
npm run rebuild
```

Cleans previous build and creates production bundle.

### Packaging for Dataverse

```bash
pac pcf pack --packagezipfile LogSheetFormPCF.zip
```

Creates a solution package for import into Dataverse.

---

## Configuration Files

### ControlManifest.Input.xml

Defines the control's properties and metadata:

```1:57:LogSheetFormPCF/LogSheetFormPCF/ControlManifest.Input.xml
<?xml version="1.0" encoding="utf-8" ?>
<manifest>
  <control namespace="LogSheet" constructor="LogSheetFormPCFV6" version="0.0.1" display-name-key="LogSheetFormPCFV6" description-key="LogSheetFormPCFV6 description" control-type="standard" >
    <!--external-service-usage node declares whether this 3rd party PCF control is using external service or not, if yes, this control will be considered as premium and please also add the external domain it is using.
    If it is not using any external service, please set the enabled="false" and DO NOT add any domain below. The "enabled" will be false by default.
    Example1:
      <external-service-usage enabled="true">
        <domain>www.Microsoft.com</domain>
      </external-service-usage>
    Example2:
      <external-service-usage enabled="false">
      </external-service-usage>
    -->
    <external-service-usage enabled="false">
      <!--UNCOMMENT TO ADD EXTERNAL DOMAINS
      <domain></domain>
      <domain></domain>
      -->
    </external-service-usage>
    <!-- Input Properties -->
    <!-- Separate JSON inputs for each table - easier to filter and manage -->
    <property name="templateJson" display-name-key="TemplateJson_Display" description-key="TemplateJson_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="sectionsJson" display-name-key="SectionsJson_Display" description-key="SectionsJson_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="fieldsJson" display-name-key="FieldsJson_Display" description-key="FieldsJson_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="mappingsJson" display-name-key="MappingsJson_Display" description-key="MappingsJson_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    
    <!-- Theme Customization Properties -->
    <property name="primaryButtonColor" display-name-key="PrimaryButtonColor_Display" description-key="PrimaryButtonColor_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="dangerButtonColor" display-name-key="DangerButtonColor_Display" description-key="DangerButtonColor_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="underlineColor" display-name-key="UnderlineColor_Display" description-key="UnderlineColor_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    <property name="tabActiveColor" display-name-key="TabActiveColor_Display" description-key="TabActiveColor_Desc" of-type="SingleLine.Text" usage="input" required="false" />
    
    <!-- Output Properties -->
    <property name="outputData" display-name-key="OutputData_Display" description-key="OutputData_Desc" of-type="SingleLine.Text" usage="output" required="false" />
    <property name="recordCount" display-name-key="RecordCount_Display" description-key="RecordCount_Desc" of-type="Whole.None" usage="output" required="false" />
    <property name="isDirty" display-name-key="IsDirty_Display" description-key="IsDirty_Desc" of-type="TwoOptions" usage="output" required="false" />
    <!--
      Property node's of-type attribute can be of-type-group attribute.
      Example:
      <type-group name="numbers">
        <type>Whole.None</type>
        <type>Currency</type>
        <type>FP</type>
        <type>Decimal</type>
      </type-group>
      <property name="sampleProperty" display-name-key="Property_Display_Key" description-key="Property_Desc_Key" of-type-group="numbers" usage="bound" required="true" />
    -->
    <resources>
      <code path="index.ts" order="1"/>
      <!-- UNCOMMENT TO ADD MORE RESOURCES
      <css path="css/LogSheetFormPCFV6.css" order="1" />
      <resx path="strings/LogSheetFormPCFV6.1033.resx" version="1.0.0" />
      -->
    </resources>
  </control>
</manifest>
```

**Input Properties:**
- `templateJson`: Template metadata (name, description, ID)
- `sectionsJson`: Section definitions with hierarchy
- `fieldsJson`: Field definitions (types, validation)
- `mappingsJson`: Section-to-field mappings
- Theme colors: `primaryButtonColor`, `dangerButtonColor`, `underlineColor`, `tabActiveColor`

**Output Properties:**
- `outputData`: Complete JSON string of all records
- `recordCount`: Number of records
- `isDirty`: Boolean indicating unsaved changes

### package.json

```1:29:LogSheetFormPCF/package.json
{
  "name": "pcf-project",
  "version": "1.0.0",
  "description": "Project containing your PowerApps Component Framework (PCF) control.",
  "scripts": {
    "build": "pcf-scripts build",
    "clean": "pcf-scripts clean",
    "lint": "pcf-scripts lint",
    "lint:fix": "pcf-scripts lint fix",
    "rebuild": "pcf-scripts rebuild",
    "start": "pcf-scripts start",
    "start:watch": "pcf-scripts start watch",
    "refreshTypes": "pcf-scripts refreshTypes"
  },
  "dependencies": {
  },
  "devDependencies": {
    "@eslint/js": "^9.25.1",
    "@microsoft/eslint-plugin-power-apps": "^0.2.51",
    "@types/node": "^18.19.86",
    "@types/powerapps-component-framework": "^1.3.16",
    "eslint-plugin-promise": "^7.1.0",
    "globals": "^15.15.0",
    "pcf-scripts": "^1",
    "pcf-start": "^1",
    "typescript": "^5.8.3",
    "typescript-eslint": "8.44.0"
  }
}
```

### tsconfig.json

```1:6:LogSheetFormPCF/tsconfig.json
{
    "extends": "./node_modules/pcf-scripts/tsconfig_base.json",
    "compilerOptions": {
        "typeRoots": ["node_modules/@types"]
    }
}
```

---

## Key Design Patterns

### 1. **Separation of Concerns**
- Data parsing separate from rendering
- State management separate from UI updates
- Output generation separate from input processing

### 2. **Recursive Tree Building**
- Hierarchical sections built using recursive function
- Supports unlimited nesting levels

### 3. **Change Detection**
- Tracks JSON input changes to avoid unnecessary re-renders
- Only rebuilds structure when inputs actually change

### 4. **Debounced Updates**
- Output updates debounced to prevent performance issues
- 300ms delay balances responsiveness and efficiency

### 5. **Snapshot Data Storage**
- Field values stored as text snapshots
- Independent of form structure changes
- Allows template modifications without data loss

---

## Testing

### Test Data Files

The project includes test JSON files:
- `test_template.json`: Sample template
- `test_sections.json`: Sample sections with hierarchy
- `test_fields.json`: Sample field definitions
- `test_mappings.json`: Sample section-field mappings

### Using Test Data

In Power Apps, set the JSON inputs:

```powerapps
PCFControl.TemplateJson = JSON(test_template, JSONFormat.Compact)
PCFControl.SectionsJson = JSON(test_sections, JSONFormat.Compact)
PCFControl.FieldsJson = JSON(test_fields, JSONFormat.Compact)
PCFControl.MappingsJson = JSON(test_mappings, JSONFormat.Compact)
```

---

## Performance Considerations

1. **Debounced Output Updates**: 300ms delay prevents excessive Power Apps updates
2. **Change Detection**: Only re-renders when JSON inputs actually change
3. **Virtual Scrolling**: Form content area is scrollable, header/controls fixed
4. **Lazy Rendering**: Only current record is fully rendered
5. **Efficient Tree Building**: Uses Map for O(1) parent lookups

---

## Future Enhancements

Potential improvements:
- Validation feedback (visual indicators for required fields)
- Field-level error messages
- Save/load records from Dataverse
- Export to Excel/CSV
- Print functionality
- Undo/redo support
- Field dependencies (show/hide based on other fields)
- Custom field types (file upload, rich text)

---

## Conclusion

The LogSheet Form PCF is a robust, dynamic form generation control that demonstrates:
- Clean TypeScript architecture
- Efficient data processing
- Flexible UI rendering
- Real-time data synchronization
- Multi-record management

The control is production-ready and can be extended with additional features as needed.

