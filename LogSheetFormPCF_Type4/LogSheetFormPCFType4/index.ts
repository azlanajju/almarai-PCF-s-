import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces
interface Page {
    pageId: string;
    pageName: string;
    sortOrder: number;
}

interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    pages: Page[];
    sections: Section[];
}

interface Section {
    sectionId: string;
    sectionName: string;
    pageId: string | null;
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

export class ALM_LogSheetFormPCFType4V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged: () => void;
    private container: HTMLDivElement;
    
    // State
    private formStructure: FormStructure | null = null;
    private record: FormRecord | null = null;
    private selectedPageId: string | null = null;
    private isInitialized = false;
    private updateTimer: number | null = null;
    private lastTemplatesJson = "";
    private lastPagesJson = "";
    private lastSectionsJson = "";
    private lastFieldmapsJson = "";
    private lastShowRequiredBorders: boolean | null = null;
    private resizeHandler: (() => void) | null = null;
    
    // Theme colors (with defaults)
    private get primaryButtonColor(): string {
        return this.context.parameters.primaryButtonColor?.raw?.trim() || "#004687";
    }
    
    private get sectionBackgroundColor(): string {
        return this.context.parameters.sectionBackgroundColor?.raw?.trim() || "#004687";
    }
    
    private get displayMode(): "edit" | "view" {
        const mode = this.context.parameters.displayMode?.raw?.trim().toLowerCase() || "edit";
        return mode === "view" ? "view" : "edit";
    }

    private get fontSize(): number {
        const raw = this.context.parameters.fontSize?.raw?.trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return (isNaN(n) || n < 6 || n > 72) ? 10 : n;
    }
    
    private get isViewMode(): boolean {
        return this.displayMode === "view";
    }

    private get showRequiredBorders(): boolean {
        return this.context.parameters.showRequiredBorders?.raw || false;
    }
    
