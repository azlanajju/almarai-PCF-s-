import { Field, FieldValue, MasterItemsData } from "./types";

export function generateGuid(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export const BIN_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 4H14" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.66675 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.33325 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const PRIMARY_COLOR = "#004687";
export const DANGER_COLOR = "#FF3B30";
export const HEADER_BG_COLOR = "rgb(245, 245, 247)";

export function getFileLinkFromMaster(
    masterData: MasterItemsData | null,
    _fieldLabel: string,
    fileId: string
): string | null {
    if (!masterData || !fileId) return null;
    const categoryKey = "Attachments";
    if (masterData[categoryKey]?.Items) {
        const items = masterData[categoryKey].Items;
        if (items.length > 0 && typeof items[0] === "object" && items[0] !== null && !Array.isArray(items[0])) {
            const fileItem = items.find(
                (item: any) => item && typeof item === "object" && "key" in item && item.key === fileId
            ) as { key: string; link: string } | undefined;
            if (fileItem && "link" in fileItem && typeof fileItem.link === "string") {
                return String(fileItem.link);
            }
        }
    }
    return null;
}

export function getFileNameFromMaster(masterData: MasterItemsData | null, fileId: string): string | null {
    if (!masterData || !fileId) return null;
    const categoryKey = "Attachments";
    if (masterData[categoryKey]?.Items) {
        const items = masterData[categoryKey].Items;
        if (items.length > 0 && typeof items[0] === "object" && items[0] !== null && !Array.isArray(items[0])) {
            const fileItem = items.find(
                (item: any) => item && typeof item === "object" && "key" in item && item.key === fileId
            ) as { key: string; name?: string } | undefined;
            if (fileItem && "name" in fileItem && typeof fileItem.name === "string" && fileItem.name.trim()) {
                return String(fileItem.name).trim();
            }
        }
    }
    return null;
}

/** Matches field map / Dataverse truthy patterns for required flags */
export function isFieldRequired(field: Field): boolean {
    const r = field.isRequired;
    return r === true || r === 1 || String(r) === "1";
}

/** String list for master dropdown fields (same resolution as LogSheet renderer). */
export function getMasterStringItemsForField(field: Field, masterData: MasterItemsData | null): string[] {
    if (!masterData) return [];
    let categoryKey: string | undefined;
    if (field.options) {
        categoryKey = Object.keys(masterData).find(
            (key) => key.toLowerCase() === String(field.options).toLowerCase()
        );
    }
    if (!categoryKey) {
        categoryKey = Object.keys(masterData).find(
            (key) => key.toLowerCase() === field.fieldLabel.toLowerCase()
        );
    }
    if (categoryKey && masterData[categoryKey]?.Items) {
        const mi = masterData[categoryKey].Items;
        if (mi.length > 0 && typeof mi[0] === "string") return mi as string[];
    }
    return [];
}

export function fieldValueHasValue(
    field: Field,
    fv: FieldValue,
    masterItemsData?: MasterItemsData | null
): boolean {
    const type = (field.fieldType || "").toLowerCase();
    if (type === "master") {
        const raw = fv.value;
        if (raw === null || raw === undefined || String(raw).trim() === "") return false;
        const items = getMasterStringItemsForField(field, masterItemsData ?? null);
        if (items.length === 0) return false;
        return items.some((i) => i === String(raw).trim());
    }
    if (type === "attachment" || type === "file") return !!(fv.value || fv._fileData);
    if (type === "checkbox") return true;
    if (type === "yesno") {
        if (fv.value === null || fv.value === undefined) return false;
        const v = String(fv.value).trim().toLowerCase();
        return v === "yes" || v === "no";
    }
    if (type === "number" || type === "continuous") {
        if (fv.value === null || fv.value === undefined) return false;
        if (typeof fv.value === "string" && fv.value.trim() === "") return false;
        const n = Number(fv.value);
        return !Number.isNaN(n);
    }
    return fv.value !== null && fv.value !== undefined && String(fv.value).trim() !== "";
}

/** Empty numeric cells use null (not 0) so required borders work until the user enters a value */
export function getDefaultValue(fieldType: string): string | number | boolean | null {
    const type = fieldType.toLowerCase();
    switch (type) {
        case "number": case "continuous": return null;
        case "yesno": case "checkbox": return false;
        default: return null;
    }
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

export const SINGLE_LINE_TEXT_MAX_LENGTH = 255;
export const MULTI_LINE_TEXT_MAX_LENGTH = 2500;

export function isMultiLineTextFieldType(fieldType: string): boolean {
    const t = fieldType.toLowerCase();
    return t === "multilinetext" || t === "textarea";
}

export function isSingleLineTextFieldType(fieldType: string): boolean {
    const t = fieldType.toLowerCase();
    return t === "text" || t === "textinput";
}

export function clampSingleLineText(value: string): string {
    return value.length > SINGLE_LINE_TEXT_MAX_LENGTH ? value.slice(0, SINGLE_LINE_TEXT_MAX_LENGTH) : value;
}

export function clampMultiLineText(value: string): string {
    return value.length > MULTI_LINE_TEXT_MAX_LENGTH ? value.slice(0, MULTI_LINE_TEXT_MAX_LENGTH) : value;
}

export function clampFormTextValue(value: string, fieldType: string): string {
    if (isMultiLineTextFieldType(fieldType)) return clampMultiLineText(value);
    if (isSingleLineTextFieldType(fieldType)) return clampSingleLineText(value);
    return value;
}

export function applySingleLineTextMaxLength(input: HTMLInputElement): void {
    input.maxLength = SINGLE_LINE_TEXT_MAX_LENGTH;
}

export function applyMultiLineTextMaxLength(textarea: HTMLTextAreaElement): void {
    textarea.maxLength = MULTI_LINE_TEXT_MAX_LENGTH;
}

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENT_SIZE_LABEL = "10 MB";

export function isAttachmentFileTooLarge(file: File): boolean {
    return file.size > MAX_ATTACHMENT_SIZE_BYTES;
}

export function getAttachmentFileTooLargeMessage(): string {
    return `File size must not exceed ${MAX_ATTACHMENT_SIZE_LABEL}. Please choose a smaller file.`;
}
