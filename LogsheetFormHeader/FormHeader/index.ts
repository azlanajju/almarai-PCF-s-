import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { HeaderField, HeaderFields, RenderContext } from "./components/types";
import { loadInterFont } from "./components/utils";
import { render as rendererRender } from "./components/renderer";

export class ALMFormHeaderV1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private readonly overlayNamespace = `hdr-${Math.random().toString(36).slice(2)}`;
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private headerFields: HeaderFields = {};
    private lastHeaderFieldsJson: string = "";
    private masterDataCache: { [category: string]: string[] } = {};
    private lastMasterItemsJson: string = "";
    private fieldValues: { [fieldName: string]: string | number | boolean | null } = {};
    private lastValuesJson: string = "";
    private fieldCount: number = 0;
    private rowCount: number = 0;
    private lastAllocatedWidth: number = 0;
    private lastDisplayMode: string = "";
    private lastFontSize: number = -1;

    private get isViewMode(): boolean {
        const mode = this.getParameterString(this.context?.parameters?.displayMode).trim().toLowerCase();
        return mode === "view" || mode === "readonly";
    }

    private get fontSize(): number {
        const raw = this.getParameterString(this.context?.parameters?.fontSize).trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return (isNaN(n) || n < 6 || n > 72) ? 10 : n;
    }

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

        this.container.style.cssText = `
            width: 100%; height: 100%; display: flex; flex-direction: column;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
                         'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #ffffff; box-sizing: border-box; overflow: visible;
        `;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const headerFieldsJson = this.getParameterString(context.parameters.headerFieldsJson);
        const masterItemsJson = this.getParameterString(context.parameters.masterItemsJson);
        const valuesJson = this.getParameterString(context.parameters.valuesJson);

        let shouldRender = false;

        if (headerFieldsJson !== this.lastHeaderFieldsJson) {
            this.lastHeaderFieldsJson = headerFieldsJson;
            this.parseHeaderFields(headerFieldsJson);
            shouldRender = true;
        }

        if (masterItemsJson !== this.lastMasterItemsJson) {
            this.lastMasterItemsJson = masterItemsJson;
            this.parseMasterItems(masterItemsJson);
            shouldRender = true;
        }

        if (valuesJson !== this.lastValuesJson) {
            this.lastValuesJson = valuesJson;
            this.parseFieldValues(valuesJson);
            shouldRender = true;
        }

        const displayMode = this.getParameterString(context.parameters.displayMode);
        const fontSize = this.fontSize;
        if (displayMode !== this.lastDisplayMode || fontSize !== this.lastFontSize) {
            this.lastDisplayMode = displayMode;
            this.lastFontSize = fontSize;
            shouldRender = true;
        }

        if (shouldRender) {
            this.doRender();
        }

        const width = context.mode.allocatedWidth;
        const height = context.mode.allocatedHeight;
        if (width > 0) this.container.style.width = `${width}px`;
        if (height > 0) this.container.style.height = `${height}px`;

        const prevRowCount = this.rowCount;
        const availableWidth = this.getGridAvailableWidth(width);
        this.computeRowCount(availableWidth);
        if (this.rowCount !== prevRowCount) {
            this.updateOutput();
        }
    }

    private getGridAvailableWidth(allocatedWidth: number): number {
        if (allocatedWidth > 80) {
            return allocatedWidth - 80;
        }
        const grid = this.container?.querySelector("[data-header-grid]") as HTMLElement | null;
        if (grid?.clientWidth && grid.clientWidth > 0) {
            return grid.clientWidth;
        }
        return 900;
    }

    private computeRowCount(availableWidth: number): void {
        this.lastAllocatedWidth = availableWidth;
        const n = this.fieldCount;
        if (n <= 0) { this.rowCount = 0; return; }
        const minColWidth = 280;
        const gap = 20;
        const columns = Math.max(1, Math.floor((availableWidth + gap) / (minColWidth + gap)));
        this.rowCount = Math.ceil(n / columns);
    }

    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        if (parameter.raw === null || parameter.raw === undefined) return "";
        return String(parameter.raw);
    }

    private parseHeaderFields(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.headerFields = {};
                this.fieldCount = 0;
                this.updateOutput();
                return;
            }
            const parsed = JSON.parse(jsonString);
            this.headerFields = parsed || {};
            this.fieldCount = Object.keys(this.headerFields).length;
            this.normalizeHeaderFields();
            this.normalizeFieldValues();
            this.updateOutput();
        } catch (error) {
            console.error("Error parsing header fields JSON:", error);
            this.headerFields = {};
            this.fieldCount = 0;
            this.updateOutput();
        }
    }

    private parseMasterItems(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.masterDataCache = {};
                return;
            }
            const parsed = JSON.parse(jsonString);
            this.masterDataCache = {};
            Object.keys(parsed).forEach((category) => {
                const categoryData = parsed[category];
                if (categoryData && categoryData.Items && Array.isArray(categoryData.Items)) {
                    this.masterDataCache[category] = categoryData.Items
                        .map((item: string | Record<string, string>) => {
                            if (typeof item === "string") return item;
                            if (typeof item === "object" && item !== null) {
                                return item.name || item.value || item.text || JSON.stringify(item);
                            }
                            return String(item);
                        })
                        .filter((item: string) => item && item.trim() !== "");
                }
            });
        } catch (error) {
            console.error("Error parsing master items JSON:", error);
            this.masterDataCache = {};
        }
    }

    private parseFieldValues(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.fieldValues = {};
                this.normalizeFieldValues();
                return;
            }
            const parsed = JSON.parse(jsonString);
            this.fieldValues = parsed || {};
            this.normalizeFieldValues();
        } catch (error) {
            console.error("Error parsing field values JSON:", error);
            this.fieldValues = {};
            this.normalizeFieldValues();
        }
    }

    private normalizeHeaderFields(): void {
        Object.keys(this.headerFields).forEach((fieldName) => {
            const field: HeaderField = this.headerFields[fieldName];
            if (field.data === undefined || field.data === null) {
                switch (field.type) {
                    case "Boolean": field.data = false; break;
                    case "Date":    field.data = null; break;
                    case "Number":
                    case "Time":    field.data = ""; break;
                    default:        field.data = ""; break;
                }
            }
        });
    }

    private normalizeFieldValues(): void {
        const fieldKeys = Object.keys(this.headerFields);
        if (fieldKeys.length === 0) return;
        fieldKeys.forEach((fieldName) => {
            const field: HeaderField = this.headerFields[fieldName];
            if (!Object.prototype.hasOwnProperty.call(this.fieldValues, fieldName)) {
                switch (field.type) {
                    case "Boolean": this.fieldValues[fieldName] = false; break;
                    case "Date":    this.fieldValues[fieldName] = null; break;
                    case "Number":
                    case "Time":    this.fieldValues[fieldName] = ""; break;
                    default:        this.fieldValues[fieldName] = ""; break;
                }
            }
        });
    }

    private getNormalizedOutput(): { [fieldName: string]: string | boolean | null } {
        const out: { [fieldName: string]: string | boolean | null } = {};
        const fieldKeys = Object.keys(this.headerFields);
        if (fieldKeys.length === 0) return {};
        fieldKeys.forEach((fieldName) => {
            const field: HeaderField = this.headerFields[fieldName];
            if (Object.prototype.hasOwnProperty.call(this.fieldValues, fieldName)) {
                const v = this.fieldValues[fieldName];
                if (field.type === "Number" || field.type === "Time") {
                    if (v === null || v === undefined) out[fieldName] = "";
                    else if (typeof v === "boolean") out[fieldName] = "";
                    else out[fieldName] = String(v);
                } else {
                    out[fieldName] = v as string | boolean | null;
                }
            } else if (field.data !== undefined && field.data !== null) {
                if (field.type === "Boolean") out[fieldName] = typeof field.data === "boolean" ? field.data : false;
                else if (field.type === "Date") out[fieldName] = typeof field.data === "string" ? field.data : null;
                else if (field.type === "Number") out[fieldName] = String(field.data);
                else if (field.type === "Time") out[fieldName] = typeof field.data === "string" ? field.data : "";
                else out[fieldName] = String(field.data);
            } else {
                switch (field.type) {
                    case "Boolean": out[fieldName] = false; break;
                    case "Date":    out[fieldName] = null; break;
                    case "Number":
                    case "Time":    out[fieldName] = ""; break;
                    default:        out[fieldName] = ""; break;
                }
            }
        });
        return out;
    }

    private doRender(): void {
        loadInterFont();
        const ctx: RenderContext = {
            fontSize: this.fontSize,
            isViewMode: this.isViewMode,
            overlayNamespace: this.overlayNamespace,
            headerFields: this.headerFields,
            masterDataCache: this.masterDataCache,
            fieldValues: this.fieldValues,
            updateFieldValue: (fieldName: string, value: string | boolean | null) => {
                this.headerFields[fieldName].data = value;
                this.fieldValues[fieldName] = value;
                this.updateOutput();
            },
        };
        rendererRender(this.container, ctx);
    }

    private updateOutput(): void {
        try {
            this.notifyOutputChanged();
        } catch (error) {
            console.error("Error updating output:", error);
        }
    }

    public getOutputs(): IOutputs {
        try {
            this.normalizeFieldValues();
            const normalizedOutput = this.getNormalizedOutput();
            const outputJson = JSON.stringify(normalizedOutput);
            this.fieldCount = Object.keys(this.headerFields).length;
            const availableWidth = this.lastAllocatedWidth > 0 ? this.lastAllocatedWidth : this.getGridAvailableWidth(0);
            this.computeRowCount(availableWidth);
            return {
                headerFieldsOutput: outputJson,
                fieldCountOutput: this.fieldCount,
                rowCountOutput: this.rowCount,
            };
        } catch (error) {
            console.error("Error getting outputs:", error);
            return { headerFieldsOutput: "", fieldCountOutput: 0, rowCountOutput: 0 };
        }
    }

    public destroy(): void {
        document.querySelectorAll(`[data-pcf-master-dd="${this.overlayNamespace}"]`).forEach((el) => el.remove());
    }
}
