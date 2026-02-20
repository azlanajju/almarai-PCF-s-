import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces for Type 3 (Dynamic columns - one label, multiple inputs)
interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    sections: Section[];
    fields: Field[];
    fieldMaps: FieldMap[];
}

interface Section {
    sectionId: string;
    sectionName: string;
    templateId: string;
    parentSectionId: string | null;
    sortOrder: number;
}

interface Field {
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    options?: string | null;
    placeholderText?: string | null;
    unit?: string | null;
    minValue?: string | null;
    maxValue?: string | null;
    isRequired?: boolean | number | null;
}

interface FieldMap {
    sectionFieldMapId: string;
    sectionId: string;
    fieldId: string;
    sortOrder: number;
}

interface FieldValue {
    sectionId: string;
    sectionName: string;
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    columnId: string; // Dynamic column ID (e.g., "09:00 AM", "04:26 PM")
    value: string | number | boolean | null;
    // For attachments: store full file data temporarily for new uploads
    _fileData?: {
        fileId: string;
        fileName: string;
        fileSize: number;
        fileType: string;
        base64: string;
    };
}

interface FormRecord {
    entryId: string | null;
    templateName: string;
    submittedAt: string;
    submittedBy?: string;
    values: FieldValue[];
    columns?: string[]; // Legacy: kept for backward compatibility
    sectionColumns?: Record<string, string[]>; // Section-specific columns (sectionId -> columns[])
    isDirty: boolean;
}

interface OutputData {
    templateId: string;
    templateName: string;
    records: FormRecord[];
    recordCount: number;
    isDirty: boolean;
}

type MasterItemsData = Record<string, {
    Items: string[] | Array<{ key: string; link: string }>;
}>;