    // Master items data structure
    private get masterItemsData(): Record<string, { Items: string[] | { key: string; link: string }[] }> | null {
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
                const fileItem = items.find((item: unknown) => {
                    return item && typeof item === 'object' && 'key' in item && (item as { key: string }).key === fileId;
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
        
        if (!this.record) {
            return {
                outputData: JSON.stringify({
                    templateId: templateId,
                    templateName: this.formStructure?.templateName || "",
                    records: [],
                    recordCount: 0,
                    isDirty: false
                }),
                recordCount: 0,
                isDirty: false,
                allRequiredFieldsFilled: false
            };
        }

        // Serialize record with special handling for attachment fields
        const serializedValues = this.record.values.map(fieldValue => {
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
                    // Existing file: output just the fileId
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
        
        const serializedRecord: FormRecord = {
            entryId: this.record.entryId,
            templateName: this.record.templateName,
            submittedAt: this.record.submittedAt,
            submittedBy: this.record.submittedBy,
            remarks: this.record.remarks,
            values: serializedValues,
            isDirty: this.record.isDirty
        };
            
        const output: OutputData = {
            templateId: templateId,
            templateName: this.formStructure?.templateName || "",
            records: [serializedRecord],
            recordCount: 1,
            isDirty: this.record.isDirty
        };

        // Check if all required fields are filled
        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();
        
        return {
            outputData: JSON.stringify(output),
            recordCount: 1,
            isDirty: this.record.isDirty,
            allRequiredFieldsFilled: allRequiredFieldsFilled
        };
    }

    // Check if all required fields are filled
    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || !this.record) {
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

        // Check each required field
        for (const requiredField of requiredFields) {
            // Find the value for this required field
            const matchingValue = this.record.values.find(value => 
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
        const currentPagesJson = this.context.parameters.pagesJson?.raw?.trim() || "";
        const currentSectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const currentFieldmapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
        
        // Check if any input changed
        return currentTemplatesJson !== this.lastTemplatesJson ||
               currentPagesJson !== this.lastPagesJson ||
               currentSectionsJson !== this.lastSectionsJson ||
               currentFieldmapsJson !== this.lastFieldmapsJson;
    }



    // Load template structure from separate JSON inputs (4-table structure with pages)
    private loadTemplateStructure(): void {
        try {
            this.showLoading();

            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const pagesJson = this.context.parameters.pagesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldmapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";

            // If no JSON provided, show error
            if (!templatesJson && !pagesJson && !sectionsJson && !fieldmapsJson) {
                this.showError("No JSON inputs provided. Please provide Templates, Pages, Sections, and FieldMaps JSON.");
                return;
            }

            // Parse each JSON separately
            let template: ComponentFramework.WebApi.Entity;
            let pages: ComponentFramework.WebApi.Entity[] = [];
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

            // Parse pages JSON
            if (pagesJson) {
                try {
                    const pagesData = JSON.parse(pagesJson);
                    pages = (Array.isArray(pagesData) ? pagesData : [pagesData]).map((p: {
                        pageid?: string;
                        pagename: string;
                        templateid?: string;
                        sortorder: number;
                    }) => ({
                        pageid: p.pageid || "",
                        pagename: p.pagename,
                        templateid: p.templateid || template.lstemplateid || "json-template-001",
                        sortorder: p.sortorder || 0
                    }));
                } catch (parseError) {
                    console.error("Invalid pages JSON:", parseError);
                    this.showError(`Invalid pages JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                    return;
                }
            }

            // Parse sections JSON
            if (sectionsJson) {
                try {
                    const sectionsData = JSON.parse(sectionsJson);
                    sections = (Array.isArray(sectionsData) ? sectionsData : [sectionsData]).map((s: {
                        sectionid?: string;
                        sectionname: string;
                        templateid?: string;
                        pageid?: string | null;
                        parentsectionid?: string | null;
                        sortorder: number;
                    }) => ({
                        sectionid: s.sectionid || "",
                        sectionname: s.sectionname,
                        templateid: s.templateid || template.lstemplateid || "json-template-001",
                        pageid: s.pageid || null,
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
            this.lastPagesJson = pagesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldmapsJson = fieldmapsJson;

            // Build form structure
            this.formStructure = this.buildFormStructure(
                template,
                pages,
                sections,
                fieldmaps
            );

            // Set selected page to first page by default
            if (this.formStructure && this.formStructure.pages.length > 0) {
                this.selectedPageId = this.formStructure.pages[0].pageId;
            }

            // Load values if provided
            const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
            if (valuesJson) {
                try {
                    this.loadValuesFromJson(valuesJson);
                } catch (error) {
                    console.error("Error loading values:", error);
                    // Continue with empty record if values fail to load
                    if (!this.record) {
                        this.createNewRecord();
                    }
                }
            } else {
                // Initialize with one empty record if no values provided
                if (!this.record) {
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

    // Build hierarchical form structure from new 4-table structure (with pages)
    private buildFormStructure(
        template: ComponentFramework.WebApi.Entity,
        pages: ComponentFramework.WebApi.Entity[],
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
                        pageId: section.pageid ? String(section.pageid) : null,
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        parentSectionName: parentSection ? String(parentSection.sectionname || "") : null,
                        sortOrder: Number(section.sortorder || 0),
                        fields: sectionFields,
                        children: buildTree(String(section.sectionid || ""))
                    } as Section;
                });
        };

        const rootSections = buildTree(null);

        // Build pages array
        const pagesArray: Page[] = pages
            .sort((a, b) => (a.sortorder || 0) - (b.sortorder || 0))
            .map(p => ({
                pageId: String(p.pageid || ""),
                pageName: String(p.pagename || ""),
                sortOrder: Number(p.sortorder || 0)
            }));

        // Extract template info
        const templateId = template.lstemplateid || template.templateid || "";
        const templateName = template.lstemplatename || template.templatename || "";
        const templateDescription = template.instructions || template.description || undefined;
        
        return {
            templateId: String(templateId),
            templateName: String(templateName),
            description: templateDescription ? String(templateDescription) : undefined,
            pages: pagesArray,
            sections: rootSections
        };
    }

    // Create new record
    private createNewRecord(): void {
        this.record = {
            entryId: null,
            templateName: this.formStructure?.templateName || "",
            submittedAt: new Date().toISOString(),
            submittedBy: this.context.userSettings.userName,
            remarks: "",
            values: this.initializeEmptyValues(),
            isDirty: false
        };
    }

    // Initialize empty values for all fields
    private initializeEmptyValues(): FieldValue[] {
        const values: FieldValue[] = [];

        const collectFields = (sections: Section[], parentSectionName: string | null = null) => {
            sections.forEach(section => {
                section.fields.forEach(field => {
                    // Add the main field
                    values.push({
                        sectionName: section.sectionName,
                        sectionSortOrder: section.sortOrder,
                        parentSectionName: parentSectionName,
                        fieldLabel: field.fieldLabel,
                        fieldType: field.fieldType,
                        fieldSortOrder: field.sortOrder,
                        value: this.getDefaultValue(field.fieldType)
                    });
                    
                    // Automatically add note field for each field (not shown in UI, but in output)
                    values.push({
                        sectionName: section.sectionName,
                        sectionSortOrder: section.sortOrder,
                        parentSectionName: parentSectionName,
                        fieldLabel: `${field.fieldLabel} - Note`,
                        fieldType: "multilinetext",
                        fieldSortOrder: field.sortOrder + 0.1,
                        value: null
                    });
                    
                    // Automatically add attachment field for each field (not shown in UI, but in output)
                    values.push({
                        sectionName: section.sectionName,
                        sectionSortOrder: section.sortOrder,
                        parentSectionName: parentSectionName,
                        fieldLabel: `${field.fieldLabel} - Attachment`,
                        fieldType: "attachment",
                        fieldSortOrder: field.sortOrder + 0.2,
                        value: null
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
        if (type === "selections") {
            return ""; // Empty string for selections (no selection)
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
        
        // Handle both single record and array of records (take first if array)
        const recordData = Array.isArray(valuesData) ? valuesData[0] : valuesData;
        
        if (!recordData) {
            this.createNewRecord();
            return;
        }
        
        this.record = {
            entryId: recordData.entryid || null,
            templateName: recordData.templatename || this.formStructure?.templateName || "",
            submittedAt: recordData.submittedat || new Date().toISOString(),
            submittedBy: recordData.submittedby || undefined,
            remarks: recordData.remarks || "",
            values: this.initializeEmptyValues(),
            isDirty: false
        };
        
        // Populate field values
        if (recordData.values && Array.isArray(recordData.values) && this.record) {
            const currentRecord = this.record; // Store in local variable for TypeScript narrowing
            recordData.values.forEach((val: {
                sectionname: string;
                fieldlabel: string;
                value: string | number | null;
            }) => {
                const fieldValue = currentRecord.values.find(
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
                        overflow-x: visible !important;
                        overflow-y: visible !important;
                        width: 100% !important;
                        /* Fields take full width in questionnaire style */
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
        mainDiv.style.cssText = `
            height: 100%;
            width: 100%;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #F5F5F7;
        `;

        // Type4 doesn't need multi-record UI (no tabs, no add/delete buttons)

        // Page selector container (only show if there are pages)
        if (this.formStructure && this.formStructure.pages && this.formStructure.pages.length > 0) {
            const pageSelectorContainer = document.createElement("div");
            pageSelectorContainer.style.cssText = `
                flex-shrink: 0;
                padding: 16px 20px;
                background: #ffffff;
                border-bottom: 1px solid #E5E7EB;
                display: flex;
                justify-content: space-between;
                align-items: center;
                width: 100%;
                box-sizing: border-box;
            `;

            // Left side: Page indicator
            const pageIndicator = document.createElement("div");
            pageIndicator.style.cssText = `
                font-size: ${this.fontSize}px;
                font-weight: normal;
                color: #1F2937;
                font-family: 'Inter', sans-serif;
                flex-shrink: 0;
                white-space: nowrap;
            `;
            
            // Calculate current page number
            const currentPageIndex = this.formStructure.pages.findIndex(p => p.pageId === this.selectedPageId);
            const currentPageNumber = currentPageIndex >= 0 ? currentPageIndex + 1 : 1;
            const totalPages = this.formStructure.pages.length;
            
            pageIndicator.textContent = `Page ${currentPageNumber} of ${totalPages}`;
            
            // Right side: Page dropdown selector
            const pageSelectorWrapper = document.createElement("div");
            pageSelectorWrapper.style.cssText = `
                display: flex;
                align-items: center;
                gap: 12px;
                flex-shrink: 0;
                white-space: nowrap;
            `;
            
            const pageSelectorLabel = document.createElement("label");
            pageSelectorLabel.textContent = "Go to:";
            pageSelectorLabel.style.cssText = `
                font-size: ${this.fontSize}px;
                font-weight: 500;
                color: #6B7280;
                font-family: 'Inter', sans-serif;
                white-space: nowrap;
                flex-shrink: 0;
            `;

            const pageSelect = document.createElement("select");
            pageSelect.style.cssText = `
                padding: 8px 16px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: ${this.fontSize}px;
                font-family: 'Inter', sans-serif;
                background: white;
                color: #1F2937;
                cursor: pointer;
                min-width: 300px;
                width: auto;
                flex-shrink: 0;
            `;

            // Add page options
            this.formStructure.pages.forEach(page => {
                const option = document.createElement("option");
                option.value = page.pageId;
                option.textContent = page.pageName;
                if (page.pageId === this.selectedPageId) {
                    option.selected = true;
                }
                pageSelect.appendChild(option);
            });

            pageSelect.onchange = () => {
                this.selectedPageId = pageSelect.value;
                this.renderForm();
            };

            pageSelectorWrapper.appendChild(pageSelectorLabel);
            pageSelectorWrapper.appendChild(pageSelect);
            pageSelectorContainer.appendChild(pageIndicator);
            pageSelectorContainer.appendChild(pageSelectorWrapper);
            mainDiv.appendChild(pageSelectorContainer);
        }

        // Scrollable form content area
        const formDiv = document.createElement("div");
        formDiv.id = "form-content";
        formDiv.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 24px;
            background: white;
            position: relative;
        `;
        if (this.record) {
            this.renderRecordForm(formDiv, this.record);
        }
        mainDiv.appendChild(formDiv);

        this.container.appendChild(mainDiv);
        
        // Add resize listener to re-check overflow on window resize
        if (!this.resizeHandler) {
            this.resizeHandler = () => {
                this.enableSectionHorizontalScroll();
            };
            window.addEventListener('resize', this.resizeHandler);
        }
    }


    // Render record form
    private renderRecordForm(container: HTMLDivElement, record: FormRecord): void {
        container.innerHTML = "";

        // Render sections filtered by selected page
        if (this.formStructure) {
            // Filter sections by selected page
            const filteredSections = this.filterSectionsByPage(this.formStructure.sections, this.selectedPageId);
            this.renderSections(container, filteredSections, record, 0);
            
            // Add page navigation buttons at the bottom (only if there are multiple pages)
            if (this.formStructure.pages && this.formStructure.pages.length > 1) {
                const navigationContainer = document.createElement("div");
                navigationContainer.style.cssText = `
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 24px 0;
                    margin-top: 32px;
                    border-top: 2px solid #E5E7EB;
                    width: 100%;
                    box-sizing: border-box;
                `;
                
                // Previous button
                const prevButton = document.createElement("button");
                prevButton.textContent = "Previous";
                prevButton.type = "button";
                
                const currentPageIndex = this.formStructure.pages.findIndex(p => p.pageId === this.selectedPageId);
                const isFirstPage = currentPageIndex <= 0;
                
                prevButton.style.cssText = `
                    padding: 12px 32px;
                    border: 1px solid #E5E7EB;
                    background: ${isFirstPage ? "#F5F5F7" : "white"};
                    color: ${isFirstPage ? "#9CA3AF" : "#1F2937"};
                    border-radius: 8px;
                    font-size: ${this.fontSize}px;
                    font-weight: 600;
                    cursor: ${isFirstPage ? "not-allowed" : "pointer"};
                    font-family: 'Inter', sans-serif;
                    transition: all 0.2s ease;
                    min-width: 120px;
                    ${!isFirstPage ? "box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);" : ""}
                `;
                
                if (!isFirstPage) {
                    prevButton.onclick = () => {
                        const prevPage = this.formStructure!.pages[currentPageIndex - 1];
                        if (prevPage) {
                            this.selectedPageId = prevPage.pageId;
                            this.renderForm();
                        }
                    };
                    
                    prevButton.onmouseenter = () => {
                        prevButton.style.background = "#F9FAFB";
                        prevButton.style.borderColor = "#D1D5DB";
                    };
                    prevButton.onmouseleave = () => {
                        prevButton.style.background = "white";
                        prevButton.style.borderColor = "#E5E7EB";
                    };
                }
                
                // Next button
                const nextButton = document.createElement("button");
                nextButton.textContent = "Next";
                nextButton.type = "button";
                
                const isLastPage = currentPageIndex >= this.formStructure.pages.length - 1;
                
                nextButton.style.cssText = `
                    padding: 12px 32px;
                    border: none;
                    background: ${isLastPage ? "#F5F5F7" : "#004687"};
                    color: ${isLastPage ? "#9CA3AF" : "white"};
                    border-radius: 8px;
                    font-size: ${this.fontSize}px;
                    font-weight: 600;
                    cursor: ${isLastPage ? "not-allowed" : "pointer"};
                    font-family: 'Inter', sans-serif;
                    transition: all 0.2s ease;
                    min-width: 120px;
                    ${!isLastPage ? "box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);" : ""}
                `;
                
                if (!isLastPage) {
                    nextButton.onclick = () => {
                        const nextPage = this.formStructure!.pages[currentPageIndex + 1];
                        if (nextPage) {
                            this.selectedPageId = nextPage.pageId;
                            this.renderForm();
                        }
                    };
                    
                    nextButton.onmouseenter = () => {
                        if (!isLastPage) {
                            nextButton.style.opacity = "0.9";
                            nextButton.style.transform = "translateY(-1px)";
                        }
                    };
                    nextButton.onmouseleave = () => {
                        if (!isLastPage) {
                            nextButton.style.opacity = "1";
                            nextButton.style.transform = "translateY(0)";
                        }
                    };
                }
                
                navigationContainer.appendChild(prevButton);
                navigationContainer.appendChild(nextButton);
                container.appendChild(navigationContainer);
            }
            
            // Enable horizontal scrolling for overflowing sections on mobile
            setTimeout(() => {
                this.enableSectionHorizontalScroll();
            }, 0);
        }
    }

    // Filter sections by page (recursively includes children)
    private filterSectionsByPage(sections: Section[], pageId: string | null): Section[] {
        if (!pageId) {
            return sections;
        }

        return sections
            .filter(section => {
                // Include section if it belongs to the selected page
                // Also include if any of its children belong to the page (for nested sections)
                return section.pageId === pageId || this.hasSectionInPage(section, pageId);
            })
            .map(section => {
                // Recursively filter children
                const filteredChildren = section.children ? this.filterSectionsByPage(section.children, pageId) : [];
                return {
                    ...section,
                    children: filteredChildren.length > 0 ? filteredChildren : undefined
                };
            });
    }

    // Check if section or any of its children belong to the page
    private hasSectionInPage(section: Section, pageId: string): boolean {
        if (section.pageId === pageId) {
            return true;
        }
        if (section.children) {
            return section.children.some(child => this.hasSectionInPage(child, pageId));
        }
        return false;
    }

    // Enable horizontal scrolling for sections that overflow on mobile
    // Note: With full-width fields (questionnaire style), horizontal scrolling is not needed
    private enableSectionHorizontalScroll(): void {
        // Fields now take full width, so no horizontal scrolling needed
        // This method is kept for compatibility but does nothing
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
            const leftMargin = level * 24;
            sectionDiv.style.cssText = `
                margin-left: ${leftMargin}px;
                margin-right: 0;
                margin-bottom: 24px;
                width: calc(100% - ${leftMargin}px);
                max-width: calc(100% - ${leftMargin}px);
                display: block;
                overflow-x: hidden;
                overflow-y: visible;
                box-sizing: border-box;
            `;

            // Section container with card style
            const sectionCard = document.createElement("div");
            sectionCard.className = "section-card-container";
            sectionCard.style.cssText = `
                background: white;
                border-radius: 12px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
                overflow-x: hidden;
                overflow-y: visible;
                transition: box-shadow 0.2s ease;
                position: relative;
                width: 100%;
                max-width: 100%;
                box-sizing: border-box;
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
                display: flex;
                flex-direction: column;
                gap: 0;
                padding: 0;
                position: relative;
                overflow-x: hidden;
                overflow-y: visible;
                z-index: 1;
                border-top: 1px solid #E5E7EB;
                width: 100%;
                max-width: 100%;
                box-sizing: border-box;
            `;
            
            let isExpanded = true; // Expanded by default
            sectionHeader.onclick = () => {
                isExpanded = !isExpanded;
                sectionContent.style.display = isExpanded ? "flex" : "none";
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
                    max-width: 100%;
                    display: block;
                    box-sizing: border-box;
                    overflow: hidden;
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
            max-width: 100%;
            min-width: 0;
            padding: 16px;
            margin-bottom: 0;
            border-bottom: 1px solid #E5E7EB;
            background: #FFFFFF;
            box-sizing: border-box;
            overflow-x: hidden;
            overflow-y: visible;
            position: relative;
        `;

        // Declare fieldTypeLower once at the top
        const fieldTypeLower = field.fieldType.toLowerCase();
        
        // Create label (skip for checkbox as it has its own label in the container)
        let label: HTMLLabelElement | null = null;
        if (fieldTypeLower !== "checkbox") {
            label = document.createElement("label");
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
        }
        let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLDivElement;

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

            case "selections": {
                // Create tile-based selection UI
                const selectionsContainer = this.createSelectionsTiles(field, fieldValue, record);
                // Store container for later appending to fieldDiv
                input = selectionsContainer as any;
                break;
            }

            case "checkbox": {
                // Create a container for checkbox with label
                const checkboxContainer = document.createElement("div");
                checkboxContainer.style.cssText = `
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    width: 100%;
                    padding: 0;
                    margin: 0;
                `;
                
                input = document.createElement("input");
                (input as HTMLInputElement).type = "checkbox";
                (input as HTMLInputElement).id = `checkbox-${field.fieldId}-${Date.now()}`;
                
                // Style the checkbox
                (input as HTMLInputElement).style.cssText = `
                    width: 20px;
                    height: 20px;
                    min-width: 20px;
                    min-height: 20px;
                    margin: 0;
                    padding: 0;
                    cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
                    accent-color: #004687;
                    flex-shrink: 0;
                `;
                
                // Create a label for the checkbox (clickable)
                const checkboxLabel = document.createElement("label");
                checkboxLabel.htmlFor = (input as HTMLInputElement).id;
                checkboxLabel.textContent = field.fieldLabel;
                if (field.isRequired) {
                    const asterisk = document.createElement("span");
                    asterisk.textContent = " *";
                    asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
                    checkboxLabel.appendChild(asterisk);
                }
                checkboxLabel.style.cssText = `
                    display: flex;
                    align-items: center;
                    margin: 0;
                    font-weight: 500;
                    color: ${this.isViewMode ? "#9CA3AF" : "#1F2937"};
                    font-size: ${this.fontSize}px;
                    cursor: ${this.isViewMode ? "default" : "pointer"};
                    font-family: 'Inter', sans-serif;
                    user-select: none;
                    flex: 1;
                `;
                
                checkboxContainer.appendChild(input);
                checkboxContainer.appendChild(checkboxLabel);
                
                // Store the container as input for later use
                input = checkboxContainer as any;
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
                    max-width: 100%;
                    min-width: 0;
                    box-sizing: border-box;
                    overflow-x: hidden;
                    overflow-y: visible;
                    position: relative;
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
                    max-width: 100%;
                    min-width: 0;
                    box-sizing: border-box;
                    overflow: hidden;
                `;
                if (label) {
                    attachmentFieldDiv.appendChild(label);
                }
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

        // Make input read-only in view mode (skip for selections and checkbox as they're containers)
        const isReadOnlyField = this.isViewMode;
        if (isReadOnlyField && fieldTypeLower !== "selections" && fieldTypeLower !== "checkbox") {
            (input as HTMLInputElement).readOnly = true;
            (input as HTMLSelectElement).disabled = true;
        }
        
        // Apply input styling (skip for selections and checkbox as they're containers)
        if (fieldTypeLower !== "selections" && fieldTypeLower !== "checkbox") {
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
        }
        
        // Handle checkbox container separately
        if (fieldTypeLower === "checkbox") {
            const checkboxContainer = input as HTMLDivElement;
            const checkboxInput = checkboxContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
            const checkboxLabel = checkboxContainer.querySelector('label') as HTMLLabelElement;
            
            if (isReadOnlyField && checkboxInput) {
                checkboxInput.disabled = true;
                if (checkboxLabel) {
                    checkboxLabel.style.cursor = "default";
                    checkboxLabel.style.color = "#9CA3AF";
                }
            }
            
            // Update border color logic for checkbox container if needed
            const checkboxHasValue = this.fieldHasValue(field, fieldValue);
            
            // Add a subtle border to the container if required and empty
            if (field.isRequired && this.showRequiredBorders && !checkboxHasValue) {
                checkboxContainer.style.border = "1px solid #FF3B30";
                checkboxContainer.style.borderRadius = "8px";
                checkboxContainer.style.padding = "12px 16px";
                checkboxContainer.style.backgroundColor = "#FFF5F5";
            } else {
                checkboxContainer.style.border = "none";
                checkboxContainer.style.padding = "0";
                checkboxContainer.style.backgroundColor = "transparent";
            }
        }
        
        // Apply input styling (skip for selections and checkbox as they're containers)
        if (fieldTypeLower !== "selections" && fieldTypeLower !== "checkbox") {
            // Check if field has a value
            const hasValue = this.fieldHasValue(field, fieldValue);
            // Border is red only if required, showRequiredBorders is true, AND no value
            const borderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
            
            input.style.cssText = `
                width: 100%;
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
                ${isReadOnlyField ? "cursor: not-allowed; color: #9CA3AF;" : ""}
            `;
            
            // Add focus styles (only in edit mode, skip for checkbox)
            if (!isReadOnlyField && fieldTypeLower !== "checkbox") {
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
            
            // Add focus styles for checkbox
            if (!isReadOnlyField && fieldTypeLower === "checkbox") {
                const checkboxContainer = input as HTMLDivElement;
                const checkboxInput = checkboxContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
                if (checkboxInput) {
                    checkboxInput.onfocus = () => {
                        checkboxContainer.style.outline = "2px solid #004687";
                        checkboxContainer.style.outlineOffset = "2px";
                        checkboxContainer.style.borderRadius = "4px";
                    };
                    checkboxInput.onblur = () => {
                        checkboxContainer.style.outline = "none";
                    };
                }
            }
        }

        // Set value (skip for selections as it handles its own value)
        if (fieldTypeLower !== "selections") {
            if (fieldTypeLower === "checkbox") {
                const checkboxContainer = input as HTMLDivElement;
                const checkboxInput = checkboxContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
                if (checkboxInput) {
                    checkboxInput.checked = fieldValue.value === true || fieldValue.value === "true" || fieldValue.value === "Yes";
                }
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
            } else if (!(input instanceof HTMLDivElement)) {
                input.value = fieldValue.value ? String(fieldValue.value) : "";
            }
        }

        // Update on change (only in edit mode, skip for selections as it handles its own updates)
        if (!isReadOnlyField && fieldTypeLower !== "selections") {
            if (fieldTypeLower === "checkbox") {
                const checkboxContainer = input as HTMLDivElement;
                const checkboxInput = checkboxContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
                if (checkboxInput) {
                    checkboxInput.onchange = () => {
                        fieldValue.value = checkboxInput.checked;
                        
                        // Update border color based on whether field has value
                        const hasValueNow = this.fieldHasValue(field, fieldValue);
                        if (field.isRequired && this.showRequiredBorders && !hasValueNow) {
                            checkboxContainer.style.border = "1px solid #FF3B30";
                            checkboxContainer.style.borderRadius = "8px";
                            checkboxContainer.style.padding = "12px 16px";
                            checkboxContainer.style.backgroundColor = "#FFF5F5";
                        } else {
                            checkboxContainer.style.border = "none";
                            checkboxContainer.style.padding = "0";
                            checkboxContainer.style.backgroundColor = "transparent";
                        }
                        
                        record.isDirty = true;
                        this.updateOutput();
                    };
                }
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
                    } else if (!(input instanceof HTMLDivElement)) {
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

        // For checkbox, don't append the separate label (it's already in the container)
        // For master and attachment types, the container is already returned, so don't append input
        // For selections and checkbox types, append the container
        if (fieldTypeLower === "checkbox") {
            // Don't append the separate label for checkbox, it's already in the container
            fieldDiv.appendChild(input as HTMLDivElement);
        } else if (fieldTypeLower !== "master" && fieldTypeLower !== "attachment" && fieldTypeLower !== "file") {
            if (label) {
                fieldDiv.appendChild(label);
            }
            if (fieldTypeLower === "selections") {
                fieldDiv.appendChild(input as HTMLDivElement);
            } else {
                fieldDiv.appendChild(input);
            }
        } else {
            // For master and attachment, label is already in their containers
        }

        if (field.unit && label) {
            const unitSpan = document.createElement("span");
            unitSpan.textContent = ` (${field.unit})`;
            unitSpan.style.cssText = `color: #9CA3AF; font-size: ${this.fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`;
            label.appendChild(unitSpan);
        }
        
        // For checkbox, add unit to the checkbox label if it exists
        if (field.unit && fieldTypeLower === "checkbox") {
            const checkboxContainer = input as HTMLDivElement;
            const checkboxLabel = checkboxContainer.querySelector('label') as HTMLLabelElement;
            if (checkboxLabel) {
                const unitSpan = document.createElement("span");
                unitSpan.textContent = ` (${field.unit})`;
                unitSpan.style.cssText = `color: #9CA3AF; font-size: ${this.fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`;
                checkboxLabel.appendChild(unitSpan);
            }
        }
        
        // Add hint text if available
        if (field.placeholderText) {
            const hintDiv = document.createElement("div");
            hintDiv.textContent = field.placeholderText;
            hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${this.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
            fieldDiv.appendChild(hintDiv);
        }
        
        // Add separator before note/attachment fields
        const separator = document.createElement("div");
        separator.style.cssText = `
            height: 1px;
            background: #E5E7EB;
            margin: 16px 0;
        `;
        fieldDiv.appendChild(separator);
        
        // Container for note and attachment buttons
        const noteAttachmentContainer = document.createElement("div");
        noteAttachmentContainer.style.cssText = `
            display: flex;
            gap: 16px;
            margin-top: 12px;
            flex-wrap: wrap;
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
            overflow: hidden;
        `;
        
        // Find and render Note field
        const noteFieldLabel = `${field.fieldLabel} - Note`;
        const noteFieldValue = record.values.find(
            v => v.sectionName === fieldValue.sectionName && 
                 v.fieldLabel === noteFieldLabel
        );
        
        if (noteFieldValue) {
            // Create "Add note" button
            const addNoteButton = document.createElement("button");
            addNoteButton.type = "button";
            addNoteButton.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 10px 16px;
                border: none;
                background: transparent;
                color: #004687;
                font-size: ${this.fontSize}px;
                font-weight: 500;
                cursor: ${this.isViewMode ? "default" : "pointer"};
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
                border-radius: 6px;
            `;
            
            // Add hover effect
            if (!this.isViewMode) {
                addNoteButton.onmouseenter = () => {
                    addNoteButton.style.background = "#F3F4F6";
                };
                addNoteButton.onmouseleave = () => {
                    addNoteButton.style.background = "transparent";
                };
            }
            
            // Document icon with plus sign
            const noteIcon = document.createElement("span");
            noteIcon.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M4 4C4 2.89543 4.89543 2 6 2H10.5858C10.851 2 11.1054 2.10536 11.2929 2.29289L15.7071 6.70711C15.8946 6.89464 16 7.149 16 7.41421V14C16 15.1046 15.1046 16 14 16H6C4.89543 16 4 15.1046 4 14V4Z" stroke="#155DFC" stroke-width="1.5" fill="none"/>
                    <path d="M10 2V6C10 6.55228 10.4477 7 11 7H15" stroke="#155DFC" stroke-width="1.5" fill="none"/>
                    <path d="M10 12H6" stroke="#155DFC" stroke-width="1.5" stroke-linecap="round"/>
                    <path d="M12 14H6" stroke="#155DFC" stroke-width="1.5" stroke-linecap="round"/>
                    <circle cx="13" cy="11" r="4" fill="#155DFC"/>
                    <path d="M13 9V13M11 11H15" stroke="white" stroke-width="1.2" stroke-linecap="round"/>
                </svg>
            `;
            noteIcon.style.cssText = "display: flex; align-items: center; justify-content: center; flex-shrink: 0;";
            
            const noteText = document.createElement("span");
            noteText.textContent = "Add note";
            noteText.style.cssText = "color: #155DFC;";
            
            addNoteButton.appendChild(noteIcon);
            addNoteButton.appendChild(noteText);
            
            // Inline note textarea container (hidden by default, shown when button clicked)
            const noteContainer = document.createElement("div");
            noteContainer.style.cssText = `
                width: 100%;
                max-width: 100%;
                margin-top: 12px;
                display: none;
                box-sizing: border-box;
                overflow: hidden;
            `;
            
            const noteLabel = document.createElement("label");
            noteLabel.textContent = "Note";
            noteLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 500;
                color: #155DFC;
                font-size: ${this.fontSize}px;
                font-family: 'Inter', sans-serif;
                text-align: left;
            `;
            
            const noteInput = document.createElement("textarea");
            noteInput.rows = 4;
            noteInput.placeholder = "Enter your note...";
            noteInput.value = noteFieldValue.value ? String(noteFieldValue.value) : "";
            noteInput.style.cssText = `
                width: 100%;
                padding: 12px 16px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: ${this.fontSize}px;
                box-sizing: border-box;
                font-family: 'Inter', sans-serif;
                resize: vertical;
                background: ${this.isViewMode ? "#F5F5F7" : "white"};
                color: #1F2937;
                ${this.isViewMode ? "cursor: not-allowed;" : ""}
            `;
            
            noteContainer.appendChild(noteLabel);
            noteContainer.appendChild(noteInput);
            
            // Check if note has content
            const hasNoteContent = noteFieldValue.value && String(noteFieldValue.value).trim().length > 0;
            
            // Set initial state based on note content
            if (hasNoteContent) {
                noteText.textContent = "Edit note";
                // Always show note textarea if note exists (not hideable)
                noteContainer.style.display = "block";
            } else {
                noteText.textContent = "Add note";
                // Start hidden if note is empty
                noteContainer.style.display = "none";
            }
            
            if (this.isViewMode) {
                noteInput.readOnly = true;
                // In view mode, always show if note exists
                if (hasNoteContent) {
                    noteContainer.style.display = "block";
                }
            } else {
                // Toggle note visibility when button is clicked (only if note is empty)
                addNoteButton.onclick = () => {
                    // Only allow hiding if note is empty
                    const currentNoteValue = noteInput.value.trim();
                    if (currentNoteValue.length === 0) {
                        // Toggle visibility only for empty notes
                        const isCurrentlyVisible = noteContainer.style.display !== "none";
                        if (isCurrentlyVisible) {
                            noteContainer.style.display = "none";
                        } else {
                            noteContainer.style.display = "block";
                            // Focus the textarea when shown
                            setTimeout(() => noteInput.focus(), 100);
                        }
                    } else {
                        // If note has content, just focus the textarea (can't hide it)
                        noteContainer.style.display = "block";
                        setTimeout(() => noteInput.focus(), 100);
                    }
                };
                
                // Update button text and visibility when note content changes
                noteInput.oninput = () => {
                    const currentValue = noteInput.value.trim();
                    noteFieldValue.value = noteInput.value;
                    record.isDirty = true;
                    this.updateOutput();
                    
                    // Update button text based on content
                    if (currentValue.length > 0) {
                        noteText.textContent = "Edit note";
                        // Always show if note has content (not hideable)
                        noteContainer.style.display = "block";
                    } else {
                        noteText.textContent = "Add note";
                        // Note is now empty - can be hidden via button click
                        // Don't auto-hide, keep current visibility state
                    }
                };
            }
            
            noteAttachmentContainer.appendChild(addNoteButton);
            // Add note container to fieldDiv, not to noteAttachmentContainer
            fieldDiv.appendChild(noteContainer);
        }
        
        // Find and render Attachment field
        const attachmentFieldLabel = `${field.fieldLabel} - Attachment`;
        const attachmentFieldValue = record.values.find(
            v => v.sectionName === fieldValue.sectionName && 
                 v.fieldLabel === attachmentFieldLabel
        );
        
        if (attachmentFieldValue) {
            // Create "Attach media" button
            const attachMediaButton = document.createElement("button");
            attachMediaButton.type = "button";
            attachMediaButton.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 10px 16px;
                border: none;
                background: transparent;
                color: #004687;
                font-size: ${this.fontSize}px;
                font-weight: 500;
                cursor: ${this.isViewMode ? "default" : "pointer"};
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
                border-radius: 6px;
            `;
            
            // Add hover effect
            if (!this.isViewMode) {
                attachMediaButton.onmouseenter = () => {
                    attachMediaButton.style.background = "#F3F4F6";
                };
                attachMediaButton.onmouseleave = () => {
                    attachMediaButton.style.background = "transparent";
                };
            }
            
            // Paperclip/attachment icon
            const attachmentIcon = document.createElement("span");
            attachmentIcon.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M13.5 4.5L6.5 11.5C5.67157 12.3284 5.67157 13.6716 6.5 14.5C7.32843 15.3284 8.67157 15.3284 9.5 14.5L16.5 7.5C17.8807 6.11929 17.8807 3.88071 16.5 2.5C15.1193 1.11929 12.8807 1.11929 11.5 2.5L4.5 9.5C2.567 11.433 2.567 14.567 4.5 16.5C6.433 18.433 9.567 18.433 11.5 16.5L18.5 9.5" stroke="#155DFC" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;
            attachmentIcon.style.cssText = "display: flex; align-items: center; justify-content: center; flex-shrink: 0;";
            
            const attachmentText = document.createElement("span");
            attachmentText.textContent = "Attachment";
            attachmentText.style.cssText = "color: #155DFC;";
            
            attachMediaButton.appendChild(attachmentIcon);
            attachMediaButton.appendChild(attachmentText);
            
            // Check if attachment already exists and get file info from master items
            let existingFileId = attachmentFieldValue.value ? String(attachmentFieldValue.value).trim() : null;
            let existingFileLink: string | null = null;
            let existingFileName = "";
            const hasFileData = attachmentFieldValue._fileData != null;
            
            // If we have file data but no fileId in value, use the fileId from _fileData
            if (hasFileData && attachmentFieldValue._fileData && !existingFileId) {
                existingFileId = attachmentFieldValue._fileData.fileId;
            }
            
            // Check if we have file data from a new upload
            if (hasFileData && attachmentFieldValue._fileData) {
                existingFileName = attachmentFieldValue._fileData.fileName || "Attached File";
                if (existingFileName === "Attached File" && existingFileId) {
                    const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                    if (nameFromMaster) existingFileName = nameFromMaster;
                }
            } else if (existingFileId && existingFileId.length > 20 && existingFileId.includes("-")) {
                existingFileLink = this.getFileLinkFromMaster(attachmentFieldLabel, existingFileId);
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
            }
            
            // If attachment exists, show attachment info with View and Delete buttons
            // Check for either fileLink (existing file) or _fileData (newly uploaded file) or existingFileId
            if ((existingFileId && (existingFileLink || hasFileData)) || (hasFileData && !existingFileId)) {
                // Hide the attachment button
                attachMediaButton.style.display = "none";
                
                // Create attachment info container
                const attachmentInfoContainer = document.createElement("div");
                attachmentInfoContainer.style.cssText = `
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 12px 16px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    background: white;
                    width: 100%;
                    box-sizing: border-box;
                `;
                
                // Left side: icon and filename
                const attachmentInfo = document.createElement("div");
                attachmentInfo.style.cssText = `
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    flex: 1;
                    overflow: hidden;
                `;
                
                const infoIcon = document.createElement("span");
                infoIcon.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M13.5 4.5L6.5 11.5C5.67157 12.3284 5.67157 13.6716 6.5 14.5C7.32843 15.3284 8.67157 15.3284 9.5 14.5L16.5 7.5C17.8807 6.11929 17.8807 3.88071 16.5 2.5C15.1193 1.11929 12.8807 1.11929 11.5 2.5L4.5 9.5C2.567 11.433 2.567 14.567 4.5 16.5C6.433 18.433 9.567 18.433 11.5 16.5L18.5 9.5" stroke="#004687" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                
                const fileNameText = document.createElement("span");
                fileNameText.textContent = existingFileName;
                fileNameText.style.cssText = `
                    color: #1F2937;
                    font-size: ${this.fontSize}px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                `;
                
                attachmentInfo.appendChild(infoIcon);
                attachmentInfo.appendChild(fileNameText);
                attachmentInfoContainer.appendChild(attachmentInfo);
                
                // Right side: View and Delete buttons
                const buttonContainer = document.createElement("div");
                buttonContainer.style.cssText = `
                    display: flex;
                    gap: 8px;
                    align-items: center;
                    flex-shrink: 0;
                `;
                
                // View button
                const viewButton = document.createElement("button");
                viewButton.textContent = "View";
                viewButton.type = "button";
                viewButton.style.cssText = `
                    padding: 8px 16px;
                    border: 1px solid #004687;
                    background: white;
                    color: #004687;
                    border-radius: 6px;
                    font-size: ${this.fontSize}px;
                    font-weight: 500;
                    cursor: pointer;
                    font-family: 'Inter', sans-serif;
                    transition: all 0.2s ease;
                `;
                
                viewButton.onclick = (e) => {
                    e.stopPropagation();
                    if (existingFileLink) {
                        window.open(existingFileLink, "_blank");
                    } else if (hasFileData && attachmentFieldValue._fileData?.base64) {
                        // For newly uploaded files, create a blob URL from base64 data
                        try {
                            const base64 = attachmentFieldValue._fileData.base64;
                            const mimeType = attachmentFieldValue._fileData.fileType || "application/octet-stream";
                            const byteCharacters = atob(base64);
                            const byteNumbers = new Array(byteCharacters.length);
                            for (let i = 0; i < byteCharacters.length; i++) {
                                byteNumbers[i] = byteCharacters.charCodeAt(i);
                            }
                            const byteArray = new Uint8Array(byteNumbers);
                            const blob = new Blob([byteArray], { type: mimeType });
                            const blobUrl = URL.createObjectURL(blob);
                            window.open(blobUrl, "_blank");
                            // Clean up the blob URL after a delay
                            setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
                        } catch (error) {
                            console.error("Error opening file from base64:", error);
                        }
                    }
                };
                
                viewButton.onmouseenter = () => {
                    viewButton.style.background = "#F3F4F6";
                };
                viewButton.onmouseleave = () => {
                    viewButton.style.background = "white";
                };
                
                // Delete button (only in edit mode)
                if (!this.isViewMode) {
                    const deleteButton = document.createElement("button");
                    deleteButton.textContent = "Delete";
                    deleteButton.type = "button";
                    deleteButton.style.cssText = `
                        padding: 8px 16px;
                        border: 1px solid #FF3B30;
                        background: white;
                        color: #FF3B30;
                        border-radius: 6px;
                        font-size: ${this.fontSize}px;
                        font-weight: 500;
                        cursor: pointer;
                        font-family: 'Inter', sans-serif;
                        transition: all 0.2s ease;
                    `;
                    
                    deleteButton.onclick = (e) => {
                        e.stopPropagation();
                        // Remove attachment
                        attachmentFieldValue.value = null;
                        attachmentFieldValue._fileData = undefined;
                        record.isDirty = true;
                        this.updateOutput();
                        // Re-render the field to show the attachment button again
                        this.renderForm();
                    };
                    
                    deleteButton.onmouseenter = () => {
                        deleteButton.style.background = "#FEF2F2";
                    };
                    deleteButton.onmouseleave = () => {
                        deleteButton.style.background = "white";
                    };
                    
                    buttonContainer.appendChild(deleteButton);
                }
                
                buttonContainer.appendChild(viewButton);
                attachmentInfoContainer.appendChild(buttonContainer);
                noteAttachmentContainer.appendChild(attachmentInfoContainer);
            } else {
                // No attachment exists, show the attachment button
                if (!this.isViewMode) {
                    // Create hidden file input
                    const fileInput = document.createElement("input");
                    fileInput.type = "file";
                    fileInput.style.cssText = "display: none;";
                    fileInput.accept = "*/*";
                    
                    attachMediaButton.onclick = (e) => {
                        e.stopPropagation();
                        fileInput.click();
                    };
                    
                    fileInput.onchange = (e) => {
                        const target = e.target as HTMLInputElement;
                        if (target.files && target.files.length > 0) {
                            const file = target.files[0];
                            
                            // Read file as base64
                            const reader = new FileReader();
                            reader.onload = () => {
                                const base64String = reader.result as string;
                                // Remove data URL prefix if present
                                const base64 = base64String.includes(",") 
                                    ? base64String.split(",")[1] 
                                    : base64String;
                                
                                // Generate a file ID (GUID) - in production, this would come from server after upload
                                const fileId = this.generateGuid();
                                
                                // Store file data with fileId (for output, but value will only be fileId)
                                const fileData = {
                                    fileId: fileId,
                                    fileName: file.name,
                                    fileSize: file.size,
                                    fileType: file.type,
                                    base64: base64
                                };
                                
                                // Store full file data temporarily for output serialization
                                attachmentFieldValue._fileData = fileData;
                                // Store file ID (not file name) - the actual file should be uploaded to server
                                // and the fileId should be added to master items with the file link
                                attachmentFieldValue.value = fileId;
                                record.isDirty = true;
                                this.updateOutput();
                                // Re-render to show the attachment info with View/Delete buttons
                                this.renderForm();
                            };
                            reader.onerror = () => {
                                console.error("Error reading file");
                            };
                            reader.readAsDataURL(file);
                        }
                    };
                }
                
                noteAttachmentContainer.appendChild(attachMediaButton);
            }
        }
        
        fieldDiv.appendChild(noteAttachmentContainer);
        
        // Fields now take full width (questionnaire style), so no responsive grid styles needed

        return fieldDiv;
    }

    // Create searchable master dropdown
    private createMasterDropdown(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%; max-width: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: visible; z-index: 10001; isolation: isolate;";
        
        // Get master items: use options (master category name) when set, else fall back to field label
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

    // Create selections tiles UI
    private createSelectionsTiles(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden;";
        
        const isReadOnly = this.isViewMode;
        const options = field.options?.split(",").map(opt => opt.trim()) || [];
        const currentValue = fieldValue.value ? String(fieldValue.value) : "";
        const primaryColor = this.primaryButtonColor; // Store primary color for consistency
        
        // Check if field has a value for border color
        const hasValue = this.fieldHasValue(field, fieldValue);
        const borderColor = (field.isRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        
        // Create tiles container
        const tilesContainer = document.createElement("div");
        tilesContainer.style.cssText = `
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            width: 100%;
            max-width: 100%;
            padding: 8px 0;
            box-sizing: border-box;
            overflow: hidden;
        `;
        
        // Create a tile for each option
        options.forEach(option => {
            const tile = document.createElement("button");
            tile.type = "button";
            tile.textContent = option;
            const isSelected = currentValue === option;
            tile.style.cssText = `
                padding: 8px 14px;
                border: 2px solid ${isSelected ? "#155DFC" : borderColor};
                background: white;
                color: ${isSelected ? "#155DFC" : "#1F2937"};
                border-radius: 8px;
                font-size: ${this.fontSize}px;
                font-weight: ${isSelected ? "600" : "500"};
                cursor: ${isReadOnly ? "default" : "pointer"};
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
                min-width: 80px;
                flex: 1 1 auto;
            `;
            
            // Make tiles disabled/readonly in view mode
            if (isReadOnly) {
                tile.disabled = true;
                tile.style.cursor = "not-allowed";
                tile.style.opacity = currentValue === option ? "1" : "0.6";
            } else {
                // Add hover effect for non-selected tiles
                if (!isSelected) {
                    tile.onmouseenter = () => {
                        tile.style.borderColor = primaryColor;
                        tile.style.background = "#F3F4F6";
                        tile.style.transform = "translateY(-1px)";
                    };
                    tile.onmouseleave = () => {
                        tile.style.borderColor = borderColor;
                        tile.style.background = "white";
                        tile.style.transform = "translateY(0)";
                    };
                } else {
                    // For selected tiles, ensure they maintain their selected state on hover
                    tile.onmouseenter = () => {
                        tile.style.borderColor = "#155DFC";
                        tile.style.background = "white";
                        tile.style.color = "#155DFC";
                    };
                    tile.onmouseleave = () => {
                        tile.style.borderColor = "#155DFC";
                        tile.style.background = "white";
                        tile.style.color = "#155DFC";
                    };
                }
                
                // Add click handler
                tile.onclick = () => {
                    // Update value
                    fieldValue.value = option;
                    record.isDirty = true;
                    this.updateOutput();
                    
                    // Update all tiles to reflect selection
                    options.forEach((opt, index) => {
                        const tileElement = tilesContainer.children[index] as HTMLButtonElement;
                        if (opt === option) {
                            // Selected tile - blue border and blue text with white background
                            tileElement.style.borderColor = "#155DFC";
                            tileElement.style.background = "white";
                            tileElement.style.color = "#155DFC";
                            tileElement.style.fontWeight = "600";
                            tileElement.style.transform = "translateY(0px)";
                            // Add hover handlers to maintain selected state
                            tileElement.onmouseenter = () => {
                                tileElement.style.borderColor = "#155DFC";
                                tileElement.style.background = "white";
                                tileElement.style.color = "#155DFC";
                            };
                            tileElement.onmouseleave = () => {
                                tileElement.style.borderColor = "#155DFC";
                                tileElement.style.background = "white";
                                tileElement.style.color = "#155DFC";
                            };
                        } else {
                            // Unselected tile
                            const newBorderColor = (field.isRequired && this.showRequiredBorders && !this.fieldHasValue(field, fieldValue)) ? "#FF3B30" : "#E5E7EB";
                            tileElement.style.borderColor = newBorderColor;
                            tileElement.style.background = "white";
                            tileElement.style.color = "#1F2937";
                            tileElement.style.fontWeight = "500";
                            
                            // Update hover handlers
                            tileElement.onmouseenter = () => {
                                tileElement.style.borderColor = primaryColor;
                                tileElement.style.background = "#F3F4F6";
                                tileElement.style.transform = "translateY(-1px)";
                            };
                            tileElement.onmouseleave = () => {
                                tileElement.style.borderColor = newBorderColor;
                                tileElement.style.background = "white";
                                tileElement.style.transform = "translateY(0)";
                            };
                        }
                    });
                };
            }
            
            tilesContainer.appendChild(tile);
        });
        
        container.appendChild(tilesContainer);
        
        return container;
    }

    // Create attachment input with fileId (GUID) and master data lookup
    private createAttachmentInput(field: Field, fieldValue: FieldValue, record: FormRecord): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden;";
        
        const isReadOnly = this.isViewMode;
        
        // Parse existing value - should be a fileId (GUID) string; also consider _fileData (newly uploaded)
        let existingFileId: string | null = null;
        let existingFileLink: string | null = null;
        let existingFileName = "";
        const hasFileData = fieldValue?._fileData != null;
        
        if (hasFileData && fieldValue._fileData) {
            existingFileName = fieldValue._fileData.fileName || "Attached File";
            existingFileId = fieldValue._fileData.fileId || null;
            if (existingFileId) {
                existingFileLink = this.getFileLinkFromMaster(field.fieldLabel, existingFileId);
                if (existingFileName === "Attached File") {
                    const nameFromMaster = this.getFileNameFromMaster(existingFileId);
                    if (nameFromMaster) existingFileName = nameFromMaster;
                }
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
            cursor: ${isReadOnly ? "default" : "pointer"};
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
        fileNameText.textContent = existingFileId ? existingFileName : (isReadOnly ? "No file attached" : "Click to attach file");
        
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
        
        // View/Download button (if file exists)
        let viewButton: HTMLButtonElement | null = null;
        if (existingFileId && existingFileLink) {
            viewButton = document.createElement("button");
            viewButton.textContent = "View";
            viewButton.style.cssText = `
                padding: 6px 12px;
                border: none;
                background: #004687;
                color: white;
                border-radius: 6px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                font-weight: 500;
                transition: all 0.2s ease;
                white-space: nowrap;
                font-family: 'Inter', sans-serif;
            `;
            viewButton.onmouseenter = () => {
                if (viewButton) {
                    viewButton.style.opacity = "0.9";
                    viewButton.style.transform = "translateY(-1px)";
                }
            };
            viewButton.onmouseleave = () => {
                if (viewButton) {
                    viewButton.style.opacity = "1";
                    viewButton.style.transform = "translateY(0)";
                }
            };
            viewButton.onclick = (e) => {
                e.stopPropagation();
                if (existingFileLink) {
                    window.open(existingFileLink, "_blank");
                }
            };
            buttonContainer.appendChild(viewButton);
        }
        
        // Remove button (if file exists and in edit mode)
        let removeButton: HTMLButtonElement | null = null;
        if (existingFileId && !isReadOnly) {
            removeButton = document.createElement("button");
            removeButton.textContent = "✕";
            removeButton.title = "Remove attached document";
            removeButton.style.cssText = `
                width: 28px;
                height: 28px;
                border: none;
                background: #FF3B30;
                color: white;
                border-radius: 6px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                transition: all 0.2s ease;
                font-family: 'Inter', sans-serif;
            `;
            removeButton.onmouseenter = () => {
                if (removeButton) removeButton.style.opacity = "0.9";
            };
            removeButton.onmouseleave = () => {
                if (removeButton) removeButton.style.opacity = "1";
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
                
                // Clear the value (fileId) and file data
                fieldValue.value = null;
                fieldValue._fileData = undefined;
                
                // Update border color - now required again (no value)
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
                        
                        // Update border color - 
                        if (field.isRequired && this.showRequiredBorders) {
                            displayArea.style.borderColor = "#E5E7EB";
                        }
                        
                        // Store only the fileId as the value
                        fieldValue.value = newFileId;
                        
                        // Update buttons
                        // Remove old buttons
                        if (viewButton) {
                            viewButton.remove();
                            viewButton = null;
                        }
                        if (removeButton) {
                            removeButton.remove();
                            removeButton = null;
                        }
                        
                        // Add remove button for new file
                        removeButton = document.createElement("button");
                        removeButton.textContent = "✕";
                        removeButton.title = "Remove attached document";
                        removeButton.style.cssText = `
                            width: 28px;
                            height: 28px;
                            border: none;
                            background: #FF3B30;
                            color: white;
                            border-radius: 6px;
                            cursor: pointer;
                            font-size: ${this.fontSize}px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                            transition: all 0.2s ease;
                            font-family: 'Inter', sans-serif;
                        `;
                        removeButton.onmouseenter = () => {
                            if (removeButton) removeButton.style.opacity = "0.9";
                        };
                        removeButton.onmouseleave = () => {
                            if (removeButton) removeButton.style.opacity = "1";
                        };
                        removeButton.onclick = (ev) => {
                            ev.stopPropagation();
                            fileInput.value = "";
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
                            fieldValue.value = null;
                            fieldValue._fileData = undefined;
                            
                            // Update border color - now required again (no value)
                            if (field.isRequired && this.showRequiredBorders) {
                                displayArea.style.borderColor = "#FF3B30";
                            }
                            
                            record.isDirty = true;
                            this.updateOutput();
                        };
                        
                        // Update button container
                        buttonContainer.innerHTML = "";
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


