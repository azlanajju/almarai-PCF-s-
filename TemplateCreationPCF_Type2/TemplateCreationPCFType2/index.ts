import { IInputs, IOutputs } from "./generated/ManifestTypes";
import {
    Cell,
    HeaderFooterFields,
    RenderContext,
    Section,
    Template,
} from "./components/types";
import { buildMasterItemsOutputCsv, generateGuid, getParameterString, loadInterFont } from "./components/utils";
import { render as rendererRender } from "./components/renderer";

export class ALMTemplateCreationPCFType2V2 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;

    // State
    private template: Template = {
        lstemplateid: "",
        lstemplatename: "",
        revisionnumber: "1.0",
        instructions: "",
        headercontent: "",
        footercontent: "",
        templatetype: "Type2",
    };
    private sections: Section[] = [];
    private cells: Cell[] = [];
    private activeTab: "template" | "sections" | "cells" | "headerAndFooter" = "template";
    private editingSectionId: string | null = null;
    private editingCellId: string | null = null;
    private masterItems: string = "";
    private headerFields: HeaderFooterFields = {};
    private footerFields: HeaderFooterFields = {};

    // Change detection
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastCellsJson = "";
    private lastMasterInput = "";
    private lastHeaderFieldsJson = "";
    private lastFooterFieldsJson = "";
    private lastFontSizePx = 0;
    private isInitialized = false;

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
        loadInterFont();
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

        const templatesJson = getParameterString(context.parameters.templatesJson);
        const sectionsJson = getParameterString(context.parameters.sectionsJson);
        const cellsJson = getParameterString(context.parameters.cellsJson);
        const masterInput = getParameterString(context.parameters.masterInput);
        const headerFieldsJson = getParameterString(context.parameters.headerFieldsJson);
        const footerFieldsJson = getParameterString(context.parameters.footerFieldsJson);

        const inputsChanged =
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            cellsJson !== this.lastCellsJson ||
            masterInput !== this.lastMasterInput ||
            headerFieldsJson !== this.lastHeaderFieldsJson ||
            footerFieldsJson !== this.lastFooterFieldsJson;

        if (inputsChanged || fontSizeChanged) {
            if (inputsChanged) this.loadDataFromInputs();
            this.doRender();
            this.updateOutput();
        }
    }

    public getOutputs(): IOutputs {
        return {
            templatesOutput: JSON.stringify([this.template]),
            sectionsOutput: JSON.stringify(this.sections),
            cellsOutput: JSON.stringify(this.cells),
            headerFieldsOutput: JSON.stringify(this.headerFields),
            footerFieldsOutput: JSON.stringify(this.footerFields),
            masterItemsOutput: buildMasterItemsOutputCsv({
                fieldRows: this.cells.map((c) => ({ fieldtype: c.cellfieldtype, options: c.options ?? null })),
                headerFields: this.headerFields,
                footerFields: this.footerFields,
            }),
        };
    }

    public destroy(): void {
        // Cleanup if needed
    }

    // ─── Private helpers ───────────────────────────────────────────────────────

    private loadDataFromInputs(): void {
        const templatesJson = getParameterString(this.context.parameters.templatesJson);
        const sectionsJson = getParameterString(this.context.parameters.sectionsJson);
        const cellsJson = getParameterString(this.context.parameters.cellsJson);
        const masterInput = getParameterString(this.context.parameters.masterInput);
        const headerFieldsJson = getParameterString(this.context.parameters.headerFieldsJson);
        const footerFieldsJson = getParameterString(this.context.parameters.footerFieldsJson);
        this.masterItems = masterInput;

        if (!templatesJson && !sectionsJson && !cellsJson) {
            this.lastTemplatesJson = "";
            this.lastSectionsJson = "";
            this.lastCellsJson = "";
            this.lastMasterInput = masterInput;
            this.isInitialized = true;
            return;
        }

        if (templatesJson) {
            try {
                const data = JSON.parse(templatesJson);
                const t = Array.isArray(data) ? data[0] : data;
                this.template = {
                    lstemplateid: t.lstemplateid || t.templateid || generateGuid(),
                    lstemplatename: t.lstemplatename || t.templatename || "",
                    revisionnumber: t.revisionnumber || "1.0",
                    instructions: t.instructions || t.description || "",
                    headercontent: t.headercontent || "",
                    footercontent: t.footercontent || "",
                    templatetype: t.templatetype || "Type2",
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

        if (cellsJson) {
            try {
                const data = JSON.parse(cellsJson);
                const arr = Array.isArray(data) ? data : [data];
                this.cells = arr.map((c: Record<string, unknown>) => ({
                    cellid: String(c.cellid || generateGuid()),
                    celltype: ((c.celltype as string || "column").toLowerCase()) as "row" | "column",
                    cellname: String(c.cellname || ""),
                    sectionid: String(c.sectionid || ""),
                    sortorder: Number(c.sortorder || 0),
                    cellfieldtype: String(c.cellfieldtype || "text"),
                    options: (c.options as string | null) || null,
                    hinttexts: (c.hinttexts as string | null) || null,
                    unit: (c.unit as string | null) || null,
                    minvalue: (c.minvalue as string | null) || null,
                    maxvalue: (c.maxvalue as string | null) || null,
                    isrequired: c.isrequired === true || c.isrequired === 1 || String(c.isrequired) === "1",
                }));
            } catch (e) { console.error("Invalid cells JSON:", e); }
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
        this.lastCellsJson = cellsJson;
        this.lastMasterInput = masterInput;
        this.lastHeaderFieldsJson = headerFieldsJson;
        this.lastFooterFieldsJson = footerFieldsJson;
        this.isInitialized = true;
    }

    private doRender(): void {
        const ctx: RenderContext = {
            template: this.template,
            sections: this.sections,
            cells: this.cells,
            activeTab: this.activeTab,
            editingSectionId: this.editingSectionId,
            editingCellId: this.editingCellId,
            masterItems: this.masterItems,
            headerFields: this.headerFields,
            footerFields: this.footerFields,

            render: () => this.doRender(),
            updateOutput: () => this.updateOutput(),
            setActiveTab: (tab) => { this.activeTab = tab; },
            updateTemplateField: (key, value) => { (this.template[key] as string) = value; },
            setSections: (sections: Section[]) => { this.sections = sections; ctx.sections = sections; },
            setCells: (cells: Cell[]) => { this.cells = cells; ctx.cells = cells; },
            setEditingSectionId: (id) => { this.editingSectionId = id; ctx.editingSectionId = id; },
            setEditingCellId: (id) => { this.editingCellId = id; ctx.editingCellId = id; },
            setHeaderFields: (fields: HeaderFooterFields) => { this.headerFields = fields; ctx.headerFields = fields; },
            setFooterFields: (fields: HeaderFooterFields) => { this.footerFields = fields; ctx.footerFields = fields; },
        };

        rendererRender(this.container, ctx);
    }

    private updateOutput(): void {
        this.notifyOutputChanged();
    }
}
