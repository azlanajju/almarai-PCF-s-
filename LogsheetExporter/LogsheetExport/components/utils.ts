import { ChromeField, ChromeFields, Dict, FormType, ParsedInputs } from "./types";

export function toSafeString(value: unknown): string {
    return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function parseArray(text: string): Dict[] {
    if (!text.trim()) return [];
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

export function parseObject(text: string): Dict {
    if (!text.trim()) return {};
    try {
        const parsed = JSON.parse(text) as unknown;
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            return parsed as Dict;
        }
        return {};
    } catch {
        return {};
    }
}

export function parseChromeFields(text: string): ChromeFields {
    const obj = parseObject(text);
    const result: ChromeFields = {};
    for (const [key, raw] of Object.entries(obj)) {
        if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            const field = raw as Dict;
            result[key] = {
                type: toSafeString(field.type) || "Text",
                data: field.data
            };
        }
    }
    return result;
}

/** Footer values may be a single object or an array of row objects. */
export function parseFooterRows(text: string): Dict[] {
    if (!text.trim()) return [];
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

export function resolveFormType(formTypeRaw: string, templatesJson: string): FormType {
    const formType = formTypeRaw.toLowerCase().trim();
    if (formType === "type1" || formType === "type2" || formType === "type3" || formType === "type4") {
        return formType;
    }
    const templates = parseArray(templatesJson);
    const first = templates[0] ?? {};
    const templateType = (
        toSafeString(first.templatetype) ||
        toSafeString(first.templateType) ||
        toSafeString(first.TemplateType) ||
        ""
    ).toLowerCase();
    if (templateType.includes("type2")) return "type2";
    if (templateType.includes("type3")) return "type3";
    if (templateType.includes("type4")) return "type4";
    return "type1";
}

export function getTemplateName(templates: Dict[], entry?: Dict): string {
    return (
        toSafeString(entry?.templatename) ||
        toSafeString(templates[0]?.lstemplatename) ||
        toSafeString(templates[0]?.templatename) ||
        "Log Sheet"
    );
}

export function getTemplateInstructions(templates: Dict[]): string {
    return toSafeString(templates[0]?.instructions) || toSafeString(templates[0]?.description);
}

export function valueToDisplay(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    if (Array.isArray(value)) return value.map((v) => valueToDisplay(v)).filter(Boolean).join(", ");
    try {
        return JSON.stringify(value);
    } catch {
        return "";
    }
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/** camelCase / PascalCase → display label (matches Form Header formatFieldName). */
export function formatFieldName(fieldName: string): string {
    if (!fieldName) return "";
    return fieldName
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (s) => s.toUpperCase())
        .trim();
}

export function countValueRows(values: Dict[]): number {
    let count = 0;
    for (const entry of values) {
        const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
        count += entryValues.length;
    }
    return count;
}

export function chromeFieldDisplayValue(field: ChromeField | undefined, value: unknown): string {
    if (value === null || value === undefined || value === "") {
        // Fall back to schema default data when useful (e.g. boolean false still shown)
        if (field?.type === "Boolean" && typeof field.data === "boolean") {
            return field.data ? "Yes" : "No";
        }
        return "";
    }
    if (field?.type === "Boolean" || typeof value === "boolean") {
        return value === true || String(value).toLowerCase() === "true" ? "Yes" : "No";
    }
    if (Array.isArray(value)) {
        return value.map((v) => valueToDisplay(v)).join(", ");
    }
    return valueToDisplay(value);
}

/** PascalCase / camelCase key → readable label (LogsheetID → Logsheet ID). */
export function formatGeneralKey(key: string): string {
    if (!key) return "";
    return key
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .trim();
}

/** Title-case a key findings column key (e.g. "customer no" → "Customer No"). */
export function formatKeyFindingsColumn(key: string): string {
    if (!key) return "";
    return key
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ""))
        .join(" ");
}

export function formatGeneralValue(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") {
        // Show ISO datetimes in a shorter readable form when possible
        const iso = Date.parse(value);
        if (!Number.isNaN(iso) && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
            try {
                return new Date(value).toLocaleString();
            } catch {
                return value;
            }
        }
        return value;
    }
    return valueToDisplay(value);
}

export function parseInputs(
    formType: string,
    templatesJson: string,
    pagesJson: string,
    sectionsJson: string,
    fieldMapsJson: string,
    cellsJson: string,
    valuesJson: string,
    masterItemsJson: string,
    themeColor: string,
    generalInputJson: string,
    headerFieldsJson: string,
    headerValuesJson: string,
    footerFieldsJson: string,
    footerValuesJson: string,
    keyFindingsValuesJson = ""
): ParsedInputs {
    return {
        formType: resolveFormType(formType, templatesJson),
        templates: parseArray(templatesJson),
        pages: parseArray(pagesJson),
        sections: parseArray(sectionsJson),
        fieldMaps: parseArray(fieldMapsJson),
        cells: parseArray(cellsJson),
        values: parseArray(valuesJson),
        masterItemsJson,
        themeColor: themeColor.trim() || "#004687",
        generalInput: parseObject(generalInputJson),
        headerFields: parseChromeFields(headerFieldsJson),
        headerValues: parseObject(headerValuesJson),
        footerFields: parseChromeFields(footerFieldsJson),
        footerRows: parseFooterRows(footerValuesJson),
        keyFindingsRows: parseArray(keyFindingsValuesJson)
    };
}
