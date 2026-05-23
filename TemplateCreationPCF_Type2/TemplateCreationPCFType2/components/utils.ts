export const PRIMARY_COLOR = "#002581";
export const DANGER_COLOR = "#FF3B30";

/** Master items output: only category names used by Master fields (form/cells) and header/footer Master fields — not the full catalog from inputs. */
export function buildMasterItemsOutputCsv(params: {
    fieldRows: Array<{ fieldtype?: string; cellfieldtype?: string; options?: string | null }>;
    headerFields?: Record<string, { type?: string; data?: unknown }>;
    footerFields?: Record<string, { type?: string; data?: unknown }>;
}): string {
    const set = new Set<string>();
    const add = (s: string | null | undefined) => {
        const t = (s ?? "").trim();
        if (t) set.add(t);
    };
    for (const row of params.fieldRows) {
        const ft = String(row.fieldtype ?? row.cellfieldtype ?? "").toLowerCase();
        if (ft === "master") add(row.options);
    }
    const scan = (rec?: Record<string, { type?: string; data?: unknown }>) => {
        if (!rec) return;
        for (const key of Object.keys(rec)) {
            const f = rec[key];
            if (f && String(f.type) === "Master" && typeof f.data === "string") add(f.data);
        }
    };
    scan(params.headerFields);
    scan(params.footerFields);
    return Array.from(set).sort((a, b) => a.localeCompare(b)).join(",");
}

export const FIELD_TYPES = [
    "text", "multilinetext", "number", "date", "time",
    "yesno", "dropdown", "checkbox", "attachment", "master",
];

export function generateGuid(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export function loadInterFont(): void {
    if (document.head.querySelector("style[data-inter-font]")) return;
    const fontStyle = document.createElement("style");
    fontStyle.setAttribute("data-inter-font", "true");
    let fontBasePath = "./assets/Inter/static/";
    try {
        const scripts = document.getElementsByTagName("script");
        if (scripts.length > 0) {
            const scriptSrc = scripts[scripts.length - 1].src;
            if (scriptSrc) {
                const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf("/"));
                fontBasePath = baseUrl + "/assets/Inter/static/";
            }
        }
    } catch { /* ignore */ }
    fontStyle.textContent = `
        @font-face { font-family: 'Inter'; font-weight: 400; font-display: swap;
            src: url('${fontBasePath}Inter_24pt-Regular.ttf') format('truetype'); }
        @font-face { font-family: 'Inter'; font-weight: 500; font-display: swap;
            src: url('${fontBasePath}Inter_24pt-Medium.ttf') format('truetype'); }
        @font-face { font-family: 'Inter'; font-weight: 600; font-display: swap;
            src: url('${fontBasePath}Inter_24pt-SemiBold.ttf') format('truetype'); }
    `;
    document.head.appendChild(fontStyle);
}

export function getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
    if (!parameter) return "";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = (parameter as any).raw;
    if (typeof raw === "string") return raw.trim();
    if (raw && typeof raw === "object") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (raw as any).value === "string") return (raw as any).value.trim();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (typeof (raw as any).val === "string") return (raw as any).val.trim();
        try { return JSON.stringify(raw); } catch { return ""; }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const paramStr = parameter as any;
    if (typeof paramStr === "string") return paramStr.trim();
    return "";
}

export const SINGLE_LINE_TEXT_MAX_LENGTH = 255;
export const MULTI_LINE_TEXT_MAX_LENGTH = 2500;

export function applySingleLineTextMaxLength(input: HTMLInputElement): void {
    input.maxLength = SINGLE_LINE_TEXT_MAX_LENGTH;
}

export function applyMultiLineTextMaxLength(textarea: HTMLTextAreaElement): void {
    textarea.maxLength = MULTI_LINE_TEXT_MAX_LENGTH;
}
