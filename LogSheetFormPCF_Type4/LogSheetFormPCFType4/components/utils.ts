import { Field, FieldValue, MasterItemsData } from "./types";

export function generateGuid(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export const PRIMARY_COLOR = "#004687";
export const DANGER_COLOR = "#FF3B30";
export const NOTE_COLOR = "#155DFC";

export function getFileLinkFromMaster(
    masterData: MasterItemsData | null,
    _fieldLabel: string,
    fileId: string
): string | null {
    if (!masterData || !fileId) return null;
    const categoryKey = Object.keys(masterData).find((k) => {
        const n = k.trim().toLowerCase();
        return n === "attachments" || n === "attachment";
    });
    if (!categoryKey || !masterData[categoryKey]?.Items) return null;
    const items = masterData[categoryKey].Items;
    if (items.length === 0 || typeof items[0] !== "object" || items[0] === null || Array.isArray(items[0])) return null;
    const normalizedId = String(fileId).trim().toLowerCase();
    const fileItem = items.find((item: any) => {
        if (!item || typeof item !== "object") return false;
        const itemId = item.key ?? item.fileId ?? item.fileid ?? item.id;
        return itemId != null && String(itemId).trim().toLowerCase() === normalizedId;
    }) as Record<string, unknown> | undefined;
    if (fileItem) {
        const link = fileItem.link ?? fileItem.url ?? fileItem.fileUrl ?? fileItem.path;
        if (typeof link === "string" && link.trim()) return link.trim();
    }
    return null;
}

export function getFileNameFromMaster(masterData: MasterItemsData | null, fileId: string): string | null {
    if (!masterData || !fileId) return null;
    const categoryKey = Object.keys(masterData).find((k) => {
        const n = k.trim().toLowerCase();
        return n === "attachments" || n === "attachment";
    });
    if (!categoryKey || !masterData[categoryKey]?.Items) return null;
    const items = masterData[categoryKey].Items;
    if (items.length === 0 || typeof items[0] !== "object" || items[0] === null || Array.isArray(items[0])) return null;
    const normalizedId = String(fileId).trim().toLowerCase();
    const fileItem = items.find((item: any) => {
        if (!item || typeof item !== "object") return false;
        const itemId = item.key ?? item.fileId ?? item.fileid ?? item.id;
        return itemId != null && String(itemId).trim().toLowerCase() === normalizedId;
    }) as Record<string, unknown> | undefined;
    if (fileItem) {
        const name = fileItem.name ?? fileItem.fileName ?? fileItem.filename;
        if (typeof name === "string" && name.trim()) return name.trim();
    }
    return null;
}

export function fieldHasValue(field: Field, fieldValue: FieldValue | undefined): boolean {
    if (!fieldValue) return false;
    if (field.fieldType.toLowerCase() === "attachment" || field.fieldType.toLowerCase() === "file") {
        if (fieldValue._fileData) return true;
        if (fieldValue.value && typeof fieldValue.value === "string") {
            const str = String(fieldValue.value).trim();
            if (str.length > 20 && str.includes("-")) return true;
        }
        return false;
    }
    if (fieldValue.value === null || fieldValue.value === undefined || fieldValue.value === "") return false;
    if (typeof fieldValue.value === "boolean") return true;
    return String(fieldValue.value).trim() !== "";
}

export function getDefaultValue(fieldType: string): string | number | boolean | null {
    const type = fieldType.toLowerCase();
    if (type === "number" || type === "continuous") return 0;
    if (type === "yesno" || type === "checkbox") return false;
    if (type === "selections") return "";
    return null;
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
