import { IInputs, IOutputs } from "./generated/ManifestTypes";
import {
    Field,
    FieldMap,
    FieldValue,
    FormRecord,
    FormStructure,
    MasterItemsData,
    OutputData,
    RenderContext,
    Section,
} from "./components/types";
import { fieldHasValue, generateGuid } from "./components/utils";
import { renderForm, setupResizeHandlers, showError, showLoading } from "./components/renderer";

export class ALMLogSheetFormPCFType1V4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged: () => void;
    private container: HTMLDivElement;

    // State
    private formStructure: FormStructure | null = null;
    private records: FormRecord[] = [];
    private currentRecordIndex = 0;
    private isInitialized = false;
    private updateTimer: number | null = null;
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastFieldmapsJson = "";
    private lastShowRequiredBorders: boolean | null = null;
    private resizeHandler: (() => void) | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private requiredControlHeight = 0;
    private deferredHeightTimers: number[] = [];

    // ─── Computed properties ─────────────────────────────────────────────────

    private get sectionBackgroundColor(): string {
        const raw = this.context.parameters.sectionBackgroundColor?.raw?.trim() || "";
        if (!raw) return "#F5F5F7";
        const test = document.createElement("span");
        test.style.color = "";
        test.style.color = raw;
        return test.style.color ? raw : "#F5F5F7";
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

    constructor() {
        // empty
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
        void state;
        try {
            this.context.mode.trackContainerResize?.(true);
        } catch {
            // no-op
        }

        this.container.style.cssText = `
            height: 100%; width: 100%; overflow: hidden;
            display: flex; flex-direction: column;
        `;

        this.updateOutput();
        this.loadTemplateStructure();
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const currentShowRequiredBorders = this.showRequiredBorders;
        const showRequiredBordersChanged =
            this.lastShowRequiredBorders !== null &&
            this.lastShowRequiredBorders !== currentShowRequiredBorders;

        const formDataChanged = this.hasFormDataChanged();
        if (!this.isInitialized || formDataChanged) {
            this.loadTemplateStructure();
        } else if (showRequiredBordersChanged) {
            this.renderForm();
        }

        this.lastShowRequiredBorders = currentShowRequiredBorders;
    }

    public getOutputs(): IOutputs {
        const templateId = this.formStructure?.templateId || "";

        const serializedRecords = this.records.map((record) => {
            const serializedValues = record.values.map((fieldValue) => {
                if (
                    fieldValue.fieldType.toLowerCase() === "attachment" ||
                    fieldValue.fieldType.toLowerCase() === "file"
                ) {
                    if (fieldValue._fileData) {
                        return {
                            sectionName: fieldValue.sectionName,
                            sectionSortOrder: fieldValue.sectionSortOrder,
                            parentSectionName: fieldValue.parentSectionName,
                            fieldLabel: fieldValue.fieldLabel,
                            fieldType: fieldValue.fieldType,
                            fieldSortOrder: fieldValue.fieldSortOrder,
                            value: JSON.stringify(fieldValue._fileData),
                        };
                    } else if (fieldValue.value) {
                        return {
                            sectionName: fieldValue.sectionName,
                            sectionSortOrder: fieldValue.sectionSortOrder,
                            parentSectionName: fieldValue.parentSectionName,
                            fieldLabel: fieldValue.fieldLabel,
                            fieldType: fieldValue.fieldType,
                            fieldSortOrder: fieldValue.fieldSortOrder,
                            value: fieldValue.value,
                        };
                    }
                }
                return {
                    sectionName: fieldValue.sectionName,
                    sectionSortOrder: fieldValue.sectionSortOrder,
                    parentSectionName: fieldValue.parentSectionName,
                    fieldLabel: fieldValue.fieldLabel,
                    fieldType: fieldValue.fieldType,
                    fieldSortOrder: fieldValue.fieldSortOrder,
                    value: fieldValue.value,
                };
            });

            return {
                entryId: record.entryId,
                templateName: record.templateName,
                submittedAt: record.submittedAt,
                submittedBy: record.submittedBy,
                remarks: record.remarks,
                values: serializedValues,
                isDirty: record.isDirty,
            };
        });

        const output: OutputData = {
            templateId: templateId,
            templateName: this.formStructure?.templateName || "",
            records: serializedRecords as FormRecord[],
            recordCount: this.records.length,
            isDirty: this.records.some((r) => r.isDirty),
        };

        const allRequiredFieldsFilled = this.checkAllRequiredFieldsFilled();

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
        if (this.resizeObserver) this.resizeObserver.disconnect();
        if (this.resizeHandler) window.removeEventListener("resize", this.resizeHandler);
    }

    // ─── Data parsing ─────────────────────────────────────────────────────────

    private hasFormDataChanged(): boolean {
        const currentTemplatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
        const currentSectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const currentFieldmapsJson = this.context.parameters.fieldmapsJson?.raw?.trim() || "";
        return (
            currentTemplatesJson !== this.lastTemplatesJson ||
            currentSectionsJson !== this.lastSectionsJson ||
            currentFieldmapsJson !== this.lastFieldmapsJson
        );
    }

    private loadTemplateStructure(): void {
        try {
            showLoading(this.container, this.fontSize);

            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldmapsJson = this.context.parameters.fieldmapsJson?.raw?.trim() || "";

            if (!templatesJson && !sectionsJson && !fieldmapsJson) {
                showError(
                    this.container,
                    "No JSON inputs provided. Please provide Templates, Sections, and FieldMaps JSON.",
                    this.fontSize
                );
                return;
            }

            let template: ComponentFramework.WebApi.Entity;
            let sections: ComponentFramework.WebApi.Entity[] = [];
            let fieldmaps: FieldMap[] = [];

            if (templatesJson) {
                try {
                    const templatesData = JSON.parse(templatesJson);
                    const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                    template = {
                        lstemplateid: templateObj.lstemplateid || templateObj.templateid || "json-template-001",
                        lstemplatename: templateObj.lstemplatename || templateObj.templatename || "",
                        revisionnumber: templateObj.revisionnumber || undefined,
                        instructions: templateObj.instructions || undefined,
                        headercontent: templateObj.headercontent || undefined,
                        footercontent: templateObj.footercontent || undefined,
                        templatetype: templateObj.templatetype || undefined,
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
            } else {
                showError(this.container, "Templates JSON is required.", this.fontSize);
                return;
            }

            if (sectionsJson) {
                try {
                    const sectionsData = JSON.parse(sectionsJson);
                    sections = (Array.isArray(sectionsData) ? sectionsData : [sectionsData]).map(
                        (s: {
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
                            sortorder: s.sortorder || 0,
                        })
                    );
                } catch (parseError) {
                    console.error("Invalid sections JSON:", parseError);
                    showError(
                        this.container,
                        `Invalid sections JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                        this.fontSize
                    );
                    return;
                }
            }

            if (fieldmapsJson) {
                try {
                    const fieldmapsData = JSON.parse(fieldmapsJson);
                    const fieldmapsArray = Array.isArray(fieldmapsData) ? fieldmapsData : [fieldmapsData];
                    fieldmaps = fieldmapsArray.map(
                        (fm: {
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
                            isrequired:
                                fm.isrequired === true ||
                                fm.isrequired === 1 ||
                                String(fm.isrequired) === "1",
                            sortorder: fm.sortorder || 0,
                        })
                    );
                } catch (parseError) {
                    console.error("Invalid fieldmaps JSON:", parseError);
                    showError(
                        this.container,
                        `Invalid fieldmaps JSON format: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
                        this.fontSize
                    );
                    return;
                }
            }

            this.lastTemplatesJson = templatesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldmapsJson = fieldmapsJson;

            this.formStructure = this.buildFormStructure(template, sections, fieldmaps);

            const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
            if (valuesJson) {
                try {
                    this.loadValuesFromJson(valuesJson);
                } catch (error) {
                    console.error("Error loading values:", error);
                    if (this.records.length === 0) this.createNewRecord();
                }
            } else {
                if (this.records.length === 0) this.createNewRecord();
            }

            this.renderForm();
            this.isInitialized = true;
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            showError(this.container, `Error loading template: ${errorMessage}`, this.fontSize);
        }
    }

    private buildFormStructure(
        template: ComponentFramework.WebApi.Entity,
        sections: ComponentFramework.WebApi.Entity[],
        fieldmaps: FieldMap[]
    ): FormStructure {
        const sectionsByParent = new Map<string | null, ComponentFramework.WebApi.Entity[]>();
        sections.forEach((section) => {
            const parentId = section.parentsectionid || null;
            if (!sectionsByParent.has(parentId)) sectionsByParent.set(parentId, []);
            sectionsByParent.get(parentId)!.push(section);
        });

        const buildTree = (parentId: string | null): Section[] => {
            const children = sectionsByParent.get(parentId) || [];
            return children
                .sort((a, b) => (a.sortorder || 0) - (b.sortorder || 0))
                .map((section) => {
                    const currentSectionId = String(section.sectionid || "");
                    const sectionFields = fieldmaps
                        .filter((fm) => String(fm.sectionid || "") === currentSectionId)
                        .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                        .map(
                            (fm) =>
                                ({
                                    fieldId: String(fm.fieldid || ""),
                                    fieldLabel: String(fm.fieldlabel || ""),
                                    fieldType: String(fm.fieldtype || "text"),
                                    options: fm.options ? String(fm.options) : undefined,
                                    placeholderText: fm.hinttexts ? String(fm.hinttexts) : undefined,
                                    unit: fm.unit ? String(fm.unit) : undefined,
                                    isRequired:
                                        fm.isrequired === true ||
                                        fm.isrequired === 1 ||
                                        String(fm.isrequired) === "1",
                                    minValue: fm.minvalue ? String(fm.minvalue) : undefined,
                                    maxValue: fm.maxvalue ? String(fm.maxvalue) : undefined,
                                    sortOrder: Number(fm.sortorder || 0),
                                } as Field)
                        );

                    const parentSection = parentId
                        ? sections.find((s) => String(s.sectionid || "") === String(parentId))
                        : null;

                    return {
                        sectionId: String(section.sectionid || ""),
                        sectionName: String(section.sectionname || ""),
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        parentSectionName: parentSection ? String(parentSection.sectionname || "") : null,
                        sortOrder: Number(section.sortorder || 0),
                        fields: sectionFields,
                        children: buildTree(String(section.sectionid || "")),
                    } as Section;
                });
        };

        const rootSections = buildTree(null);
        const templateId = template.lstemplateid || template.templateid || "";
        const templateName = template.lstemplatename || template.templatename || "";
        const templateDescription = template.instructions || template.description || undefined;

        return {
            templateId: String(templateId),
            templateName: String(templateName),
            description: templateDescription ? String(templateDescription) : undefined,
            sections: rootSections,
        };
    }

    // ─── Business logic ───────────────────────────────────────────────────────

    private createNewRecord(): void {
        const newRecord: FormRecord = {
            entryId: null,
            templateName: this.formStructure?.templateName || "",
            submittedAt: new Date().toISOString(),
            submittedBy: this.context.userSettings.userName,
            remarks: "",
            values: this.initializeEmptyValues(),
            isDirty: false,
        };
        this.records.push(newRecord);
        this.currentRecordIndex = this.records.length - 1;
    }

    private initializeEmptyValues(): FieldValue[] {
        const values: FieldValue[] = [];
        const collectFields = (sections: Section[], parentSectionName: string | null = null) => {
            sections.forEach((section) => {
                section.fields.forEach((field) => {
                    values.push({
                        sectionName: section.sectionName,
                        sectionSortOrder: section.sortOrder,
                        parentSectionName: parentSectionName,
                        fieldLabel: field.fieldLabel,
                        fieldType: field.fieldType,
                        fieldSortOrder: field.sortOrder,
                        value: this.getDefaultValue(field.fieldType),
                    });
                });
                if (section.children) collectFields(section.children, section.sectionName);
            });
        };
        if (this.formStructure) collectFields(this.formStructure.sections);
        return values.sort((a, b) => {
            if (a.sectionSortOrder !== b.sectionSortOrder) return a.sectionSortOrder - b.sectionSortOrder;
            return a.fieldSortOrder - b.fieldSortOrder;
        });
    }

    private getDefaultValue(fieldType: string): string | number | boolean | null {
        const type = fieldType.toLowerCase();
        if (type === "number" || type === "continuous") return 0;
        if (type === "yesno" || type === "checkbox") return false;
        return null;
    }

    private loadValuesFromJson(valuesJson: string): void {
        const valuesData = JSON.parse(valuesJson);
        const recordsData = Array.isArray(valuesData) ? valuesData : [valuesData];
        this.records = [];

        recordsData.forEach(
            (recordData: {
                entryid?: string;
                templatename?: string;
                submittedat?: string;
                submittedby?: string;
                remarks?: string;
                values?: Array<{ sectionname: string; fieldlabel: string; value: string | number | null }>;
            }) => {
                const record: FormRecord = {
                    entryId: recordData.entryid || null,
                    templateName: recordData.templatename || this.formStructure?.templateName || "",
                    submittedAt: recordData.submittedat || new Date().toISOString(),
                    submittedBy: recordData.submittedby || undefined,
                    remarks: recordData.remarks || "",
                    values: this.initializeEmptyValues(),
                    isDirty: false,
                };

                if (recordData.values && Array.isArray(recordData.values)) {
                    recordData.values.forEach((val) => {
                        const fieldValue = record.values.find(
                            (v) => v.sectionName === val.sectionname && v.fieldLabel === val.fieldlabel
                        );
                        if (fieldValue) {
                            if (
                                fieldValue.fieldType.toLowerCase() === "attachment" ||
                                fieldValue.fieldType.toLowerCase() === "file"
                            ) {
                                if (val.value && typeof val.value === "string") {
                                    try {
                                        if (val.value.startsWith("{")) {
                                            const fileData = JSON.parse(val.value);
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
                                                        fileType:
                                                            fileData.fileType || "application/octet-stream",
                                                        base64: fileData.base64,
                                                    };
                                                }
                                            }
                                        } else {
                                            fieldValue.value = val.value;
                                        }
                                    } catch {
                                        fieldValue.value = val.value;
                                    }
                                } else {
                                    fieldValue.value = val.value;
                                }
                            } else {
                                fieldValue.value = val.value;
                            }
                        }
                    });
                }
                this.records.push(record);
            }
        );

        if (this.records.length > 0) this.currentRecordIndex = 0;
    }

    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || this.records.length === 0) return false;

        const requiredFields: Field[] = [];
        const collectRequiredFields = (sections: Section[]) => {
            sections.forEach((section) => {
                section.fields.forEach((field) => {
                    if (field.isRequired) requiredFields.push(field);
                });
                if (section.children) collectRequiredFields(section.children);
            });
        };
        if (this.formStructure.sections) collectRequiredFields(this.formStructure.sections);

        if (requiredFields.length === 0) return true;

        for (const record of this.records) {
            for (const requiredField of requiredFields) {
                const matchingValue = record.values.find(
                    (value) => value.fieldLabel === requiredField.fieldLabel
                );
                if (!matchingValue) return false;
                if (!fieldHasValue(requiredField, matchingValue, this.masterItemsData)) return false;
            }
        }
        return true;
    }

    private recordHasMissingRequired(record: FormRecord): boolean {
        if (!this.formStructure) return false;
        const requiredFields: Field[] = [];
        const collectRequiredFields = (sections: Section[]) => {
            sections.forEach((section) => {
                section.fields.forEach((field) => {
                    if (field.isRequired) requiredFields.push(field);
                });
                if (section.children) collectRequiredFields(section.children);
            });
        };
        collectRequiredFields(this.formStructure.sections);
        for (const requiredField of requiredFields) {
            const matchingValue = record.values.find(
                (value) => value.fieldLabel === requiredField.fieldLabel
            );
            if (!matchingValue || !fieldHasValue(requiredField, matchingValue, this.masterItemsData)) return true;
        }
        return false;
    }

    // ─── Rendering ────────────────────────────────────────────────────────────

    private buildRenderContext(): RenderContext {
        return {
            fontSize: this.fontSize,
            sectionBackgroundColor: this.sectionBackgroundColor,
            isViewMode: this.isViewMode,
            showRequiredBorders: this.showRequiredBorders,
            isOnline: this.isOnline,
            records: this.records,
            currentRecordIndex: this.currentRecordIndex,
            masterItemsData: this.masterItemsData,
            formSections: this.formStructure?.sections ?? [],
            recordHasMissingRequired: (record) => this.recordHasMissingRequired(record),
            renderForm: () => this.renderForm(),
            updateOutput: () => this.updateOutput(),
            createNewRecord: () => this.createNewRecord(),
            setCurrentRecordIndex: (index: number) => { this.currentRecordIndex = index; },
            deleteRecord: () => {
                this.records.splice(this.currentRecordIndex, 1);
                if (this.currentRecordIndex >= this.records.length) {
                    this.currentRecordIndex = this.records.length - 1;
                }
                if (this.records.length === 0) this.createNewRecord();
                this.renderForm();
                this.updateOutput();
            },
        };
    }

    private renderForm(): void {
        if (!this.formStructure) return;
        const ctx = this.buildRenderContext();
        renderForm(this.container, ctx);
        const heightChangedNow = this.updateRequiredControlHeight();
        this.scheduleDeferredHeightChecks();
        if (heightChangedNow) this.updateOutput();

        if (!this.resizeObserver && !this.resizeHandler) {
            const { observer, handler } = setupResizeHandlers(this.container, () => {
                const changed = this.updateRequiredControlHeight();
                if (changed) this.updateOutput();
            });
            this.resizeObserver = observer;
            this.resizeHandler = handler;
        }
    }

    /** Measure content height without stretched flex / host viewport inflating scrollHeight. */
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
        const main = this.container.querySelector(".pcf-main") as HTMLElement | null;
        const recordsContainer = main?.firstElementChild as HTMLElement | null;
        const formContent = main?.querySelector("#form-content") as HTMLElement | null;
        const inner = formContent?.querySelector("#form-content-inner") as HTMLElement | null;

        let measuredHeight = 0;
        if (recordsContainer && inner && formContent) {
            void inner.offsetHeight;
            const cs = getComputedStyle(formContent);
            const padY =
                (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
            measuredHeight = Math.ceil(recordsContainer.offsetHeight + inner.offsetHeight + padY);
        } else if (main) {
            measuredHeight = this.measureNaturalBlockHeight(main);
        } else {
            measuredHeight = this.measureNaturalBlockHeight(this.container);
        }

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

    private updateOutput(): void {
        if (this.updateTimer) clearTimeout(this.updateTimer);
        this.updateTimer = window.setTimeout(() => {
            void this.container.offsetHeight;
            this.updateRequiredControlHeight();
            this.notifyOutputChanged();
            this.updateTimer = null;
        }, 300);
    }
}
