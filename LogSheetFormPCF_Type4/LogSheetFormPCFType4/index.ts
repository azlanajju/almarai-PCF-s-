import { IInputs, IOutputs } from "./generated/ManifestTypes";
import {
    Field,
    FieldMap,
    FieldValue,
    FormRecord,
    FormStructure,
    MasterItemsData,
    OutputData,
    Page,
    RenderContext,
    Section,
} from "./components/types";
import { fieldHasValue, generateGuid, getDefaultValue, loadInterFont } from "./components/utils";
import {
    renderForm as rendererRenderForm,
    showError as rendererShowError,
    showLoading as rendererShowLoading,
} from "./components/renderer";

export class ALMLogSheetFormPCFType4V4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;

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
    private requiredControlHeight = 0;
    private deferredHeightTimers: number[] = [];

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
        return isNaN(n) || n < 6 || n > 72 ? 10 : n;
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

    private get masterItemsData(): MasterItemsData | null {
        const json = this.context.parameters.masterItems?.raw?.trim() || "";
        if (!json) return null;
        try {
            return JSON.parse(json);
        } catch {
            return null;
        }
    }

    constructor() {
        // empty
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
        this.container.style.cssText = "height: 100%; width: 100%; overflow: hidden; display: flex; flex-direction: column;";
        try {
            this.context.mode.trackContainerResize?.(true);
        } catch {
            // no-op
        }
        loadInterFont();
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
        if (!this.record) {
            const outputs: IOutputs & { requiredControlHeight?: number } = {
                outputData: JSON.stringify({ templateId, templateName: this.formStructure?.templateName || "", records: [], recordCount: 0, isDirty: false }),
                recordCount: 0, isDirty: false, allRequiredFieldsFilled: false,
            };
            outputs.requiredControlHeight = this.requiredControlHeight;
            return outputs as IOutputs;
        }

        const serializedValues = this.record.values.map((fv) => {
            if ((fv.fieldType.toLowerCase() === "attachment" || fv.fieldType.toLowerCase() === "file") && fv._fileData) {
                return { ...fv, value: JSON.stringify(fv._fileData), _fileData: undefined };
            }
            return { sectionName: fv.sectionName, sectionSortOrder: fv.sectionSortOrder, parentSectionName: fv.parentSectionName, fieldLabel: fv.fieldLabel, fieldType: fv.fieldType, fieldSortOrder: fv.fieldSortOrder, value: fv.value };
        });

        const serializedRecord: FormRecord = {
            entryId: this.record.entryId, templateName: this.record.templateName,
            submittedAt: this.record.submittedAt, submittedBy: this.record.submittedBy,
            remarks: this.record.remarks, values: serializedValues as FieldValue[], isDirty: this.record.isDirty,
        };

        const output: OutputData = {
            templateId, templateName: this.formStructure?.templateName || "",
            records: [serializedRecord], recordCount: 1, isDirty: this.record.isDirty,
        };

        const outputs: IOutputs & { requiredControlHeight?: number } = {
            outputData: JSON.stringify(output), recordCount: 1, isDirty: this.record.isDirty,
            allRequiredFieldsFilled: this.checkAllRequiredFieldsFilled(),
        };
        outputs.requiredControlHeight = this.requiredControlHeight;
        return outputs as IOutputs;
    }

    public destroy(): void {
        if (this.updateTimer) clearTimeout(this.updateTimer);
        this.deferredHeightTimers.forEach((t) => clearTimeout(t));
        this.deferredHeightTimers = [];
    }

    // ─── Change detection ──────────────────────────────────────────────────────

    private hasFormDataChanged(): boolean {
        return (
            (this.context.parameters.templatesJson?.raw?.trim() || "") !== this.lastTemplatesJson ||
            (this.context.parameters.pagesJson?.raw?.trim() || "") !== this.lastPagesJson ||
            (this.context.parameters.sectionsJson?.raw?.trim() || "") !== this.lastSectionsJson ||
            (this.context.parameters.fieldMapsJson?.raw?.trim() || "") !== this.lastFieldmapsJson
        );
    }

    // ─── Template loading ──────────────────────────────────────────────────────

    private loadTemplateStructure(): void {
        try {
            rendererShowLoading(this.container, this.fontSize);

            const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
            const pagesJson = this.context.parameters.pagesJson?.raw?.trim() || "";
            const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
            const fieldmapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";

            if (!templatesJson && !pagesJson && !sectionsJson && !fieldmapsJson) {
                rendererShowError(this.container, "No JSON inputs provided. Please provide Templates, Pages, Sections, and FieldMaps JSON.", this.fontSize);
                return;
            }

            let template: ComponentFramework.WebApi.Entity;
            let pages: ComponentFramework.WebApi.Entity[] = [];
            let sections: ComponentFramework.WebApi.Entity[] = [];
            let fieldmaps: FieldMap[] = [];

            if (templatesJson) {
                try {
                    const data = JSON.parse(templatesJson);
                    const t = Array.isArray(data) ? data[0] : data;
                    template = {
                        lstemplateid: t.lstemplateid || t.templateid || "json-template-001",
                        lstemplatename: t.lstemplatename || t.templatename || "",
                        revisionnumber: t.revisionnumber, instructions: t.instructions,
                        headercontent: t.headercontent, footercontent: t.footercontent, templatetype: t.templatetype,
                    };
                } catch (e) { rendererShowError(this.container, `Invalid templates JSON format: ${e instanceof Error ? e.message : String(e)}`, this.fontSize); return; }
            } else {
                rendererShowError(this.container, "Templates JSON is required.", this.fontSize); return;
            }

            if (pagesJson) {
                try {
                    const data = JSON.parse(pagesJson);
                    pages = (Array.isArray(data) ? data : [data]).map((p: any) => ({
                        pageid: p.pageid || "", pagename: p.pagename,
                        templateid: p.templateid || template.lstemplateid || "json-template-001",
                        sortorder: p.sortorder || 0,
                    }));
                } catch (e) { rendererShowError(this.container, `Invalid pages JSON format: ${e instanceof Error ? e.message : String(e)}`, this.fontSize); return; }
            }

            if (sectionsJson) {
                try {
                    const data = JSON.parse(sectionsJson);
                    sections = (Array.isArray(data) ? data : [data]).map((s: any) => ({
                        sectionid: s.sectionid || "", sectionname: s.sectionname,
                        templateid: s.templateid || template.lstemplateid || "json-template-001",
                        pageid: s.pageid || null, parentsectionid: s.parentsectionid || null, sortorder: s.sortorder || 0,
                    }));
                } catch (e) { rendererShowError(this.container, `Invalid sections JSON format: ${e instanceof Error ? e.message : String(e)}`, this.fontSize); return; }
            }

            if (fieldmapsJson) {
                try {
                    const data = JSON.parse(fieldmapsJson);
                    const arr = Array.isArray(data) ? data : [data];
                    fieldmaps = arr.map((fm: any) => ({
                        fieldid: fm.fieldid || "", sectionid: fm.sectionid || "", fieldlabel: fm.fieldlabel || "",
                        fieldtype: fm.fieldtype || "text", options: fm.options || null, hinttexts: fm.hinttexts || null,
                        unit: fm.unit || null, minvalue: fm.minvalue || null, maxvalue: fm.maxvalue || null,
                        isrequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1",
                        sortorder: fm.sortorder || 0,
                    }));
                } catch (e) { rendererShowError(this.container, `Invalid fieldmaps JSON format: ${e instanceof Error ? e.message : String(e)}`, this.fontSize); return; }
            }

            this.lastTemplatesJson = templatesJson;
            this.lastPagesJson = pagesJson;
            this.lastSectionsJson = sectionsJson;
            this.lastFieldmapsJson = fieldmapsJson;

            this.formStructure = this.buildFormStructure(template, pages, sections, fieldmaps);

            if (this.formStructure.pages.length > 0) {
                this.selectedPageId = this.formStructure.pages[0].pageId;
            }

            const valuesJson = this.context.parameters.valuesJson?.raw?.trim() || "";
            if (valuesJson) {
                try { this.loadValuesFromJson(valuesJson); }
                catch { if (!this.record) this.createNewRecord(); }
            } else {
                if (!this.record) this.createNewRecord();
            }

            this.renderForm();
            this.isInitialized = true;
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : String(error);
            console.error("Error loading template from JSON:", error);
            rendererShowError(this.container, `Error loading template: ${msg}`, this.fontSize);
        }
    }

    private buildFormStructure(
        template: ComponentFramework.WebApi.Entity,
        pages: ComponentFramework.WebApi.Entity[],
        sections: ComponentFramework.WebApi.Entity[],
        fieldmaps: FieldMap[]
    ): FormStructure {
        const sectionsByParent = new Map<string | null, ComponentFramework.WebApi.Entity[]>();
        sections.forEach((s) => {
            const parentId = s.parentsectionid || null;
            if (!sectionsByParent.has(parentId)) sectionsByParent.set(parentId, []);
            sectionsByParent.get(parentId)!.push(s);
        });

        const buildTree = (parentId: string | null): Section[] => {
            const children = sectionsByParent.get(parentId) || [];
            return children
                .sort((a, b) => (a.sortorder || 0) - (b.sortorder || 0))
                .map((section) => {
                    const sId = String(section.sectionid || "");
                    const sectionFields = fieldmaps
                        .filter((fm) => String(fm.sectionid || "") === sId)
                        .sort((a, b) => (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0))
                        .map((fm) => ({
                            fieldId: String(fm.fieldid || ""),
                            fieldLabel: String(fm.fieldlabel || ""),
                            fieldType: String(fm.fieldtype || "text"),
                            options: fm.options ? String(fm.options) : undefined,
                            placeholderText: fm.hinttexts ? String(fm.hinttexts) : undefined,
                            unit: fm.unit ? String(fm.unit) : undefined,
                            isRequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1",
                            minValue: fm.minvalue ? String(fm.minvalue) : undefined,
                            maxValue: fm.maxvalue ? String(fm.maxvalue) : undefined,
                            sortOrder: Number(fm.sortorder || 0),
                        }));

                    const parentSection = parentId
                        ? sections.find((s) => String(s.sectionid || "") === String(parentId))
                        : null;

                    return {
                        sectionId: sId,
                        sectionName: String(section.sectionname || ""),
                        pageId: section.pageid ? String(section.pageid) : null,
                        parentSectionId: section.parentsectionid ? String(section.parentsectionid) : null,
                        parentSectionName: parentSection ? String(parentSection.sectionname || "") : null,
                        sortOrder: Number(section.sortorder || 0),
                        fields: sectionFields,
                        children: buildTree(sId),
                    } as Section;
                });
        };

        const pagesArray: Page[] = pages
            .sort((a, b) => (a.sortorder || 0) - (b.sortorder || 0))
            .map((p) => ({ pageId: String(p.pageid || ""), pageName: String(p.pagename || ""), sortOrder: Number(p.sortorder || 0) }));

        const templateId = template.lstemplateid || template.templateid || "";
        const templateName = template.lstemplatename || template.templatename || "";

        return {
            templateId: String(templateId),
            templateName: String(templateName),
            description: template.instructions ? String(template.instructions) : undefined,
            pages: pagesArray,
            sections: buildTree(null),
        };
    }

    // ─── Record management ─────────────────────────────────────────────────────

    private createNewRecord(): void {
        this.record = {
            entryId: null,
            templateName: this.formStructure?.templateName || "",
            submittedAt: new Date().toISOString(),
            submittedBy: this.context.userSettings.userName,
            remarks: "",
            values: this.initializeEmptyValues(),
            isDirty: false,
        };
    }

    private initializeEmptyValues(): FieldValue[] {
        const values: FieldValue[] = [];
        const collectFields = (sections: Section[], parentSectionName: string | null = null) => {
            sections.forEach((section) => {
                section.fields.forEach((field) => {
                    values.push({
                        sectionName: section.sectionName, sectionSortOrder: section.sortOrder,
                        parentSectionName, fieldLabel: field.fieldLabel, fieldType: field.fieldType,
                        fieldSortOrder: field.sortOrder, value: getDefaultValue(field.fieldType),
                    });
                    values.push({
                        sectionName: section.sectionName, sectionSortOrder: section.sortOrder,
                        parentSectionName, fieldLabel: `${field.fieldLabel} - Note`, fieldType: "multilinetext",
                        fieldSortOrder: field.sortOrder + 0.1, value: null,
                    });
                    values.push({
                        sectionName: section.sectionName, sectionSortOrder: section.sortOrder,
                        parentSectionName, fieldLabel: `${field.fieldLabel} - Attachment`, fieldType: "attachment",
                        fieldSortOrder: field.sortOrder + 0.2, value: null,
                    });
                });
                if (section.children) collectFields(section.children, section.sectionName);
            });
        };
        if (this.formStructure) collectFields(this.formStructure.sections);
        return values.sort((a, b) => a.sectionSortOrder !== b.sectionSortOrder ? a.sectionSortOrder - b.sectionSortOrder : a.fieldSortOrder - b.fieldSortOrder);
    }

    private loadValuesFromJson(valuesJson: string): void {
        const valuesData = JSON.parse(valuesJson);
        const recordData = Array.isArray(valuesData) ? valuesData[0] : valuesData;
        if (!recordData) { this.createNewRecord(); return; }

        this.record = {
            entryId: recordData.entryid || null,
            templateName: recordData.templatename || this.formStructure?.templateName || "",
            submittedAt: recordData.submittedat || new Date().toISOString(),
            submittedBy: recordData.submittedby || undefined,
            remarks: recordData.remarks || "",
            values: this.initializeEmptyValues(),
            isDirty: false,
        };

        if (recordData.values && Array.isArray(recordData.values) && this.record) {
            const r = this.record;
            recordData.values.forEach((val: any) => {
                const fv = r.values.find((v) => v.sectionName === val.sectionname && v.fieldLabel === val.fieldlabel);
                if (!fv) return;
                if (fv.fieldType.toLowerCase() === "attachment" || fv.fieldType.toLowerCase() === "file") {
                    if (val.value && typeof val.value === "string") {
                        try {
                            if (val.value.startsWith("{")) {
                                const fileData = JSON.parse(val.value);
                                if (fileData.fileId) {
                                    fv.value = fileData.fileId;
                                    if (fileData.base64) fv._fileData = fileData;
                                } else {
                                    const newId = generateGuid();
                                    fv.value = newId;
                                    if (fileData.base64) fv._fileData = { fileId: newId, fileName: fileData.fileName || "file", fileSize: fileData.fileSize || 0, fileType: fileData.fileType || "application/octet-stream", base64: fileData.base64 };
                                }
                            } else { fv.value = val.value; }
                        } catch { fv.value = val.value; }
                    } else { fv.value = val.value; }
                } else { fv.value = val.value; }
            });
        }
    }

    // ─── Business logic ────────────────────────────────────────────────────────

    private checkAllRequiredFieldsFilled(): boolean {
        if (!this.formStructure || !this.record) return false;
        const required: Array<{ field: Field; fieldValue: FieldValue | undefined }> = [];
        const collect = (sections: Section[]) => {
            sections.forEach((s) => {
                s.fields.forEach((f) => {
                    if (f.isRequired) {
                        const fv = this.record!.values.find((v) => v.fieldLabel === f.fieldLabel);
                        required.push({ field: f, fieldValue: fv });
                    }
                });
                if (s.children) collect(s.children);
            });
        };
        collect(this.formStructure.sections);
        if (required.length === 0) return true;
        return required.every(({ field, fieldValue }) => fieldHasValue(field, fieldValue));
    }

    // ─── Rendering orchestration ───────────────────────────────────────────────

    private renderForm(): void {
        if (!this.formStructure) return;

        const ctx: RenderContext = {
            fontSize: this.fontSize,
            isViewMode: this.isViewMode,
            showRequiredBorders: this.showRequiredBorders,
            isOnline: this.isOnline,
            primaryButtonColor: this.primaryButtonColor,
            sectionBackgroundColor: this.sectionBackgroundColor,
            record: this.record,
            formStructure: this.formStructure,
            selectedPageId: this.selectedPageId,
            masterItemsData: this.masterItemsData,
            renderForm: () => this.renderForm(),
            updateOutput: () => this.updateOutput(),
            setSelectedPageId: (id: string) => { this.selectedPageId = id; },
        };

        rendererRenderForm(this.container, ctx);
        const heightChangedNow = this.updateRequiredControlHeight();
        this.scheduleDeferredHeightChecks();
        if (heightChangedNow) this.updateOutput();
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
