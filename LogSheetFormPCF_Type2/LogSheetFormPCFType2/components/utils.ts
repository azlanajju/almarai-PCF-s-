import { Cell, CellValue, MasterItemsData } from "./types";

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
export const HEADER_BG_COLOR = "#004687";

export function getFileLinkFromMaster(
    masterData: MasterItemsData | null,
    _cellName: string,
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

export function cellHasValue(cell: Cell, cellValue: CellValue | undefined): boolean {
    if (!cellValue) return false;
    const type = cell.cellFieldType.toLowerCase();
    if (type === "attachment" || type === "file") {
        if (cellValue._fileData) return true;
        if (cellValue.value && typeof cellValue.value === "string") {
            const s = String(cellValue.value).trim();
            if (s.length > 20 && s.includes("-")) return true;
        }
        return false;
    }
    if (cellValue.value === null || cellValue.value === undefined || cellValue.value === "") return false;
    if (typeof cellValue.value === "boolean") return true;
    return String(cellValue.value).trim() !== "";
}

export function getDefaultValue(fieldType: string): string | number | boolean | null {
    const type = fieldType.toLowerCase();
    switch (type) {
        case "number":
        case "continuous":
            return 0;
        case "yesno":
            return null; // blank so required border shows until user selects
        case "checkbox":
            return false;
        case "attachment":
        case "file":
            return null;
        default:
            return null;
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
    } catch {
        fontBasePath = "./assets/Inter/static/";
    }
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
