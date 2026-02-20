import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces for Type 2 (Row-based layout)
interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    sections: Section[];
    cells: Cell[];
}

interface Section {
    sectionId: string;
    sectionName: string;
    templateId: string;
    parentSectionId: string | null;
    sortOrder: number;
}

interface Cell {
    cellId: string;
    cellType: string; // "row" or "column"
    cellName: string;
    sectionId: string;
    sortOrder: number;
    cellFieldType: string; // Required, cannot be null
    options?: string | null;
    hintTexts?: string | null;
    unit?: string | null;
    minValue?: string | null;
    maxValue?: string | null;
    isRequired?: boolean | number | null;
}

interface CellValue {
    sectionId: string;
    sectionName: string;
    cellId: string;
    cellName: string;
    cellFieldType: string;
    value: string | number | boolean | null;
    rowCellId?: string; // Row identifier to distinguish values for different rows in the same section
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
    values: CellValue[];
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

export class ALM_LogSheetFormPCFType2V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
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
    private lastCellsJson = "";
    private lastMasterItemsJson = "";
    private lastValuesJson = "";
    private isUpdatingValues = false;
    private focusedElementId: string | null = null;
    private lastShowRequiredBorders: boolean | null = null;
    
    // UI theme (aligned with Type1 form: Inter font, #004687 primary, #FF3B30 danger, 12px/8px radius)
    private readonly primaryButtonColor = "#004687";
    private readonly dangerButtonColor = "#FF3B30";
    private readonly headerBackgroundColor = "#004687";

