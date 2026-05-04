import { IInputs, IOutputs } from "./generated/ManifestTypes";

type Dict = Record<string, unknown>;

export class LogsheetJSONData implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private notifyOutputChanged!: () => void;
    private rootContainer!: HTMLDivElement;
    private statusLabel!: HTMLDivElement;
    private downloadButton!: HTMLButtonElement;

    private summaryOutput = "";
    private recordCountOutput = 0;
    private downloadFormatOutput = "";

    public init(
        _context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        _state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.notifyOutputChanged = notifyOutputChanged;
        this.rootContainer = container;
        this.rootContainer.innerHTML = "";
        this.rootContainer.style.padding = "10px";
        this.rootContainer.style.fontFamily = "Segoe UI, Arial, sans-serif";

        this.statusLabel = document.createElement("div");
        this.statusLabel.style.marginBottom = "10px";
        this.statusLabel.style.color = "#1f2937";

        this.downloadButton = document.createElement("button");
        this.downloadButton.textContent = "Download Report";
        this.downloadButton.style.padding = "8px 14px";
        this.downloadButton.style.border = "1px solid #2563eb";
        this.downloadButton.style.borderRadius = "6px";
        this.downloadButton.style.background = "#2563eb";
        this.downloadButton.style.color = "#ffffff";
        this.downloadButton.style.cursor = "pointer";

        this.rootContainer.append(this.statusLabel, this.downloadButton);
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        const formType = this.toSafeString(context.parameters.formType.raw).toLowerCase().trim();
        const reportType = this.resolveReportType(
            formType,
            this.toSafeString(context.parameters.templatesJson.raw)
        );

        const format = this.getDownloadFormatForType(reportType);
        this.downloadFormatOutput = format;

        const reportRows = this.generateRowsByType(reportType, context);
        this.recordCountOutput = reportRows.length;
        this.summaryOutput = `${reportType.toUpperCase()} report ready with ${reportRows.length} row(s)`;
        this.statusLabel.textContent = `${this.summaryOutput} | Format: ${format.toUpperCase()}`;

        this.downloadButton.onclick = () => {
            if (reportRows.length === 0) {
                this.statusLabel.textContent = `No records found for ${reportType.toUpperCase()}.`;
                return;
            }
            this.downloadRows(reportRows, reportType, format);
            this.statusLabel.textContent = `Downloaded ${reportRows.length} row(s) as ${format.toUpperCase()}.`;
        };

        this.notifyOutputChanged();
    }

    public getOutputs(): IOutputs {
        return {
            reportSummary: this.summaryOutput,
            recordCount: this.recordCountOutput,
            downloadFormat: this.downloadFormatOutput
        };
    }

    public destroy(): void {
        if (this.downloadButton) {
            this.downloadButton.onclick = null;
        }
    }

    private toSafeString(value: unknown): string {
        return typeof value === "string" ? value : "";
    }

    private parseArray(text: string): Dict[] {
        if (!text.trim()) {
            return [];
        }
        try {
            const parsed = JSON.parse(text) as unknown;
            if (Array.isArray(parsed)) {
                return parsed.filter((x): x is Dict => typeof x === "object" && x !== null);
            }
            if (typeof parsed === "object" && parsed !== null) {
                return [parsed as Dict];
            }
            return [];
        } catch {
            return [];
        }
    }

    private resolveReportType(formType: string, templatesJson: string): "type1" | "type2" | "type3" | "type4" {
        if (formType === "type1" || formType === "type2" || formType === "type3" || formType === "type4") {
            return formType;
        }

        const templates = this.parseArray(templatesJson);
        const firstTemplate = templates[0] ?? {};
        const templateType = this.toSafeString(firstTemplate.templatetype).toLowerCase();
        if (templateType.includes("type2")) return "type2";
        if (templateType.includes("type3")) return "type3";
        if (templateType.includes("type4")) return "type4";
        return "type1";
    }

    private getDownloadFormatForType(type: "type1" | "type2" | "type3" | "type4"): "csv" | "excel" {
        if (type === "type2" || type === "type4") {
            return "excel";
        }
        return "csv";
    }

    private generateRowsByType(type: "type1" | "type2" | "type3" | "type4", context: ComponentFramework.Context<IInputs>): Dict[] {
        const values = this.parseArray(this.toSafeString(context.parameters.valuesJson.raw));
        const templates = this.parseArray(this.toSafeString(context.parameters.templatesJson.raw));
        const sections = this.parseArray(this.toSafeString(context.parameters.sectionsJson.raw));
        const pages = this.parseArray(this.toSafeString(context.parameters.pagesJson.raw));
        const fieldMaps = this.parseArray(this.toSafeString(context.parameters.fieldMapsJson.raw));
        const cells = this.parseArray(this.toSafeString(context.parameters.cellsJson.raw));

        if (type === "type2") {
            return this.buildType2Rows(values, templates, sections, cells);
        }
        if (type === "type3") {
            return this.buildType3Rows(values, templates, sections);
        }
        if (type === "type4") {
            return this.buildType4Rows(values, templates, pages, sections, fieldMaps);
        }
        return this.buildType1Rows(values, templates, sections, fieldMaps);
    }

    private buildType1Rows(values: Dict[], templates: Dict[], sections: Dict[], fieldMaps: Dict[]): Dict[] {
        const rows: Dict[] = [];
        const sectionNames = new Map<string, string>();
        for (const section of sections) {
            sectionNames.set(this.toSafeString(section.sectionid), this.toSafeString(section.sectionname));
        }

        for (const entry of values) {
            const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
            for (const item of entryValues) {
                rows.push({
                    formType: "Type1",
                    template: this.toSafeString(entry.templatename) || this.toSafeString(templates[0]?.lstemplatename),
                    entryId: this.toSafeString(entry.entryid),
                    section: this.toSafeString(item.sectionname) || sectionNames.get(this.toSafeString(item.sectionid)) || "",
                    field: this.toSafeString(item.fieldlabel),
                    value: item.value ?? "",
                    submittedBy: this.toSafeString(entry.submittedby),
                    submittedAt: this.toSafeString(entry.submittedat),
                    fieldCountInTemplate: fieldMaps.length
                });
            }
        }
        return rows;
    }

    private buildType2Rows(values: Dict[], templates: Dict[], sections: Dict[], cells: Dict[]): Dict[] {
        const rows: Dict[] = [];
        const sectionSort = new Map<string, number>();
        for (const section of sections) {
            sectionSort.set(this.toSafeString(section.sectionid), Number(section.sortorder) || 0);
        }

        for (const entry of values) {
            const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
            for (const item of entryValues) {
                rows.push({
                    formType: "Type2",
                    template: this.toSafeString(entry.templatename) || this.toSafeString(templates[0]?.lstemplatename),
                    entryId: this.toSafeString(entry.entryid),
                    section: this.toSafeString(item.sectionname),
                    sectionSortOrder: sectionSort.get(this.toSafeString(item.sectionid)) ?? "",
                    rowCellId: this.toSafeString(item.rowcellid),
                    column: this.toSafeString(item.cellname),
                    value: item.value ?? "",
                    submittedBy: this.toSafeString(entry.submittedby),
                    submittedAt: this.toSafeString(entry.submittedat),
                    definedCellCount: cells.length
                });
            }
        }
        return rows;
    }

    private buildType3Rows(values: Dict[], templates: Dict[], sections: Dict[]): Dict[] {
        const rows: Dict[] = [];
        for (const entry of values) {
            const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
            for (const item of entryValues) {
                rows.push({
                    formType: "Type3",
                    template: this.toSafeString(entry.templatename) || this.toSafeString(templates[0]?.templatename),
                    entryId: this.toSafeString(entry.entryid),
                    section: this.toSafeString(item.sectionname),
                    field: this.toSafeString(item.fieldlabel),
                    column: this.toSafeString(item.columnid),
                    value: item.value ?? "",
                    submittedBy: this.toSafeString(entry.submittedby),
                    submittedAt: this.toSafeString(entry.submittedat),
                    sectionCount: sections.length
                });
            }
        }
        return rows;
    }

    private buildType4Rows(values: Dict[], templates: Dict[], pages: Dict[], sections: Dict[], fieldMaps: Dict[]): Dict[] {
        const rows: Dict[] = [];
        const sectionToPage = new Map<string, string>();
        const pageNames = new Map<string, string>();
        for (const page of pages) {
            pageNames.set(this.toSafeString(page.pageid), this.toSafeString(page.pagename));
        }
        for (const section of sections) {
            sectionToPage.set(this.toSafeString(section.sectionname), this.toSafeString(section.pageid));
        }

        for (const entry of values) {
            const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
            for (const item of entryValues) {
                const pageId = sectionToPage.get(this.toSafeString(item.sectionname)) || "";
                rows.push({
                    formType: "Type4",
                    template: this.toSafeString(entry.templatename) || this.toSafeString(templates[0]?.lstemplatename),
                    entryId: this.toSafeString(entry.entryid),
                    page: pageNames.get(pageId) || "",
                    section: this.toSafeString(item.sectionname),
                    field: this.toSafeString(item.fieldlabel),
                    value: item.value ?? "",
                    submittedBy: this.toSafeString(entry.submittedby),
                    submittedAt: this.toSafeString(entry.submittedat),
                    definedFieldCount: fieldMaps.length
                });
            }
        }
        return rows;
    }

    private downloadRows(rows: Dict[], reportType: string, format: "csv" | "excel"): void {
        const fileName = `${reportType}_report_${new Date().toISOString().slice(0, 10)}`;
        if (format === "excel") {
            const excelContent = this.toExcelHtml(rows);
            this.triggerDownload(new Blob([excelContent], { type: "application/vnd.ms-excel;charset=utf-8;" }), `${fileName}.xls`);
            return;
        }

        const csvContent = this.toCsv(rows);
        this.triggerDownload(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }), `${fileName}.csv`);
    }

    private toCsv(rows: Dict[]): string {
        const headers = this.collectHeaders(rows);
        const lines = [headers.join(",")];
        for (const row of rows) {
            const values = headers.map((header) => this.escapeCsvCell(row[header]));
            lines.push(values.join(","));
        }
        return lines.join("\r\n");
    }

    private toExcelHtml(rows: Dict[]): string {
        const headers = this.collectHeaders(rows);
        const thead = `<tr>${headers.map((h) => `<th>${this.escapeHtml(h)}</th>`).join("")}</tr>`;
        const tbody = rows
            .map((row) => {
                const cells = headers.map((h) => `<td>${this.escapeHtml(this.valueToString(row[h]))}</td>`).join("");
                return `<tr>${cells}</tr>`;
            })
            .join("");

        return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><table border="1">${thead}${tbody}</table></body></html>`;
    }

    private collectHeaders(rows: Dict[]): string[] {
        const headerSet = new Set<string>();
        for (const row of rows) {
            for (const key of Object.keys(row)) {
                headerSet.add(key);
            }
        }
        return Array.from(headerSet);
    }

    private valueToString(value: unknown): string {
        if (value === null || value === undefined) return "";
        if (typeof value === "string") return value;
        if (typeof value === "number" || typeof value === "boolean") return String(value);
        try {
            return JSON.stringify(value);
        } catch {
            return "";
        }
    }

    private escapeCsvCell(value: unknown): string {
        const text = this.valueToString(value).replace(/"/g, "\"\"");
        return `"${text}"`;
    }

    private escapeHtml(value: string): string {
        return value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    private triggerDownload(blob: Blob, fileName: string): void {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        anchor.style.display = "none";
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
    }
}
