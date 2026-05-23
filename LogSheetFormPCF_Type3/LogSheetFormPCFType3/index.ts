import { IInputs, IOutputs } from "./generated/ManifestTypes";
import {
    FieldValue,
    FormRecord,
    FormStructure,
    MasterItemsData,
    OutputData,
    RenderContext,
    Section,
} from "./components/types";
import { fieldValueHasValue, generateGuid, loadInterFont } from "./components/utils";
import { renderForm as rendererRenderForm, showError as rendererShowError } from "./components/renderer";

export class ALMLogSheetFormPCFType3V4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;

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
    private requiredControlHeight = 0;
    private deferredHeightTimers: number[] = [];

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

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        _state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        loadInterFont();
        try {
            this.context.mode.trackContainerResize?.(true);
        } catch {
            // no-op
        }
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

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
        const showRequiredBordersChanged =
            this.lastShowRequiredBorders !== null &&
            this.lastShowRequiredBorders !== currentShowRequiredBorders;

        if (structureChanged || !this.isInitialized) {
            this.loadTemplateStructure();
        }

        if (valuesChanged && !this.isUpdatingValues && valuesJson && valuesJson !== "") {
            this.loadValuesFromJson(valuesJson);
        }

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
        const outputRecords = this.records.map((record) => ({
            entryId: record.entryId,
            templateName: record.templateName,
            submittedAt: record.submittedAt,
            submittedBy: record.submittedBy,
            values: record.values.map((v) => {
                let outputValue = v.value;
                if (
                    (v.fieldType.toLowerCase() === "attachment" || v.fieldType.toLowerCase() === "file") &&
                    v._fileData
                ) {
                    outputValue = JSON.stringify(v._fileData);
                }
                return {
                    sectionId: v.sectionId,
                    sectionName: v.sectionName,
                    fieldId: v.fieldId,
                    fieldLabel: v.fieldLabel,
                    fieldType: v.fieldType,
                    columnId: v.columnId,
                    value: outputValue,
                };
            }),
            columns: record.columns,
            sectionColumns: record.sectionColumns,
            isDirty: record.isDirty,
        }));

        const output: OutputData = {
            templateId: this.formStructure?.templateId || "",
            templateName: this.formStructure?.templateName || "",
            records: outputRecords,
            recordCount: this.records.length,
            isDirty: this.records.some((r) => r.isDirty),
        };

        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();
        const outputs: IOutputs & { requiredControlHeight?: number } = {
            outputData: JSON.stringify(output),
            recordCount: this.records.length,
            isDirty: this.records.some((r) => r.isDirty),
            allRequiredFieldsFilled,
        };
        outputs.requiredControlHeight = this.requiredControlHeight;
        return outputs as IOutputs;
    }

    public destroy(): void {
        if (this.updateTimer) clearTimeout(this.updateTimer);
        this.deferredHeightTimers.forEach((t) => clearTimeout(t));
        this.deferredHeightTimers = [];
    }

    // ─── Data Loading ──────────────────────────────────────────────────────────

    private loadTemplateStructure(): void {
        try {
            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldMapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
            const masterItemsJson = this.context.parameters.masterItems?.raw?.trim() || "";

            if (!templatesJson || !sectionsJson || !fieldMapsJson) {
                rendererShowError(
                    this.container,
                    "Please provide Templates, Sections, and FieldMaps JSON inputs.",
                    this.fontSize
                );
                return;
            }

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
                rendererShowError(
                    this.container,
                    `Invalid templates JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            let sections: Section[] = [];
            try {
                const sectionsData = JSON.parse(sectionsJson);
                const sectionsArray = Array.isArray(sectionsData) ? sectionsData : [sectionsData];
                sections = sectionsArray
                    .map((section: {
                        sectionid: string; sectionname: string; templateid: string;
                        parentsectionid: string | null; sortorder: number;
                    }) => ({
                        sectionId: String(section.sectionid || ""),
                        sectionName: String(section.sectionname || ""),
                        templateId: String(section.templateid || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        sortOrder: Number(section.sortorder || 0),
                    }))
                    .sort((a: Section, b: Section) => a.sortOrder - b.sortOrder);
            } catch (parseError) {
                rendererShowError(
                    this.container,
                    `Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            let fieldMaps: FormStructure["fieldMaps"] = [];
            let fields: FormStructure["fields"] = [];
            try {
                const fieldMapsData = JSON.parse(fieldMapsJson);
                const fieldMapsArray = Array.isArray(fieldMapsData) ? fieldMapsData : [fieldMapsData];

                fieldMaps = fieldMapsArray.map((fm: {
                    sectionfieldmapid: string; sectionid: string; fieldid: string; sortorder: number;
                }) => ({
                    sectionFieldMapId: String(fm.sectionfieldmapid || ""),
                    sectionId: String(fm.sectionid || ""),
                    fieldId: String(fm.fieldid || ""),
                    sortOrder: Number(fm.sortorder || 0),
                }));

                const fieldMap = new Map<string, FormStructure["fields"][0]>();
                fieldMapsArray.forEach((fm: {
                    fieldid: string; fieldlabel?: string; fieldtype?: string;
                    options?: string | null; placeholders?: string | null; unit?: string | null;
                    minvalue?: string | null; maxvalue?: string | null;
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
                            isRequired:
                                fm.isrequired === true ||
                                fm.isrequired === 1 ||
                                String(fm.isrequired) === "1",
                        });
                    }
                });
                fields = Array.from(fieldMap.values());
            } catch (parseError) {
                rendererShowError(
                    this.container,
                    `Invalid fieldMaps JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                    this.fontSize
                );
                return;
            }

            if (masterItemsJson) {
                try {
                    this.masterItemsData = JSON.parse(masterItemsJson);
                } catch (parseError) {
                    console.error("Invalid masterItems JSON:", parseError);
                }
            }

            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldMapsJson = fieldMapsJson;

            this.formStructure = {
                templateId: String(template.templateid || ""),
                templateName: String(template.templatename || ""),
                description: template.description ? String(template.description) : undefined,
                sections,
                fields,
                fieldMaps,
            };

            if (this.records.length === 0) {
                this.initializeEmptyRecord();
            }

            this.isInitialized = true;
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            rendererShowError(this.container, `Error loading template: ${errorMessage}`, this.fontSize);
        }
    }

    private loadValuesFromJson(valuesJson: string): void {
        try {
            const valuesData = JSON.parse(valuesJson);
            const recordsArray = Array.isArray(valuesData) ? valuesData : [valuesData];

            this.records = recordsArray.map((record: {
                entryid?: string | null; templatename: string; submittedat?: string;
                submittedby?: string; values: any[]; columns?: string[];
            }) => {
                const mappedValues = record.values.map((v: any) => {
                    const fieldValue: FieldValue = {
                        sectionId: String(v.sectionid || ""),
                        sectionName: String(v.sectionname || ""),
                        fieldId: String(v.fieldid || ""),
                        fieldLabel: String(v.fieldlabel || ""),
                        fieldType: String(v.fieldtype || "text"),
                        columnId: String(v.columnid || ""),
                        value: v.value,
                    };

                    if (
                        fieldValue.fieldType.toLowerCase() === "attachment" ||
                        fieldValue.fieldType.toLowerCase() === "file"
                    ) {
                        if (v.value && typeof v.value === "string") {
                            try {
                                if (v.value.startsWith("{")) {
                                    const fileData = JSON.parse(v.value);
                                    if (fileData.fileId) {
                                        fieldValue.value = fileData.fileId;
                                        if (fileData.base64) fieldValue._fileData = fileData;
                                    } else {
                                        const newFileId = generateGuid();
                                        fieldValue.value = newFileId;
                                        if (fileData.base64) {
                                            fieldValue._fileData = {
                                                fileId: newFileId,
                                                fileName: fileData.fileName || "file",
                                                fileSize: fileData.fileSize || 0,
                                                fileType: fileData.fileType || "application/octet-stream",
                                                base64: fileData.base64,
                                            };
                                        }
                                    }
                                } else {
                                    fieldValue.value = v.value;
                                }
                            } catch {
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
                    columns: record.columns || [],
                    sectionColumns:
                        (record as any).sectioncolumns ||
                        this.extractSectionColumns(mappedValues, record.columns || []),
                    isDirty: false,
                };
                return formRecord;
            });

            if (this.records.length > 0) this.currentRecordIndex = 0;
        } catch (parseError) {
            console.error("Error parsing values JSON:", parseError);
            rendererShowError(
                this.container,
                `Invalid values JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                this.fontSize
            );
        }
    }

    private initializeEmptyRecord(): void {
        if (!this.formStructure) return;
        this.records = [{
            entryId: null,
            templateName: this.formStructure.templateName,
            submittedAt: new Date().toISOString(),
            values: [],
            columns: [],
            sectionColumns: {},
            isDirty: false,
        }];
        this.currentRecordIndex = 0;
    }

    private extractSectionColumns(values: FieldValue[], legacyColumns: string[]): Record<string, string[]> {
        const sectionColumns: Record<string, string[]> = {};
        if (legacyColumns && legacyColumns.length > 0) {
            const sectionsWithValues = new Set<string>();
            values.forEach((v) => sectionsWithValues.add(v.sectionId));
            sectionsWithValues.forEach((sectionId) => {
                sectionColumns[sectionId] = [...legacyColumns];
            });
        } else {
            values.forEach((v) => {
                if (!sectionColumns[v.sectionId]) sectionColumns[v.sectionId] = [];
                if (v.columnId && !sectionColumns[v.sectionId].includes(v.columnId)) {
                    sectionColumns[v.sectionId].push(v.columnId);
                }
            });
        }
        return sectionColumns;
    }

    // ─── Business Logic ────────────────────────────────────────────────────────

    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || this.records.length === 0) return false;
        const { fields, fieldMaps } = this.formStructure;
        const requiredFieldIds = new Set<string>();
        fields.forEach((f) => { if (f.isRequired) requiredFieldIds.add(f.fieldId); });
        if (requiredFieldIds.size === 0) return true;

        for (const record of this.records) {
            for (const fm of fieldMaps) {
                if (!requiredFieldIds.has(fm.fieldId)) continue;
                const field = fields.find((f) => f.fieldId === fm.fieldId);
                if (!field) continue;
                const columns = this.getColumnsForSection(record, fm.sectionId);
                for (const columnId of columns) {
                    const fv = record.values.find(
                        (v) =>
                            v.sectionId === fm.sectionId &&
                            v.fieldId === fm.fieldId &&
                            v.columnId === columnId
                    );
                    if (!fv || !fieldValueHasValue(field, fv, this.masterItemsData)) return false;
                }
            }
        }
        return true;
    }

    private getColumnsForSection(record: FormRecord, sectionId: string): string[] {
        if (this.formStructure && record.sectionColumns) {
            const section = this.formStructure.sections.find((s) => s.sectionId === sectionId);
            if (section && !section.parentSectionId) {
                const subSections = this.formStructure.sections.filter(
                    (s) => s.parentSectionId === sectionId
                );
                if (subSections.length > 0) {
                    const allColumns = new Set<string>();
                    const sc = record.sectionColumns;
                    subSections.forEach((subSection) => {
                        if (sc[subSection.sectionId])
                            sc[subSection.sectionId].forEach((col) => allColumns.add(col));
                    });
                    if (sc[sectionId]) sc[sectionId].forEach((col) => allColumns.add(col));
                    if (allColumns.size > 0) return Array.from(allColumns);
                }
            }
        }
        if (record.sectionColumns && record.sectionColumns[sectionId]) {
            return record.sectionColumns[sectionId];
        }
        return record.columns || [];
    }

    // ─── Rendering Orchestration ───────────────────────────────────────────────

    private renderForm(): void {
        if (!this.formStructure) return;

        const activeElement = document.activeElement;
        if (activeElement && activeElement.id) {
            this.focusedElementId = activeElement.id;
        } else if (activeElement && activeElement instanceof HTMLElement) {
            const tempId = `input-${Date.now()}-${Math.random()}`;
            activeElement.id = tempId;
            this.focusedElementId = tempId;
        }

        const ctx: RenderContext = {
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

        rendererRenderForm(this.container, ctx);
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
                    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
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

        schedule(0);
        schedule(80);
        schedule(200);
        schedule(400);
    }
}
