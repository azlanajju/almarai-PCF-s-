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