    /** Bin/trash icon SVG (stroke uses currentColor to match button) */
    private get binIconSvg(): string {
        return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 4H14" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.66675 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.33325 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }

    private get isViewMode(): boolean {
        const mode = this.context.parameters.displayMode?.raw?.trim()?.toLowerCase();
        return mode === "view" || mode === "readonly";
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

    // Multi-record removed: form is always single record
    private get showMultiRecord(): boolean {
        return false;
    }

    // Master items data structure (getter - always reads current value from context)
    private get masterItemsData(): MasterItemsData | null {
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
    // Always uses "Attachments" category, ignores cellName parameter
    private getFileLinkFromMaster(cellName: string, fileId: string): string | null {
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
        const cellsJson = this.context.parameters.cellsJson?.raw?.trim() || "";
        const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
        const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";
        
        const structureChanged = 
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            cellsJson !== this.lastCellsJson ||
            masterItemsJson !== this.lastMasterItemsJson;
        
        const valuesChanged = valuesJson !== this.lastValuesJson;
        
        // Check if showRequiredBorders changed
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
        if (structureChanged || !this.isInitialized || showRequiredBordersChanged) {
            this.renderForm();
        } else if (valuesChanged && !this.isUpdatingValues) {
            // If only values changed from external source, re-render but restore focus
            this.renderForm();
            this.restoreFocus();
        }
        
        // Reset the flag
        this.isUpdatingValues = false;
        this.lastValuesJson = valuesJson;
        this.lastShowRequiredBorders = currentShowRequiredBorders;
    }

    public getOutputs(): IOutputs {
        // Convert records to output format (matching input format with lowercase keys)
        const outputRecords = this.records.map(record => ({
            entryid: record.entryId,
            templatename: record.templateName,
            submittedat: record.submittedAt,
            submittedby: record.submittedBy,
            values: record.values.map(v => {
                // For attachment fields, output full JSON with fileId if available
                let outputValue = v.value;
                if ((v.cellFieldType.toLowerCase() === "attachment" || v.cellFieldType.toLowerCase() === "file") && v._fileData) {
                    // New upload: output full file data with fileId
                    outputValue = JSON.stringify(v._fileData);
                }
                
                const valueObj: any = {
                    sectionid: v.sectionId,
                    sectionname: v.sectionName,
                    cellid: v.cellId,
                    cellname: v.cellName,
                    cellfieldtype: v.cellFieldType,
                    value: outputValue
                };
                // Only include rowcellid if it exists
                if (v.rowCellId) {
                    valueObj.rowcellid = v.rowCellId;
                }
                return valueObj;
            })
        }));
        
        // Check if all required fields are filled
        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();
        
        const output = {
            templateid: this.formStructure?.templateId || "",
            templatename: this.formStructure?.templateName || "",
            records: outputRecords,
            recordcount: this.records.length,
            isdirty: this.records.some(r => r.isDirty)
        };
        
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

        // Get all required ROW cells (ignore column-level requirements)
        const requiredRowCells = this.formStructure.cells.filter(cell => 
            (cell.isRequired === true || cell.isRequired === 1) && 
            cell.cellType.toLowerCase() === "row"
        );
        
        if (requiredRowCells.length === 0) {
            return true; // No required rows, so all are "filled"
        }

        // Check each record
        for (const record of this.records) {
            // Check each required row
            for (const requiredRowCell of requiredRowCells) {
                // Get columns that belong to the same section as this required row
                const columnCellsForSection = this.getColumnCellsForSection(requiredRowCell.sectionId);
                
                if (columnCellsForSection.length === 0) {
                    // No columns in this section, skip this row
                    continue;
                }
                
                // For a required row, ALL columns in the same section must have a filled value
                for (const columnCell of columnCellsForSection) {
                    // Find the value for this specific row + column combination
                    // Handle cases where rowCellId might be undefined (single row in section)
                    const matchingValue = record.values.find(value => {
                        const cellMatches = value.cellId === columnCell.cellId && 
                                          value.sectionId === columnCell.sectionId;
                        if (!cellMatches) return false;
                        
                        // If rowCellId is set, it must match the required row
                        if (value.rowCellId) {
                            return value.rowCellId === requiredRowCell.cellId;
                        }
                        // If rowCellId is not set, check if this is the only row in the section
                        // (backward compatibility for values without rowCellId)
                        const rowsInSection = this.getRowCells().filter(r => r.sectionId === requiredRowCell.sectionId);
                        if (rowsInSection.length === 1 && rowsInSection[0].cellId === requiredRowCell.cellId) {
                            return true; // Only one row, so this value belongs to it
                        }
                        // Multiple rows but no rowCellId - can't match
                        return false;
                    });
                    
                    // If no value found for this row+column combination, field is not filled
                    if (!matchingValue) {
                        return false;
                    }
                    
                    // Check if this specific value is actually filled (not default/empty)
                    // Use the same logic as fieldHasValue for consistency
                    const isFilled = this.fieldHasValue(columnCell, matchingValue);

                    // If this row+column combination is not filled, return false
                    if (!isFilled) {
                        return false;
                    }
                }
            }
        }

        return true; // All required rows have all columns filled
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
            const cellsJson = this.context.parameters.cellsJson?.raw?.trim() || "";
            const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";

            if (!templatesJson || !sectionsJson || !cellsJson) {
                this.showError("Please provide Templates, Sections, and Cells JSON inputs.");
                return;
            }

            // Parse templates JSON
            let template: ComponentFramework.WebApi.Entity;
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                template = {
                    lstemplateid: templateObj.lstemplateid || templateObj.templateid || "json-template-001",
                    lstemplatename: templateObj.lstemplatename || templateObj.templatename || "Template",
                    revisionnumber: templateObj.revisionnumber || templateObj.revisionnumber || "1.0",
                    instructions: templateObj.instructions || templateObj.description || "",
                    headercontent: templateObj.headercontent || "",
                    footercontent: templateObj.footercontent || "",
                    templatetype: templateObj.templatetype || "Type2"
                };
            } catch (parseError) {
                console.error("Invalid templates JSON:", parseError);
                this.showError(`Invalid templates JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Parse sections JSON
            let sections: ComponentFramework.WebApi.Entity[] = [];
            try {
                const sectionsData = JSON.parse(sectionsJson);
                sections = Array.isArray(sectionsData) ? sectionsData : [sectionsData];
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
                this.showError(`Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Parse cells JSON
            let cells: Cell[] = [];
            try {
                const cellsData = JSON.parse(cellsJson);
                const cellsArray = Array.isArray(cellsData) ? cellsData : [cellsData];
                
                cells = cellsArray.map((cell: {
                    cellid: string;
                    celltype?: string;
                    cellname: string;
                    sectionid: string;
                    sortorder: number;
                    cellfieldtype: string;
                    options?: string | null;
                    hinttexts?: string | null;
                    unit?: string | null;
                    minvalue?: string | null;
                    maxvalue?: string | null;
                    isrequired?: boolean | number | null;
                }) => {
                    const cellType = String(cell.celltype || "column").toLowerCase();
                    let cellFieldType = String(cell.cellfieldtype || "").trim();
                    
                    // Validate: row type cells MUST have cellFieldType (required, cannot be null)
                    if (cellType === "row") {
                        if (!cellFieldType) {
                            console.error(`Cell ${cell.cellid} with celltype="row" MUST have cellfieldtype. It is required and cannot be null.`);
                            throw new Error(`Cell ${cell.cellid} with celltype="row" must have a non-null cellfieldtype.`);
                        }
                    }
                    
                    // For column type, default to "text" if missing
                    if (!cellFieldType && cellType === "column") {
                        cellFieldType = "text";
                    }
                    
                    return {
                        cellId: String(cell.cellid || ""),
                        cellType: cellType,
                        cellName: String(cell.cellname || ""),
                        sectionId: String(cell.sectionid || ""),
                        sortOrder: Number(cell.sortorder || 0),
                        cellFieldType: cellFieldType, // Required for row type, cannot be null
                        options: cell.options || null,
                        hintTexts: cell.hinttexts || null,
                        unit: cell.unit || null,
                        minValue: cell.minvalue || null,
                        maxValue: cell.maxvalue || null,
                        isRequired: cell.isrequired === true || cell.isrequired === 1 || String(cell.isrequired) === "1"
                    };
                });
            } catch (parseError) {
                console.error("Invalid cells JSON:", parseError);
                this.showError(`Invalid cells JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                return;
            }

            // Store parsed JSONs for change detection
            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastCellsJson = cellsJson;
            this.lastMasterItemsJson = masterItemsJson;

            // Build form structure
            this.formStructure = {
                templateId: String(template.lstemplateid || ""),
                templateName: String(template.lstemplatename || ""),
                description: template.instructions ? String(template.instructions) : undefined,
                sections: sections
                    .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                    .map(section => ({
                        sectionId: String(section.sectionid || ""),
                        sectionName: String(section.sectionname || ""),
                        templateId: String(section.templateid || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        sortOrder: Number(section.sortorder || 0)
                    })),
                cells: cells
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
                    cellid: string;
                    cellname: string;
                    cellfieldtype: string;
                    value: string | number | boolean | null;
                }[];
            }) => {
                const formRecord: FormRecord = {
                    entryId: record.entryid || null,
                    templateName: record.templatename || this.formStructure?.templateName || "",
                    submittedAt: record.submittedat || new Date().toISOString(),
                    submittedBy: record.submittedby,
                    values: record.values.map((v: any) => {
                        const cellValue: CellValue = {
                            sectionId: String(v.sectionid || ""),
                            sectionName: String(v.sectionname || ""),
                            cellId: String(v.cellid || ""),
                            cellName: String(v.cellname || ""),
                            cellFieldType: String(v.cellfieldtype || "text"),
                            value: v.value,
                            rowCellId: v.rowcellid || v.rowCellId || undefined // Support both formats for backward compatibility
                        };
                        
                        // Handle attachment fields specially
                        if (cellValue.cellFieldType.toLowerCase() === "attachment" || 
                            cellValue.cellFieldType.toLowerCase() === "file") {
                            if (v.value && typeof v.value === "string") {
                                try {
                                    // Check if it's a JSON string with file data
                                    if (v.value.startsWith("{")) {
                                        const fileData = JSON.parse(v.value);
                                        if (fileData.fileId) {
                                            // Store fileId as value
                                            cellValue.value = fileData.fileId;
                                            // Keep full file data if it has base64 (new upload)
                                            if (fileData.base64) {
                                                cellValue._fileData = fileData;
                                            }
                                        } else {
                                            // Legacy: no fileId, generate one
                                            const newFileId = this.generateGuid();
                                            cellValue.value = newFileId;
                                            if (fileData.base64) {
                                                cellValue._fileData = {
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
                                        cellValue.value = v.value;
                                    }
                                } catch {
                                    // Not JSON, treat as fileId
                                    cellValue.value = v.value;
                                }
                            } else {
                                cellValue.value = v.value;
                            }
                        }
                        
                        return cellValue;
                    }),
                    isDirty: false
                };
                return formRecord;
            });
            
            if (this.records.length > 0) {
                this.currentRecordIndex = 0;
                // If multi-record is disabled, keep only the first record
                if (!this.showMultiRecord && this.records.length > 1) {
                    this.records = [this.records[0]];
                }
            }
        } catch (parseError) {
            console.error("Error parsing values JSON:", parseError);
            this.showError(`Invalid values JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
        }
    }

    // Get unique column cells - only cells with cellType="column"
    private getColumnCells(): Cell[] {
        if (!this.formStructure) return [];
        
        const cellMap = new Map<string, Cell>();
        // Only include cells with cellType="column" (horizontal labels in header)
        this.formStructure.cells
            .filter(cell => cell.cellType.toLowerCase() === "column")
            .forEach(cell => {
                if (!cellMap.has(cell.cellId)) {
                    cellMap.set(cell.cellId, cell);
                }
            });
        return Array.from(cellMap.values())
            .sort((a, b) => a.sortOrder - b.sortOrder);
    }

    // Get column cells for a specific section/category
    private getColumnCellsForSection(sectionId: string): Cell[] {
        if (!this.formStructure) return [];
        
        const cellMap = new Map<string, Cell>();
        // Only include cells with cellType="column" that belong to this section
        this.formStructure.cells
            .filter(cell => cell.cellType.toLowerCase() === "column" && cell.sectionId === sectionId)
            .forEach(cell => {
                if (!cellMap.has(cell.cellId)) {
                    cellMap.set(cell.cellId, cell);
                }
            });
        return Array.from(cellMap.values())
            .sort((a, b) => a.sortOrder - b.sortOrder);
    }

    // Get row cells - cells with cellType="row"
    private getRowCells(): Cell[] {
        if (!this.formStructure) return [];
        
        // Get all unique row cells (cells with celltype="row")
        const cellMap = new Map<string, Cell>();
        this.formStructure.cells
            .filter(cell => cell.cellType.toLowerCase() === "row")
            .forEach(cell => {
                if (!cellMap.has(cell.cellId)) {
                    cellMap.set(cell.cellId, cell);
                }
            });
        return Array.from(cellMap.values())
            .sort((a, b) => a.sortOrder - b.sortOrder);
    }

    // Get cell definition for a specific row cell and column cellId
    private getCellForRowColumn(rowCellId: string, columnCellId: string): Cell | null {
        if (!this.formStructure) return null;
        
        // Find the row cell to get its sectionId
        const rowCell = this.formStructure.cells.find(
            c => c.cellId === rowCellId && c.cellType.toLowerCase() === "row"
        );
        
        if (!rowCell) return null;
        
        // Find column cell that matches the row's sectionId and column cellId
        let columnCell = this.formStructure.cells.find(
            c => c.sectionId === rowCell.sectionId && c.cellId === columnCellId && c.cellType.toLowerCase() === "column"
        );
        
        // If not found, use the first column cell with matching cellId (fallback)
        if (!columnCell) {
            columnCell = this.formStructure.cells.find(
                c => c.cellId === columnCellId && c.cellType.toLowerCase() === "column"
            );
        }
        
        return columnCell || null;
    }

    // Initialize empty record
    private initializeEmptyRecord(): void {
        if (!this.formStructure) return;
        
        const values: CellValue[] = [];
        const columnCells = this.getColumnCells();
        const rowCells = this.getRowCells();
        
        // Create values for each row x column combination
        rowCells.forEach(rowCell => {
            columnCells.forEach(columnCell => {
                const cellForValue = this.getCellForRowColumn(rowCell.cellId, columnCell.cellId);
                if (cellForValue) {
                    // Get section name for this row
                    const section = this.formStructure!.sections.find(s => s.sectionId === rowCell.sectionId);
                    values.push({
                        sectionId: rowCell.sectionId,
                        sectionName: section?.sectionName || rowCell.cellName,
                        cellId: cellForValue.cellId,
                        cellName: cellForValue.cellName,
                        cellFieldType: cellForValue.cellFieldType,
                        value: this.getDefaultValue(cellForValue.cellFieldType),
                        rowCellId: rowCell.cellId
                    });
                }
            });
        });
        
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: values,
            isDirty: false
        };
        
        this.records = [newRecord];
        this.currentRecordIndex = 0;
    }

    // Add a new empty record
    private addNewRecord(): void {
        if (!this.formStructure) return;
        // Don't allow adding records if multi-record is disabled
        if (!this.showMultiRecord) return;
        
        const values: CellValue[] = [];
        const columnCells = this.getColumnCells();
        const rowCells = this.getRowCells();
        
        // Create values for each row x column combination
        rowCells.forEach(rowCell => {
            columnCells.forEach(columnCell => {
                const cellForValue = this.getCellForRowColumn(rowCell.cellId, columnCell.cellId);
                if (cellForValue) {
                    // Get section name for this row
                    const section = this.formStructure!.sections.find(s => s.sectionId === rowCell.sectionId);
                    values.push({
                        sectionId: rowCell.sectionId,
                        sectionName: section?.sectionName || rowCell.cellName,
                        cellId: cellForValue.cellId,
                        cellName: cellForValue.cellName,
                        cellFieldType: cellForValue.cellFieldType,
                        value: this.getDefaultValue(cellForValue.cellFieldType),
                        rowCellId: rowCell.cellId
                    });
                }
            });
        });
        
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: values,
            isDirty: false
        };
        
        this.records.push(newRecord);
        this.currentRecordIndex = this.records.length - 1;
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
                return null; // No default for attachments
            default:
                return null;
        }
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
            // Create a temporary ID if element doesn't have one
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
            font-size: ${this.fontSize}px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #F5F5F7;
            overflow: hidden;
        `;

        // Header with tabs (only if multi-record is enabled)
        if (this.showMultiRecord) {
            const headerDiv = this.renderHeader();
            this.container.appendChild(headerDiv);
        }

        // Form content area (match Type1)
        const contentDiv = document.createElement("div");
        contentDiv.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: auto;
            padding: 20px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
        `;

        // Ensure we have at least one record
        if (this.records.length === 0) {
            this.initializeEmptyRecord();
        }

        // When multi-record is disabled, ensure we only have one record and use index 0
        if (!this.showMultiRecord) {
            // Keep only the first record
            if (this.records.length > 1) {
                this.records = [this.records[0]];
            }
            this.currentRecordIndex = 0;
        }

        // Render table
        this.renderTable(contentDiv);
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
                    // For input/textarea, move cursor to end
                    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
                        const length = element.value.length;
                        element.setSelectionRange(length, length);
                    }
                }
                this.focusedElementId = null;
            }, 0);
        }
    }

    // Render header with tabs (Type1-style: 20px tab radius, hollow Delete button)
    private renderHeader(): HTMLDivElement {
        const headerDiv = document.createElement("div");
        headerDiv.style.cssText = `
            background: white;
            border: 0.5px solid #E5E7EB;
            border-bottom: 2px solid #E5E7EB;
            padding: 16px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-shrink: 0;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
        `;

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
            const isActive = index === this.currentRecordIndex;
            tab.style.cssText = `
                padding: 10px 20px;
                border: none;
                background: ${isActive ? this.primaryButtonColor : "#E5E7EB"};
                color: ${isActive ? "white" : "#1F2937"};
                border-radius: 20px;
                cursor: pointer;
                font-weight: ${isActive ? "600" : "500"};
                transition: all 0.2s ease;
                white-space: nowrap;
                font-size: ${this.fontSize}px;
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

        if (!this.isViewMode) {
            const buttonsDiv = document.createElement("div");
            buttonsDiv.style.cssText = "display: flex; gap: 12px;";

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
            addButton.onmouseenter = () => { addButton.style.opacity = "0.9"; };
            addButton.onmouseleave = () => { addButton.style.opacity = "1"; };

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
                if (!this.showMultiRecord) return;
                if (this.records.length > 1) {
                    this.records.splice(this.currentRecordIndex, 1);
                    if (this.currentRecordIndex >= this.records.length) {
                        this.currentRecordIndex = this.records.length - 1;
                    }
                    this.renderForm();
                }
            };
            deleteButton.onmouseenter = () => { deleteButton.style.background = "#FFF5F5"; };
            deleteButton.onmouseleave = () => { deleteButton.style.background = "white"; };

            buttonsDiv.appendChild(addButton);
            buttonsDiv.appendChild(deleteButton);
            headerDiv.appendChild(buttonsDiv);
        }

        return headerDiv;
    }

    // Render table (row-based layout)
    private renderTable(container: HTMLDivElement): void {
        if (!this.formStructure) return;

        const currentRecord = this.records[this.currentRecordIndex];
        if (!currentRecord) return;

        // Get row cells (for table rows)
        const rowCells = this.getRowCells();

        // Create table
        const table = document.createElement("table");
        table.style.cssText = `
            width: 100%;
            border-collapse: collapse;
            background: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
        `;

        // Header row (Type1-style primary blue)
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headerRow.style.cssText = `background: ${this.headerBackgroundColor};`;

        // First column (Section/Row name)
        const sectionHeader = document.createElement("th");
        sectionHeader.textContent = this.formStructure.templateName || "Parameters Check Point";
        sectionHeader.style.cssText = `
            padding: 16px 20px;
            text-align: left;
            color: white;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            border-right: 1px solid rgba(255, 255, 255, 0.2);
        `;
        headerRow.appendChild(sectionHeader);

        // Get column cells for single table case
        const columnCells = this.getColumnCells();

        // Cell headers (columns)
        columnCells.forEach((cell: Cell) => {
            const cellHeader = document.createElement("th");
            const headerText = document.createTextNode(cell.cellName);
            cellHeader.appendChild(headerText);
            
            // Add red asterisk for required fields
            if (cell.isRequired) {
                const asterisk = document.createElement("span");
                asterisk.textContent = " *";
                asterisk.style.cssText = "color: #FF3B30; font-weight: bold;";
                cellHeader.appendChild(asterisk);
            }
            
            cellHeader.style.cssText = `
                padding: 16px 20px;
                text-align: left;
                color: white;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                font-family: 'Inter', sans-serif;
                border-right: 1px solid rgba(255, 255, 255, 0.2);
            `;
            headerRow.appendChild(cellHeader);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        // Body rows
        const tbody = document.createElement("tbody");
        
        // Check if we have sections (categories) - only show if there are multiple categories
        const categories = this.formStructure.sections.filter(s => !s.parentSectionId);
        const shouldShowCategories = categories.length > 0;
        
        if (!shouldShowCategories) {
            // No categories - get all columns and render all row cells directly
            const columnCells = this.getColumnCells();
            rowCells.forEach(rowCell => {
                this.renderTableRowFromCell(tbody, rowCell, columnCells, currentRecord);
            });
        } else {
            // Render with categories - each category gets its own table with its own columns
            categories.sort((a, b) => a.sortOrder - b.sortOrder).forEach(category => {
                // Get columns specific to this category
                const categoryColumnCells = this.getColumnCellsForSection(category.sectionId);
                
                // Create a separate table for this category
                const categoryTable = document.createElement("table");
                categoryTable.style.cssText = `
                    width: 100%;
                    border-collapse: collapse;
                    background: white;
                    border-radius: 12px;
                    overflow: hidden;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
                    border: 0.5px solid #E5E7EB;
                    margin-bottom: 20px;
                `;

                // Category header row (Type1-style section header)
                const categoryThead = document.createElement("thead");
                const categoryHeaderRow = document.createElement("tr");
                categoryHeaderRow.style.cssText = `background: #F5F5F7;`;
                
                const categoryHeaderCell = document.createElement("th");
                categoryHeaderCell.colSpan = categoryColumnCells.length + 1; // +1 for the row label column
                categoryHeaderCell.textContent = category.sectionName;
                categoryHeaderCell.style.cssText = `
                    padding: 16px 20px;
                    font-weight: 600;
                    color: #1F2937;
                    font-size: ${this.fontSize}px;
                    font-family: 'Inter', sans-serif;
                    text-align: left;
                    border-radius: 12px 12px 0 0;
                `;
                categoryHeaderRow.appendChild(categoryHeaderCell);
                categoryThead.appendChild(categoryHeaderRow);
                categoryTable.appendChild(categoryThead);

                // Table header with column names
                const tableThead = document.createElement("thead");
                const headerRow = document.createElement("tr");
                headerRow.style.cssText = `background: ${this.headerBackgroundColor};`;

                // First column (Section/Row name)
                const sectionHeader = document.createElement("th");
                sectionHeader.textContent = this.formStructure?.templateName || "Parameters Check Point";
                sectionHeader.style.cssText = `
                    padding: 16px 20px;
                    text-align: left;
                    color: white;
                    font-weight: 600;
                    font-size: ${this.fontSize}px;
                    font-family: 'Inter', sans-serif;
                    border-right: 1px solid rgba(255, 255, 255, 0.2);
                `;
                headerRow.appendChild(sectionHeader);

                // Cell headers (columns) for this category
                categoryColumnCells.forEach((cell: Cell) => {
                    const cellHeader = document.createElement("th");
                    const headerText = document.createTextNode(cell.cellName);
                    cellHeader.appendChild(headerText);
                    
                    // Add red asterisk for required fields
                    if (cell.isRequired) {
                        const asterisk = document.createElement("span");
                        asterisk.textContent = " *";
                        asterisk.style.cssText = "color: #FF3B30; font-weight: bold;";
                        cellHeader.appendChild(asterisk);
                    }
                    
                    cellHeader.style.cssText = `
                        padding: 16px 20px;
                        text-align: left;
                        color: white;
                        font-weight: 600;
                        font-size: ${this.fontSize}px;
                        font-family: 'Inter', sans-serif;
                        border-right: 1px solid rgba(255, 255, 255, 0.2);
                    `;
                    headerRow.appendChild(cellHeader);
                });

                tableThead.appendChild(headerRow);
                categoryTable.appendChild(tableThead);

                // Table body for this category
                const categoryTbody = document.createElement("tbody");
                
                // Render row cells that belong to this category
                const categoryRowCells = rowCells.filter(rc => rc.sectionId === category.sectionId);
                categoryRowCells.sort((a, b) => a.sortOrder - b.sortOrder).forEach(rowCell => {
                    this.renderTableRowFromCell(categoryTbody, rowCell, categoryColumnCells, currentRecord);
                });
                
                categoryTable.appendChild(categoryTbody);
                container.appendChild(categoryTable);
            });
        }

        // Only append the main table if we're not using categories (categories create their own tables)
        if (!shouldShowCategories) {
            table.appendChild(tbody);
            container.appendChild(table);
        }
    }

    // Render a single table row from a row cell
    private renderTableRowFromCell(tbody: HTMLTableSectionElement, rowCell: Cell, columnCells: Cell[], currentRecord: FormRecord): void {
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

        // Row label cell (first column - this is the question from rowCell.cellName)
        const rowLabelCell = document.createElement("td");
        const rowText = document.createTextNode(rowCell.cellName);
        rowLabelCell.appendChild(rowText);
        
        // Check if this row itself is required (row-level requirement, ignore column-level)
        if (rowCell.isRequired === true || rowCell.isRequired === 1) {
            const asterisk = document.createElement("span");
            asterisk.textContent = " *";
            asterisk.style.cssText = "color: #FF3B30; font-weight: bold;";
            rowLabelCell.appendChild(asterisk);
        }
        
        rowLabelCell.style.cssText = `
            padding: 16px 20px;
            font-weight: 500;
            font-size: ${this.fontSize}px;
            color: #1d1d1f;
            border-right: 1px solid #E5E7EB;
            background: #f9f9f9;
            text-align: left;
        `;
        row.appendChild(rowLabelCell);

        // Cell input columns
        columnCells.forEach(columnCell => {
            const inputCell = document.createElement("td");
            inputCell.style.cssText = `
                padding: 10px 10px;
                border-right: 1px solid #E5E7EB;
            `;

            // Find value for this row x column combination
            // Match by sectionId, column cellId, and rowCellId for unique identification
            const cellValue = currentRecord.values.find(
                v => v.sectionId === rowCell.sectionId && 
                     v.cellId === columnCell.cellId &&
                     (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                         c => c.sectionId === rowCell.sectionId && c.cellType.toLowerCase() === "row"
                     ).length === 1))
            );

            // Get the actual cell definition for this row x column
            const cellForInput = this.getCellForRowColumn(rowCell.cellId, columnCell.cellId) || columnCell;

            // Get section for value creation
            const section = this.formStructure!.sections.find(s => s.sectionId === rowCell.sectionId) || {
                sectionId: rowCell.sectionId,
                sectionName: rowCell.cellName,
                templateId: this.formStructure!.templateId,
                parentSectionId: null,
                sortOrder: 0
            };

            // Render input based on cellFieldType
            const inputElement = this.renderCellInput(cellForInput, cellValue, currentRecord, section, rowCell);
            inputCell.appendChild(inputElement);
            row.appendChild(inputCell);
        });

        tbody.appendChild(row);
    }

    // Render cell input based on field type
    private renderCellInput(cell: Cell, cellValue: CellValue | undefined, record: FormRecord, section: Section, rowCell: Cell): HTMLElement {
        const fieldType = cell.cellFieldType.toLowerCase();
        const value = cellValue?.value ?? this.getDefaultValue(cell.cellFieldType);
        const isReadOnly = this.isViewMode;

        let input: HTMLElement;

        switch (fieldType) {
            case "text":
            case "textinput":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).value = value ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                (input as HTMLInputElement).placeholder = cell.hintTexts || "";
                break;

            case "multilinetext":
            case "textarea":
                input = document.createElement("textarea");
                (input as HTMLTextAreaElement).value = value ? String(value) : "";
                (input as HTMLTextAreaElement).readOnly = isReadOnly;
                (input as HTMLTextAreaElement).placeholder = cell.hintTexts || "";
                (input as HTMLTextAreaElement).rows = 3;
                break;

            case "number":
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                (input as HTMLInputElement).value = value !== null ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                if (cell.minValue) (input as HTMLInputElement).min = cell.minValue;
                if (cell.maxValue) (input as HTMLInputElement).max = cell.maxValue;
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
                } else if (cell.options) {
                    const options = cell.options.split(",");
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
                return this.createAttachmentInput(cell, cellValue, record, section, rowCell);

            case "master":
                return this.createMasterDropdown(cell, cellValue, record, section, rowCell);

            case "continuous":
                // Continuous field type - similar to number but allows decimals
                input = document.createElement("input");
                (input as HTMLInputElement).type = "number";
                (input as HTMLInputElement).step = "any";
                (input as HTMLInputElement).value = value !== null ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
                if (cell.minValue) (input as HTMLInputElement).min = cell.minValue;
                if (cell.maxValue) (input as HTMLInputElement).max = cell.maxValue;
                break;

            default:
                input = document.createElement("input");
                (input as HTMLInputElement).type = "text";
                (input as HTMLInputElement).value = value ? String(value) : "";
                (input as HTMLInputElement).readOnly = isReadOnly;
        }

        // Common styling
        // Check if field has a value
        const hasValue = this.fieldHasValue(cell, cellValue);
        // Border is red only if row is required, showRequiredBorders is true, AND no value
        // Use row-level requirement, ignore column-level requirement
        const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
        const borderColor = (isRowRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        input.style.cssText = `
            width: 100%;
            padding: 12px 16px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            color: #1F2937;
            box-sizing: border-box;
            transition: all 0.2s ease;
            background: ${isReadOnly ? "#F5F5F7" : "white"};
            ${isReadOnly ? "cursor: not-allowed; color: #6B7280;" : ""}
        `;

        // Event handlers
        if (!isReadOnly) {
            // Generate unique ID for this input to track focus
            if (!input.id) {
                input.id = `input-${section.sectionId}-${cell.cellId}-${Date.now()}`;
            }
            
            const updateValue = () => {
                // Mark that we're updating values internally
                this.isUpdatingValues = true;
                
                if (!cellValue) {
                    // Create new cell value for this section
                    const newValue: CellValue = {
                        sectionId: section.sectionId,
                        sectionName: section.sectionName,
                        cellId: cell.cellId,
                        cellName: cell.cellName,
                        cellFieldType: cell.cellFieldType,
                        value: this.getInputValue(input, fieldType),
                        rowCellId: rowCell.cellId
                    };
                    record.values.push(newValue);
                } else {
                    cellValue.value = this.getInputValue(input, fieldType);
                    // Ensure rowCellId is set for existing values
                    if (!cellValue.rowCellId) {
                        cellValue.rowCellId = rowCell.cellId;
                    }
                }
                
                // Update border color based on whether field has value
                const hasValue = this.fieldHasValue(cell, cellValue);
                const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                const borderColor = (isRowRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.borderColor = borderColor;
                
                record.isDirty = true;
                this.updateOutput();
            };

            if (fieldType === "checkbox") {
                (input as HTMLInputElement).onchange = updateValue;
            } else {
                (input as HTMLElement).oninput = updateValue;
                (input as HTMLElement).onchange = updateValue;
            }

            // Focus styles
            input.onfocus = () => {
                (input as HTMLElement).style.outline = "none";
            };
            input.onblur = () => {
                // Get updated cellValue after blur (value might have changed)
                const updatedCellValue = record.values.find(
                    v => v.sectionId === section.sectionId && 
                         v.cellId === cell.cellId &&
                         (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                             c => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                         ).length === 1))
                ) || cellValue;
                
                // Update border color based on whether field has value
                const hasValue = this.fieldHasValue(cell, updatedCellValue);
                const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                const borderColor = (isRowRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.borderColor = borderColor;
            };
        }

        return input;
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

    // Check if a field has a value
    private fieldHasValue(cell: Cell, cellValue: CellValue | undefined): boolean {
        if (!cellValue) {
            return false;
        }

        // Special handling for attachment fields
        if (cell.cellFieldType.toLowerCase() === "attachment" || 
            cell.cellFieldType.toLowerCase() === "file") {
            // Check if there's a fileId or _fileData
            if (cellValue._fileData) {
                return true;
            }
            if (cellValue.value && typeof cellValue.value === "string") {
                const fileIdStr = String(cellValue.value).trim();
                if (fileIdStr.length > 20 && fileIdStr.includes("-")) {
                    return true; // Has fileId (GUID)
                }
            }
            return false;
        }

        // For other field types
        if (cellValue.value === null || cellValue.value === undefined || cellValue.value === "") {
            return false;
        }
        
        // For boolean fields, any value is considered filled
        if (typeof cellValue.value === "boolean") {
            return true;
        }
        
        // For string/number, check if not empty
        return String(cellValue.value).trim() !== "";
    }

    // Create attachment input with fileId (GUID) and master data lookup
    private createAttachmentInput(cell: Cell, cellValue: CellValue | undefined, record: FormRecord, section: Section, rowCell: Cell): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%;";
        
        const isReadOnly = this.isViewMode;
        
        // Parse existing value - should be a fileId (GUID) string
        // Use let so it can be updated when new file is attached
        let existingFileId: string | null = null;
        let existingFileLink: string | null = null;
        let existingFileName = "";
        
        // Check for fileId from value or _fileData (for newly uploaded files)
        if (cellValue?._fileData?.fileId) {
            // Newly uploaded file - use fileId from _fileData
            existingFileId = cellValue._fileData.fileId;
            existingFileName = cellValue._fileData.fileName || "Attached File";
            existingFileLink = this.getFileLinkFromMaster(cell.cellName, existingFileId);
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
        } else if (cellValue?.value) {
            const valueStr = String(cellValue.value).trim();
            if (valueStr.length > 20 && valueStr.includes("-")) {
                existingFileId = valueStr;
                existingFileLink = this.getFileLinkFromMaster(cell.cellName, existingFileId);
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
                                existingFileLink = this.getFileLinkFromMaster(cell.cellName, existingFileId);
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
        const hasExistingFile = existingFileId || cellValue?._fileData;
        if (hasExistingFile) {
            fileInput.disabled = true;
        }
        
        // Button/Display area
        // Border is red only if row is required, showRequiredBorders is true, AND no file is attached
        // Check both existingFileId and _fileData (for newly uploaded files)
        // Use row-level requirement, ignore column-level requirement
        const hasFile = existingFileId || cellValue?._fileData;
        const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
        const borderColor = (isRowRequired && this.showRequiredBorders && !hasFile) ? "#FF3B30" : "#E5E7EB";
        const displayArea = document.createElement("div");
        displayArea.style.cssText = `
            width: 100%;
            min-height: 44px;
            padding: 12px 16px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            background: ${isReadOnly ? "#F5F5F7" : "white"};
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            cursor: ${isReadOnly ? "not-allowed" : (existingFileId ? "default" : "pointer")};
            transition: all 0.2s ease;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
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
            color: ${existingFileName ? "#1F2937" : "#6B7280"};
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
        
        // View/Download button (if file exists - show when fileId exists, even if link not found)
        let viewButton: HTMLButtonElement | null = null;
        if (existingFileId) {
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
                    fileLink = this.getFileLinkFromMaster(cell.cellName, existingFileId);
                }
                if (fileLink) {
                    window.open(fileLink, "_blank");
                } else if (cellValue?._fileData?.base64) {
                    // Newly uploaded file: open actual file from base64 (like Type4)
                    try {
                        const base64 = cellValue._fileData.base64;
                        const mimeType = cellValue._fileData.fileType || "application/octet-stream";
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
                    this.showInfoModal("File link not available. File ID: " + existingFileId.substring(0, 8) + "...");
                }
            };
            buttonContainer.appendChild(viewButton);
        }
        
        // Remove button (if file exists and in edit mode)
        let removeButton: HTMLButtonElement | null = null;
        if (existingFileId && !isReadOnly) {
            removeButton = document.createElement("button");
            removeButton.innerHTML = this.binIconSvg;
            removeButton.title = "Remove attached document";
            removeButton.style.cssText = `
                width: 26px;
                height: 24px;
                border: 1px solid ${this.dangerButtonColor};
                background: white;
                color: ${this.dangerButtonColor};
                border-radius: 6px;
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
            removeButton.onclick = (e) => {
                e.stopPropagation();
                fileInput.value = "";
                fileInput.disabled = false;
                existingFileId = null; // Reset so displayArea.onclick allows adding again
                displayArea.style.cursor = "pointer";
                fileNameText.textContent = "Click to attach file";
                fileNameText.style.color = "#6B7280";
                if (viewButton) {
                    viewButton.remove();
                    viewButton = null;
                }
                if (removeButton) {
                    removeButton.remove();
                    removeButton = null;
                }
                if (cellValue) {
                    cellValue.value = null;
                    cellValue._fileData = undefined;
                } else {
                    const index = record.values.findIndex(
                        v => v.sectionId === section.sectionId && v.cellId === cell.cellId &&
                        (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                            c => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                        ).length === 1))
                    );
                    if (index >= 0) record.values.splice(index, 1);
                }
                const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                displayArea.style.borderColor = (isRowRequired && this.showRequiredBorders) ? "#FF3B30" : "#E5E7EB";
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
                    fileNameText.style.color = "#6B7280";
                    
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
                        if (cellValue) {
                            cellValue._fileData = fileData;
                        }
                        
                        // Update display
                        fileNameText.textContent = file.name;
                        fileNameText.style.color = "#1F2937";
                        
                        // Update border color - no longer required (has value)
                        // Always update to gray when file is attached, regardless of showRequiredBorders
                        displayArea.style.borderColor = "#E5E7EB";
                        
                        // Update existingFileId reference so other handlers know file exists
                        existingFileId = newFileId;
                        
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
                        
                        // Add View button for newly attached file (open data URL in new tab)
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
                        
                        // Add remove button for new file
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
                            existingFileId = null; // Reset so displayArea.onclick allows adding again
                            displayArea.style.cursor = "pointer";
                            fileNameText.textContent = "Click to attach file";
                            fileNameText.style.color = "#6B7280";
                            if (viewButton) {
                                viewButton.remove();
                                viewButton = null;
                            }
                            if (removeButton) {
                                removeButton.remove();
                                removeButton = null;
                            }
                            
                            if (cellValue) {
                                cellValue.value = null;
                                cellValue._fileData = undefined;
                            } else {
                                const index = record.values.findIndex(
                                    v => v.sectionId === section.sectionId && v.cellId === cell.cellId &&
                                    (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                                        c => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                                    ).length === 1))
                                );
                                if (index >= 0) {
                                    record.values.splice(index, 1);
                                }
                            }
                            
                            // Update border color - now required again (no value)
                            const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                            const borderColor = (isRowRequired && this.showRequiredBorders) ? "#FF3B30" : "#E5E7EB";
                            displayArea.style.borderColor = borderColor;
                            
                            record.isDirty = true;
                            this.updateOutput();
                        };
                        
                        // Update button container
                        buttonContainer.innerHTML = "";
                        buttonContainer.appendChild(viewButton);
                        buttonContainer.appendChild(removeButton);
                        displayArea.appendChild(buttonContainer);
                        
                        // Update value - store only the fileId
                        this.isUpdatingValues = true;
                        if (!cellValue) {
                            const newValue: CellValue = {
                                sectionId: section.sectionId,
                                sectionName: section.sectionName,
                                cellId: cell.cellId,
                                cellName: cell.cellName,
                                cellFieldType: cell.cellFieldType,
                                value: newFileId,
                                rowCellId: rowCell.cellId,
                                _fileData: fileData
                            };
                            record.values.push(newValue);
                            // Update cellValue reference so handlers can see the new value
                            // Note: This won't update the closure, but onmouseleave checks record directly
                        } else {
                            cellValue.value = newFileId;
                            cellValue._fileData = fileData; // Ensure _fileData is set
                            if (!cellValue.rowCellId) {
                                cellValue.rowCellId = rowCell.cellId;
                            }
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
                // Check both existingFileId and _fileData to prevent clicking when file exists
                const hasFile = existingFileId || cellValue?._fileData;
                if (!isReadOnly && !hasFile && !fileInput.disabled) {
                    fileInput.click();
                }
            };
            
            displayArea.onmouseleave = () => {
                if (!isReadOnly) {
                    const currentCellValue = record.values.find(
                        v => v.sectionId === section.sectionId && 
                             v.cellId === cell.cellId &&
                             (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                                 c => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                             ).length === 1))
                    );
                    const currentFileId = currentCellValue?.value && typeof currentCellValue.value === "string" && 
                                        String(currentCellValue.value).trim().length > 20 && 
                                        String(currentCellValue.value).includes("-") 
                                        ? String(currentCellValue.value).trim() : null;
                    const hasFile = currentFileId || currentCellValue?._fileData || existingFileId;
                    const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                    const borderColor = (isRowRequired && this.showRequiredBorders && !hasFile) ? "#FF3B30" : "#E5E7EB";
                    displayArea.style.borderColor = borderColor;
                }
            };
        }
        
        container.appendChild(fileInput);
        container.appendChild(displayArea);
        
        return container;
    }

    // Create master dropdown
    private createMasterDropdown(cell: Cell, cellValue: CellValue | undefined, record: FormRecord, section: Section, rowCell: Cell): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = "position: relative; width: 100%; z-index: 10001; isolation: isolate;";
        
        const masterData = this.masterItemsData;
        let items: string[] = [];
        
        if (masterData) {
            // Use options (master category name) when set, else fall back to cell name
            const masterCategory = (cell.options && String(cell.options).trim()) || cell.cellName;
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
        
        const searchInput = document.createElement("input");
        const isReadOnly = this.isViewMode;
        
        // Generate unique ID for this input to track focus
        if (!searchInput.id) {
            searchInput.id = `input-${section.sectionId}-${cell.cellId}-${Date.now()}`;
        }
        
        searchInput.type = "text";
        searchInput.value = cellValue?.value ? String(cellValue.value) : "";
        searchInput.readOnly = isReadOnly;
        searchInput.placeholder = cell.hintTexts || "Type to search...";
        
        // Check if field has a value for border color
        const hasValue = this.fieldHasValue(cell, cellValue);
        // Use row-level requirement, ignore column-level requirement
        const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
        const borderColor = (isRowRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
        
        searchInput.style.cssText = `
            width: 100%;
            padding: 12px 16px;
            padding-right: 40px;
            border: 1px solid ${borderColor};
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            color: #1F2937;
            box-sizing: border-box;
            transition: all 0.2s ease;
            background: ${isReadOnly ? "#F5F5F7" : "white"};
            ${isReadOnly ? "cursor: not-allowed; color: #6B7280;" : ""}
        `;
        
        const arrowIcon = document.createElement("div");
        arrowIcon.innerHTML = "▼";
        arrowIcon.style.cssText = `
            position: absolute;
            right: 12px;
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
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            max-height: 200px;
            overflow-y: auto;
            overflow-x: hidden;
            z-index: 10002;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
        `;
        
        let isDropdownOpen = false;
        let filteredItems = [...items];
        
        const renderDropdownItems = (itemsToShow: string[]) => {
            dropdownList.innerHTML = "";
            if (itemsToShow.length === 0) {
                const noResults = document.createElement("div");
                noResults.textContent = "No results found";
                noResults.style.cssText = `padding: 12px; color: #6B7280; text-align: center; font-size: ${this.fontSize}px; font-family: 'Inter', sans-serif;`;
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
                        font-size: ${this.fontSize}px;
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
                            searchInput.value = item;
                            let updatedCellValue = cellValue;
                            if (!cellValue) {
                                // Create new cell value for this section
                                const newValue: CellValue = {
                                    sectionId: section.sectionId,
                                    sectionName: section.sectionName,
                                    cellId: cell.cellId,
                                    cellName: cell.cellName,
                                    cellFieldType: cell.cellFieldType,
                                    value: item,
                                    rowCellId: rowCell.cellId
                                };
                                record.values.push(newValue);
                                updatedCellValue = newValue;
                            } else {
                                cellValue.value = item;
                                if (!cellValue.rowCellId) {
                                    cellValue.rowCellId = rowCell.cellId;
                                }
                                updatedCellValue = cellValue;
                            }
                            
                            // Update border color based on whether field has value
                            const hasValueNow = this.fieldHasValue(cell, updatedCellValue);
                            const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                            const borderColorNow = (isRowRequired && this.showRequiredBorders && !hasValueNow) ? "#FF3B30" : "#E5E7EB";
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
        
        renderDropdownItems(items);
        
        if (!isReadOnly) {
            searchInput.oninput = () => {
                // Mark that we're updating values internally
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
                
                // Update the value
                if (!cellValue) {
                    const newValue: CellValue = {
                        sectionId: section.sectionId,
                        sectionName: section.sectionName,
                        cellId: cell.cellId,
                        cellName: cell.cellName,
                        cellFieldType: cell.cellFieldType,
                        value: searchInput.value,
                        rowCellId: rowCell.cellId
                    };
                    record.values.push(newValue);
                } else {
                    cellValue.value = searchInput.value;
                    if (!cellValue.rowCellId) {
                        cellValue.rowCellId = rowCell.cellId;
                    }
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
                searchInput.style.outline = "none";
                if (searchInput.value === "") {
                    dropdownList.style.display = "block";
                    isDropdownOpen = true;
                    renderDropdownItems(items);
                }
            };
            
            searchInput.onblur = () => {
                setTimeout(() => {
                    // Get updated cellValue after blur
                    const updatedCellValue = record.values.find(
                        v => v.sectionId === section.sectionId && 
                             v.cellId === cell.cellId &&
                             (v.rowCellId === rowCell.cellId || (!v.rowCellId && this.formStructure!.cells.filter(
                                 c => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                             ).length === 1))
                    ) || cellValue;
                    
                    // Update border color based on whether field has value
                    const hasValue = this.fieldHasValue(cell, updatedCellValue);
                    const isRowRequired = rowCell.isRequired === true || rowCell.isRequired === 1;
                    const borderColor = (isRowRequired && this.showRequiredBorders && !hasValue) ? "#FF3B30" : "#E5E7EB";
                    searchInput.style.borderColor = borderColor;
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

    // Show info modal (replaces alert for non-critical messages)
    private showInfoModal(message: string): void {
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
        const modal = document.createElement("div");
        modal.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            max-width: 400px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        `;
        const messageDiv = document.createElement("div");
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            font-size: ${this.fontSize}px;
            color: #1F2937;
            margin-bottom: 24px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
        `;
        const okButton = document.createElement("button");
        okButton.textContent = "OK";
        okButton.style.cssText = `
            padding: 10px 20px;
            background: ${this.primaryButtonColor};
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-size: ${this.fontSize}px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
        `;
        okButton.onclick = () => document.body.removeChild(overlay);
        overlay.onclick = (e) => {
            if (e.target === overlay) document.body.removeChild(overlay);
        };
        modal.appendChild(messageDiv);
        modal.appendChild(okButton);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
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
            font-size: ${this.fontSize}px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        `;
        
        const errorDiv = document.createElement("div");
        errorDiv.style.cssText = `
            background: #FFF5F5;
            border: 2px solid #FF3B30;
            border-radius: 12px;
            padding: 20px;
            color: #FF3B30;
            max-width: 600px;
            text-align: center;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
        `;
        errorDiv.textContent = `Error: ${message}`;
        this.container.appendChild(errorDiv);
    }
}
