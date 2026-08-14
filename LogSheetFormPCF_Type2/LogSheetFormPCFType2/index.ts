import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { Cell, CellValue, FormRecord, FormStructure, MasterItemsData, RenderContext, Section } from "./components/types";
import {
    cellHasValue,
    countsTowardRequiredRowValidation,
    generateGuid,
    getDefaultValue,
} from "./components/utils";
import { renderForm, showError } from "./components/renderer";

export class ALMLogSheetFormPCFType2V42 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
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
    private requiredControlHeight = 0;
    private deferredHeightTimers: number[] = [];

    // ─── Computed properties ─────────────────────────────────────────────────

    private get isViewMode(): boolean {
        const mode = this.context.parameters.displayMode?.raw?.trim()?.toLowerCase();
        return mode === "view" || mode === "readonly";
    }

    private get showRequiredBorders(): boolean {
        return this.context.parameters.showRequiredBorders?.raw || false;
    }

    private get isOnline(): boolean {
        return this.context.parameters.isOnline?.raw || false;
    }

    private get fontSize(): number {
        const raw = this.context.parameters.fontSize?.raw?.trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return isNaN(n) || n < 6 || n > 72 ? 10 : n;
    }

    private get masterItemsData(): MasterItemsData | null {
        const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";
        if (!masterItemsJson) return null;
        try {
            return JSON.parse(masterItemsJson);
        } catch (error) {
            console.error("Error parsing MasterItems JSON:", error);
            return null;
        }
    }

    // ─── Lifecycle ────────────────────────────────────────────────────────────

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        void state;
        try {
            this.context.mode.trackContainerResize?.(true);
        } catch {
            // no-op: not all hosts support resize tracking consistently
        }
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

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

        const currentShowRequiredBorders = this.showRequiredBorders;
        const showRequiredBordersChanged =
            this.lastShowRequiredBorders !== null &&
            this.lastShowRequiredBorders !== currentShowRequiredBorders;

        if (structureChanged || !this.isInitialized) {
            this.loadTemplateStructure();
        }

        if (valuesChanged && !this.isUpdatingValues && valuesJson) {
            this.loadValuesFromJson(valuesJson);
        }

        if (structureChanged || !this.isInitialized || showRequiredBordersChanged) {
            this.renderForm();
        } else if (valuesChanged && !this.isUpdatingValues) {
            this.renderForm();
            this.restoreFocus();
        }

        this.isUpdatingValues = false;
        this.lastValuesJson = valuesJson;
        this.lastShowRequiredBorders = currentShowRequiredBorders;
    }

    public getOutputs(): IOutputs {
        const outputRecords = this.records.map((record) => ({
            entryid: record.entryId,
            templatename: record.templateName,
            submittedat: record.submittedAt,
            submittedby: record.submittedBy,
            values: record.values.map((v) => {
                let outputValue = v.value;
                if (
                    (v.cellFieldType.toLowerCase() === "attachment" ||
                        v.cellFieldType.toLowerCase() === "file") &&
                    v._fileData
                ) {
                    outputValue = JSON.stringify(v._fileData);
                }
                const valueObj: Record<string, unknown> = {
                    sectionid: v.sectionId,
                    sectionname: v.sectionName,
                    cellid: v.cellId,
                    cellname: v.cellName,
                    cellfieldtype: v.cellFieldType,
                    value: outputValue,
                };
                if (v.rowCellId) valueObj.rowcellid = v.rowCellId;
                if (v.rowCellName) valueObj.rowcellname = v.rowCellName;
                return valueObj;
            }),
        }));

        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();

        const output = {
            templateid: this.formStructure?.templateId || "",
            templatename: this.formStructure?.templateName || "",
            records: outputRecords,
            recordcount: this.records.length,
            isdirty: this.records.some((r) => r.isDirty),
        };

        const outputs: IOutputs & { requiredControlHeight?: number } = {
            outputData: JSON.stringify(output),
            recordCount: this.records.length,
            isDirty: this.records.some((r) => r.isDirty),
            allRequiredFieldsFilled: allRequiredFieldsFilled,
        };
        outputs.requiredControlHeight = this.requiredControlHeight;
        return outputs as IOutputs;
    }

    public destroy(): void {
        if (this.updateTimer) clearTimeout(this.updateTimer);
        this.deferredHeightTimers.forEach((t) => clearTimeout(t));
        this.deferredHeightTimers = [];
    }

    // ─── Data parsing ─────────────────────────────────────────────────────────

    private loadTemplateStructure(): void {
        try {
            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const cellsJson = this.context.parameters.cellsJson?.raw?.trim() || "";
            const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";

            if (!templatesJson || !sectionsJson || !cellsJson) {
                showError(this.container, "Please provide Templates, Sections, and Cells JSON inputs.", this.fontSize);
                return;
            }

            let template: ComponentFramework.WebApi.Entity;
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                template = {
                    lstemplateid: templateObj.lstemplateid || templateObj.templateid || "json-template-001",
                    lstemplatename: templateObj.lstemplatename || templateObj.templatename || "Template",
                    revisionnumber: templateObj.revisionnumber || "1.0",
                    instructions: templateObj.instructions || templateObj.description || "",
                    headercontent: templateObj.headercontent || "",
                    footercontent: templateObj.footercontent || "",
                    templatetype: templateObj.templatetype || "Type2",
                };
            } catch (parseError) {
                console.error("Invalid templates JSON:", parseError);
                showError(
                    this.container,
                    `Invalid templates JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            let sections: ComponentFramework.WebApi.Entity[] = [];
            try {
                const sectionsData = JSON.parse(sectionsJson);
                sections = Array.isArray(sectionsData) ? sectionsData : [sectionsData];
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
                showError(
                    this.container,
                    `Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            let cells: Cell[] = [];
            try {
                const cellsData = JSON.parse(cellsJson);
                const cellsArray = Array.isArray(cellsData) ? cellsData : [cellsData];
                cells = cellsArray.map(
                    (cell: {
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
                        if (cellType === "row" && !cellFieldType) {
                            throw new Error(
                                `Cell ${cell.cellid} with celltype="row" must have a non-null cellfieldtype.`
                            );
                        }
                        if (!cellFieldType && cellType === "column") cellFieldType = "text";
                        return {
                            cellId: String(cell.cellid || ""),
                            cellType: cellType,
                            cellName: String(cell.cellname || ""),
                            sectionId: String(cell.sectionid || ""),
                            sortOrder: Number(cell.sortorder || 0),
                            cellFieldType: cellFieldType,
                            options: cell.options || null,
                            hintTexts: cell.hinttexts || null,
                            unit: cell.unit || null,
                            minValue: cell.minvalue || null,
                            maxValue: cell.maxvalue || null,
                            isRequired:
                                cell.isrequired === true ||
                                cell.isrequired === 1 ||
                                String(cell.isrequired) === "1",
                        };
                    }
                );
            } catch (parseError) {
                console.error("Invalid cells JSON:", parseError);
                showError(
                    this.container,
                    `Invalid cells JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastCellsJson = cellsJson;
            this.lastMasterItemsJson = masterItemsJson;

            this.formStructure = {
                templateId: String(template.lstemplateid || ""),
                templateName: String(template.lstemplatename || ""),
                description: template.instructions ? String(template.instructions) : undefined,
                sections: sections
                    .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                    .map((section) => ({
                        sectionId: String(section.sectionid || ""),
                        sectionName: String(section.sectionname || ""),
                        templateId: String(section.templateid || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        sortOrder: Number(section.sortorder || 0),
                    })),
                cells: cells,
            };

            if (this.records.length === 0) this.initializeEmptyRecord();
            this.isInitialized = true;
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            showError(this.container, `Error loading template: ${errorMessage}`, this.fontSize);
        }
    }

    private loadValuesFromJson(valuesJson: string): void {
        try {
            const valuesData = JSON.parse(valuesJson);
            const recordsArray = Array.isArray(valuesData) ? valuesData : [valuesData];
            this.records = recordsArray.map(
                (record: {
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
                                rowCellId: v.rowcellid || v.rowCellId || undefined,
                                rowCellName: v.rowcellname || v.rowCellName || undefined,
                            };
                            if (
                                cellValue.cellFieldType.toLowerCase() === "attachment" ||
                                cellValue.cellFieldType.toLowerCase() === "file"
                            ) {
                                if (v.value && typeof v.value === "string") {
                                    try {
                                        if (v.value.startsWith("{")) {
                                            const fileData = JSON.parse(v.value);
                                            if (fileData.fileId) {
                                                cellValue.value = fileData.fileId;
                                                if (fileData.base64) cellValue._fileData = fileData;
                                            } else {
                                                const newFileId = generateGuid();
                                                cellValue.value = newFileId;
                                                if (fileData.base64) {
                                                    cellValue._fileData = {
                                                        fileId: newFileId,
                                                        fileName: fileData.fileName || "file",
                                                        fileSize: fileData.fileSize || 0,
                                                        fileType: fileData.fileType || "application/octet-stream",
                                                        base64: fileData.base64,
                                                    };
                                                }
                                            }
                                        } else {
                                            cellValue.value = v.value;
                                        }
                                    } catch {
                                        cellValue.value = v.value;
                                    }
                                } else {
                                    cellValue.value = v.value;
                                }
                            }
                            return cellValue;
                        }),
                        isDirty: false,
                    };
                    return formRecord;
                }
            );
            if (this.records.length > 0) {
                this.currentRecordIndex = 0;
                if (this.records.length > 1) this.records = [this.records[0]];
            }
        } catch (parseError) {
            console.error("Error parsing values JSON:", parseError);
            showError(
                this.container,
                `Invalid values JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                this.fontSize
            );
        }
    }

    // ─── Business logic ───────────────────────────────────────────────────────

    private initializeEmptyRecord(): void {
        if (!this.formStructure) return;
        const values: CellValue[] = [];
        const columnCells = this.getColumnCells();
        const rowCells = this.getRowCells();
        rowCells.forEach((rowCell) => {
            columnCells.forEach((columnCell) => {
                const cellForValue = this.getCellForRowColumn(rowCell.cellId, columnCell.cellId);
                if (cellForValue) {
                    const section = this.formStructure!.sections.find(
                        (s) => s.sectionId === rowCell.sectionId
                    );
                    values.push({
                        sectionId: rowCell.sectionId,
                        sectionName: section?.sectionName || rowCell.cellName,
                        cellId: cellForValue.cellId,
                        cellName: cellForValue.cellName,
                        cellFieldType: cellForValue.cellFieldType,
                        value: getDefaultValue(cellForValue.cellFieldType),
                        rowCellId: rowCell.cellId,
                        rowCellName: rowCell.cellName,
                    });
                }
            });
        });
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: values,
            isDirty: false,
        };
        this.records = [newRecord];
        this.currentRecordIndex = 0;
    }

    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || this.records.length === 0) return false;
        const requiredRowCells = this.formStructure.cells.filter(
            (cell) =>
                (cell.isRequired === true || cell.isRequired === 1) &&
                cell.cellType.toLowerCase() === "row"
        );
        if (requiredRowCells.length === 0) return true;

        for (const record of this.records) {
            for (const requiredRowCell of requiredRowCells) {
                const columnCellsForSection = this.getColumnCellsForSection(requiredRowCell.sectionId);
                if (columnCellsForSection.length === 0) continue;
                for (const columnCell of columnCellsForSection) {
                    if (!countsTowardRequiredRowValidation(columnCell, requiredRowCell)) {
                        continue;
                    }
                    const rowsInSection = this.getRowCells().filter(
                        (r) => r.sectionId === requiredRowCell.sectionId
                    );
                    const matchingValue = record.values.find((value) => {
                        const cellMatches =
                            value.cellId === columnCell.cellId &&
                            value.sectionId === columnCell.sectionId;
                        if (!cellMatches) return false;
                        if (value.rowCellId) return value.rowCellId === requiredRowCell.cellId;
                        if (
                            rowsInSection.length === 1 &&
                            rowsInSection[0].cellId === requiredRowCell.cellId
                        )
                            return true;
                        return false;
                    });
                    if (!matchingValue) return false;
                    if (!cellHasValue(columnCell, matchingValue)) return false;
                }
            }
        }
        return true;
    }

    private getColumnCells(): Cell[] {
        if (!this.formStructure) return [];
        const cellMap = new Map<string, Cell>();
        this.formStructure.cells
            .filter((c) => c.cellType.toLowerCase() === "column")
            .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
        return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    }

    private getColumnCellsForSection(sectionId: string): Cell[] {
        if (!this.formStructure) return [];
        const cellMap = new Map<string, Cell>();
        this.formStructure.cells
            .filter((c) => c.cellType.toLowerCase() === "column" && c.sectionId === sectionId)
            .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
        return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    }

    private getRowCells(): Cell[] {
        if (!this.formStructure) return [];
        const cellMap = new Map<string, Cell>();
        this.formStructure.cells
            .filter((c) => c.cellType.toLowerCase() === "row")
            .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
        return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    }

    private getCellForRowColumn(rowCellId: string, columnCellId: string): Cell | null {
        if (!this.formStructure) return null;
        const rowCell = this.formStructure.cells.find(
            (c) => c.cellId === rowCellId && c.cellType.toLowerCase() === "row"
        );
        if (!rowCell) return null;
        let columnCell = this.formStructure.cells.find(
            (c) =>
                c.sectionId === rowCell.sectionId &&
                c.cellId === columnCellId &&
                c.cellType.toLowerCase() === "column"
        );
        if (!columnCell) {
            columnCell = this.formStructure.cells.find(
                (c) => c.cellId === columnCellId && c.cellType.toLowerCase() === "column"
            );
        }
        return columnCell || null;
    }

    // ─── Rendering ────────────────────────────────────────────────────────────

    private buildRenderContext(): RenderContext {
        return {
            fontSize: this.fontSize,
            isViewMode: this.isViewMode,
            showRequiredBorders: this.showRequiredBorders,
            isOnline: this.isOnline,
            records: this.records,
            currentRecordIndex: this.currentRecordIndex,
            masterItemsData: this.masterItemsData,
            formStructure: this.formStructure,
            renderForm: () => this.renderForm(),
            updateOutput: () => this.updateOutput(),
            setIsUpdatingValues: (value: boolean) => { this.isUpdatingValues = value; },
            setCurrentRecordIndex: (index: number) => { this.currentRecordIndex = index; },
        };
    }

    private renderForm(): void {
        if (!this.formStructure) return;

        const activeElement = document.activeElement;
        if (activeElement && activeElement.id) {
            this.focusedElementId = activeElement.id;
        } else if (activeElement instanceof HTMLElement) {
            const tempId = `input-${Date.now()}-${Math.random()}`;
            activeElement.id = tempId;
            this.focusedElementId = tempId;
        }

        const ctx = this.buildRenderContext();
        renderForm(this.container, ctx);
        const heightChangedNow = this.updateRequiredControlHeight();
        this.scheduleDeferredHeightChecks();
        if (heightChangedNow) this.updateOutput();
        this.restoreFocus();
    }

    private restoreFocus(): void {
        if (this.focusedElementId) {
            setTimeout(() => {
                const element = document.getElementById(this.focusedElementId!);
                if (
                    element &&
                    (element instanceof HTMLInputElement ||
                        element instanceof HTMLTextAreaElement ||
                        element instanceof HTMLSelectElement)
                ) {
                    element.focus();
                    if (
                        element instanceof HTMLInputElement ||
                        element instanceof HTMLTextAreaElement
                    ) {
                        const length = element.value.length;
                        element.setSelectionRange(length, length);
                    }
                }
                this.focusedElementId = null;
            }, 0);
        }
    }

    private updateOutput(): void {
        if (this.updateTimer) clearTimeout(this.updateTimer);
        this.updateTimer = window.setTimeout(() => {
            void this.container.offsetHeight;
            this.updateRequiredControlHeight();
            this.notifyOutputChanged();
            this.updateTimer = null;
        }, 300);
    }

    private measureNaturalBlockHeight(element: HTMLElement): number {
        const prevHeight = element.style.height;
        const prevMinHeight = element.style.minHeight;
        const prevFlex = element.style.flex;
        element.style.height = "auto";
        element.style.minHeight = "0";
        element.style.flex = "0 0 auto";
        void element.offsetHeight;
        const measured = Math.ceil(element.offsetHeight);
        element.style.height = prevHeight;
        element.style.minHeight = prevMinHeight;
        element.style.flex = prevFlex;
        return measured;
    }

    private updateRequiredControlHeight(): boolean {
        const mainRoot = this.container.firstElementChild as HTMLElement | null;
        const measuredHeight = mainRoot
            ? this.measureNaturalBlockHeight(mainRoot)
            : this.measureNaturalBlockHeight(this.container);

        const nextHeight = Math.max(0, measuredHeight);
        if (nextHeight !== this.requiredControlHeight) {
            this.requiredControlHeight = nextHeight;
            return true;
        }
        return false;
    }

    private scheduleDeferredHeightChecks(): void {
        this.deferredHeightTimers.forEach((t) => clearTimeout(t));
        this.deferredHeightTimers = [];

        const schedule = (delayMs: number): void => {
            const timer = window.setTimeout(() => {
                const changed = this.updateRequiredControlHeight();
                if (changed) this.updateOutput();
            }, delayMs);
            this.deferredHeightTimers.push(timer);
        };

        // Re-check after layout settles (fonts, browser reflow, host sizing).
        schedule(0);
        schedule(80);
        schedule(200);
        schedule(400);
    }
}
