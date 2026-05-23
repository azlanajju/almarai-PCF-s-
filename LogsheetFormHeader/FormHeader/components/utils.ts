export function formatFieldName(name: string): string {
    return name
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (s) => s.toUpperCase())
        .trim();
}

export function loadInterFont(): void {
    if (document.head.querySelector("style[data-inter-font-header]")) return;
    const fontStyle = document.createElement("style");
    fontStyle.setAttribute("data-inter-font-header", "true");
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

export const MASTER_DATA_FALLBACK: { [key: string]: string[] } = {
    "Departments": ["HR", "IT", "Finance", "Operations", "Sales", "Marketing"],
    "Locations": ["New York", "London", "Tokyo", "Sydney", "Paris"],
    "Status": ["Active", "Inactive", "Pending", "Approved"],
};

export const DEFAULT_FIELD_BORDER = "#E5E7EB";
export const REQUIRED_EMPTY_BORDER = "#FF3B30";

export const SINGLE_LINE_TEXT_MAX_LENGTH = 255;
export const MULTI_LINE_TEXT_MAX_LENGTH = 2500;

export function clampSingleLineText(value: string): string {
    return value.length > SINGLE_LINE_TEXT_MAX_LENGTH ? value.slice(0, SINGLE_LINE_TEXT_MAX_LENGTH) : value;
}

export function applySingleLineTextMaxLength(input: HTMLInputElement): void {
    input.maxLength = SINGLE_LINE_TEXT_MAX_LENGTH;
}

export function getMasterCategoryForField(
    field: { type: string; data: string | string[] | boolean | null },
    masterFieldCategories: { [fieldName: string]: string },
    fieldName: string
): string {
    const fromConfig = masterFieldCategories[fieldName];
    if (fromConfig) return fromConfig;
    const d = typeof field.data === "string" ? field.data : "";
    return d;
}

export function getMasterOptionsForField(
    field: { type: string; data: string | string[] | boolean | null },
    masterDataCache: { [category: string]: string[] },
    masterFieldCategories: { [fieldName: string]: string },
    fieldName: string
): string[] {
    if (field.type !== "Master") return [];
    const category = getMasterCategoryForField(field, masterFieldCategories, fieldName);
    if (category && masterDataCache[category]) return masterDataCache[category];
    return MASTER_DATA_FALLBACK[category] || [];
}

/** All header fields are mandatory; returns whether the current value is valid. */
export function headerFieldHasValue(
    fieldName: string,
    field: { type: string; data: string | string[] | boolean | null },
    value: string | number | boolean | null | undefined,
    masterDataCache: { [category: string]: string[] },
    masterFieldCategories: { [fieldName: string]: string } = {}
): boolean {
    switch (field.type) {
        case "Boolean":
            return true;
        case "Date":
            if (value === null || value === undefined) return false;
            return String(value).trim() !== "";
        case "Number":
        case "Time":
        case "Text":
            if (value === null || value === undefined) return false;
            if (typeof value === "boolean") return false;
            return String(value).trim() !== "";
        case "Dropdown": {
            if (value === null || value === undefined) return false;
            if (typeof value === "boolean") return false;
            const s = String(value).trim();
            if (!s) return false;
            const options = Array.isArray(field.data) ? field.data : [];
            if (options.length === 0) return true;
            return options.includes(s);
        }
        case "Master": {
            if (value === null || value === undefined) return false;
            if (typeof value === "boolean") return false;
            const raw = String(value).trim();
            if (!raw) return false;
            const items = getMasterOptionsForField(field, masterDataCache, masterFieldCategories, fieldName);
            if (items.length > 0) {
                return items.some(
                    (opt) => opt.trim() === raw || opt.trim().toLowerCase() === raw.toLowerCase()
                );
            }
            return true;
        }
        default:
            if (value === null || value === undefined) return false;
            return String(value).trim() !== "";
    }
}
