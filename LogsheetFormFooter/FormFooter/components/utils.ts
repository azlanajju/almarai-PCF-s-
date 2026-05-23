export const FIELD_NAME_MAP: { [key: string]: string } = {
    "keyFindings": "Key Findings",
    "findings": "Key Findings",
    "correctivePreventiveActions": "Corrective & Preventive Actions",
    "correctiveActions": "Corrective & Preventive Actions",
    "preventiveActions": "Corrective & Preventive Actions",
    "actions": "Corrective & Preventive Actions",
    "effectiveness": "Effectiveness",
    "evidence": "Evidence",
};

export const PLACEHOLDER_MAP: { [key: string]: string } = {
    "key findings": "Enter key findings...",
    "keyFindings": "Enter key findings...",
    "findings": "Enter key findings...",
    "corrective & preventive actions": "Enter corrective & preventive actions..",
    "correctivePreventiveActions": "Enter corrective & preventive actions..",
    "correctiveActions": "Enter corrective & preventive actions..",
    "preventiveActions": "Enter corrective & preventive actions..",
    "actions": "Enter corrective & preventive actions..",
    "effectiveness": "Enter effectiveness...",
    "evidence": "Enter evidence...",
};

export function formatFieldName(name: string): string {
    const lowerName = name.toLowerCase();
    if (FIELD_NAME_MAP[name]) return FIELD_NAME_MAP[name];
    for (const key in FIELD_NAME_MAP) {
        if (key.toLowerCase() === lowerName) return FIELD_NAME_MAP[key];
    }
    let formatted = name.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()).trim();
    if (formatted.toLowerCase().includes("corrective") && formatted.toLowerCase().includes("preventive")) {
        return "Corrective & Preventive Actions";
    }
    return formatted;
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

export function clampSingleLineText(value: string): string {
    return value.length > SINGLE_LINE_TEXT_MAX_LENGTH ? value.slice(0, SINGLE_LINE_TEXT_MAX_LENGTH) : value;
}

export function clampMultiLineText(value: string): string {
    return value.length > MULTI_LINE_TEXT_MAX_LENGTH ? value.slice(0, MULTI_LINE_TEXT_MAX_LENGTH) : value;
}

export function applySingleLineTextMaxLength(input: HTMLInputElement): void {
    input.maxLength = SINGLE_LINE_TEXT_MAX_LENGTH;
}

export function applyMultiLineTextMaxLength(textarea: HTMLTextAreaElement): void {
    textarea.maxLength = MULTI_LINE_TEXT_MAX_LENGTH;
}
