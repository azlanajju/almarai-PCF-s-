import { IInputs, IOutputs } from "./generated/ManifestTypes";
import {
    ActiveTab,
    FieldMap,
    HeaderFooterFields,
    RenderContext,
    Section,
    Template,
} from "./components/types";
import { buildMasterItemsOutputCsv, generateGuid, loadInterFont } from "./components/utils";
import { render as rendererRender } from "./components/renderer";

export class ALMTemplateCreationPCFType1V2 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;

    // State
    private template: Template = { lstemplateid: "", lstemplatename: "", instructions: "" };
    private sections: Section[] = [];
    private fieldmaps: FieldMap[] = [];
    private activeTab: ActiveTab = "template";
    private editingSectionId: string | null = null;
    private editingFieldMapId: string | null = null;
    private masterItems: string = "";
    private expandedSections: Set<string> = new Set();
    private headerFields: HeaderFooterFields = {};
    private footerFields: HeaderFooterFields = {};

    // Change detection
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastFieldmapsJson = "";
    private lastHeaderFieldsJson = "";
    private lastFooterFieldsJson = "";
    private lastFontSizePx = 0;
    private isInitialized = false;
    private scrollByTab: Record<ActiveTab, number> = {
        template: 0,
        sectionsAndFields: 0,
        headerAndFooter: 0,
    };

    constructor() {
        // Empty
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

        this.container.className = "template-creation-root";
        this.container.style.cssText = `
            width: 100%; height: 100%; display: flex; flex-direction: column;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
                         'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            font-size: 10px; background: #F5F5F7; overflow: hidden; box-sizing: border-box;
        `;
        this.container.style.setProperty("--pcf-font-size", "10px");
        this.loadDataFromInputs();
        this.doRender();
        this.updateOutput();
    }

    private getFontSizePx(context: ComponentFramework.Context<IInputs>): number {
        const param = (context.parameters as unknown as { fontSize?: { raw?: number | null } }).fontSize;
        if (!param || param.raw === undefined || param.raw === null) return 10;
        const n = typeof param.raw === "number" ? param.raw : parseInt(String(param.raw).trim(), 10);
        return Number.isNaN(n) || n < 1 ? 10 : n;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        const fontSizePx = this.getFontSizePx(context);
        this.container.style.setProperty("--pcf-font-size", `${fontSizePx}px`);
        this.container.style.fontSize = `${fontSizePx}px`;

        const fontSizeChanged = fontSizePx !== this.lastFontSizePx;
        if (fontSizeChanged) this.lastFontSizePx = fontSizePx;

        const templatesJson = this.getParameterString(context.parameters.templatesJson);
        const sectionsJson = this.getParameterString(context.parameters.sectionsJson);
        const fieldmapsJson = this.getParameterString(context.parameters.fieldmapsJson);
        const masterItemsJson = this.getParameterString(context.parameters.masterItemsJson);
        const headerFieldsJson = this.getParameterString(context.parameters.headerFieldsJson);
        const footerFieldsJson = this.getParameterString(context.parameters.footerFieldsJson);

        const inputsChanged =
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            fieldmapsJson !== this.lastFieldmapsJson ||
            masterItemsJson !== this.masterItems ||
            headerFieldsJson !== this.lastHeaderFieldsJson ||
            footerFieldsJson !== this.lastFooterFieldsJson;

        if (inputsChanged || fontSizeChanged) {
            if (inputsChanged) this.loadDataFromInputs();
            this.doRender();
        }
    }

    public getOutputs(): IOutputs {
        return {
            templatesOutput: JSON.stringify([this.template]),
            sectionsOutput: JSON.stringify(this.sections),
            fieldmapsOutput: JSON.stringify(this.fieldmaps),
            headerFieldsOutput: JSON.stringify(this.headerFields),
            footerFieldsOutput: JSON.stringify(this.footerFields),
            masterItemsOutput: buildMasterItemsOutputCsv({
                fieldRows: this.fieldmaps,
                headerFields: this.headerFields,
                footerFields: this.footerFields,
            }),
        };
    }

    public destroy(): void {
        // Cleanup if needed
    }

    // ─── Private helpers ───────────────────────────────────────────────────────

    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        const raw = (parameter as unknown as { raw?: unknown }).raw;
        if (typeof raw === "string") return raw.trim();
        if (raw && typeof raw === "object") {
            const obj = raw as Record<string, unknown>;
            if (typeof obj.value === "string") return obj.value.trim();
            if (typeof obj.val === "string") return obj.val.trim();
            try { return JSON.stringify(raw); } catch { return ""; }
        }
        if (typeof parameter === "string") return (parameter as unknown as string).trim();
        return "";
    }

    private loadDataFromInputs(): void {
        const templatesJson = this.getParameterString(this.context.parameters.templatesJson);
        const sectionsJson = this.getParameterString(this.context.parameters.sectionsJson);
        const fieldmapsJson = this.getParameterString(this.context.parameters.fieldmapsJson);
        const masterItemsJson = this.getParameterString(this.context.parameters.masterItemsJson);
        const headerFieldsJson = this.getParameterString(this.context.parameters.headerFieldsJson);
        const footerFieldsJson = this.getParameterString(this.context.parameters.footerFieldsJson);

        this.masterItems = masterItemsJson || "";

        if (!templatesJson && !sectionsJson && !fieldmapsJson) {
            this.lastTemplatesJson = ""; this.lastSectionsJson = ""; this.lastFieldmapsJson = "";
            this.isInitialized = true;
            return;
        }

        if (templatesJson) {
            try {
                const data = JSON.parse(templatesJson);
                const t = Array.isArray(data) ? data[0] : data;
                this.template = {
                    lstemplateid: t.lstemplateid || generateGuid(),
                    lstemplatename: t.lstemplatename || "",
                    instructions: t.instructions || "",
                };
            } catch (e) { console.error("Invalid templates JSON:", e); }
        }

        if (sectionsJson) {
            try {
                const data = JSON.parse(sectionsJson);
                const arr = Array.isArray(data) ? data : [data];
                this.sections = arr.map((s: Record<string, unknown>) => ({
                    sectionid: String(s.sectionid || generateGuid()),
                    sectionname: String(s.sectionname || ""),
                    templateid: String(s.templateid || this.template.lstemplateid || generateGuid()),
                    parentsectionid: (s.parentsectionid as string | null) || null,
                    sortorder: Number(s.sortorder || 0),
                }));
            } catch (e) { console.error("Invalid sections JSON:", e); }
        }

        if (fieldmapsJson) {
            try {
                const data = JSON.parse(fieldmapsJson);
                const arr = Array.isArray(data) ? data : [data];
                if (arr.length === 0 && this.fieldmaps.length > 0) {
                    // Avoid wiping in-memory rows when the input briefly carries a stale [] during PCF sync
                } else {
                    this.fieldmaps = arr.map((fm: Record<string, unknown>) => ({
                        fieldid: String(fm.fieldid || generateGuid()),
                        sectionid: String(fm.sectionid || ""),
                        fieldlabel: String(fm.fieldlabel || ""),
                        fieldtype: String(fm.fieldtype || "text"),
                        options: (fm.options as string | null) || null,
                        hinttexts: (fm.hinttexts as string | null) || null,
                        unit: (fm.unit as string | null) || null,
                        minvalue: (fm.minvalue as string | null) || null,
                        maxvalue: (fm.maxvalue as string | null) || null,
                        isrequired: fm.isrequired === true || fm.isrequired === 1 || String(fm.isrequired) === "1",
                        sortorder: Number(fm.sortorder || 0),
                    }));
                }
            } catch (e) { console.error("Invalid fieldmaps JSON:", e); }
        }

        if (headerFieldsJson) {
            try { this.headerFields = JSON.parse(headerFieldsJson) || {}; }
            catch (e) { console.error("Invalid header fields JSON:", e); this.headerFields = {}; }
        } else { this.headerFields = {}; }

        if (footerFieldsJson) {
            try { this.footerFields = JSON.parse(footerFieldsJson) || {}; }
            catch (e) { console.error("Invalid footer fields JSON:", e); this.footerFields = {}; }
        } else { this.footerFields = {}; }

        this.lastTemplatesJson = templatesJson;
        this.lastSectionsJson = sectionsJson;
        this.lastFieldmapsJson = fieldmapsJson;
        this.lastHeaderFieldsJson = headerFieldsJson;
        this.lastFooterFieldsJson = footerFieldsJson;
        this.isInitialized = true;
    }

    private doRender(): void {
        loadInterFont();
        if (!this.template.lstemplateid) this.template.lstemplateid = generateGuid();
        this.captureScrollPosition();

        const ctx: RenderContext = {
            template: this.template,
            sections: this.sections,
            fieldmaps: this.fieldmaps,
            masterItems: this.masterItems,
            activeTab: this.activeTab,
            expandedSections: this.expandedSections,
            editingSectionId: this.editingSectionId,
            editingFieldMapId: this.editingFieldMapId,
            headerFields: this.headerFields,
            footerFields: this.footerFields,

            render: () => this.doRender(),
            updateOutput: () => this.updateOutput(),
            generateGuid: () => generateGuid(),

            updateTemplate: (key: keyof Template, value: string) => {
                (this.template[key] as string) = value;
            },
            setSections: (sections: Section[]) => { this.sections = sections; ctx.sections = sections; },
            setFieldmaps: (fieldmaps: FieldMap[]) => { this.fieldmaps = fieldmaps; ctx.fieldmaps = fieldmaps; },
            setHeaderFields: (fields: HeaderFooterFields) => { this.headerFields = fields; ctx.headerFields = fields; },
            setFooterFields: (fields: HeaderFooterFields) => { this.footerFields = fields; ctx.footerFields = fields; },
            setActiveTab: (tab: ActiveTab) => {
                this.captureScrollPosition();
                this.activeTab = tab;
            },
            setEditingSectionId: (id: string | null) => { this.editingSectionId = id; ctx.editingSectionId = id; },
            setEditingFieldMapId: (id: string | null) => { this.editingFieldMapId = id; ctx.editingFieldMapId = id; },
            getFieldmaps: () => [...this.fieldmaps],
            toggleExpandedSection: (sectionId: string) => {
                if (this.expandedSections.has(sectionId)) {
                    this.expandedSections.delete(sectionId);
                } else {
                    this.expandedSections.add(sectionId);
                }
            },
        };

        rendererRender(this.container, ctx);
        this.restoreScrollPosition();
    }

    private getScrollableContentElement(): HTMLElement | null {
        return this.container.querySelector("[data-scrollable-content='1']") as HTMLElement | null;
    }

    private captureScrollPosition(): void {
        const content = this.getScrollableContentElement();
        if (!content) return;
        this.scrollByTab[this.activeTab] = content.scrollTop;
    }

    private restoreScrollPosition(): void {
        const targetTop = this.scrollByTab[this.activeTab] ?? 0;
        const apply = () => {
            const content = this.getScrollableContentElement();
            if (!content) return;
            content.scrollTop = targetTop;
        };
        apply();
        requestAnimationFrame(apply);
    }

    private updateOutput(): void {
        this.notifyOutputChanged();
    }
}