export class ALM_LogSheetFormPCFType3V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    
    // State
    private formStructure: FormStructure | null = null;
    private records: FormRecord[] = [];
    private currentRecordIndex = 0;
    private isInitialized = false;
    private updateTimer: number | null = null;
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastFieldMapsJson = "";
    private masterItemsData: MasterItemsData | null = null;
    private lastValuesJson = "";
    private lastShowRequiredBorders: boolean | null = null;
    private isUpdatingValues = false;
    private focusedElementId: string | null = null;
    
    // UI theme (aligned with Type 1 & Type 2: Inter font, #004687 primary, #FF3B30 danger)
    private readonly primaryButtonColor = "#004687";
    private readonly dangerButtonColor = "#FF3B30";
    private readonly headerBackgroundColor = "rgb(245, 245, 247)";
    
    private get isViewMode(): boolean {
        const mode = this.context.parameters.displayMode?.raw?.trim()?.toLowerCase();
        return mode === "view" || mode === "readonly";
    }
    
    // Add-record property removed: form is always single record
    private get showAddRecordButton(): boolean {
        return false;
    }

    private get showRequiredBorders(): boolean {
        return this.context.parameters.showRequiredBorders?.raw || false;
    }

    private get fontSize(): number {
        const raw = this.context.parameters.fontSize?.raw?.trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return (isNaN(n) || n < 6 || n > 72) ? 10 : n;
    }

    // Generate a unique GUID
    private generateGuid(): string {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    /** Bin/trash icon SVG (stroke uses currentColor to match button) */
    private get binIconSvg(): string {
        return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 4H14" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.66675 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.33325 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }

    // Get file link from master data by fileId
    // Always uses "Attachments" category, ignores fieldLabel parameter
    private getFileLinkFromMaster(fieldLabel: string, fileId: string): string | null {
        const masterData = this.masterItemsData;
        if (!masterData || !fileId) {
            return null;
        }

        // Always use "Attachments" category for all attachment fields
        const categoryKey = "Attachments";

        if (masterData[categoryKey] && masterData[categoryKey].Items) {
            const items = masterData[categoryKey].Items;
            // Check if items are objects with key and link
            if (items.length > 0 && typeof items[0] === 'object' && items[0] !== null && !Array.isArray(items[0])) {
                const fileItem = items.find((item: any) => {
                    return item && typeof item === 'object' && 'key' in item && item.key === fileId;
                }) as { key: string; link: string } | undefined;
                if (fileItem && 'link' in fileItem && typeof fileItem.link === 'string') {
                    return String(fileItem.link);
                }
            }
        }

        return null;
    }

    // Get file name from master data by fileId (Attachments items with key/name/link)
    private getFileNameFromMaster(fileId: string): string | null {
        const masterData = this.masterItemsData;
        if (!masterData || !fileId) {
            return null;
        }
        const categoryKey = "Attachments";
        if (masterData[categoryKey] && masterData[categoryKey].Items) {
            const items = masterData[categoryKey].Items;
            if (items.length > 0 && typeof items[0] === 'object' && items[0] !== null && !Array.isArray(items[0])) {
                const fileItem = items.find((item: any) =>
                    item && typeof item === 'object' && 'key' in item && item.key === fileId
                ) as { key: string; name?: string } | undefined;
                if (fileItem && 'name' in fileItem && typeof fileItem.name === 'string' && fileItem.name.trim()) {
                    return String(fileItem.name).trim();
                }
            }
        }
        return null;
    }

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        
        // Check if JSON inputs have changed
        const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
        const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const fieldMapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
        const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
        const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";
        
        const structureChanged = 
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            fieldMapsJson !== this.lastFieldMapsJson ||
            masterItemsJson !== (this.context.parameters.masterItems?.raw?.trim() || "");
        
        const valuesChanged = valuesJson !== this.lastValuesJson;
        const currentShowRequiredBorders = this.showRequiredBorders;
        const showRequiredBordersChanged = this.lastShowRequiredBorders !== null && 
            this.lastShowRequiredBorders !== currentShowRequiredBorders;
        
        // Only reload structure if it changed
        if (structureChanged || !this.isInitialized) {
            this.loadTemplateStructure();
        }
        
        // Only reload values if they changed from external source (not from our own updates)
        if (valuesChanged && !this.isUpdatingValues && valuesJson && valuesJson !== "") {
            this.loadValuesFromJson(valuesJson);
        }
        
        // Re-render if structure changed, not initialized, values changed, or showRequiredBorders changed
        if (structureChanged || !this.isInitialized) {
            this.renderForm();
        } else if (valuesChanged && !this.isUpdatingValues) {
            this.renderForm();
            this.restoreFocus();
        } else if (showRequiredBordersChanged) {
            this.renderForm();
            this.restoreFocus();
        }
        
        this.lastShowRequiredBorders = currentShowRequiredBorders;
        this.isUpdatingValues = false;
        this.lastValuesJson = valuesJson;
    }

    public getOutputs(): IOutputs {
        // Convert records to output format with proper attachment handling
        const outputRecords = this.records.map(record => ({
            entryId: record.entryId,
            templateName: record.templateName,
            submittedAt: record.submittedAt,
            submittedBy: record.submittedBy,
            values: record.values.map(v => {
                // For attachment fields, output full JSON with fileId if available
                let outputValue = v.value;
                if ((v.fieldType.toLowerCase() === "attachment" || v.fieldType.toLowerCase() === "file") && v._fileData) {
                    // New upload: output full file data with fileId
                    outputValue = JSON.stringify(v._fileData);
                }
                
                return {
                    sectionId: v.sectionId,
                    sectionName: v.sectionName,
                    fieldId: v.fieldId,
                    fieldLabel: v.fieldLabel,
                    fieldType: v.fieldType,
                    columnId: v.columnId,
                    value: outputValue
                };
            }),
            columns: record.columns,
            sectionColumns: record.sectionColumns,
            isDirty: record.isDirty
        }));
        
        const output: OutputData = {
            templateId: this.formStructure?.templateId || "",
            templateName: this.formStructure?.templateName || "",
            records: outputRecords,
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty)
        };
        
        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();
        return {
            outputData: JSON.stringify(output),
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty),
            allRequiredFieldsFilled: allRequiredFieldsFilled
        };
    }

    // Check if all required fields are filled (for current record and all columns)
    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || this.records.length === 0) {
            return false;
        }
        const fields = this.formStructure.fields || [];
        const fieldMaps = this.formStructure.fieldMaps || [];
        const requiredFieldIds = new Set<string>();
        fields.forEach(f => {
            if (f.isRequired) {
                requiredFieldIds.add(f.fieldId);
            }
        });
        if (requiredFieldIds.size === 0) {
            return true;
        }
        for (const record of this.records) {
            for (const fm of fieldMaps) {
                if (!requiredFieldIds.has(fm.fieldId)) continue;
                const field = fields.find(f => f.fieldId === fm.fieldId);
                if (!field) continue;
                const columns = this.getColumnsForSection(record, fm.sectionId);
                for (const columnId of columns) {
                    const fv = record.values.find(
                        v => v.sectionId === fm.sectionId && v.fieldId === fm.fieldId && v.columnId === columnId
                    );
                    if (!fv || !this.fieldValueHasValue(field, fv)) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    private fieldValueHasValue(field: Field, fv: FieldValue): boolean {
        const type = (field.fieldType || "").toLowerCase();
        if (type === "attachment" || type === "file") {
            return !!(fv.value || fv._fileData);
        }
        if (type === "checkbox" || type === "yesno") {
            return true; // checked or unchecked is valid
        }
        if (type === "number" || type === "continuous") {
            return fv.value !== null && fv.value !== undefined && !Number.isNaN(Number(fv.value));
        }
        return fv.value !== null && fv.value !== undefined && String(fv.value).trim() !== "";
    }

    public destroy(): void {
        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
        }
    }

    // Load template structure from JSON
    private loadTemplateStructure(): void {
        try {
            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldMapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
            const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";

            if (!templatesJson || !sectionsJson || !fieldMapsJson) {
                this.showError("Please provide Templates, Sections, and FieldMaps JSON inputs.");
                return;
            }

            // Parse templates JSON
            let template: ComponentFramework.WebApi.Entity;
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                template = {
                    templateid: templateObj.templateid || "json-template-001",
                    templatename: templateObj.templatename || "Template",
                    description: templateObj.description || "",
                };
            } catch (parseError) {
                console.error("Invalid templates JSON:", parseError);
                this.showError(`Invalid templates JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Parse sections JSON
            let sections: Section[] = [];
            try {
                const sectionsData = JSON.parse(sectionsJson);
                const sectionsArray = Array.isArray(sectionsData) ? sectionsData : [sectionsData];
                sections = sectionsArray.map((section: {
                    sectionid: string;
                    sectionname: string;
                    templateid: string;
                    parentsectionid: string | null;
                    sortorder: number;
                }) => ({
                    sectionId: String(section.sectionid || ""),
                    sectionName: String(section.sectionname || ""),
                    templateId: String(section.templateid || ""),
                    parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                    sortOrder: Number(section.sortorder || 0)
                })).sort((a, b) => a.sortOrder - b.sortOrder);
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
                this.showError(`Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Parse fieldMaps JSON - need to get fields from fieldMaps
            let fieldMaps: FieldMap[] = [];
            let fields: Field[] = [];
            try {
                const fieldMapsData = JSON.parse(fieldMapsJson);
                const fieldMapsArray = Array.isArray(fieldMapsData) ? fieldMapsData : [fieldMapsData];
                
                fieldMaps = fieldMapsArray.map((fm: {
                    sectionfieldmapid: string;
                    sectionid: string;
                    fieldid: string;
                    sortorder: number;
                }) => ({
                    sectionFieldMapId: String(fm.sectionfieldmapid || ""),
                    sectionId: String(fm.sectionid || ""),
                    fieldId: String(fm.fieldid || ""),
                    sortOrder: Number(fm.sortorder || 0)
                }));

                // Extract unique fields from fieldMaps (fields should be in fieldMaps with field details)
                // For now, we'll need fields to be provided separately or embedded in fieldMaps
                // Let's assume fields are embedded in fieldMaps for now
                const fieldMap = new Map<string, Field>();
                fieldMapsArray.forEach((fm: {
                    fieldid: string;
                    fieldlabel?: string;
                    fieldtype?: string;
                    options?: string | null;
                    placeholders?: string | null;
                    unit?: string | null;
                    minvalue?: string | null;
                    maxvalue?: string | null;
                    isrequired?: boolean | number | null;
                }) => {
                    if (!fieldMap.has(fm.fieldid)) {
                        fieldMap.set(fm.fieldid, {
                            fieldId: String(fm.fieldid || ""),
                            fieldLabel: String(fm.fieldlabel || ""),
                            fieldType: String(fm.fieldtype || "text"),
                            options: fm.options || null,
                            placeholderText: fm.placeholders || null,
                            unit: fm.unit || null,
                            minValue: fm.minvalue || null,
                            maxValue: fm.maxvalue || null,
                            isRequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1"
                        });
                    }
                });
                fields = Array.from(fieldMap.values());
            } catch (parseError) {
                console.error("Invalid fieldMaps JSON:", parseError);
                this.showError(`Invalid fieldMaps JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Parse master items JSON
            if (masterItemsJson) {
                try {
                    this.masterItemsData = JSON.parse(masterItemsJson);
                } catch (parseError) {
                    console.error("Invalid masterItems JSON:", parseError);
                    // Don't fail, just log error
                }
            }

            // Store parsed JSONs for change detection
            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldMapsJson = fieldMapsJson;

            // Build form structure
            this.formStructure = {
                templateId: String(template.templateid || ""),
                templateName: String(template.templatename || ""),
                description: template.description ? String(template.description) : undefined,
                sections: sections,
                fields: fields,
                fieldMaps: fieldMaps
            };

            // Initialize records if empty
            if (this.records.length === 0) {
                this.initializeEmptyRecord();
            }

            this.isInitialized = true;

        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            this.showError(`Error loading template: ${errorMessage}`);
        }
    }

    // Load values from JSON
    private loadValuesFromJson(valuesJson: string): void {
        try {
            const valuesData = JSON.parse(valuesJson);
            const recordsArray = Array.isArray(valuesData) ? valuesData : [valuesData];
            
            this.records = recordsArray.map((record: {
                entryid?: string | null;
                templatename: string;
                submittedat?: string;
                submittedby?: string;
                values: {
                    sectionid: string;
                    sectionname: string;
                    fieldid: string;
                    fieldlabel: string;
                    fieldtype: string;
                    columnid: string;
                    value: string | number | boolean | null;
                }[];
                columns?: string[];
            }) => {
                const mappedValues = record.values.map((v: any) => {
                    const fieldValue: FieldValue = {
                        sectionId: String(v.sectionid || ""),
                        sectionName: String(v.sectionname || ""),
                        fieldId: String(v.fieldid || ""),
                        fieldLabel: String(v.fieldlabel || ""),
                        fieldType: String(v.fieldtype || "text"),
                        columnId: String(v.columnid || ""),
                        value: v.value
                    };
                    
                    // Handle attachment fields specially
                    if (fieldValue.fieldType.toLowerCase() === "attachment" || 
                        fieldValue.fieldType.toLowerCase() === "file") {
                        if (v.value && typeof v.value === "string") {
                            try {
                                // Check if it's a JSON string with file data
                                if (v.value.startsWith("{")) {
                                    const fileData = JSON.parse(v.value);
                                    if (fileData.fileId) {
                                        // Store fileId as value
                                        fieldValue.value = fileData.fileId;
                                        // Keep full file data if it has base64 (new upload)
                                        if (fileData.base64) {
                                            fieldValue._fileData = fileData;
                                        }
                                    } else {
                                        // Legacy: no fileId, generate one
                                        const newFileId = this.generateGuid();
                                        fieldValue.value = newFileId;
                                        if (fileData.base64) {
                                            fieldValue._fileData = {
                                                fileId: newFileId,
                                                fileName: fileData.fileName || "file",
                                                fileSize: fileData.fileSize || 0,
                                                fileType: fileData.fileType || "application/octet-stream",
                                                base64: fileData.base64
                                            };
                                        }
                                    }
                                } else {
                                    // Assume it's just a fileId (GUID)
                                    fieldValue.value = v.value;
                                }
                            } catch {
                                // Not JSON, treat as fileId
                                fieldValue.value = v.value;
                            }
                        } else {
                            fieldValue.value = v.value;
                        }
                    }
                    
                    return fieldValue;
                });
                
                const formRecord: FormRecord = {
                    entryId: record.entryid || null,
                    templateName: record.templatename || this.formStructure?.templateName || "",
                    submittedAt: record.submittedat || new Date().toISOString(),
                    submittedBy: record.submittedby,
                    values: mappedValues,
                    columns: record.columns || [], // Legacy support
                    sectionColumns: (record as any).sectioncolumns || this.extractSectionColumns(mappedValues, record.columns || []),
                    isDirty: false
                };
                return formRecord;
            });
            
            if (this.records.length > 0) {
                this.currentRecordIndex = 0;
            }
        } catch (parseError) {
            console.error("Error parsing values JSON:", parseError);
            this.showError(`Invalid values JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
        }
    }

    // Initialize empty record
    private initializeEmptyRecord(): void {
        if (!this.formStructure) return;
        
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: [],
            columns: [], // Legacy support
            sectionColumns: {}, // Section-specific columns
            isDirty: false
        };
        
        this.records = [newRecord];
        this.currentRecordIndex = 0;
    }

    // Render form
    private renderForm(): void {
        if (!this.formStructure) {
            return;
        }

        // Store currently focused element before clearing
        const activeElement = document.activeElement;
        if (activeElement && activeElement.id) {
            this.focusedElementId = activeElement.id;
        } else if (activeElement && activeElement instanceof HTMLElement) {
            const tempId = `input-${Date.now()}-${Math.random()}`;
            activeElement.id = tempId;
            this.focusedElementId = tempId;
        }

        this.container.innerHTML = "";
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            font-size: ${this.fontSize}px;
            line-height: 1.5;
            color: #1F2937;
            background: #F5F5F7;
            overflow: hidden;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        `;

        // Header with record tabs and Add/Delete buttons (only when multi-record is enabled)
        if (this.showAddRecordButton) {
            const headerDiv = this.renderHeader();
            this.container.appendChild(headerDiv);
        }

        // Form content area
        const contentDiv = document.createElement("div");
        contentDiv.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: auto;
            padding: 20px;
        `;

        // Ensure we have at least one record
        if (this.records.length === 0) {
            this.initializeEmptyRecord();
        }

        // Render main sections
        this.renderMainSections(contentDiv);
        this.container.appendChild(contentDiv);

        // Update output
        this.updateOutput();
        
        // Restore focus after rendering
        this.restoreFocus();
    }

    // Restore focus to previously focused element
    private restoreFocus(): void {
        if (this.focusedElementId) {
            setTimeout(() => {
                const element = document.getElementById(this.focusedElementId!);
                if (element && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) {
                    element.focus();
                    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
                        const length = element.value.length;
                        element.setSelectionRange(length, length);
                    }
                }
                this.focusedElementId = null;
            }, 0);
        }
    }

    // Render header with tabs
    private renderHeader(): HTMLDivElement {
        const headerDiv = document.createElement("div");
        headerDiv.style.cssText = `
            background: white;
            border-bottom: 2px solid #E5E7EB;
            padding: 16px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-shrink: 0;
            font-family: 'Inter', sans-serif;
        `;

        // Tabs container
        const tabsDiv = document.createElement("div");
        tabsDiv.style.cssText = `
            display: flex;
            gap: 8px;
            overflow-x: auto;
            flex: 1;
            scrollbar-width: thin;
            scrollbar-color: #c1c1c1 transparent;
        `;

        this.records.forEach((record, index) => {
            const tab = document.createElement("button");
            tab.textContent = `Record ${index + 1}`;
            tab.style.cssText = `
                padding: 10px 20px;
                border: none;
                background: ${index === this.currentRecordIndex ? this.primaryButtonColor : "#E5E7EB"};
                color: ${index === this.currentRecordIndex ? "white" : "#1F2937"};
                border-radius: 20px;
                cursor: pointer;
                font-weight: ${index === this.currentRecordIndex ? "600" : "500"};
                font-size: ${this.fontSize}px;
                transition: all 0.2s ease;
                white-space: nowrap;
                font-family: 'Inter', sans-serif;
            `;
            tab.onclick = () => {
                this.currentRecordIndex = index;
                this.renderForm();
            };
            tab.onmouseenter = () => {
                if (index !== this.currentRecordIndex) {
                    tab.style.background = "#D1D5DB";
                }
            };
            tab.onmouseleave = () => {
                if (index !== this.currentRecordIndex) {
                    tab.style.background = "#E5E7EB";
                }
            };
            tabsDiv.appendChild(tab);
        });

        headerDiv.appendChild(tabsDiv);

        // Action buttons
        if (!this.isViewMode) {
            const buttonsDiv = document.createElement("div");
            buttonsDiv.style.cssText = "display: flex; gap: 12px;";

            // Add Record button (only if showAddRecordButton is enabled)
            if (this.showAddRecordButton) {
                const addButton = document.createElement("button");
                addButton.textContent = "+ Add Record";
                addButton.style.cssText = `
                    padding: 10px 20px;
                    border: none;
                    background: ${this.primaryButtonColor};
                    color: white;
                    border-radius: 12px;
                    cursor: pointer;
                    font-weight: 600;
                    font-size: ${this.fontSize}px;
                    font-family: 'Inter', sans-serif;
                    transition: all 0.2s ease;
                `;
                addButton.onclick = () => {
                    this.addNewRecord();
                    this.renderForm();
                };
                addButton.onmouseenter = () => {
                    addButton.style.opacity = "0.9";
                };
                addButton.onmouseleave = () => {
                    addButton.style.opacity = "1";
                };
                buttonsDiv.appendChild(addButton);
            }

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.style.cssText = `
                padding: 10px 20px;
                background: white;
                color: ${this.dangerButtonColor};
                border: 1px solid ${this.dangerButtonColor};
                border-radius: 12px;
                cursor: pointer;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
            `;
            deleteButton.onclick = () => {
                if (this.records.length > 1) {
                    this.records.splice(this.currentRecordIndex, 1);
                    if (this.currentRecordIndex >= this.records.length) {
                        this.currentRecordIndex = this.records.length - 1;
                    }
                    this.renderForm();
                }
            };
            deleteButton.onmouseenter = () => {
                deleteButton.style.background = "#FFF5F5";
            };
            deleteButton.onmouseleave = () => {
                deleteButton.style.background = "white";
            };

            buttonsDiv.appendChild(deleteButton);
            headerDiv.appendChild(buttonsDiv);
        }

        return headerDiv;
    }

    // Add a new empty record
    private addNewRecord(): void {
        if (!this.formStructure) return;
        
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: [],
            columns: [], // Legacy support
            sectionColumns: {}, // Section-specific columns
            isDirty: false
        };
        
        this.records.push(newRecord);
        this.currentRecordIndex = this.records.length - 1;
    }

    // Render main sections (sections without parent)
    private renderMainSections(container: HTMLDivElement): void {
        if (!this.formStructure) return;

        const currentRecord = this.records[this.currentRecordIndex];
        if (!currentRecord) return;

        // Get main sections (sections without parent)
        const mainSections = this.formStructure.sections
            .filter(s => !s.parentSectionId)
            .sort((a, b) => a.sortOrder - b.sortOrder);

        mainSections.forEach(mainSection => {
            this.renderMainSection(container, mainSection, currentRecord);
        });
    }

    // Render a main section (collapsible)
    private renderMainSection(container: HTMLDivElement, mainSection: Section, record: FormRecord): void {
        if (!this.formStructure) return;

        // Main section container
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = `
            margin-bottom: 20px;
            background: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
        `;

        // Section header (collapsible)
        const sectionHeader = document.createElement("div");
        sectionHeader.style.cssText = `
            background: #E5E7EB;
            padding: 16px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: pointer;
            user-select: none;
        `;

        const headerLeft = document.createElement("div");
        headerLeft.style.cssText = "display: flex; align-items: center; gap: 12px;";
        
        const icon = document.createElement("span");
        icon.innerHTML = "📊";
        icon.style.cssText = `font-size: ${this.fontSize}px;`;
        
        const title = document.createElement("span");
        title.textContent = mainSection.sectionName;
        title.style.cssText = `color: #1F2937; font-weight: 600; font-size: ${this.fontSize}px; line-height: 1.4; font-family: 'Inter', sans-serif;`;
        
        headerLeft.appendChild(icon);
        headerLeft.appendChild(title);
        sectionHeader.appendChild(headerLeft);

        const collapseIcon = document.createElement("span");
        collapseIcon.innerHTML = "▼";
        collapseIcon.style.cssText = `color: #1F2937; font-size: ${this.fontSize}px; font-family: 'Inter', sans-serif; transition: transform 0.3s ease;`;
        sectionHeader.appendChild(collapseIcon);

        // Section content (collapsible)
        const sectionContent = document.createElement("div");
        sectionContent.style.cssText = `
            display: block;
            padding: 0;
        `;

        let isExpanded = true; // Default to expanded

        sectionHeader.onclick = () => {
            isExpanded = !isExpanded;
            if (isExpanded) {
                sectionContent.style.display = "block";
                collapseIcon.style.transform = "rotate(0deg)";
            } else {
                sectionContent.style.display = "none";
                collapseIcon.style.transform = "rotate(-90deg)";
            }
        };

        sectionDiv.appendChild(sectionHeader);
        sectionDiv.appendChild(sectionContent);

        // Render sub-sections and fields for this main section
        this.renderSubSections(sectionContent, mainSection, record);

        container.appendChild(sectionDiv);
    }

    // Render sub-sections (sections with parent) and their fields
    private renderSubSections(container: HTMLDivElement, parentSection: Section, record: FormRecord): void {
        if (!this.formStructure) return;

        // Get sub-sections (sections with this parent)
        const subSections = this.formStructure.sections
            .filter(s => s.parentSectionId === parentSection.sectionId)
            .sort((a, b) => a.sortOrder - b.sortOrder);

        // Create ONE table for the entire main section
        if (subSections.length === 0) {
            // No sub-sections, render fields directly under main section
            this.renderFieldsTable(container, parentSection, record);
        } else {
            // Create a single table for all sub-sections
            this.renderMainSectionTable(container, parentSection, subSections, record);
        }
    }

    // Get columns for a specific section (main section or sub-section)
    private getColumnsForSection(record: FormRecord, sectionId: string): string[] {
        // If this is a main section with sub-sections, merge columns from all sub-sections
        if (this.formStructure && record.sectionColumns) {
            const section = this.formStructure.sections.find(s => s.sectionId === sectionId);
            if (section && !section.parentSectionId) {
                // This is a main section, check sub-sections
                const subSections = this.formStructure.sections.filter(s => s.parentSectionId === sectionId);
                if (subSections.length > 0) {
                    // Collect all unique columns from all sub-sections
                    const allColumns = new Set<string>();
                    const sectionColumns = record.sectionColumns; // Store reference for TypeScript
                    subSections.forEach(subSection => {
                        if (sectionColumns[subSection.sectionId]) {
                            sectionColumns[subSection.sectionId].forEach(col => allColumns.add(col));
                        }
                    });
                    // Also include main section columns if they exist (for backward compatibility)
                    if (sectionColumns[sectionId]) {
                        sectionColumns[sectionId].forEach(col => allColumns.add(col));
                    }
                    if (allColumns.size > 0) {
                        return Array.from(allColumns);
                    }
                }
            }
        }
        
        // Use section-specific columns if available (for sub-sections or standalone sections)
        if (record.sectionColumns && record.sectionColumns[sectionId]) {
            return record.sectionColumns[sectionId];
        }
        
        // Fallback to legacy columns for backward compatibility
        return record.columns || [];
    }

    // Extract section columns from values (for backward compatibility)
    private extractSectionColumns(values: FieldValue[], legacyColumns: string[]): Record<string, string[]> {
        const sectionColumns: Record<string, string[]> = {};
        
        // If we have legacy columns, distribute them to all sections that have values
        if (legacyColumns && legacyColumns.length > 0) {
            const sectionsWithValues = new Set<string>();
            values.forEach(v => sectionsWithValues.add(v.sectionId));
            sectionsWithValues.forEach(sectionId => {
                sectionColumns[sectionId] = [...legacyColumns];
            });
        } else {
            // Extract unique columns per section from values
            values.forEach(v => {
                if (!sectionColumns[v.sectionId]) {
                    sectionColumns[v.sectionId] = [];
                }
                if (v.columnId && !sectionColumns[v.sectionId].includes(v.columnId)) {
                    sectionColumns[v.sectionId].push(v.columnId);
                }
            });
        }
        
        return sectionColumns;
    }

    // Render a single table for a main section with all its sub-sections
    private renderMainSectionTable(container: HTMLDivElement, mainSection: Section, subSections: Section[], record: FormRecord): void {
        if (!this.formStructure) return;

        // Get columns for this main section (use main section ID)
        const columns = this.getColumnsForSection(record, mainSection.sectionId);

        // Collect all fields from all sub-sections
        const allFields: { section: Section; field: Field & { sortOrder: number } }[] = [];
        
        subSections.forEach(subSection => {
            const sectionFieldMaps = this.formStructure!.fieldMaps
                .filter(fm => fm.sectionId === subSection.sectionId)
                .sort((a, b) => a.sortOrder - b.sortOrder);
            
            sectionFieldMaps.forEach(fm => {
                const field = this.formStructure!.fields.find(f => f.fieldId === fm.fieldId);
                if (field) {
                    allFields.push({
                        section: subSection,
                        field: { ...field, sortOrder: fm.sortOrder }
                    });
                }
            });
        });

        if (allFields.length === 0) return;

        // Create scrollable container for table
        const mainSectionScrollContainer = document.createElement("div");
        mainSectionScrollContainer.style.cssText = `
            width: 100%;
            overflow-x: auto;
            overflow-y: visible;
            -webkit-overflow-scrolling: touch;
            margin-bottom: 20px;
        `;
        
        // Create table (Type 1/2 style: border-radius, shadow)
        const table = document.createElement("table");
        table.style.cssText = `
            width: auto;
            min-width: 100%;
            border-collapse: collapse;
            background: white;
            border-radius: 0px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
        `;

        // Table header (only once)
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headerRow.style.cssText = `background: ${this.headerBackgroundColor};`;

        // Section Name column
        const sectionNameHeader = document.createElement("th");
        sectionNameHeader.textContent = "Section Name";
        sectionNameHeader.style.cssText = `
            padding: 12px 16px;
            text-align: left;
            color: #1F2937;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            border-right: 1px solid #E5E7EB;
            width: 200px;
        `;
        headerRow.appendChild(sectionNameHeader);

        // Check Item Description column
        const checkItemHeader = document.createElement("th");
        checkItemHeader.textContent = "Check Item Description";
        checkItemHeader.style.cssText = `
            padding: 12px 16px;
            text-align: left;
            color: #1F2937;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            border-right: 1px solid #E5E7EB;
            width: 250px;
        `;
        headerRow.appendChild(checkItemHeader);

        // Dynamic columns (time columns) - use section-specific columns
        columns.forEach((columnId, columnIndex) => {
            const columnHeader = document.createElement("th");
            columnHeader.style.cssText = `
                padding: 8px 12px;
                text-align: left;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                line-height: 1.4;
                font-family: 'Inter', sans-serif;
                border-right: 1px solid #E5E7EB;
                min-width: 150px;
                position: relative;
            `;

            // Create editable input for column name
            const columnNameInput = document.createElement("input");
            columnNameInput.type = "text";
            columnNameInput.value = columnId;
            columnNameInput.style.cssText = `
                width: 100%;
                padding: 4px 8px;
                border: 1px solid #E5E7EB;
                border-radius: 4px;
                background: white;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                line-height: 1.4;
                font-family: 'Inter', sans-serif;
                box-sizing: border-box;
                outline: none;
            `;
            columnNameInput.placeholder = "Column name";
            
            if (!this.isViewMode) {
                columnNameInput.onfocus = () => {
                    columnNameInput.style.background = "white";
                    columnNameInput.style.borderColor = "#9CA3AF";
                };
                columnNameInput.onblur = () => {
                    columnNameInput.style.background = "white";
                    columnNameInput.style.borderColor = "#E5E7EB";
                    
                    // Update column name
                    const newColumnName = columnNameInput.value.trim();
                    if (newColumnName && newColumnName !== columnId) {
                        // Check if name already exists in this section's columns
                        if (columns.includes(newColumnName) && newColumnName !== columnId) {
                            alert("Column with this name already exists!");
                            columnNameInput.value = columnId;
                            return;
                        }
                        
                        // Update column name in all values for this section
                        const oldColumnId = columns[columnIndex];
                        columns[columnIndex] = newColumnName;
                        record.values.forEach(v => {
                            if (v.sectionId === mainSection.sectionId && v.columnId === oldColumnId) {
                                v.columnId = newColumnName;
                            }
                        });
                        // Update section columns
                        if (record.sectionColumns) {
                            record.sectionColumns[mainSection.sectionId] = [...columns];
                        }
                        record.isDirty = true;
                        this.updateOutput();
                    } else if (!newColumnName) {
                        columnNameInput.value = columnId;
                    }
                };
            } else {
                columnNameInput.readOnly = true;
                columnNameInput.style.cursor = "default";
            }
            
            columnHeader.appendChild(columnNameInput);

            // Add delete button for column (if not readonly)
            if (!this.isViewMode) {
                const deleteColBtn = document.createElement("button");
                deleteColBtn.innerHTML = "✕";
                deleteColBtn.style.cssText = `
                    position: absolute;
                    top: 4px;
                    right: 4px;
                    width: 20px;
                    height: 20px;
                    border: none;
                    background: #E5E7EB;
                    color: #1F2937;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: ${this.fontSize}px;
                    font-weight: 600;
                    font-family: 'Inter', sans-serif;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    opacity: 0;
                    transition: opacity 0.2s ease;
                `;
                deleteColBtn.onmouseenter = () => {
                    deleteColBtn.style.opacity = "1";
                    deleteColBtn.style.background = "#FF3B30";
                };
                deleteColBtn.onmouseleave = () => {
                    deleteColBtn.style.opacity = "0";
                    deleteColBtn.style.background = "#E5E7EB";
                };
                columnHeader.onmouseenter = () => {
                    deleteColBtn.style.opacity = "1";
                };
                columnHeader.onmouseleave = () => {
                    deleteColBtn.style.opacity = "0";
                };
                deleteColBtn.onclick = (e) => {
                    e.stopPropagation();
                    // Use current column name from array (in case it was edited)
                    const currentColumnId = columns[columnIndex];
                    this.removeColumn(record, mainSection.sectionId, currentColumnId);
                    this.renderForm();
                };
                columnHeader.appendChild(deleteColBtn);
            }

            headerRow.appendChild(columnHeader);
        });

        // Add column button
        if (!this.isViewMode) {
            const addColHeader = document.createElement("th");
            addColHeader.style.cssText = `
                padding: 12px 16px;
                text-align: center;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                width: 60px;
            `;
            
            const addColButton = document.createElement("button");
            addColButton.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`;
            addColButton.style.cssText = `
                width: 32px;
                height: 32px;
                border: none;
                background: ${this.primaryButtonColor};
                color: white;
                border-radius: 8px;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
                box-shadow: 0 2px 4px rgba(0, 70, 135, 0.25);
            `;
            addColButton.onmouseenter = () => {
                addColButton.style.background = "#003366";
                addColButton.style.transform = "scale(1.05)";
                addColButton.style.boxShadow = "0 4px 8px rgba(0, 70, 135, 0.35)";
            };
            addColButton.onmouseleave = () => {
                addColButton.style.background = this.primaryButtonColor;
                addColButton.style.transform = "scale(1)";
                addColButton.style.boxShadow = "0 2px 4px rgba(0, 70, 135, 0.25)";
            };
            addColButton.onclick = () => {
                this.addColumn(record, mainSection.sectionId);
                this.renderForm();
            };
            addColHeader.appendChild(addColButton);
            headerRow.appendChild(addColHeader);
        }

        thead.appendChild(headerRow);
        table.appendChild(thead);

        // Table body
        const tbody = document.createElement("tbody");

        // Group fields by sub-section
        let currentSubSection: Section | null = null;
        let subSectionRowCount = 0;
        let subSectionStartIndex = 0;

        allFields.forEach((item, index) => {
            const { section: subSection, field } = item;

            // Check if we're starting a new sub-section
            if (currentSubSection?.sectionId !== subSection.sectionId) {
                // If we had a previous sub-section, set rowSpan for its section name cell
                if (currentSubSection && subSectionRowCount > 0) {
                    const firstRow = tbody.children[subSectionStartIndex] as HTMLTableRowElement;
                    const sectionNameCell = firstRow.cells[0];
                    if (sectionNameCell) {
                        sectionNameCell.rowSpan = subSectionRowCount;
                    }
                }

                // Start new sub-section
                currentSubSection = subSection;
                subSectionRowCount = 0;
                subSectionStartIndex = index;
            }

            const row = document.createElement("tr");
            row.style.cssText = `
                border-bottom: 1px solid #E5E7EB;
                transition: background 0.2s ease;
            `;
            row.onmouseenter = () => {
                row.style.background = "#f9f9f9";
            };
            row.onmouseleave = () => {
                row.style.background = "white";
            };

            // Section Name cell (only for first field in sub-section)
            const sectionNameCell = document.createElement("td");
            if (subSectionRowCount === 0) {
                sectionNameCell.textContent = subSection.sectionName;
                sectionNameCell.style.cssText = `
                    padding: 12px 16px;
                    font-weight: 600;
                    font-size: ${this.fontSize}px;
                    line-height: 1.5;
                    font-family: 'Inter', sans-serif;
                    color: #1d1d1f;
                    border-right: 1px solid #E5E7EB;
                    background: #f9f9f9;
                    vertical-align: top;
                `;
            } else {
                sectionNameCell.style.display = "none";
            }
            row.appendChild(sectionNameCell);

            // Field label cell
            const fieldLabelCell = document.createElement("td");
            fieldLabelCell.textContent = field.fieldLabel;
            if (field.isRequired) {
                const asterisk = document.createElement("span");
                asterisk.textContent = " *";
                asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
                fieldLabelCell.appendChild(asterisk);
            }
            fieldLabelCell.style.cssText = `
                padding: 12px 16px;
                font-weight: 500;
                font-size: ${this.fontSize}px;
                line-height: 1.5;
                font-family: 'Inter', sans-serif;
                color: #1d1d1f;
                border-right: 1px solid #E5E7EB;
                background: #f9f9f9;
            `;
            row.appendChild(fieldLabelCell);

            // Input cells for each column
            columns.forEach(columnId => {
                const inputCell = document.createElement("td");
                inputCell.style.cssText = `
                    padding: 8px 12px;
                    border-right: 1px solid #E5E7EB;
                `;

                // Find value for this field x column
                const fieldValue = record.values.find(
                    v => v.sectionId === subSection.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
                );

                // Render input
                const inputElement = this.renderFieldInput(field, fieldValue, record, subSection, columnId);
                inputCell.appendChild(inputElement);
                row.appendChild(inputCell);
            });

            // Empty cell for add column button column
            if (!this.isViewMode) {
                const emptyCell = document.createElement("td");
                emptyCell.style.cssText = "padding: 8px;";
                row.appendChild(emptyCell);
            }

            tbody.appendChild(row);
            subSectionRowCount++;

            // Set rowSpan for the last sub-section
            if (index === allFields.length - 1 && subSectionRowCount > 0) {
                const firstRow = tbody.children[subSectionStartIndex] as HTMLTableRowElement;
                const sectionNameCell = firstRow.cells[0];
                if (sectionNameCell) {
                    sectionNameCell.rowSpan = subSectionRowCount;
                }
            }
        });

        table.appendChild(tbody);
        mainSectionScrollContainer.appendChild(table);
        container.appendChild(mainSectionScrollContainer);
    }

    // Render fields table for a section (used when no sub-sections)
    private renderFieldsTable(container: HTMLDivElement, section: Section, record: FormRecord): void {
        if (!this.formStructure) return;

        // Get columns for this section
        const columns = this.getColumnsForSection(record, section.sectionId);

        // Get fields for this section from fieldMaps
        const sectionFieldMaps = this.formStructure.fieldMaps
            .filter(fm => fm.sectionId === section.sectionId)
            .sort((a, b) => a.sortOrder - b.sortOrder);

        if (sectionFieldMaps.length === 0) return;

        // Get fields
        const sectionFields = sectionFieldMaps.map(fm => {
            const field = this.formStructure!.fields.find(f => f.fieldId === fm.fieldId);
            return field ? { ...field, sortOrder: fm.sortOrder } : null;
        }).filter(f => f !== null) as (Field & { sortOrder: number })[];

        if (sectionFields.length === 0) return;

        // Create scrollable container for table
        const fieldsTableScrollContainer = document.createElement("div");
        fieldsTableScrollContainer.style.cssText = `
            width: 100%;
            overflow-x: auto;
            overflow-y: visible;
            -webkit-overflow-scrolling: touch;
            margin-bottom: 20px;
        `;
        
        // Create table (Type 1/2 style: border-radius, shadow)
        const table = document.createElement("table");
        table.style.cssText = `
            width: auto;
            min-width: 100%;
            border-collapse: collapse;
            background: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
        `;

        // Table header
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headerRow.style.cssText = `background: ${this.headerBackgroundColor};`;

        // Section Name column
        const sectionNameHeader = document.createElement("th");
        sectionNameHeader.textContent = "Section Name";
        sectionNameHeader.style.cssText = `
            padding: 12px 16px;
            text-align: left;
            color: #1F2937;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            border-right: 1px solid #E5E7EB;
            width: 200px;
        `;
        headerRow.appendChild(sectionNameHeader);

        // Check Item Description column
        const checkItemHeader = document.createElement("th");
        checkItemHeader.textContent = "Check Item Description";
        checkItemHeader.style.cssText = `
            padding: 12px 16px;
            text-align: left;
            color: #1F2937;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            border-right: 1px solid #E5E7EB;
            width: 250px;
        `;
        headerRow.appendChild(checkItemHeader);

        // Dynamic columns (time columns) - use section-specific columns
        columns.forEach((columnId, columnIndex) => {
            const columnHeader = document.createElement("th");
            columnHeader.style.cssText = `
                padding: 8px 12px;
                text-align: left;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                line-height: 1.4;
                font-family: 'Inter', sans-serif;
                border-right: 1px solid #E5E7EB;
                min-width: 150px;
                position: relative;
            `;

            // Create editable input for column name
            const columnNameInput = document.createElement("input");
            columnNameInput.type = "text";
            columnNameInput.value = columnId;
            columnNameInput.style.cssText = `
                width: 100%;
                padding: 4px 8px;
                border: 1px solid #E5E7EB;
                border-radius: 4px;
                background: white;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                line-height: 1.4;
                font-family: 'Inter', sans-serif;
                box-sizing: border-box;
                outline: none;
            `;
            columnNameInput.placeholder = "Column name";
            
            if (!this.isViewMode) {
                columnNameInput.onfocus = () => {
                    columnNameInput.style.background = "white";
                    columnNameInput.style.borderColor = "#9CA3AF";
                };
                columnNameInput.onblur = () => {
                    columnNameInput.style.background = "white";
                    columnNameInput.style.borderColor = "#E5E7EB";
                    
                    // Update column name
                    const newColumnName = columnNameInput.value.trim();
                    if (newColumnName && newColumnName !== columnId) {
                        // Check if name already exists in this section's columns
                        if (columns.includes(newColumnName) && newColumnName !== columnId) {
                            alert("Column with this name already exists!");
                            columnNameInput.value = columnId;
                            return;
                        }
                        
                        // Update column name in all values for this section
                        const oldColumnId = columns[columnIndex];
                        columns[columnIndex] = newColumnName;
                        record.values.forEach(v => {
                            if (v.sectionId === section.sectionId && v.columnId === oldColumnId) {
                                v.columnId = newColumnName;
                            }
                        });
                        // Update section columns
                        if (record.sectionColumns) {
                            record.sectionColumns[section.sectionId] = [...columns];
                        }
                        record.isDirty = true;
                        this.updateOutput();
                    } else if (!newColumnName) {
                        columnNameInput.value = columnId;
                    }
                };
            } else {
                columnNameInput.readOnly = true;
                columnNameInput.style.cursor = "default";
            }
            
            columnHeader.appendChild(columnNameInput);

            // Add delete button for column (if not readonly)
            if (!this.isViewMode) {
                const deleteColBtn = document.createElement("button");
                deleteColBtn.innerHTML = "✕";
                deleteColBtn.style.cssText = `
                    position: absolute;
                    top: 4px;
                    right: 4px;
                    width: 20px;
                    height: 20px;
                    border: none;
                    background: #E5E7EB;
                    color: #1F2937;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: ${this.fontSize}px;
                    font-weight: 600;
                    font-family: 'Inter', sans-serif;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    opacity: 0;
                    transition: opacity 0.2s ease;
                `;
                deleteColBtn.onmouseenter = () => {
                    deleteColBtn.style.opacity = "1";
                    deleteColBtn.style.background = "#FF3B30";
                };
                deleteColBtn.onmouseleave = () => {
                    deleteColBtn.style.opacity = "0";
                    deleteColBtn.style.background = "#E5E7EB";
                };
                columnHeader.onmouseenter = () => {
                    deleteColBtn.style.opacity = "1";
                };
                columnHeader.onmouseleave = () => {
                    deleteColBtn.style.opacity = "0";
                };
                deleteColBtn.onclick = (e) => {
                    e.stopPropagation();
                    // Use current column name from array (in case it was edited)
                    const currentColumnId = columns[columnIndex];
                    this.removeColumn(record, section.sectionId, currentColumnId);
                    this.renderForm();
                };
                columnHeader.appendChild(deleteColBtn);
            }

            headerRow.appendChild(columnHeader);
        });

        // Add column button
        if (!this.isViewMode) {
            const addColHeader = document.createElement("th");
            addColHeader.style.cssText = `
                padding: 12px 16px;
                text-align: center;
                color: #1F2937;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                width: 60px;
            `;
            
            const addColButton = document.createElement("button");
            addColButton.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`;
            addColButton.style.cssText = `
                width: 32px;
                height: 32px;
                border: none;
                background: ${this.primaryButtonColor};
                color: white;
                border-radius: 8px;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
                box-shadow: 0 2px 4px rgba(0, 70, 135, 0.25);
            `;
            addColButton.onmouseenter = () => {
                addColButton.style.background = "#003366";
                addColButton.style.transform = "scale(1.05)";
                addColButton.style.boxShadow = "0 4px 8px rgba(0, 70, 135, 0.35)";
            };
            addColButton.onmouseleave = () => {
                addColButton.style.background = this.primaryButtonColor;
                addColButton.style.transform = "scale(1)";
                addColButton.style.boxShadow = "0 2px 4px rgba(0, 70, 135, 0.25)";
            };
            addColButton.onclick = () => {
                this.addColumn(record, section.sectionId);
                this.renderForm();
            };
            addColHeader.appendChild(addColButton);
            headerRow.appendChild(addColHeader);
        }

        thead.appendChild(headerRow);
        table.appendChild(thead);

        // Table body
        const tbody = document.createElement("tbody");

        // Group fields by sub-section if needed
        // For now, render all fields as rows
        sectionFields.forEach((field, fieldIndex) => {
            const row = document.createElement("tr");
            row.style.cssText = `
                border-bottom: 1px solid #E5E7EB;
                transition: background 0.2s ease;
            `;
            row.onmouseenter = () => {
                row.style.background = "#f9f9f9";
            };
            row.onmouseleave = () => {
                row.style.background = "white";
            };

            // Section Name cell (only show for first field in section, or if it's a sub-section)
            const sectionNameCell = document.createElement("td");
            if (fieldIndex === 0) {
                sectionNameCell.textContent = section.sectionName;
                sectionNameCell.style.cssText = `
                    padding: 12px 16px;
                    font-weight: 600;
                    font-size: ${this.fontSize}px;
                    line-height: 1.5;
                    font-family: 'Inter', sans-serif;
                    color: #1d1d1f;
                    border-right: 1px solid #E5E7EB;
                    background: #f9f9f9;
                    vertical-align: top;
                `;
                sectionNameCell.rowSpan = sectionFields.length;
            } else {
                sectionNameCell.style.display = "none";
            }
            row.appendChild(sectionNameCell);

            // Field label cell
            const fieldLabelCell = document.createElement("td");
            fieldLabelCell.textContent = field.fieldLabel;
            if (field.isRequired) {
                const asterisk = document.createElement("span");
                asterisk.textContent = " *";
                asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
                fieldLabelCell.appendChild(asterisk);
            }
            fieldLabelCell.style.cssText = `
                padding: 12px 16px;
                font-weight: 500;
                font-size: ${this.fontSize}px;
                line-height: 1.5;
                font-family: 'Inter', sans-serif;
                color: #1d1d1f;
                border-right: 1px solid #E5E7EB;
                background: #f9f9f9;
            `;
            row.appendChild(fieldLabelCell);

            // Input cells for each column
            columns.forEach(columnId => {
                const inputCell = document.createElement("td");
                inputCell.style.cssText = `
                    padding: 8px 12px;
                    border-right: 1px solid #E5E7EB;
                `;

                // Find value for this field x column
                const fieldValue = record.values.find(
                    v => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
                );

                // Render input
                const inputElement = this.renderFieldInput(field, fieldValue, record, section, columnId);
                inputCell.appendChild(inputElement);
                row.appendChild(inputCell);
            });

            // Empty cell for add column button column
            if (!this.isViewMode) {
                const emptyCell = document.createElement("td");
                emptyCell.style.cssText = "padding: 8px;";
                row.appendChild(emptyCell);
            }

            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        fieldsTableScrollContainer.appendChild(table);
        container.appendChild(fieldsTableScrollContainer);
    }

    // Add a new column (time column) to a specific section
    private addColumn(record: FormRecord, sectionId: string): void {
        // Initialize sectionColumns if not exists
        if (!record.sectionColumns) {
            record.sectionColumns = {};
        }
        
        // Generate a unique default column name based on current time
        const now = new Date();
        const hours = now.getHours();
        const minutes = now.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        const displayHours = hours % 12 || 12;
        const displayMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
        let columnId = `${displayHours}:${displayMinutes} ${ampm}`;
        
        // Determine which sections to add the column to
        let sectionsToAddColumn: string[] = [];
        if (this.formStructure) {
            const section = this.formStructure.sections.find(s => s.sectionId === sectionId);
            if (section && !section.parentSectionId) {
                // This is a main section, check if it has sub-sections
                const subSections = this.formStructure.sections.filter(s => s.parentSectionId === sectionId);
                if (subSections.length > 0) {
                    // Add column to all sub-sections to keep consistency with input format
                    sectionsToAddColumn = subSections.map(s => s.sectionId);
                } else {
                    // No sub-sections, add to main section
                    sectionsToAddColumn = [sectionId];
                }
            } else {
                // This is a sub-section or standalone section, add to it directly
                sectionsToAddColumn = [sectionId];
            }
        } else {
            // Fallback: add to the provided sectionId
            sectionsToAddColumn = [sectionId];
        }
        
        // Check for duplicate column names across all sections we're adding to
        let columnCounter = 1;
        const baseColumnId = columnId;
        while (true) {
            let isDuplicate = false;
            for (const targetSectionId of sectionsToAddColumn) {
                if (!record.sectionColumns[targetSectionId]) {
                    record.sectionColumns[targetSectionId] = [];
                }
                if (record.sectionColumns[targetSectionId].includes(columnId)) {
                    isDuplicate = true;
                    break;
                }
            }
            if (!isDuplicate) break;
            columnId = `${baseColumnId} (${columnCounter})`;
            columnCounter++;
        }

        // Add column to all target sections
        const sectionColumns = record.sectionColumns; // Store reference for TypeScript
        sectionsToAddColumn.forEach(targetSectionId => {
            if (!sectionColumns[targetSectionId]) {
                sectionColumns[targetSectionId] = [];
            }
            sectionColumns[targetSectionId].push(columnId);
        });
        record.isDirty = true;

        // Initialize values for all fields in this section and its sub-sections
        if (this.formStructure) {
            // Get the section (could be main or sub-section)
            const section = this.formStructure.sections.find(s => s.sectionId === sectionId);
            if (!section) return;
            
            // Get all sub-sections if this is a main section
            const subSections = this.formStructure.sections
                .filter(s => s.parentSectionId === sectionId);
            
            // If no sub-sections, use the section itself
            const sectionsToProcess = subSections.length > 0 ? subSections : [section];
            
            // Get all fields from sections to process
            sectionsToProcess.forEach(targetSection => {
                const sectionFieldMaps = this.formStructure!.fieldMaps.filter(fm => fm.sectionId === targetSection.sectionId);
                sectionFieldMaps.forEach(fm => {
                    const field = this.formStructure!.fields.find(f => f.fieldId === fm.fieldId);
                    if (field) {
                        // Check if value already exists for this field+column combination
                        const existingValue = record.values.find(
                            v => v.sectionId === targetSection.sectionId && 
                                 v.fieldId === field.fieldId && 
                                 v.columnId === columnId
                        );
                        
                        // Only create new value if it doesn't exist
                        if (!existingValue) {
                            const newValue: FieldValue = {
                                sectionId: targetSection.sectionId,
                                sectionName: targetSection.sectionName,
                                fieldId: field.fieldId,
                                fieldLabel: field.fieldLabel,
                                fieldType: field.fieldType,
                                columnId: columnId,
                                value: this.getDefaultValue(field.fieldType)
                            };
                            record.values.push(newValue);
                        }
                    }
                });
            });
        }

        // Mark that we're updating values internally to prevent reload from input
        // Don't call updateOutput() here since renderForm() will be called next and it calls updateOutput()
        // This prevents potential race conditions where updateView might reload values
    }

    // Remove a column from a specific section
    private removeColumn(record: FormRecord, sectionId: string, columnId: string): void {
        // Determine which sections to remove the column from
        let sectionsToRemoveColumn: string[] = [];
        if (this.formStructure && record.sectionColumns) {
            const section = this.formStructure.sections.find(s => s.sectionId === sectionId);
            if (section && !section.parentSectionId) {
                // This is a main section, check if it has sub-sections
                const subSections = this.formStructure.sections.filter(s => s.parentSectionId === sectionId);
                if (subSections.length > 0) {
                    // Remove column from all sub-sections to keep consistency with input format
                    sectionsToRemoveColumn = subSections.map(s => s.sectionId);
                    // Also check if main section has columns (for backward compatibility)
                    if (record.sectionColumns[sectionId]) {
                        sectionsToRemoveColumn.push(sectionId);
                    }
                } else {
                    // No sub-sections, remove from main section
                    sectionsToRemoveColumn = [sectionId];
                }
            } else {
                // This is a sub-section or standalone section, remove from it directly
                sectionsToRemoveColumn = [sectionId];
            }
        } else {
            // Fallback: remove from the provided sectionId
            sectionsToRemoveColumn = [sectionId];
        }
        
        // Remove column from all target sections
        const sectionColumns = record.sectionColumns;
        if (sectionColumns) {
            sectionsToRemoveColumn.forEach(targetSectionId => {
                if (sectionColumns[targetSectionId]) {
                    const index = sectionColumns[targetSectionId].indexOf(columnId);
                    if (index >= 0) {
                        sectionColumns[targetSectionId].splice(index, 1);
                    }
                }
            });
        }
        
        // Also remove from legacy columns for backward compatibility
        if (record.columns) {
            const legacyIndex = record.columns.indexOf(columnId);
            if (legacyIndex >= 0) {
                record.columns.splice(legacyIndex, 1);
            }
        }

        // Remove all values for this column in all target sections
        record.values = record.values.filter(v => 
            !(sectionsToRemoveColumn.includes(v.sectionId) && v.columnId === columnId)
        );
        record.isDirty = true;
        this.updateOutput();
    }

    // Render field input based on field type
    private renderFieldInput(field: Field, fieldValue: FieldValue | undefined, record: FormRecord, section: Section, columnId: string): HTMLElement {
        const fieldType = field.fieldType.toLowerCase();
        const value = fieldValue?.value ?? this.getDefaultValue(field.fieldType);
        const isReadOnly = this.isViewMode;

        let input: HTMLElement;

        switch (fieldType) {
            case "text":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).value = value ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                (input as HTMLInputElement).placeholder = field.placeholderText || "";
                break;

            case "multilinetext":
            case "textarea":
                input = document.createElement("textarea");
                (input as HTMLTextAreaElement).value = value ? String(value) : "";
                (input as HTMLTextAreaElement).readOnly = isReadOnly;
                (input as HTMLTextAreaElement).placeholder = field.placeholderText || "";
                (input as HTMLTextAreaElement).rows = 2;
                break;

            case "number":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                (input as HTMLInputElement).value = value !== null ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                if (field.minValue) (input as HTMLInputElement).min = field.minValue;
                if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
                break;

            case "continuous":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                (input as HTMLInputElement).step = "any";
                (input as HTMLInputElement).value = value !== null ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                if (field.minValue) (input as HTMLInputElement).min = field.minValue;
                if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
                break;

            case "date":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "date";
                if (value) {
                    const dateValue = typeof value === "string" ? value : String(value);
                    (input as HTMLInputElement).value = dateValue.split("T")[0];
                }
                (input as HTMLInputElement).readOnly = isReadOnly;
                break;

            case "time":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "time";
                if (value) {
                    const timeValue = typeof value === "string" ? value : String(value);
                    const timeMatch = timeValue.match(/(\d{2}:\d{2}(?::\d{2})?)/);
                    if (timeMatch) {
                        (input as HTMLInputElement).value = timeMatch[1].substring(0, 5);
                    } else {
                        (input as HTMLInputElement).value = timeValue.substring(0, 5);
                    }
                }
                (input as HTMLInputElement).readOnly = isReadOnly;
                break;

            case "yesno":
            case "choice":
                input = document.createElement("select");
                if (fieldType === "yesno") {
                    const yesOption = document.createElement("option");
                    yesOption.value = "Yes";
                    yesOption.textContent = "Yes";
                    const noOption = document.createElement("option");
                    noOption.value = "No";
                    noOption.textContent = "No";
                    (input as HTMLSelectElement).appendChild(yesOption);
                    (input as HTMLSelectElement).appendChild(noOption);
                } else if (field.options) {
                    const options = field.options.split(",");
                    options.forEach(opt => {
                        const option = document.createElement("option");
                        option.value = opt.trim();
                        option.textContent = opt.trim();
                        (input as HTMLSelectElement).appendChild(option);
                    });
                }
                (input as HTMLSelectElement).value = value ? String(value) : "";
                (input as HTMLSelectElement).disabled = isReadOnly;
                break;

            case "checkbox":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "checkbox";
                (input as HTMLInputElement).checked = value === true || value === "true" || value === "Yes";
                (input as HTMLInputElement).disabled = isReadOnly;
                break;

            case "attachment":
            case "file":
                return this.createAttachmentInput(field, fieldValue, record, section, columnId);

            case "master":
                return this.createMasterDropdown(field, fieldValue, record, section, columnId);

            default:
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).value = value ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
        }

        const hasValue = fieldValue ? this.fieldValueHasValue(field, fieldValue) : false;
        const inputBorderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        // Common styling
        input.style.cssText = `
            width: 100%;
            padding: 8px 10px;
            border: 2px solid ${inputBorderColor};
            border-radius: 4px;
            font-size: ${this.fontSize}px;
            font-weight: 400;
            line-height: 1.5;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            transition: all 0.2s ease;
            background: ${isReadOnly ? "#f5f5f7" : "white"};
            color: ${isReadOnly ? "#605e5c" : "#1d1d1f"};
            ${isReadOnly ? "cursor: not-allowed;" : ""}
        `;

        // Event handlers
        if (!isReadOnly) {
            // Generate unique ID for this input to track focus
            if (!input.id) {
                input.id = `input-${section.sectionId}-${field.fieldId}-${columnId}-${Date.now()}`;
            }
            
            const updateValue = () => {
                // Mark that we're updating values internally
                this.isUpdatingValues = true;
                
                if (!fieldValue) {
                    // Create new field value
                    const newValue: FieldValue = {
                        sectionId: section.sectionId,
                        sectionName: section.sectionName,
                        fieldId: field.fieldId,
                        fieldLabel: field.fieldLabel,
                        fieldType: field.fieldType,
                        columnId: columnId,
                        value: this.getInputValue(input, fieldType)
                    };
                    record.values.push(newValue);
                } else {
                    fieldValue.value = this.getInputValue(input, fieldType);
                }
                record.isDirty = true;
                this.updateOutput();
            };

            if (fieldType === "checkbox") {
                (input as HTMLInputElement).onchange = updateValue;
            } else {
                (input as HTMLElement).oninput = updateValue;
                (input as HTMLElement).onchange = updateValue;
            }

            // Focus styles (neutral, no primary color)
            input.onfocus = () => {
                (input as HTMLElement).style.borderColor = "#9CA3AF";
                (input as HTMLElement).style.outline = "none";
            };
            input.onblur = () => {
                const v = record.values.find(v => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId);
                const hv = v ? this.fieldValueHasValue(field, v) : false;
                (input as HTMLElement).style.borderColor = (field.isRequired && this.showRequiredBorders && !hv) ? "#FF3B30" : "#E5E7EB";
            };
        }

        return input;
    }

    // Get default value for field type
    private getDefaultValue(fieldType: string): string | number | boolean | null {
        const type = fieldType.toLowerCase();
        switch (type) {
            case "number":
            case "continuous":
                return 0;
            case "yesno":
            case "checkbox":
                return false;
            case "attachment":
            case "file":
                return null;
            default:
                return null;
        }
    }

    // Get input value based on field type
    private getInputValue(input: HTMLElement, fieldType: string): string | number | boolean | null {
        const type = fieldType.toLowerCase();
        
        if (type === "checkbox") {
            return (input as HTMLInputElement).checked;
        } else if (type === "number" || type === "continuous") {
            const numValue = (input as HTMLInputElement).value;
            return numValue === "" ? null : Number(numValue);
        } else {
            const strValue = (input as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
            return strValue === "" ? null : strValue;
        }
    }

    // Create attachment input with fileId (GUID) and master data lookup
    private createAttachmentInput(field: Field, fieldValue: FieldValue | undefined, record: FormRecord, section: Section, columnId: string): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%;";
        
        const isReadOnly = this.isViewMode;
        
        // Parse existing value - should be a fileId (GUID) string
        // Use let so it can be updated when new file is attached
        let existingFileId: string | null = null;
        let existingFileLink: string | null = null;
        let existingFileName = "";
        
        // Check for fileId from value or _fileData (for newly uploaded files)
        if (fieldValue?._fileData?.fileId) {
            existingFileId = fieldValue._fileData.fileId;
            existingFileName = fieldValue._fileData.fileName || "Attached File";
            existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
            if (existingFileName === "Attached File") {
                const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                if (nameFromMaster) existingFileName = nameFromMaster;
                else if (existingFileLink) {
                    try {
                        const urlParts = existingFileLink.split("/");
                        existingFileName = urlParts[urlParts.length - 1] || "Attached File";
                    } catch {
                        existingFileName = "Attached File";
                    }
                }
            }
        } else if (fieldValue?.value) {
            const valueStr = String(fieldValue.value).trim();
            if (valueStr.length > 20 && valueStr.includes("-")) {
                existingFileId = valueStr;
                existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                if (nameFromMaster) {
                    existingFileName = nameFromMaster;
                } else if (existingFileLink) {
                    try {
                        const urlParts = existingFileLink.split("/");
                        existingFileName = urlParts[urlParts.length - 1] || "Attached File";
                    } catch {
                        existingFileName = "Attached File";
                    }
                } else {
                    existingFileName = "File (ID: " + existingFileId.substring(0, 8) + "...)";
                }
            } else {
                try {
                    if (valueStr.startsWith("{")) {
                        const fileData = JSON.parse(valueStr);
                        existingFileName = fileData.fileName || "Attached File";
                        if (fileData.fileId && typeof fileData.fileId === 'string') {
                            existingFileId = fileData.fileId;
                            if (existingFileId) {
                                existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                                const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                                if (nameFromMaster) existingFileName = nameFromMaster;
                            }
                        }
                    }
                } catch {
                    // Not JSON, treat as legacy base64 or ignore
                }
            }
        }
        
        // File input (hidden)
        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.style.cssText = "display: none;";
        fileInput.accept = "*/*"; // Accept all file types
        // Disable file input if file already exists (check both existingFileId and _fileData)
        const hasExistingFile = existingFileId || fieldValue?._fileData;
        if (hasExistingFile) {
            fileInput.disabled = true;
        }
        
        // Button/Display area
        // Border is red only if required, showRequiredBorders is true, AND no file is attached
        const hasFileData = fieldValue?._fileData != null;
        const hasFile = existingFileId || hasFileData;
        const borderColor = (field.isRequired && this.showRequiredBorders && !hasFile) ? "#FF3B30" : "#E5E7EB";
        const displayArea = document.createElement("div");
        displayArea.style.cssText = `
            width: 100%;
            min-height: 44px;
            padding: 10px 12px;
            border: 2px solid ${borderColor};
            border-radius: 6px;
            background: ${isReadOnly ? "#f5f5f7" : "white"};
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            cursor: ${isReadOnly ? "not-allowed" : (hasFile ? "default" : "pointer")};
            transition: all 0.2s ease;
        `;
        
        // File info display
        const fileInfo = document.createElement("div");
        fileInfo.style.cssText = `
            flex: 1;
            display: flex;
            align-items: center;
            gap: 8px;
            overflow: hidden;
        `;
        
        const fileIcon = document.createElement("span");
        fileIcon.innerHTML = "📎";
        fileIcon.style.cssText = `font-size: ${this.fontSize}px; flex-shrink: 0;`;
        
        const fileNameText = document.createElement("span");
        fileNameText.style.cssText = `
            font-size: ${this.fontSize}px;
            color: ${existingFileName ? "#1d1d1f" : "#86868b"};
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        `;
        fileNameText.textContent = hasFile ? existingFileName : (isReadOnly ? "No file attached" : "Click to attach file");
        
        fileInfo.appendChild(fileIcon);
        fileInfo.appendChild(fileNameText);
        displayArea.appendChild(fileInfo);
        
        // Button container for view and remove buttons
        const buttonContainer = document.createElement("div");
        buttonContainer.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            flex-shrink: 0;
        `;
        
        // View/Download button (if file exists - show when fileId exists or from _fileData, even if link not found)
        let viewButton: HTMLButtonElement | null = null;
        if (existingFileId || hasFileData) {
            viewButton = document.createElement("button");
            viewButton.textContent = "View";
            viewButton.style.cssText = `
                padding: 5px 10px;
                border: 1px solid ${this.primaryButtonColor};
                background: white;
                color: ${this.primaryButtonColor};
                border-radius: 6px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                font-weight: 500;
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
                white-space: nowrap;
            `;
            viewButton.onmouseenter = () => {
                if (viewButton) viewButton.style.background = "#F0F7FF";
            };
            viewButton.onmouseleave = () => {
                if (viewButton) viewButton.style.background = "white";
            };
            viewButton.onclick = (e) => {
                e.stopPropagation();
                let fileLink = existingFileLink;
                if (!fileLink && existingFileId) {
                    fileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                }
                if (fileLink) {
                    window.open(fileLink, "_blank");
                } else if (fieldValue?._fileData?.base64) {
                    try {
                        const base64 = fieldValue._fileData.base64;
                        const mimeType = fieldValue._fileData.fileType || "application/octet-stream";
                        const byteCharacters = atob(base64);
                        const byteNumbers = new Array(byteCharacters.length);
                        for (let i = 0; i < byteCharacters.length; i++) {
                            byteNumbers[i] = byteCharacters.charCodeAt(i);
                        }
                        const byteArray = new Uint8Array(byteNumbers);
                        const blob = new Blob([byteArray], { type: mimeType });
                        const blobUrl = URL.createObjectURL(blob);
                        window.open(blobUrl, "_blank");
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
                    } catch (err) {
                        console.error("Error opening file from base64:", err);
                    }
                } else if (existingFileId) {
                    alert("File link not available. File ID: " + existingFileId.substring(0, 8) + "...");
                }
            };
            buttonContainer.appendChild(viewButton);
        }
        
        // Remove button (if file exists and in edit mode) – hollow with bin icon like Type 1/2
        let removeButton: HTMLButtonElement | null = null;
        if ((existingFileId || hasFileData) && !isReadOnly) {
            removeButton = document.createElement("button");
            removeButton.innerHTML = this.binIconSvg;
            removeButton.title = "Remove attached document";
            removeButton.style.cssText = `
                width: 28px;
                height: 28px;
                border: 1px solid ${this.dangerButtonColor};
                background: white;
                color: ${this.dangerButtonColor};
                border-radius: 8px;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                transition: all 0.2s ease;
                font-family: 'Inter', sans-serif;
            `;
            removeButton.onmouseenter = () => {
                if (removeButton) removeButton.style.background = "#FFF5F5";
            };
            removeButton.onmouseleave = () => {
                if (removeButton) removeButton.style.background = "white";
            };
            removeButton.onclick = (e) => {
                e.stopPropagation();
                fileInput.value = "";
                // Re-enable file input when file is removed
                fileInput.disabled = false;
                // Update cursor to show it's clickable again
                displayArea.style.cursor = "pointer";
                fileNameText.textContent = "Click to attach file";
                fileNameText.style.color = "#86868b";
                if (viewButton) {
                    viewButton.remove();
                    viewButton = null;
                }
                if (removeButton) {
                    removeButton.remove();
                    removeButton = null;
                }
                
                // Clear the value (fileId) and file data
                if (fieldValue) {
                    fieldValue.value = null;
                    fieldValue._fileData = undefined;
                } else {
                    // Remove from record if exists
                    const index = record.values.findIndex(
                        v => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
                    );
                    if (index >= 0) {
                        record.values.splice(index, 1);
                    }
                }
                
                // Update border color - now required again (no value)
                const borderColor = (field.isRequired && this.showRequiredBorders) ? "#FF3B30" : "#E5E7EB";
                displayArea.style.borderColor = borderColor;
                
                record.isDirty = true;
                this.updateOutput();
            };
            buttonContainer.appendChild(removeButton);
        }
        
        if (buttonContainer.children.length > 0) {
            displayArea.appendChild(buttonContainer);
        }
        
        // File input change handler
        if (!isReadOnly) {
            fileInput.onchange = (e) => {
                const target = e.target as HTMLInputElement;
                const file = target.files?.[0];
                
                if (file) {
                    // Show loading state
                    fileNameText.textContent = "Processing...";
                    fileNameText.style.color = "#86868b";
                    
                    // Read file as base64
                    const reader = new FileReader();
                    reader.onload = () => {
                        const base64String = reader.result as string;
                        // Remove data URL prefix if present
                        const base64 = base64String.includes(",") 
                            ? base64String.split(",")[1] 
                            : base64String;
                        
                        // Generate new GUID for fileId
                        const newFileId = this.generateGuid();
                        
                        // Store file data with fileId (for output, but value will only be fileId)
                        const fileData = {
                            fileId: newFileId,
                            fileName: file.name,
                            fileSize: file.size,
                            fileType: file.type,
                            base64: base64
                        };
                        
                        // Store full file data temporarily for output serialization
                        if (fieldValue) {
                            fieldValue._fileData = fileData;
                        }
                        
                        // Update display
                        fileNameText.textContent = file.name;
                        fileNameText.style.color = "#1d1d1f";
                        
                        // Update border color - file just attached, use gray
                        displayArea.style.borderColor = "#E5E7EB";
                        
                        // Update existingFileId reference so other handlers know file exists
                        existingFileId = newFileId;
                        
                        // Update buttons - add View and Remove like Type 1/2
                        if (viewButton) {
                            viewButton.remove();
                            viewButton = null;
                        }
                        if (removeButton) {
                            removeButton.remove();
                            removeButton = null;
                        }
                        
                        // View button for newly attached file (open from base64)
                        viewButton = document.createElement("button");
                        viewButton.textContent = "View";
                        viewButton.style.cssText = `
                            padding: 5px 10px;
                            border: 1px solid ${this.primaryButtonColor};
                            background: white;
                            color: ${this.primaryButtonColor};
                            border-radius: 6px;
                            cursor: pointer;
                            font-size: ${this.fontSize}px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            transition: all 0.2s ease;
                            white-space: nowrap;
                        `;
                        viewButton.onmouseenter = () => {
                            if (viewButton) viewButton.style.background = "#F0F7FF";
                        };
                        viewButton.onmouseleave = () => {
                            if (viewButton) viewButton.style.background = "white";
                        };
                        viewButton.onclick = (ev) => {
                            ev.stopPropagation();
                            try {
                                const base64 = fileData.base64;
                                const mimeType = fileData.fileType || "application/octet-stream";
                                const byteCharacters = atob(base64);
                                const byteNumbers = new Array(byteCharacters.length);
                                for (let i = 0; i < byteCharacters.length; i++) {
                                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                                }
                                const byteArray = new Uint8Array(byteNumbers);
                                const blob = new Blob([byteArray], { type: mimeType });
                                const blobUrl = URL.createObjectURL(blob);
                                window.open(blobUrl, "_blank");
                                setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
                            } catch (err) {
                                console.error("Error opening file from base64:", err);
                            }
                        };
                        
                        // Remove button – hollow with bin icon like Type 1/2
                        removeButton = document.createElement("button");
                        removeButton.innerHTML = this.binIconSvg;
                        removeButton.title = "Remove attached document";
                        removeButton.style.cssText = `
                            width: 28px;
                            height: 28px;
                            border: 1px solid ${this.dangerButtonColor};
                            background: white;
                            color: ${this.dangerButtonColor};
                            border-radius: 8px;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                            transition: all 0.2s ease;
                            font-family: 'Inter', sans-serif;
                        `;
                        removeButton.onmouseenter = () => {
                            if (removeButton) removeButton.style.background = "#FFF5F5";
                        };
                        removeButton.onmouseleave = () => {
                            if (removeButton) removeButton.style.background = "white";
                        };
                        removeButton.onclick = (ev) => {
                            ev.stopPropagation();
                            fileInput.value = "";
                            fileInput.disabled = false;
                            displayArea.style.cursor = "pointer";
                            fileNameText.textContent = "Click to attach file";
                            fileNameText.style.color = "#86868b";
                            if (viewButton) {
                                viewButton.remove();
                                viewButton = null;
                            }
                            if (removeButton) {
                                removeButton.remove();
                                removeButton = null;
                            }
                            
                            if (fieldValue) {
                                fieldValue.value = null;
                                fieldValue._fileData = undefined;
                            } else {
                                const index = record.values.findIndex(
                                    v => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
                                );
                                if (index >= 0) {
                                    record.values.splice(index, 1);
                                }
                            }
                            
                            const borderColor = (field.isRequired && this.showRequiredBorders) ? "#FF3B30" : "#E5E7EB";
                            displayArea.style.borderColor = borderColor;
                            
                            record.isDirty = true;
                            this.updateOutput();
                        };
                        
                        buttonContainer.innerHTML = "";
                        buttonContainer.appendChild(viewButton);
                        buttonContainer.appendChild(removeButton);
                        displayArea.appendChild(buttonContainer);
                        
                        // Update value - store only the fileId
                        this.isUpdatingValues = true;
                        if (!fieldValue) {
                            const newValue: FieldValue = {
                                sectionId: section.sectionId,
                                sectionName: section.sectionName,
                                fieldId: field.fieldId,
                                fieldLabel: field.fieldLabel,
                                fieldType: field.fieldType,
                                columnId: columnId,
                                value: newFileId,
                                _fileData: fileData
                            };
                            record.values.push(newValue);
                            // Update fieldValue reference so handlers can see the new value
                        } else {
                            fieldValue.value = newFileId;
                            fieldValue._fileData = fileData; // Ensure _fileData is set
                        }
                        
                        // Disable file input now that file is attached
                        fileInput.disabled = true;
                        // Update cursor to show it's not clickable anymore
                        displayArea.style.cursor = "default";
                        
                        record.isDirty = true;
                        this.updateOutput();
                    };
                    reader.onerror = () => {
                        fileNameText.textContent = "Error reading file";
                        fileNameText.style.color = "#FF3B30";
                    };
                    reader.readAsDataURL(file);
                }
            };
            
            // Click display area to trigger file input (only if no file is attached)
            displayArea.onclick = () => {
                // Check current state from record to handle file removal
                const currentFieldValue = record.values.find(
                    v => v.sectionId === section.sectionId && 
                         v.fieldId === field.fieldId &&
                         v.columnId === columnId
                );
                // Check if file exists by checking value and _fileData
                const hasFile = (currentFieldValue?.value && typeof currentFieldValue.value === "string" && 
                               String(currentFieldValue.value).trim().length > 0) || 
                               currentFieldValue?._fileData;
                if (!isReadOnly && !hasFile && !fileInput.disabled) {
                    fileInput.click();
                }
            };
            
            displayArea.onmouseenter = () => {
                if (!isReadOnly) {
                    displayArea.style.borderColor = "#9CA3AF";
                }
            };
            displayArea.onmouseleave = () => {
                if (!isReadOnly) {
                    // Always check current state from record to handle newly attached files
                    const currentFieldValue = record.values.find(
                        v => v.sectionId === section.sectionId && 
                             v.fieldId === field.fieldId &&
                             v.columnId === columnId
                    );
                    // Check for file in multiple ways: current value (fileId), _fileData, or existingFileId
                    const currentFileId = currentFieldValue?.value && typeof currentFieldValue.value === "string" && 
                                        String(currentFieldValue.value).trim().length > 20 && 
                                        String(currentFieldValue.value).includes("-") 
                                        ? String(currentFieldValue.value).trim() : null;
                    // Prioritize checking current state, then fall back to closure variable
                    const hasFile = currentFileId || currentFieldValue?._fileData || existingFileId;
                    const borderColor = (field.isRequired && this.showRequiredBorders && !hasFile) ? "#FF3B30" : "#E5E7EB";
                    displayArea.style.borderColor = borderColor;
                }
            };
        }
        
        container.appendChild(fileInput);
        container.appendChild(displayArea);
        
        return container;
    }

    // Create master dropdown
    private createMasterDropdown(field: Field, fieldValue: FieldValue | undefined, record: FormRecord, section: Section, columnId: string): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%; z-index: 10001;";
        
        const masterData = this.masterItemsData;
        let items: string[] = [];
        
        if (masterData) {
            // First try to match by options field (which contains the master category name like "person", "departments")
            // This is the new way: fieldtype="master", options="person"
            let categoryKey: string | undefined;
            
            if (field.options) {
                categoryKey = Object.keys(masterData).find(
                    key => key.toLowerCase() === String(field.options).toLowerCase()
                );
            }
            
            // Fall back to matching by fieldLabel (for backward compatibility)
            if (!categoryKey) {
                categoryKey = Object.keys(masterData).find(
                    key => key.toLowerCase() === field.fieldLabel.toLowerCase()
                );
            }
            
            if (categoryKey && masterData[categoryKey] && masterData[categoryKey].Items) {
                const masterItems = masterData[categoryKey].Items;
                // Filter to only string items (not attachment objects)
                if (masterItems.length > 0 && typeof masterItems[0] === 'string') {
                    items = masterItems as string[];
                }
            }
        }
        
        const searchInput = document.createElement("input");
        const isReadOnly = this.isViewMode;
        
        if (!searchInput.id) {
            searchInput.id = `input-${section.sectionId}-${field.fieldId}-${columnId}-${Date.now()}`;
        }
        
        searchInput.type = "text";
        searchInput.value = fieldValue?.value ? String(fieldValue.value) : "";
        searchInput.readOnly = isReadOnly;
        searchInput.placeholder = field.placeholderText || "Type to search...";
        const masterHasValue = fieldValue ? this.fieldValueHasValue(field, fieldValue) : false;
        const masterBorderColor = (field.isRequired && this.showRequiredBorders && !masterHasValue) ? "#FF3B30" : "#E5E7EB";
        searchInput.style.cssText = `
            width: 100%;
            padding: 8px 10px;
            padding-right: 30px;
            border: 2px solid ${masterBorderColor};
            border-radius: 4px;
            font-size: ${this.fontSize}px;
            font-weight: 400;
            line-height: 1.5;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${isReadOnly ? "#f5f5f7" : "white"};
            color: ${isReadOnly ? "#605e5c" : "#1d1d1f"};
            ${isReadOnly ? "cursor: not-allowed;" : ""}
        `;
        
        const arrowIcon = document.createElement("div");
        arrowIcon.innerHTML = "▼";
        arrowIcon.style.cssText = `
            position: absolute;
            right: 10px;
            top: 50%;
            transform: translateY(-50%);
            pointer-events: none;
            color: #605e5c;
            font-size: ${this.fontSize}px;
            ${isReadOnly ? "opacity: 0.5;" : ""}
        `;
        
        const dropdownList = document.createElement("div");
        dropdownList.style.cssText = `
            position: absolute;
            top: calc(100% + 2px);
            left: 0;
            right: 0;
            background: white;
            border: 2px solid #E5E7EB;
            border-radius: 4px;
            max-height: 120px;
            overflow-y: auto;
            overflow-x: hidden;
            z-index: 10000;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        `;
        
        let isDropdownOpen = false;
        let filteredItems = [...items];
        
        const renderDropdownItems = (itemsToShow: string[]) => {
            dropdownList.innerHTML = "";
            if (itemsToShow.length === 0) {
                const noResults = document.createElement("div");
                noResults.textContent = "No results found";
                noResults.style.cssText = `padding: 10px; color: #86868b; text-align: center; font-size: ${this.fontSize}px; font-weight: 400; line-height: 1.5; font-family: 'Inter', sans-serif;`;
                dropdownList.appendChild(noResults);
            } else {
                itemsToShow.forEach(item => {
                    const itemDiv = document.createElement("div");
                    itemDiv.textContent = item;
                    itemDiv.style.cssText = `
                        padding: 8px 12px;
                        cursor: pointer;
                        transition: background 0.2s ease;
                        font-size: ${this.fontSize}px;
                        font-weight: 400;
                        line-height: 1.5;
                        font-family: 'Inter', sans-serif;
                    `;
                    itemDiv.onmouseenter = () => {
                        itemDiv.style.background = "#f5f5f7";
                    };
                    itemDiv.onmouseleave = () => {
                        itemDiv.style.background = "white";
                    };
                    itemDiv.onclick = () => {
                        if (!isReadOnly) {
                            this.isUpdatingValues = true;
                            searchInput.value = item;
                            if (!fieldValue) {
                                const newValue: FieldValue = {
                                    sectionId: section.sectionId,
                                    sectionName: section.sectionName,
                                    fieldId: field.fieldId,
                                    fieldLabel: field.fieldLabel,
                                    fieldType: field.fieldType,
                                    columnId: columnId,
                                    value: item
                                };
                                record.values.push(newValue);
                            } else {
                                fieldValue.value = item;
                            }
                            record.isDirty = true;
                            this.updateOutput();
                            dropdownList.style.display = "none";
                            isDropdownOpen = false;
                        }
                    };
                    dropdownList.appendChild(itemDiv);
                });
            }
        };
        
        renderDropdownItems(items);
        
        if (!isReadOnly) {
            searchInput.oninput = () => {
                this.isUpdatingValues = true;
                const searchTerm = searchInput.value.toLowerCase();
                filteredItems = items.filter(item => 
                    item.toLowerCase().includes(searchTerm)
                );
                renderDropdownItems(filteredItems);
                if (searchTerm.length > 0) {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                } else {
                    dropdownList.style.display = "none";
                    isDropdownOpen = false;
                }
                
                if (!fieldValue) {
                    const newValue: FieldValue = {
                        sectionId: section.sectionId,
                        sectionName: section.sectionName,
                        fieldId: field.fieldId,
                        fieldLabel: field.fieldLabel,
                        fieldType: field.fieldType,
                        columnId: columnId,
                        value: searchInput.value
                    };
                    record.values.push(newValue);
                } else {
                    fieldValue.value = searchInput.value;
                }
                record.isDirty = true;
                this.updateOutput();
            };
            
            searchInput.onclick = () => {
                if (!isDropdownOpen) {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                    renderDropdownItems(items);
                }
            };
            
            searchInput.onfocus = () => {
                searchInput.style.borderColor = "#9CA3AF";
                searchInput.style.outline = "none";
                if (searchInput.value === "") {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                    renderDropdownItems(items);
                }
            };
            
            searchInput.onblur = () => {
                setTimeout(() => {
                    const cv = record.values.find(v => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId);
                    const hv = cv ? this.fieldValueHasValue(field, cv) : false;
                    searchInput.style.borderColor = (field.isRequired && this.showRequiredBorders && !hv) ? "#FF3B30" : "#E5E7EB";
                    dropdownList.style.display = "none";
                    isDropdownOpen = false;
                }, 200);
            };
        }
        
        container.appendChild(searchInput);
        container.appendChild(arrowIcon);
        container.appendChild(dropdownList);
        
        return container;
    }

    // Update output
    private updateOutput(): void {
        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
        }
        
        this.updateTimer = window.setTimeout(() => {
            this.notifyOutputChanged();
        }, 300);
    }

    // Show error
    private showError(message: string): void {
        this.container.innerHTML = "";
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        `;
        
        const errorDiv = document.createElement("div");
        errorDiv.style.cssText = `
            background: #fee;
            border: 2px solid #d13438;
            border-radius: 8px;
            padding: 20px;
            color: #d13438;
            max-width: 600px;
            text-align: center;
        `;
        errorDiv.textContent = `Error: ${message}`;
        this.container.appendChild(errorDiv);
    }
}
