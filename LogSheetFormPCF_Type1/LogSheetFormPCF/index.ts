import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces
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

// JSON Input Structure for new 3-table structure
interface FieldMap {
    fieldid: string;
    sectionid: string;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    hinttexts?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired?: boolean | number | null;
    sortorder: number;
}

export class ALM_LogSheetFormPCFType1V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged: () => void;
    private container: HTMLDivElement;
    
    // State
    private formStructure: FormStructure | null = null;
    private records: FormRecord[] = [];
    private currentRecordIndex = 0;
    private isInitialized = false;
    private updateTimer: number | null = null;
    private lastTemplatesJson: string = "";
    private lastSectionsJson: string = "";
    private lastFieldmapsJson: string = "";
    private lastShowRequiredBorders: boolean | null = null;
    private resizeHandler: (() => void) | null = null;
    private resizeObserver: ResizeObserver | null = null;

    // Theme colors (with defaults)
    private get primaryButtonColor(): string {
        return this.context.parameters.primaryButtonColor?.raw?.trim() || "#0078d4";
    }
    
    private get sectionBackgroundColor(): string {
        return this.context.parameters.sectionBackgroundColor?.raw?.trim() || "linear-gradient(135deg, #667eea 0%, #764ba2 100%)";
    }
    
    private get displayMode(): "edit" | "view" {
        const mode = this.context.parameters.displayMode?.raw?.trim().toLowerCase() || "edit";
        return mode === "view" ? "view" : "edit";
    }
    
    private get isViewMode(): boolean {
        return this.displayMode === "view";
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
    
    // Master items data structure
    private get masterItemsData(): { [category: string]: { Items: string[] | Array<{ key: string; link: string }> } } | null {
        const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";
        if (!masterItemsJson) {
            return null;
        }
        try {
            return JSON.parse(masterItemsJson);
        } catch (error) {
            console.error("Error parsing MasterItems JSON:", error);
            return null;
        }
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

    constructor() {
        // Empty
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

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        
        // Check if showRequiredBorders changed
        const currentShowRequiredBorders = this.showRequiredBorders;
        const showRequiredBordersChanged = this.lastShowRequiredBorders !== null && 
                                           this.lastShowRequiredBorders !== currentShowRequiredBorders;
        
        // Reload if form data JSON changed
        const formDataChanged = this.hasFormDataChanged();
        if (!this.isInitialized || formDataChanged) {
            this.loadTemplateStructure();
        } else if (showRequiredBordersChanged) {
            // If only showRequiredBorders changed, re-render to update border colors
            this.renderForm();
        }
        
        // Update lastShowRequiredBorders
        this.lastShowRequiredBorders = currentShowRequiredBorders;
    }

    public getOutputs(): IOutputs {
        const templateId = this.formStructure?.templateId || "";
        
        // Serialize records with special handling for attachment fields
        const serializedRecords = this.records.map(record => {
            const serializedValues = record.values.map(fieldValue => {
                // For attachment fields, output full JSON with fileId if available
                if (fieldValue.fieldType.toLowerCase() === "attachment" || 
                    fieldValue.fieldType.toLowerCase() === "file") {
                    if (fieldValue._fileData) {
                        // New upload: output full file data with fileId
                        return {
                            sectionName: fieldValue.sectionName,
                            sectionSortOrder: fieldValue.sectionSortOrder,
                            parentSectionName: fieldValue.parentSectionName,
                            fieldLabel: fieldValue.fieldLabel,
                            fieldType: fieldValue.fieldType,
                            fieldSortOrder: fieldValue.fieldSortOrder,
                            value: JSON.stringify(fieldValue._fileData)
                        };
                    } else if (fieldValue.value) {
                        // Existing file: output just the fileId (or could include link from master if needed)
                        return {
                            sectionName: fieldValue.sectionName,
                            sectionSortOrder: fieldValue.sectionSortOrder,
                            parentSectionName: fieldValue.parentSectionName,
                            fieldLabel: fieldValue.fieldLabel,
                            fieldType: fieldValue.fieldType,
                            fieldSortOrder: fieldValue.fieldSortOrder,
                            value: fieldValue.value
                        };
                    }
                }
                // For non-attachment fields, return as-is
                return {
                    sectionName: fieldValue.sectionName,
                    sectionSortOrder: fieldValue.sectionSortOrder,
                    parentSectionName: fieldValue.parentSectionName,
                    fieldLabel: fieldValue.fieldLabel,
                    fieldType: fieldValue.fieldType,
                    fieldSortOrder: fieldValue.fieldSortOrder,
                    value: fieldValue.value
                };
            });
            
            return {
                entryId: record.entryId,
                templateName: record.templateName,
                submittedAt: record.submittedAt,
                submittedBy: record.submittedBy,
                remarks: record.remarks,
                values: serializedValues,
                isDirty: record.isDirty
            };
        });
            
        const output: OutputData = {
            templateId: templateId,
            templateName: this.formStructure?.templateName || "",
            records: serializedRecords as FormRecord[],
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty)
        };

        // Check if all required fields are filled
        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();
        
        return {
            outputData: JSON.stringify(output),
            recordCount: this.records.length,
            isDirty: this.records.some(r => r.isDirty),
            allRequiredFieldsFilled: allRequiredFieldsFilled
        };
    }

    // Check if all required fields are filled
    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || this.records.length === 0) {
            return false;
        }

        // Get all required fields from form structure
        const requiredFields: Field[] = [];
        const collectRequiredFields = (sections: Section[]) => {
            sections.forEach(section => {
                section.fields.forEach(field => {
                    if (field.isRequired) {
                        requiredFields.push(field);
                    }
                });
                if (section.children) {
                    collectRequiredFields(section.children);
                }
            });
        };

        if (this.formStructure.sections) {
            collectRequiredFields(this.formStructure.sections);
        }

        if (requiredFields.length === 0) {
            return true; // No required fields, so all are "filled"
        }

        // Check each record
        for (const record of this.records) {
            // Check each required field
            for (const requiredField of requiredFields) {
                // Find the value for this required field
                const matchingValue = record.values.find(value => 
                    value.fieldLabel === requiredField.fieldLabel
                );
                
                // If no value found, field is not filled
                if (!matchingValue) {
                    return false;
                }
                
                // Check if this specific value is actually filled (not default/empty)
                // Use the same logic as fieldHasValue for consistency
                const isFilled = this.fieldHasValue(requiredField, matchingValue);

                // If this field is not filled, return false
                if (!isFilled) {
                    return false;
                }
            }
        }

        return true; // All required fields are filled
    }

    public destroy(): void {
        if (this.updateTimer) {
            clearTimeout(this.updateTimer);
        }
    }

    // Check if any JSON input changed
    private hasFormDataChanged(): boolean {
        const currentTemplatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
        const currentSectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const currentFieldmapsJson = this.context.parameters.fieldmapsJson?.raw?.trim() || "";
        
        // Check if any input changed
        return currentTemplatesJson !== this.lastTemplatesJson ||
               currentSectionsJson !== this.lastSectionsJson ||
               currentFieldmapsJson !== this.lastFieldmapsJson;
    }



    // Load template structure from separate JSON inputs (3-table structure)
    private loadTemplateStructure(): void {
        try {
            this.showLoading();

            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldmapsJson = this.context.parameters.fieldmapsJson?.raw?.trim() || "";

            // If no JSON provided, show error
            if (!templatesJson && !sectionsJson && !fieldmapsJson) {
                this.showError("No JSON inputs provided. Please provide Templates, Sections, and FieldMaps JSON.");
                return;
            }

            // Parse each JSON separately
            let template: ComponentFramework.WebApi.Entity;
            let sections: ComponentFramework.WebApi.Entity[] = [];
            let fieldmaps: FieldMap[] = [];

            // Parse templates JSON
            if (templatesJson) {
                try {
                    const templatesData = JSON.parse(templatesJson);
                    // Handle both single object and array
                    const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                    template = {
                        lstemplateid: templateObj.lstemplateid || templateObj.templateid || "json-template-001",
                        lstemplatename: templateObj.lstemplatename || templateObj.templatename || "",
                        revisionnumber: templateObj.revisionnumber || undefined,
                        instructions: templateObj.instructions || undefined,
                        headercontent: templateObj.headercontent || undefined,
                        footercontent: templateObj.footercontent || undefined,
                        templatetype: templateObj.templatetype || undefined
                    };
                } catch (parseError) {
                    console.error("Invalid templates JSON:", parseError);
                    this.showError(`Invalid templates JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            } else {
                this.showError("Templates JSON is required.");
                return;
            }

            // Parse sections JSON
            if (sectionsJson) {
                try {
                    const sectionsData = JSON.parse(sectionsJson);
                    sections = (Array.isArray(sectionsData) ? sectionsData : [sectionsData]).map((s: {
                        sectionid?: string;
                        sectionname: string;
                        templateid?: string;
                        parentsectionid?: string | null;
                        sortorder: number;
                    }) => ({
                        sectionid: s.sectionid || "",
                        sectionname: s.sectionname,
                        templateid: s.templateid || template.lstemplateid || "json-template-001",
                        parentsectionid: s.parentsectionid || null,
                        sortorder: s.sortorder || 0
                    }));
                } catch (parseError) {
                    console.error("Invalid sections JSON:", parseError);
                    this.showError(`Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Parse fieldmaps JSON (contains both section mapping and field properties)
            if (fieldmapsJson) {
                try {
                    const fieldmapsData = JSON.parse(fieldmapsJson);
                    const fieldmapsArray = Array.isArray(fieldmapsData) ? fieldmapsData : [fieldmapsData];
                    
                    fieldmaps = fieldmapsArray.map((fm: {
                        fieldid: string;
                        sectionid: string;
                        fieldlabel: string;
                        fieldtype: string;
                        options?: string | null;
                        hinttexts?: string | null;
                        unit?: string | null;
                        minvalue?: string | null;
                        maxvalue?: string | null;
                        isrequired?: boolean | number | null;
                        sortorder: number;
                    }) => ({
                        fieldid: fm.fieldid || "",
                        sectionid: fm.sectionid || "",
                        fieldlabel: fm.fieldlabel || "",
                        fieldtype: fm.fieldtype || "text",
                        options: fm.options || null,
                        hinttexts: fm.hinttexts || null,
                        unit: fm.unit || null,
                        minvalue: fm.minvalue || null,
                        maxvalue: fm.maxvalue || null,
                        isrequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1",
                        sortorder: fm.sortorder || 0
                    }));
                } catch (parseError) {
                    console.error("Invalid fieldmaps JSON:", parseError);
                    this.showError(`Invalid fieldmaps JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Store parsed JSONs for change detection
            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldmapsJson = fieldmapsJson;

            // Build form structure
            this.formStructure = this.buildFormStructure(
                template,
                sections,
                fieldmaps
            );

            // Load values if provided
            const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
            if (valuesJson) {
                try {
                    this.loadValuesFromJson(valuesJson);
                } catch (error) {
                    console.error("Error loading values:", error);
                    // Continue with empty records if values fail to load
                    if (this.records.length === 0) {
                        this.createNewRecord();
                    }
                }
            } else {
                // Initialize with one empty record if no values provided
                if (this.records.length === 0) {
                    this.createNewRecord();
                }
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

    // Build hierarchical form structure from new 3-table structure
    private buildFormStructure(
        template: ComponentFramework.WebApi.Entity,
        sections: ComponentFramework.WebApi.Entity[],
        fieldmaps: FieldMap[]
    ): FormStructure {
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
                    // Get fields for this section from fieldmaps
                    const currentSectionId = String(section.sectionid || "");
                    
                    const sectionFields = fieldmaps
                        .filter((fm) => {
                            const fieldmapSectionId = String(fm.sectionid || "");
                            return fieldmapSectionId === currentSectionId;
                        })
                        .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                        .map((fm) => {
                            return {
                                fieldId: String(fm.fieldid || ""),
                                fieldLabel: String(fm.fieldlabel || ""),
                                fieldType: String(fm.fieldtype || "text"),
                                options: fm.options ? String(fm.options) : undefined,
                                placeholderText: fm.hinttexts ? String(fm.hinttexts) : undefined,
                                unit: fm.unit ? String(fm.unit) : undefined,
                                isRequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1",
                                minValue: fm.minvalue ? String(fm.minvalue) : undefined,
                                maxValue: fm.maxvalue ? String(fm.maxvalue) : undefined,
                                sortOrder: Number(fm.sortorder || 0)
                            } as Field;
                        });

                    const parentSection = parentId 
                        ? sections.find(s => {
                            const sId = String(s.sectionid || "");
                            return sId === String(parentId);
                        })
                        : null;
                    
                    return {
                        sectionId: String(section.sectionid || ""),
                        sectionName: String(section.sectionname || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        parentSectionName: parentSection ? String(parentSection.sectionname || "") : null,
                        sortOrder: Number(section.sortorder || 0),
                        fields: sectionFields,
                        children: buildTree(String(section.sectionid || ""))
                    } as Section;
                });
        };

        const rootSections = buildTree(null);

        // Extract template info
        const templateId = template.lstemplateid || template.templateid || "";
        const templateName = template.lstemplatename || template.templatename || "";
        const templateDescription = template.instructions || template.description || undefined;
        
        return {
            templateId: String(templateId),
            templateName: String(templateName),
            description: templateDescription ? String(templateDescription) : undefined,
            sections: rootSections
        };
    }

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

    // Get default value based on field type
    private getDefaultValue(fieldType: string): string | number | boolean | null {
        const type = fieldType.toLowerCase();
        if (type === "number" || type === "continuous") {
            return 0;
        }
        if (type === "yesno" || type === "checkbox") {
            return false;
        }
        if (type === "attachment" || type === "file") {
            return null; // No default for attachments
        }
        return null;
    }
    // Check if a field has a value
    private fieldHasValue(field: Field, fieldValue: FieldValue | undefined): boolean {
        if (!fieldValue) {
            return false;
        }

        // Special handling for attachment fields
        if (field.fieldType.toLowerCase() === "attachment" || 
            field.fieldType.toLowerCase() === "file") {
            // Check if there's a fileId or _fileData
            if (fieldValue._fileData) {
                return true;
            }
            if (fieldValue.value && typeof fieldValue.value === "string") {
                const fileIdStr = String(fieldValue.value).trim();
                if (fileIdStr.length > 20 && fileIdStr.includes("-")) {
                    return true; // Has fileId (GUID)
                }
            }
            return false;
        }

        // For other field types
        if (fieldValue.value === null || fieldValue.value === undefined || fieldValue.value === "") {
            return false;
        }
        
        // For boolean fields, any value is considered filled
        if (typeof fieldValue.value === "boolean") {
            return true;
        }
        
        // For string/number, check if not empty
        return String(fieldValue.value).trim() !== "";
    }

    // Load values from JSON input
    private loadValuesFromJson(valuesJson: string): void {
        const valuesData = JSON.parse(valuesJson);
        
        // Handle both single record and array of records
        const recordsData = Array.isArray(valuesData) ? valuesData : [valuesData];
        
        this.records = [];
        
        recordsData.forEach((recordData: {
            entryid?: string;
            templatename?: string;
            submittedat?: string;
            submittedby?: string;
            remarks?: string;
            values?: Array<{
                sectionname: string;
                fieldlabel: string;
                value: string | number | null;
            }>;
        }) => {
            const record: FormRecord = {
                entryId: recordData.entryid || null,
                templateName: recordData.templatename || this.formStructure?.templateName || "",
                submittedAt: recordData.submittedat || new Date().toISOString(),
                submittedBy: recordData.submittedby || undefined,
                remarks: recordData.remarks || "",
                values: this.initializeEmptyValues(),
                isDirty: false
            };
            
            // Populate field values
            if (recordData.values && Array.isArray(recordData.values)) {
                recordData.values.forEach((val: {
                    sectionname: string;
                    fieldlabel: string;
                    value: string | number | null;
                }) => {
                    const fieldValue = record.values.find(
                        v => v.sectionName === val.sectionname && v.fieldLabel === val.fieldlabel
                    );
                    if (fieldValue) {
                        // Handle attachment fields specially
                        if (fieldValue.fieldType.toLowerCase() === "attachment" || 
                            fieldValue.fieldType.toLowerCase() === "file") {
                            if (val.value && typeof val.value === "string") {
                                try {
                                    // Check if it's a JSON string with file data
                                    if (val.value.startsWith("{")) {
                                        const fileData = JSON.parse(val.value);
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
                                        fieldValue.value = val.value;
                                    }
                                } catch {
                                    // Not JSON, treat as fileId
                                    fieldValue.value = val.value;
                                }
                            } else {
                                fieldValue.value = val.value;
                            }
                        } else {
                            // Non-attachment field
                            fieldValue.value = val.value;
                        }
                    }
                });
            }
            
            this.records.push(record);
        });
        
        // Set current record to first one
        if (this.records.length > 0) {
            this.currentRecordIndex = 0;
        }
    }


    // Render form
    private renderForm(): void {
        if (!this.formStructure) {
            return;
        }

        this.container.innerHTML = "";

        // Add Inter font from local assets if not already loaded
        if (!document.head.querySelector('style[data-inter-font]')) {
            const fontStyle = document.createElement("style");
            fontStyle.setAttribute("data-inter-font", "true");
            
            // Construct font paths - PCF assets are accessible via the component's asset folder
            // Try to get the component's base URL, fallback to relative path
            let fontBasePath = "./assets/Inter/static/";
            try {
                // In PCF, try to construct path from current script location
                const scripts = document.getElementsByTagName('script');
                if (scripts.length > 0) {
                    const scriptSrc = scripts[scripts.length - 1].src;
                    if (scriptSrc) {
                        const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));
                        fontBasePath = baseUrl + "/assets/Inter/static/";
                    }
                }
            } catch (e) {
                // Fallback to relative path
                fontBasePath = "./assets/Inter/static/";
            }
            
            fontStyle.textContent = `
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 400;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-Regular.ttf') format('truetype');
                }
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 500;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-Medium.ttf') format('truetype');
                }
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 600;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-SemiBold.ttf') format('truetype');
                }
            `;
            document.head.appendChild(fontStyle);
        }

        // Add section horizontal scrolling styles for mobile
        if (!document.head.querySelector("style[data-section-scroll]")) {
            const sectionScrollStyle = document.createElement("style");
            sectionScrollStyle.setAttribute("data-section-scroll", "true");
            sectionScrollStyle.textContent = `
                @media (max-width: 768px) {
                    .section-card-container {
                        display: flex !important;
                        flex-direction: column !important;
                        overflow: visible !important;
                    }
                    .section-content-grid {
                        overflow-x: auto !important;
                        overflow-y: visible !important;
                        -webkit-overflow-scrolling: touch !important;
                        width: 100% !important;
                        /* Change grid to allow horizontal overflow */
                        grid-template-columns: repeat(auto-fill, minmax(280px, auto)) !important;
                    }
                    .section-content-grid::-webkit-scrollbar {
                        height: 8px;
                    }
                    .section-content-grid::-webkit-scrollbar-track {
                        background: #f1f1f1;
                        border-radius: 4px;
                    }
                    .section-content-grid::-webkit-scrollbar-thumb {
                        background: #888;
                        border-radius: 4px;
                    }
                    .section-content-grid::-webkit-scrollbar-thumb:hover {
                        background: #555;
                    }
                }
            `;
            document.head.appendChild(sectionScrollStyle);
        }

        // Create main container with scrollable content
        const mainDiv = document.createElement("div");
        mainDiv.className = "pcf-main";
        mainDiv.style.cssText = `
            height: 100%;
            width: 100%;
            min-width: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #F5F5F7;
        `;

        // Records container 
        const recordsContainer = document.createElement("div");
        recordsContainer.style.cssText = `
            flex-shrink: 0;
            min-width: 0;
            max-width: 100%;
            padding: 10px 20px;
            background: #ffffff;
        `;

        // Main records card with rounded border
        const recordsCard = document.createElement("div");
        recordsCard.style.cssText = `
            background: white;
            border: 0.5px solid #E5E7EB;
            border-radius: 12px;
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        `;

        // Top section - Record tabs
        const topSection = document.createElement("div");
        topSection.style.cssText = `
            padding: 10px 20px;
            display: flex;
            align-items: center;
            gap: 8px;
        `;

        // Always show tabs (even if only one record)
        const tabsDiv = this.createTabs();
        topSection.appendChild(tabsDiv);

        recordsCard.appendChild(topSection);

        // Bottom section - Action buttons (only show in edit mode)
        if (!this.isViewMode) {
            const bottomSection = document.createElement("div");
            bottomSection.style.cssText = `
                padding: 10px 20px;
                display: flex;
                align-items: center;
                gap: 12px;
                background-color: #FAFAFA;
            `;

            // Add Record button
            const addButton = document.createElement("button");
            addButton.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 10px 20px;
                background: #004687;
                color: white;
                border: none;
                border-radius: 12px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                font-weight: 500;
                transition: all 0.2s ease;
                font-family: 'Inter', sans-serif;
            `;
            
            // Plus icon
            const plusIcon = document.createElement("span");
            plusIcon.textContent = "+";
            plusIcon.style.cssText = `
                font-size: ${this.fontSize}px;
                line-height: 1;
                font-weight: 400;
            `;
            
            const addText = document.createElement("span");
            addText.textContent = "Add Record";
            
            addButton.appendChild(plusIcon);
            addButton.appendChild(addText);
            
            addButton.onmouseenter = () => {
                addButton.style.opacity = "0.9";
            };
            addButton.onmouseleave = () => {
                addButton.style.opacity = "1";
            };
            addButton.onclick = () => {
                this.createNewRecord();
                this.renderForm();
                this.updateOutput();
            };
            bottomSection.appendChild(addButton);

            // Delete Record button (always show if there are records)
            if (this.records.length > 0) {
                const deleteButton = document.createElement("button");
                deleteButton.style.cssText = `
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 10px 20px;
                    background: white;
                    color: #FF3B30;
                    border: 1px solid #FF3B30;
                    border-radius: 12px;
                    cursor: pointer;
                    font-size: ${this.fontSize}px;
                    font-weight: 500;
                    transition: all 0.2s ease;
                    font-family: 'Inter', sans-serif;
                `;
                
                // Trash icon (SVG from bin.svg file)
                const trashIcon = document.createElement("span");
                trashIcon.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 4H14" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M6.66675 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M9.33325 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                trashIcon.style.cssText = `
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 16px;
                    height: 16px;
                `;
                
                const deleteText = document.createElement("span");
                deleteText.textContent = "Delete Record";
                
                deleteButton.appendChild(trashIcon);
                deleteButton.appendChild(deleteText);
                
                deleteButton.onmouseenter = () => {
                    deleteButton.style.background = "#FFF5F5";
                };
                deleteButton.onmouseleave = () => {
                    deleteButton.style.background = "white";
                };
                deleteButton.onclick = () => {
                    this.showDeleteConfirmationModal(() => {
                        this.records.splice(this.currentRecordIndex, 1);
                        if (this.currentRecordIndex >= this.records.length) {
                            this.currentRecordIndex = this.records.length - 1;
                        }
                        if (this.records.length === 0) {
                            this.createNewRecord();
                        }
                        this.renderForm();
                        this.updateOutput();
                    });
                };
                bottomSection.appendChild(deleteButton);
            }
            
            recordsCard.appendChild(bottomSection);
        }

        recordsContainer.appendChild(recordsCard);
        mainDiv.appendChild(recordsContainer);

        // Scrollable form content area (overflow scroll so narrow viewports can scroll to see full sections)
        const formDiv = document.createElement("div");
        formDiv.id = "form-content";
        formDiv.style.cssText = `
            flex: 1;
            min-width: 0;
            overflow-x: auto;
            overflow-y: auto;
            padding: 24px;
            background: white;
            position: relative;
            -webkit-overflow-scrolling: touch;
        `;
        this.renderRecordForm(formDiv, this.records[this.currentRecordIndex]);
        mainDiv.appendChild(formDiv);

        this.container.appendChild(mainDiv);

        // Narrow mode when PCF width < 400px: no spacing, child sections below with margin-left
        this.applyNarrowMode();
        if (!this.resizeObserver) {
            this.resizeObserver = new ResizeObserver(() => {
                this.applyNarrowMode();
                this.enableSectionHorizontalScroll();
            });
            this.resizeObserver.observe(this.container);
        }

        if (!this.resizeHandler) {
            this.resizeHandler = () => {
                this.enableSectionHorizontalScroll();
            };
            window.addEventListener('resize', this.resizeHandler);
        }
    }

    // Create tabs
    private createTabs(): HTMLDivElement {
        const tabsDiv = document.createElement("div");
        tabsDiv.style.cssText = `
            display: flex;
            gap: 8px;
            align-items: center;
            overflow-x: auto;
            overflow-y: hidden;
            scrollbar-width: thin;
            scrollbar-color: #c1c1c1 transparent;
            -webkit-overflow-scrolling: touch;
        `;
        
        // Add custom scrollbar styling for webkit browsers
        const style = document.createElement("style");
        style.textContent = `
            div::-webkit-scrollbar {
                height: 6px;
            }
            div::-webkit-scrollbar-track {
                background: transparent;
            }
            div::-webkit-scrollbar-thumb {
                background: #c1c1c1;
                border-radius: 3px;
            }
            div::-webkit-scrollbar-thumb:hover {
                background: #a1a1a1;
            }
        `;
        if (!document.head.querySelector("style[data-tabs-scrollbar]")) {
            style.setAttribute("data-tabs-scrollbar", "true");
            document.head.appendChild(style);
        }

        // Always show at least one tab, or show all if multiple records
        const recordsToShow = this.records.length > 0 ? this.records : [];
        recordsToShow.forEach((record, index) => {
            const tab = document.createElement("button");
            tab.textContent = `Record ${index + 1}`;
            const isActive = index === this.currentRecordIndex;
            tab.style.cssText = `
                padding: 10px 20px;
                background: ${isActive ? "#004687" : "#E5E7EB"};
                color: ${isActive ? "white" : "#1F2937"};
                border: none;
                border-radius: 20px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                font-weight: ${isActive ? "600" : "500"};
                transition: all 0.2s ease;
                flex-shrink: 0;
                white-space: nowrap;
                font-family: 'Inter', sans-serif;
            `;
            tab.onmouseenter = () => {
                if (!isActive) {
                    tab.style.background = "#D1D5DB";
                }
            };
            tab.onmouseleave = () => {
                if (!isActive) {
                    tab.style.background = "#E5E7EB";
                }
            };
            tab.onclick = () => {
                this.currentRecordIndex = index;
                this.renderForm();
            };
            tabsDiv.appendChild(tab);
        });

        return tabsDiv;
    }

    // Render record form
    private renderRecordForm(container: HTMLDivElement, record: FormRecord): void {
        container.innerHTML = "";

        if (this.formStructure) {
            // Wrapper responsive to container width (sections flex with available space)
            const formContentInner = document.createElement("div");
            formContentInner.id = "form-content-inner";
            formContentInner.style.cssText = `
                min-width: 0;
                width: 100%;
                max-width: 100%;
            `;
            this.renderSections(formContentInner, this.formStructure.sections, record, 0);
            container.appendChild(formContentInner);

            setTimeout(() => {
                this.enableSectionHorizontalScroll();
            }, 0);
        }
    }

    // When PCF width < 400px: no spacing, child sections below with margin-left
    private applyNarrowMode(): void {
        const width = this.container?.offsetWidth ?? 0;
        const narrow = width > 0 && width < 400;
        if (narrow) {
            this.container.classList.add("pcf-narrow");
        } else {
            this.container.classList.remove("pcf-narrow");
        }
        this.injectNarrowStyles();
    }

    private narrowStylesInjected = false;
    private injectNarrowStyles(): void {
        if (this.narrowStylesInjected) return;
        this.narrowStylesInjected = true;
        const style = document.createElement("style");
        style.setAttribute("data-pcf-narrow", "true");
        style.textContent = `
            .pcf-narrow #form-content { padding: 6px !important; }
            .pcf-narrow #form-content-inner { min-width: 0 !important; }
            .pcf-narrow .pcf-main > div:first-of-type { padding: 8px 10px !important; }
            .pcf-narrow .section-card-container { border-radius: 8px; }
            .pcf-narrow .section-card-container > div:first-child { padding: 8px 10px !important; gap: 6px !important; }
            .pcf-narrow .section-content-grid { gap: 6px !important; padding: 8px !important; }
            .pcf-narrow [data-section-level] { margin-left: 0 !important; margin-bottom: 12px !important; width: 100% !important; }
        `;
        document.head.appendChild(style);
    }

    // Enable horizontal scrolling for sections that overflow on mobile
    private enableSectionHorizontalScroll(): void {
        const isMobile = window.innerWidth <= 768;
        const sectionContentGrids = document.querySelectorAll('.section-content-grid') as NodeListOf<HTMLElement>;
        sectionContentGrids.forEach((grid) => {
            if (isMobile) {
                grid.style.overflowX = 'auto';
                grid.style.overflowY = 'visible';
                grid.style.setProperty('-webkit-overflow-scrolling', 'touch');
                const computedStyle = window.getComputedStyle(grid);
                let gridColumns = computedStyle.gridTemplateColumns;
                if (gridColumns && gridColumns.includes('1fr')) {
                    gridColumns = gridColumns.replace(/1fr/g, 'auto');
                    grid.style.gridTemplateColumns = gridColumns;
                } else if (!gridColumns || gridColumns === 'none') {
                    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(280px, auto))';
                }
            } else {
                grid.style.overflowX = '';
                grid.style.overflowY = '';
                grid.style.removeProperty('-webkit-overflow-scrolling');
            }
        });
    }

    // Render sections recursively
    private renderSections(
        container: HTMLDivElement,
        sections: Section[],
        record: FormRecord,
        level: number
    ): void {
        sections.forEach(section => {
            const sectionDiv = document.createElement("div");
            sectionDiv.setAttribute("data-section-level", String(level));
            const leftMargin = level * 24;
            sectionDiv.style.cssText = `
                margin-left: ${leftMargin}px;
                margin-right: 0;
                margin-bottom: 24px;
                width: calc(100% - ${leftMargin}px);
                min-width: 0;
                max-width: 100%;
                display: block;
                overflow: hidden;
            `;

            // Section container – responsive to parent width
            const sectionCard = document.createElement("div");
            sectionCard.className = "section-card-container";
            sectionCard.style.cssText = `
                background: white;
                border-radius: 12px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
                min-width: 0;
                width: 100%;
                max-width: 100%;
                overflow: hidden;
                transition: box-shadow 0.2s ease;
                position: relative;
            `;
            
            // Section header (collapsible)
            const sectionHeader = document.createElement("div");
            sectionHeader.style.cssText = `
                background: #F5F5F7;
                padding: 16px 20px;
                cursor: pointer;
                font-weight: 400;
                color: #1F2937;
                display: flex;
                align-items: center;
                gap: 12px;
                transition: all 0.2s ease;
                border-radius: 12px 12px 0 0;
                font-family: 'Inter', sans-serif;
                user-select: none;
                -webkit-user-select: none;
                -moz-user-select: none;
                -ms-user-select: none;
            `;
            
            // Section name
            const sectionNameSpan = document.createElement("span");
            sectionNameSpan.textContent = section.sectionName;
            sectionNameSpan.style.cssText = `flex: 1; font-size: ${this.fontSize}px; font-family: 'Inter', sans-serif; text-align: left; user-select: none; -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;`;
            
            // Chevron icon (on the right side)
            const chevronIcon = document.createElement("span");
            chevronIcon.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M5 7.5L10 12.5L15 7.5" stroke="#6B7280" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;
            chevronIcon.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: center;
                transition: transform 0.3s ease;
                flex-shrink: 0;
                width: 20px;
                height: 20px;
                user-select: none;
                -webkit-user-select: none;
                -moz-user-select: none;
                -ms-user-select: none;
            `;
            
            sectionHeader.appendChild(sectionNameSpan);
            sectionHeader.appendChild(chevronIcon);
            
            sectionHeader.onmouseenter = () => {
                sectionHeader.style.opacity = "0.95";
            };
            sectionHeader.onmouseleave = () => {
                sectionHeader.style.opacity = "1";
            };
            
            const sectionContent = document.createElement("div");
            sectionContent.className = "section-content-grid";
            sectionContent.style.cssText = `
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
                gap: 20px;
                padding: 20px;
                align-items: start;
                position: relative;
                min-width: 0;
                overflow: hidden;
                z-index: 1;
            `;
            
            let isExpanded = true; // Expanded by default
            sectionHeader.onclick = () => {
                isExpanded = !isExpanded;
                sectionContent.style.display = isExpanded ? "grid" : "none";
                chevronIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";
            };

            // Render fields
            section.fields.forEach(field => {
                const fieldValue = record.values.find(
                    v => v.sectionName === section.sectionName && 
                         v.fieldLabel === field.fieldLabel
                );

                if (fieldValue) {
                    const fieldDiv = this.renderField(field, fieldValue, record);
                    if (fieldDiv) {
                        sectionContent.appendChild(fieldDiv);
                    }
                }
            });

            // Render child sections (in a separate container to keep them stacked)
            if (section.children && section.children.length > 0) {
                const childSectionsContainer = document.createElement("div");
                childSectionsContainer.style.cssText = `
                    grid-column: 1 / -1;
                    width: 100%;
                    display: block;
                `;
                this.renderSections(childSectionsContainer, section.children, record, level + 1);
                sectionContent.appendChild(childSectionsContainer);
            }

            sectionCard.appendChild(sectionHeader);
            sectionCard.appendChild(sectionContent);
            sectionDiv.appendChild(sectionCard);
            container.appendChild(sectionDiv);
        });
    }

    // Render field
    private renderField(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const fieldDiv = document.createElement("div");
        fieldDiv.style.cssText = `
            display: flex;
            flex-direction: column;
            width: 100%;
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
        `;

        const label = document.createElement("label");
        label.textContent = field.fieldLabel;
        if (field.isRequired) {
            const asterisk = document.createElement("span");
            asterisk.textContent = " *";
            asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
            label.appendChild(asterisk);
        }
        label.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: ${this.fontSize}px;
            text-align: left;
            font-family: 'Inter', sans-serif;
        `;

        // Declare fieldTypeLower once at the top
        const fieldTypeLower = field.fieldType.toLowerCase();
        let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

        switch (fieldTypeLower) {
            case "text":
            case "textinput":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).placeholder = field.placeholderText || "";
                break;

            case "multilinetext":
            case "textarea":
                input = document.createElement("textarea");
                (input as HTMLTextAreaElement).rows = 4;
                (input as HTMLTextAreaElement).placeholder = field.placeholderText || "";
                break;

            case "number":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                if (field.minValue) (input as HTMLInputElement).min = field.minValue;
                if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
                break;

            case "continuous":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                (input as HTMLInputElement).step = "any";
                if (field.minValue) (input as HTMLInputElement).min = field.minValue;
                if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
                break;

            case "date":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "date";
                break;

            case "time":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "time";
                break;

            case "choice":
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

            case "checkbox": {
                input = document.createElement("input");
                (input as HTMLInputElement).type = "checkbox";
                break;
            }

            case "master": {
                // Create searchable dropdown for master items
                const masterContainer = this.createMasterDropdown(field, fieldValue, record);
                // Return the container directly, it will be appended to fieldDiv
                const masterFieldDiv = document.createElement("div");
                masterFieldDiv.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    width: 100%;
                    min-width: 0;
                `;
                const masterLabel = document.createElement("label");
                masterLabel.textContent = field.fieldLabel;
                if (field.isRequired) {
                    const asterisk = document.createElement("span");
                    asterisk.textContent = " *";
                    asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
                    masterLabel.appendChild(asterisk);
                }
                masterLabel.style.cssText = `
                    display: block;
                    margin-bottom: 8px;
                    font-weight: 500;
                    color: #6B7280;
                    font-size: ${this.fontSize}px;
                    text-align: left;
                    font-family: 'Inter', sans-serif;
                `;
                masterFieldDiv.appendChild(masterLabel);
                masterFieldDiv.appendChild(masterContainer);
                
                // Add hint text if available
                if (field.placeholderText) {
                    const hintDiv = document.createElement("div");
                    hintDiv.textContent = field.placeholderText;
                    hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${this.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
                    masterFieldDiv.appendChild(hintDiv);
                }
                
                return masterFieldDiv;
            }

            case "attachment":
            case "file": {
                // Create attachment input
                const attachmentContainer = this.createAttachmentInput(field, fieldValue, record);
                const attachmentFieldDiv = document.createElement("div");
                attachmentFieldDiv.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    width: 100%;
                    min-width: 0;
                `;
                attachmentFieldDiv.appendChild(label);
                attachmentFieldDiv.appendChild(attachmentContainer);
                
                // Add hint text if available
                if (field.placeholderText) {
                    const hintDiv = document.createElement("div");
                    hintDiv.textContent = field.placeholderText;
                    hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${this.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
                    attachmentFieldDiv.appendChild(hintDiv);
                }
                
                return attachmentFieldDiv;
            }

            default:
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
        }

        input.style.cssText = `
            width: 100%;
            padding: 12px 16px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: white;
            text-align: left;
            color: #1F2937;
        `;
        
        // Make input read-only in view mode
        const isReadOnlyField = this.isViewMode;
        if (isReadOnlyField) {
            if (fieldTypeLower === "checkbox") {
                (input as HTMLInputElement).disabled = true;
            } else {
                (input as HTMLInputElement).readOnly = true;
                (input as HTMLSelectElement).disabled = true;
            }
        }
        
        // Check if field has a value
        const hasValue = this.fieldHasValue(field, fieldValue);
        // Border is red only if required, showRequiredBorders is true, AND no value
        const borderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        
        input.style.cssText = `
            width: 100%;
            max-width: 100%;
            height: 38px;
            padding: 12px 16px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${isReadOnlyField ? "#F5F5F7" : "white"};
            text-align: left;
            color: #1F2937;
            min-width: 0;
            ${isReadOnlyField ? "cursor: not-allowed; color: #9CA3AF;" : ""}
        `;
        
        // Textarea: expandable only in Y, fixed width (no horizontal resize)
        if (fieldTypeLower === "textarea" || fieldTypeLower === "multilinetext") {
            (input as HTMLTextAreaElement).style.cssText += `
                height: auto;
                min-height: 80px;
                resize: vertical;
                overflow-x: hidden;
                overflow-wrap: break-word;
            `;
        }
        
        // Add focus styles (only in edit mode)
        if (!isReadOnlyField) {
            input.onfocus = () => {
                (input as HTMLElement).style.borderColor = "#004687";
                (input as HTMLElement).style.boxShadow = `0 0 0 3px rgba(0, 70, 135, 0.1)`;
                (input as HTMLElement).style.outline = "none";
            };
            input.onblur = () => {
                // Update border color based on whether field has value
                const hasValueNow = this.fieldHasValue(field, fieldValue);
                const borderColorNow = (field.isRequired && this.showRequiredBorders && !hasValueNow) ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.borderColor = borderColorNow;
                (input as HTMLElement).style.boxShadow = "none";
            };
        }

        // Set value
        if (fieldTypeLower === "checkbox") {
            (input as HTMLInputElement).checked = fieldValue.value === true || fieldValue.value === "true" || fieldValue.value === "Yes";
        } else if (fieldTypeLower === "date" && fieldValue.value) {
            const dateValue = typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
            (input as HTMLInputElement).value = dateValue.split("T")[0];
        } else if (fieldTypeLower === "time" && fieldValue.value) {
            const timeValue = typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
            // Extract time part from ISO string (HH:MM:SS or HH:MM)
            const timeMatch = timeValue.match(/(\d{2}:\d{2}(?::\d{2})?)/);
            if (timeMatch) {
                (input as HTMLInputElement).value = timeMatch[1].substring(0, 5); // HH:MM format
            } else {
                // If it's already in HH:MM format, use it directly
                (input as HTMLInputElement).value = timeValue.substring(0, 5);
            }
        } else if (fieldTypeLower === "number" || fieldTypeLower === "continuous") {
            (input as HTMLInputElement).value = fieldValue.value !== null && fieldValue.value !== undefined ? String(fieldValue.value) : "";
        } else {
            input.value = fieldValue.value ? String(fieldValue.value) : "";
        }

        // Update on change (only in edit mode)
        if (!isReadOnlyField) {
            if (fieldTypeLower === "checkbox") {
                (input as HTMLInputElement).onchange = () => {
                    fieldValue.value = (input as HTMLInputElement).checked;
                    
                    // Update border color based on whether field has value
                    const hasValueNow = this.fieldHasValue(field, fieldValue);
                    const borderColorNow = (field.isRequired && this.showRequiredBorders && !hasValueNow) ? "#FF3B30" : "#E5E7EB";
                    (input as HTMLElement).style.borderColor = borderColorNow;
                    
                    record.isDirty = true;
                    this.updateOutput();
                };
            } else {
                input.oninput = () => {
                    const fieldTypeLower = field.fieldType.toLowerCase();
                    if (fieldTypeLower === "date") {
                        fieldValue.value = (input as HTMLInputElement).value ? new Date((input as HTMLInputElement).value).toISOString() : "";
                    } else if (fieldTypeLower === "time") {
                        // Store time value in HH:MM format
                        fieldValue.value = (input as HTMLInputElement).value || "";
                    } else if (fieldTypeLower === "number" || fieldTypeLower === "continuous") {
                        const numValue = (input as HTMLInputElement).value;
                        fieldValue.value = numValue === "" ? null : Number(numValue);
                    } else {
                        fieldValue.value = input.value;
                    }
                    
                    // Update border color based on whether field has value
                    const hasValueNow = this.fieldHasValue(field, fieldValue);
                    const borderColorNow = (field.isRequired && this.showRequiredBorders && !hasValueNow) ? "#FF3B30" : "#E5E7EB";
                    (input as HTMLElement).style.borderColor = borderColorNow;
                    
                    record.isDirty = true;
                    this.updateOutput();
                };
            }
        }

        fieldDiv.appendChild(label);
        // For master and attachment types, the container is already returned, so don't append input
        if (fieldTypeLower !== "master" && fieldTypeLower !== "attachment" && fieldTypeLower !== "file") {
            fieldDiv.appendChild(input);
        }

        if (field.unit) {
            const unitSpan = document.createElement("span");
            unitSpan.textContent = ` (${field.unit})`;
            unitSpan.style.cssText = `color: #9CA3AF; font-size: ${this.fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`;
            label.appendChild(unitSpan);
        }
        
        // Add hint text if available
        if (field.placeholderText) {
            const hintDiv = document.createElement("div");
            hintDiv.textContent = field.placeholderText;
            hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${this.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
            fieldDiv.appendChild(hintDiv);
        }
        
        // Add responsive styles for smaller screens (keep inputs inside section on narrow viewports)
        const style = document.createElement("style");
        style.textContent = `
            @media (max-width: 600px) {
                .section-content-grid {
                    grid-template-columns: 1fr !important;
                    min-width: 0 !important;
                }
            }
            @media (min-width: 601px) and (max-width: 900px) {
                .section-content-grid {
                    grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)) !important;
                }
            }
        `;
        if (!document.head.querySelector("style[data-responsive-fields]")) {
            style.setAttribute("data-responsive-fields", "true");
            document.head.appendChild(style);
        }

        return fieldDiv;
    }

    // Create searchable master dropdown
    private createMasterDropdown(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%; z-index: 10001; isolation: isolate;";
        
        // Get master items for this field: use options (master category name) when set, else fall back to field label
        const masterData = this.masterItemsData;
        let items: string[] = [];
        
        if (masterData) {
            const masterCategory = (field.options && String(field.options).trim()) || field.fieldLabel;
            const categoryKey = Object.keys(masterData).find(
                key => key.toLowerCase() === masterCategory.toLowerCase()
            );
            if (categoryKey && masterData[categoryKey] && masterData[categoryKey].Items) {
                const masterItems = masterData[categoryKey].Items;
                // Filter to only string items (not attachment objects)
                if (masterItems.length > 0 && typeof masterItems[0] === 'string') {
                    items = masterItems as string[];
                }
            }
        }
        
        // Create input field for search
        const searchInput = document.createElement("input");
        const isReadOnlyField = this.isViewMode;
        searchInput.type = "text";
        searchInput.value = fieldValue.value ? String(fieldValue.value) : "";
        searchInput.readOnly = isReadOnlyField;
        searchInput.placeholder = field.placeholderText || "Type to search...";
        
        // Check if field has a value for border color
        const hasValue = this.fieldHasValue(field, fieldValue);
        const borderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        
        searchInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 12px 16px;
            padding-right: 40px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${isReadOnlyField ? "#F5F5F7" : "white"};
            text-align: left;
            color: #1F2937;
            ${isReadOnlyField ? "cursor: not-allowed; color: #9CA3AF;" : ""}
        `;
        
        // Dropdown arrow icon
        const arrowIcon = document.createElement("div");
        arrowIcon.innerHTML = "▼";
        arrowIcon.style.cssText = `
            position: absolute;
            right: 12px;
            top: 50%;
            transform: translateY(-50%);
            pointer-events: none;
            color: #6B7280;
            font-size: ${this.fontSize}px;
            ${isReadOnlyField ? "opacity: 0.5;" : ""}
        `;
        
        // Dropdown list container
        const dropdownList = document.createElement("div");
        dropdownList.style.cssText = `
            position: absolute;
            top: calc(100% + 2px);
            left: 0;
            right: 0;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            max-height: 200px;
            overflow-y: auto;
            overflow-x: hidden;
            z-index: 10002;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        `;
        
        let isDropdownOpen = false;
        let filteredItems = [...items];
        
        // Function to render dropdown items
        const renderDropdownItems = (itemsToShow: string[]) => {
            dropdownList.innerHTML = "";
            if (itemsToShow.length === 0) {
                const noResults = document.createElement("div");
                noResults.textContent = "No results found";
                noResults.style.cssText = "padding: 12px; color: #9CA3AF; text-align: center; font-family: 'Inter', sans-serif;";
                dropdownList.appendChild(noResults);
            } else {
                itemsToShow.forEach(item => {
                    const itemDiv = document.createElement("div");
                    itemDiv.textContent = item;
                    itemDiv.style.cssText = `
                        padding: 10px 16px;
                        cursor: pointer;
                        transition: background 0.2s ease;
                        min-height: 44px;
                        display: flex;
                        align-items: center;
                    `;
                    itemDiv.onmouseenter = () => {
                        itemDiv.style.background = "#F5F5F7";
                    };
                    itemDiv.onmouseleave = () => {
                        itemDiv.style.background = "white";
                    };
                    itemDiv.onclick = () => {
                        if (!isReadOnlyField) {
                            searchInput.value = item;
                            fieldValue.value = item;
                            
                            // Update border color based on whether field has value
                            const hasValueNow = this.fieldHasValue(field, fieldValue);
                            const borderColorNow = (field.isRequired && this.showRequiredBorders && !hasValueNow) ? "#FF3B30" : "#E5E7EB";
                            searchInput.style.borderColor = borderColorNow;
                            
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
        
        // Initial render
        renderDropdownItems(items);
        
        // Search functionality
        if (!isReadOnlyField) {
            searchInput.oninput = () => {
                const searchTerm = searchInput.value.toLowerCase();
                filteredItems = items.filter(item => 
                    item.toLowerCase().includes(searchTerm)
                );
                renderDropdownItems(filteredItems);
                
                // Show dropdown when typing
                if (searchTerm.length > 0) {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                } else {
                    dropdownList.style.display = "none";
                    isDropdownOpen = false;
                }
            };
            
            // Toggle dropdown on click
            searchInput.onclick = () => {
                if (!isDropdownOpen) {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                    renderDropdownItems(items);
                }
            };
            
            // Focus styles
            searchInput.onfocus = () => {
                searchInput.style.borderColor = "#004687";
                searchInput.style.boxShadow = `0 0 0 3px rgba(0, 70, 135, 0.1)`;
                searchInput.style.outline = "none";
                if (searchInput.value === "") {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                    renderDropdownItems(items);
                }
            };
            
            searchInput.onblur = () => {
                // Delay to allow click on dropdown item
                setTimeout(() => {
                    // Update border color based on whether field has value
                    const hasValue = this.fieldHasValue(field, fieldValue);
                    const borderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
                    searchInput.style.borderColor = borderColor;
                    searchInput.style.boxShadow = "none";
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

    // Create attachment input with fileId (GUID) and master data lookup
    private createAttachmentInput(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%;";
        
        const isReadOnly = this.isViewMode;
        
        // Parse existing value - should be a fileId (GUID) string; also consider _fileData (newly uploaded)
        let existingFileId: string | null = null;
        let existingFileLink: string | null = null;
        let existingFileName = "";
        const hasFileData = fieldValue?._fileData != null;

        if (hasFileData && fieldValue._fileData) {
            existingFileName = fieldValue._fileData.fileName || "Attached File";
            if (fieldValue._fileData.fileId) {
                existingFileId = fieldValue._fileData.fileId;
                existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                if (existingFileName === "Attached File") {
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
                    }
                }
            } else {
                existingFileId = fieldValue._fileData.fileId || null;
            }
        }
        if (!existingFileId && fieldValue?.value) {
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
                        if (fileData.fileId && typeof fileData.fileId === "string") {
                            existingFileId = fileData.fileId;
                            if (existingFileId) {
                                existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                                const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                                if (nameFromMaster) existingFileName = nameFromMaster;
                            }
                        }
                    }
                } catch {
                    // Not JSON, treat as legacy or ignore
                }
            }
        }
        
        // File input (hidden)
        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.style.cssText = "display: none;";
        fileInput.accept = "*/*"; // Accept all file types
        
        // Display area
        // Border is red only if required, showRequiredBorders is true, AND no file is attached
        const borderColor = (field.isRequired && this.showRequiredBorders && !existingFileId) ? "#FF3B30" : "#E5E7EB";
        const displayArea = document.createElement("div");
        displayArea.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 12px 16px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            background: ${isReadOnly ? "#F5F5F7" : "white"};
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            cursor: ${isReadOnly ? "default" : (existingFileId || hasFileData ? "default" : "pointer")};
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
            color: ${existingFileId ? "#1F2937" : "#9CA3AF"};
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-family: 'Inter', sans-serif;
        `;
        fileNameText.textContent = (existingFileId || hasFileData) ? existingFileName : (isReadOnly ? "No file attached" : "Click to attach file");
        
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
        
        // View button (if file exists: from link or from _fileData/base64)
        let viewButton: HTMLButtonElement | null = null;
        if (existingFileId || hasFileData) {
            viewButton = document.createElement("button");
            viewButton.textContent = "View";
            viewButton.style.cssText = `
                padding: 5px 10px;
                border: 1px solid #004687;
                background: white;
                color: #004687;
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
                if (existingFileLink) {
                    window.open(existingFileLink, "_blank");
                } else if (fieldValue._fileData?.base64) {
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

        // Remove button (if file exists and in edit mode) – hollow with bin icon
        let removeButton: HTMLButtonElement | null = null;
        if ((existingFileId || hasFileData) && !isReadOnly) {
            removeButton = document.createElement("button");
            removeButton.innerHTML = this.binIconSvg;
            removeButton.title = "Remove attached document";
            removeButton.style.cssText = `
                width: 28px;
                height: 28px;
                border: 1px solid #FF3B30;
                background: white;
                color: #FF3B30;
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
                fileNameText.textContent = "Click to attach file";
                fileNameText.style.color = "#9CA3AF";
                if (viewButton) {
                    viewButton.remove();
                    viewButton = null;
                }
                if (removeButton) {
                    removeButton.remove();
                    removeButton = null;
                }
                fieldValue.value = null;
                fieldValue._fileData = undefined;
                if (field.isRequired && this.showRequiredBorders) {
                    displayArea.style.borderColor = "#FF3B30";
                }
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
                    fileNameText.style.color = "#9CA3AF";
                    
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
                        // Note: In production, you would upload the file to Dataverse/storage
                        // and get the link, then store only the fileId as the value
                        const fileData = {
                            fileId: newFileId,
                            fileName: file.name,
                            fileSize: file.size,
                            fileType: file.type,
                            base64: base64
                        };
                        
                        // Store full file data temporarily for output serialization
                        fieldValue._fileData = fileData;
                        
                        // Update display
                        fileNameText.textContent = file.name;
                        fileNameText.style.color = "#1F2937";
                        
                        // Update border color - no longer required (has value)
                        if (field.isRequired && this.showRequiredBorders) {
                            displayArea.style.borderColor = "#E5E7EB";
                        }
                        
                        // Store only the fileId as the value
                        fieldValue.value = newFileId;
                        
                        // Update buttons
                        if (viewButton) {
                            viewButton.remove();
                            viewButton = null;
                        }
                        if (removeButton) {
                            removeButton.remove();
                            removeButton = null;
                        }

                        // View button for newly attached file (open actual file from base64)
                        viewButton = document.createElement("button");
                        viewButton.textContent = "View";
                        viewButton.style.cssText = `
                            padding: 5px 10px;
                            border: 1px solid #004687;
                            background: white;
                            color: #004687;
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
                            if (fileData.base64) {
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
                                } catch (error) {
                                    console.error("Error opening file from base64:", error);
                                }
                            }
                        };

                        // Remove button – hollow with bin icon
                        removeButton = document.createElement("button");
                        removeButton.innerHTML = this.binIconSvg;
                        removeButton.title = "Remove attached document";
                        removeButton.style.cssText = `
                            width: 28px;
                            height: 28px;
                            border: 1px solid #FF3B30;
                            background: white;
                            color: #FF3B30;
                            border-radius: 8px;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                            transition: all 0.2s ease;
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
                            fileNameText.textContent = "Click to attach file";
                            fileNameText.style.color = "#9CA3AF";
                            if (viewButton) {
                                viewButton.remove();
                                viewButton = null;
                            }
                            if (removeButton) {
                                removeButton.remove();
                                removeButton = null;
                            }
                            fieldValue.value = null;
                            fieldValue._fileData = undefined;
                            if (field.isRequired && this.showRequiredBorders) {
                                displayArea.style.borderColor = "#FF3B30";
                            }
                            record.isDirty = true;
                            this.updateOutput();
                        };

                        buttonContainer.innerHTML = "";
                        buttonContainer.appendChild(viewButton);
                        buttonContainer.appendChild(removeButton);
                        displayArea.appendChild(buttonContainer);
                        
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
            
            // Click display area to trigger file input
            displayArea.onclick = () => {
                if (!isReadOnly) {
                    fileInput.click();
                }
            };
            
            displayArea.onmouseenter = () => {
                if (!isReadOnly) {
                    displayArea.style.borderColor = "#004687";
                    displayArea.style.boxShadow = `0 0 0 3px rgba(0, 70, 135, 0.1)`;
                }
            };
            displayArea.onmouseleave = () => {
                if (!isReadOnly) {
                    const borderColor = (field.isRequired && this.showRequiredBorders && !existingFileId) ? "#FF3B30" : "#E5E7EB";
                    displayArea.style.borderColor = borderColor;
                    displayArea.style.boxShadow = "none";
                }
            };
        }
        
        container.appendChild(fileInput);
        container.appendChild(displayArea);
        
        return container;
    }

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

    // Show loading
    private showLoading(): void {
        this.container.innerHTML = `
            <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
                <div style="width: 40px; height: 40px; border: 4px solid #E5E7EB; border-top-color: #004687; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;"></div>
                <div style="font-size: ${this.fontSize}px; color: #1F2937; font-weight: 500; font-family: 'Inter', sans-serif;">Loading template...</div>
                <style>
                    @keyframes spin {
                        to { transform: rotate(360deg); }
                    }
                </style>
            </div>
        `;
    }

    // Show delete confirmation modal
    private showDeleteConfirmationModal(onConfirm: () => void): void {
        // Create modal overlay
        const overlay = document.createElement("div");
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            font-family: 'Inter', sans-serif;
        `;

        // Create modal container
        const modal = document.createElement("div");
        modal.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            max-width: 400px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            animation: modalFadeIn 0.2s ease;
        `;

        // Add animation keyframes
        if (!document.head.querySelector("style[data-modal-animation]")) {
            const style = document.createElement("style");
            style.setAttribute("data-modal-animation", "true");
            style.textContent = `
                @keyframes modalFadeIn {
                    from {
                        opacity: 0;
                        transform: scale(0.95);
                    }
                    to {
                        opacity: 1;
                        transform: scale(1);
                    }
                }
            `;
            document.head.appendChild(style);
        }

        // Modal message
        const message = document.createElement("div");
        message.textContent = "Are you sure you want to delete this record?";
        message.style.cssText = `
            font-size: ${this.fontSize}px;
            color: #1F2937;
            margin-bottom: 24px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
        `;

        // Button container
        const buttonContainer = document.createElement("div");
        buttonContainer.style.cssText = `
            display: flex;
            gap: 12px;
            justify-content: flex-end;
        `;

        // Cancel button
        const cancelButton = document.createElement("button");
        cancelButton.textContent = "Cancel";
        cancelButton.style.cssText = `
            padding: 10px 20px;
            background: white;
            color: #6B7280;
            border: 1px solid #E5E7EB;
            border-radius: 12px;
            cursor: pointer;
            font-size: ${this.fontSize}px;
            font-weight: 500;
            transition: all 0.2s ease;
            font-family: 'Inter', sans-serif;
        `;
        cancelButton.onmouseenter = () => {
            cancelButton.style.background = "#F5F5F7";
        };
        cancelButton.onmouseleave = () => {
            cancelButton.style.background = "white";
        };
        cancelButton.onclick = () => {
            document.body.removeChild(overlay);
        };

        // Delete button
        const confirmButton = document.createElement("button");
        confirmButton.textContent = "Delete";
        confirmButton.style.cssText = `
            padding: 10px 20px;
            background: #FF3B30;
            color: white;
            border: none;
            border-radius: 12px;
            cursor: pointer;
            font-size: ${this.fontSize}px;
            font-weight: 500;
            transition: all 0.2s ease;
            font-family: 'Inter', sans-serif;
        `;
        confirmButton.onmouseenter = () => {
            confirmButton.style.opacity = "0.9";
        };
        confirmButton.onmouseleave = () => {
            confirmButton.style.opacity = "1";
        };
        confirmButton.onclick = () => {
            document.body.removeChild(overlay);
            onConfirm();
        };

        // Assemble modal
        buttonContainer.appendChild(cancelButton);
        buttonContainer.appendChild(confirmButton);
        modal.appendChild(message);
        modal.appendChild(buttonContainer);
        overlay.appendChild(modal);

        // Close on overlay click
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        };

        // Add to body
        document.body.appendChild(overlay);
    }

    // Show error
    private showError(message: string): void {
        this.container.innerHTML = `
            <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
                <div style="width: 64px; height: 64px; background: #FF3B30; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 20px; box-shadow: 0 4px 12px rgba(255, 59, 48, 0.3);">
                    <span style="color: white; font-size: ${this.fontSize}px;">⚠</span>
                </div>
                <div style="font-size: ${this.fontSize}px; font-weight: 600; color: #1F2937; margin-bottom: 8px; font-family: 'Inter', sans-serif;">Error</div>
                <div style="font-size: ${this.fontSize}px; color: #9CA3AF; max-width: 400px; font-family: 'Inter', sans-serif;">${message}</div>
            </div>
        `;
    }
}


