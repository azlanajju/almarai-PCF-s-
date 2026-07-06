import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { FooterFields, FooterRow, RenderContext } from "./components/types";
import { loadInterFont } from "./components/utils";
import { render } from "./components/renderer";

export class ALMLSFormFooterV12 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private readonly overlayNamespace = `ftr-${Math.random().toString(36).slice(2)}`;
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;

    private footerFields: FooterFields = {};
    private lastFooterFieldsJson = "";
    private masterDataCache: { [category: string]: string[] } = {};
    private lastMasterItemsJson = "";
    private rows: FooterRow[] = [{}];
    private lastValuesJson = "";
    private lastDisplayMode = "";
    private lastFontSize = -1;

    private get isViewMode(): boolean {
        const mode = this.getParameterString(this.context?.parameters?.displayMode).trim().toLowerCase();
        return mode === "view" || mode === "readonly";
    }

    private get fontSize(): number {
        const raw = this.getParameterString(this.context?.parameters?.fontSize).trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return isNaN(n) || n < 6 || n > 72 ? 10 : n;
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
        loadInterFont();
        this.container.style.cssText = `
            width: 100%; height: 100%; display: flex; flex-direction: column;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: #F5F5F7; box-sizing: border-box; overflow: visible;
        `;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        const footerFieldsJson = this.getParameterString(context.parameters.footerFieldsJson);
        const masterItemsJson = this.getParameterString(context.parameters.masterItemsJson);
        const valuesJson = this.getParameterString(context.parameters.valuesJson);

        let shouldRender = false;
        let shouldNotifyOutput = false;

        if (footerFieldsJson !== this.lastFooterFieldsJson) {
            this.lastFooterFieldsJson = footerFieldsJson;
            this.parseFooterFields(footerFieldsJson);
            shouldRender = true;
            shouldNotifyOutput = true;
        }
        if (masterItemsJson !== this.lastMasterItemsJson) {
            this.lastMasterItemsJson = masterItemsJson;
            this.parseMasterItems(masterItemsJson);
            shouldRender = true;
        }
        if (valuesJson !== this.lastValuesJson) {
            this.lastValuesJson = valuesJson;
            this.parseRowValues(valuesJson);
            shouldRender = true;
            shouldNotifyOutput = true;
        }

        const displayMode = this.getParameterString(context.parameters.displayMode);
        const fontSize = this.fontSize;
        if (displayMode !== this.lastDisplayMode || fontSize !== this.lastFontSize) {
            this.lastDisplayMode = displayMode;
            this.lastFontSize = fontSize;
            shouldRender = true;
        }

        if (shouldRender) this.doRender();
        if (shouldNotifyOutput) this.updateOutput();

        const width = context.mode.allocatedWidth;
        const height = context.mode.allocatedHeight;
        if (width > 0) this.container.style.width = `${width}px`;
        if (height > 0) this.container.style.height = `${height}px`;
    }

    public getOutputs(): IOutputs {
        try {
            this.rows = this.rows.map((row) => this.normalizeRow(row));
            return { footerFieldsOutput: JSON.stringify(this.rows) };
        } catch {
            return { footerFieldsOutput: "" };
        }
    }

    public destroy(): void {
        document.querySelectorAll(`[data-pcf-master-dd="${this.overlayNamespace}"]`).forEach((el) => el.remove());
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        if (parameter.raw === null || parameter.raw === undefined) return "";
        return String(parameter.raw);
    }

    // ─── Parsing ───────────────────────────────────────────────────────────────

    private parseFooterFields(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") { this.footerFields = {}; return; }
            this.footerFields = JSON.parse(jsonString) || {};
            this.rows = this.rows.map((row) => this.normalizeRow(row));
        } catch (e) {
            console.error("Error parsing footer fields JSON:", e);
            this.footerFields = {};
        }
    }

    private parseMasterItems(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") { this.masterDataCache = {}; return; }
            const parsed = JSON.parse(jsonString);
            this.masterDataCache = {};
            Object.keys(parsed).forEach((category) => {
                const cd = parsed[category];
                if (cd?.Items && Array.isArray(cd.Items)) {
                    this.masterDataCache[category] = cd.Items
                        .map((item: any) => typeof item === "string" ? item : typeof item === "object" && item !== null ? item.name || item.value || item.text || JSON.stringify(item) : String(item))
                        .filter((item: string) => item && item.trim() !== "");
                }
            });
        } catch (e) {
            console.error("Error parsing master items JSON:", e);
            this.masterDataCache = {};
        }
    }

    private parseRowValues(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") { this.rows = [this.createEmptyRow()]; return; }
            const parsed = JSON.parse(jsonString);
            if (Array.isArray(parsed) && parsed.length > 0) {
                this.rows = parsed.map((row) => this.normalizeRow(row));
            } else if (typeof parsed === "object") {
                this.rows = [this.normalizeRow(parsed)];
            } else {
                this.rows = [this.createEmptyRow()];
            }
        } catch (e) {
            console.error("Error parsing row values JSON:", e);
            this.rows = [this.createEmptyRow()];
        }
    }

    private createEmptyRow(): FooterRow {
        const row: FooterRow = {};
        Object.entries(this.footerFields).forEach(([fieldName, field]) => {
            row[fieldName] =
                field.type === "Boolean" ? false : field.type === "Date" ? null : "";
        });
        return row;
    }

    private normalizeRow(row: FooterRow): FooterRow {
        const fieldKeys = Object.keys(this.footerFields);
        if (fieldKeys.length === 0) return row;
        const normalized: FooterRow = {};
        fieldKeys.forEach((fieldName) => {
            const field = this.footerFields[fieldName];
            if (row && Object.prototype.hasOwnProperty.call(row, fieldName)) {
                let v = row[fieldName];
                if (field.type === "Number" && typeof v === "number") {
                    v = String(v);
                }
                normalized[fieldName] = v;
            } else {
                normalized[fieldName] =
                    field.type === "Boolean" ? false : field.type === "Date" ? null : "";
            }
        });
        return normalized;
    }

    // ─── Rendering orchestration ───────────────────────────────────────────────

    private doRender(): void {
        if (this.rows.length === 0) this.rows = [this.createEmptyRow()];
        else this.rows = this.rows.map((row) => this.normalizeRow(row));

        const ctx: RenderContext = {
            fontSize: this.fontSize,
            isViewMode: this.isViewMode,
            overlayNamespace: this.overlayNamespace,
            footerFields: this.footerFields,
            masterDataCache: this.masterDataCache,
            rows: this.rows,
            addRow: () => {
                this.rows.push(this.createEmptyRow());
                this.doRender();
                this.updateOutput();
            },
            deleteRow: (rowIndex: number) => {
                if (this.rows.length > 1) {
                    this.rows.splice(rowIndex, 1);
                    this.doRender();
                    this.updateOutput();
                }
            },
            updateRowValue: (rowIndex: number, fieldName: string, value: string | number | boolean | null) => {
                if (!this.rows[rowIndex]) this.rows[rowIndex] = this.createEmptyRow();
                this.rows[rowIndex] = this.normalizeRow(this.rows[rowIndex]);
                this.rows[rowIndex][fieldName] = value;
                this.updateOutput();
            },
        };

        render(this.container, ctx);
    }

    private updateOutput(): void {
        try {
            this.notifyOutputChanged();
        } catch (e) {
            console.error("Error updating output:", e);
        }
    }
}
