import { Field, FieldValue, MasterItemsData } from "./types";

export function generateGuid(): string {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export const BIN_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 4H14" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.66675 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.33325 7.33334V11.3333" stroke="currentColor" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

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

/** String options for a master field category (same resolution as the form dropdown). */
export function getMasterStringItems(field: Field, masterData: MasterItemsData | null): string[] {
    if (!masterData) return [];
    const masterCategory = (field.options && String(field.options).trim()) || field.fieldLabel;
    const categoryKey = Object.keys(masterData).find(
        (key) => key.toLowerCase() === masterCategory.toLowerCase()
    );
    if (!categoryKey || !masterData[categoryKey]?.Items) return [];
    const masterItems = masterData[categoryKey].Items;
    if (masterItems.length > 0 && typeof masterItems[0] === "string") {
        return masterItems as string[];
    }
    return [];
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

export function fieldHasValue(
    field: Field,
    fieldValue: FieldValue | undefined,
    masterItemsData?: MasterItemsData | null
): boolean {
    if (!fieldValue) return false;
    const type = field.fieldType.toLowerCase();
    if (type === "attachment" || type === "file") {
        if (fieldValue._fileData) return true;
        if (fieldValue.value && typeof fieldValue.value === "string") {
            const s = String(fieldValue.value).trim();
            if (s.length > 20 && s.includes("-")) return true;
        }
        return false;
    }
    if (type === "master") {
        if (fieldValue.value === null || fieldValue.value === undefined) return false;
        const raw = String(fieldValue.value).trim();
        if (raw === "") return false;
        const items = getMasterStringItems(field, masterItemsData ?? null);
        if (items.length > 0) {
            return items.some(
                (opt) => opt.trim() === raw || opt.trim().toLowerCase() === raw.toLowerCase()
            );
        }
        return raw !== "";
    }
    if (fieldValue.value === null || fieldValue.value === undefined || fieldValue.value === "") return false;
    if (typeof fieldValue.value === "boolean") return true;
    return String(fieldValue.value).trim() !== "";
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
    } catch {
        fontBasePath = "./assets/Inter/static/";
    }
    fontStyle.textContent = `
        @font-face {
            font-family: 'Inter';
            font-style: normal;
            font-weight: 400;
            font-display: swap;
            src: url('${fontBasePath}Inter_24pt-Regular.ttf') format('truetype');
        }
        @font-face {
            font-family: 'Inter';
            font-style: normal;
            font-weight: 500;
            font-display: swap;
            src: url('${fontBasePath}Inter_24pt-Medium.ttf') format('truetype');
        }
        @font-face {
            font-family: 'Inter';
            font-style: normal;
            font-weight: 600;
            font-display: swap;
            src: url('${fontBasePath}Inter_24pt-SemiBold.ttf') format('truetype');
        }
    `;
    document.head.appendChild(fontStyle);
}

/** Max length for single-line text form fields. */
export const SINGLE_LINE_TEXT_MAX_LENGTH = 255;
/** Max length for multi-line text form fields. */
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

/** Maximum attachment upload size (10 MB). */
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENT_SIZE_LABEL = "10 MB";

export function isAttachmentFileTooLarge(file: File): boolean {
    return file.size > MAX_ATTACHMENT_SIZE_BYTES;
}

export function getAttachmentFileTooLargeMessage(): string {
    return `File size must not exceed ${MAX_ATTACHMENT_SIZE_LABEL}. Please choose a smaller file.`;
}
