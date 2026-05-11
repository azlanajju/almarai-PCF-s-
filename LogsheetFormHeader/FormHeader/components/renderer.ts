import { HeaderField, RenderContext } from "./types";
import { formatFieldName, MASTER_DATA_FALLBACK } from "./utils";

export function render(container: HTMLElement, ctx: RenderContext): void {
    document.querySelectorAll(`[data-pcf-master-dd="${ctx.overlayNamespace}"]`).forEach((el) => el.remove());
    container.innerHTML = "";
    const { headerFields, fontSize } = ctx;
    const fieldKeys = Object.keys(headerFields);

    const card = document.createElement("div");
    card.style.cssText = `
        background: white; border: 0.5px solid #E5E7EB; border-radius: 12px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin: 10px 20px; overflow: visible;
    `;

    if (fieldKeys.length === 0) {
        const msg = document.createElement("div");
        msg.textContent = "No header fields configured";
        msg.style.cssText = `padding: 20px; color: #9CA3AF; font-style: italic; font-family: 'Inter', sans-serif; text-align: center;`;
        card.appendChild(msg);
        container.appendChild(card);
        return;
    }

    const grid = document.createElement("div");
    grid.setAttribute("data-header-grid", "true");
    grid.style.cssText = `
        display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 20px; padding: 20px; align-items: start; width: 100%; box-sizing: border-box;
    `;

    fieldKeys.forEach((fieldName) => {
        const field = headerFields[fieldName];
        grid.appendChild(createFieldContainer(fieldName, field, ctx));
    });

    card.appendChild(grid);
    container.appendChild(card);
}

// ─── Field container ──────────────────────────────────────────────────────────

function createFieldContainer(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "display: flex; flex-direction: column; width: 100%; min-width: 0; box-sizing: border-box;";

    const label = document.createElement("label");
    label.textContent = formatFieldName(fieldName);
    label.style.cssText = `
        display: block; margin-bottom: 8px; font-weight: 500; color: #6A7282;
        font-size: ${ctx.fontSize}px; text-align: left; font-family: 'Inter', sans-serif;
    `;
    container.appendChild(label);
    container.appendChild(createInput(fieldName, field, ctx));
    return container;
}

function createInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLElement {
    switch (field.type) {
        case "Text":     return createTextInput(fieldName, field, ctx);
        case "Master":   return createMasterInput(fieldName, field, ctx);
        case "Dropdown": return createDropdownInput(fieldName, field, ctx);
        case "Date":     return createDateInput(fieldName, field, ctx);
        case "Boolean":  return createBooleanInput(fieldName, field, ctx);
        case "Number":   return createNumberInput(fieldName, field, ctx);
        case "Time":     return createTimeInput(fieldName, field, ctx);
        default:         return createTextInput(fieldName, field, ctx);
    }
}

// ─── Input creators ───────────────────────────────────────────────────────────

function createTextInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLInputElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const input = document.createElement("input");
    input.type = "text";
    const iv = fieldValues[fieldName] !== undefined
        ? (typeof fieldValues[fieldName] === "string" ? fieldValues[fieldName] as string : "")
        : (typeof field.data === "string" ? field.data : "");
    input.value = iv || "";
    input.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; text-align: left;
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;
    if (!isViewMode) {
        input.addEventListener("input", () => ctx.updateFieldValue(fieldName, input.value));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; input.style.boxShadow = "none"; });
    }
    return input;
}

function createMasterInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLDivElement {
    const { fontSize, isViewMode, fieldValues, masterDataCache, overlayNamespace } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "position: relative; width: 100%;";

    const innerRow = document.createElement("div");
    innerRow.style.cssText = "position: relative; width: 100%;";

    const category = typeof field.data === "string" ? field.data : "";
    const masterOptions: string[] = (category && masterDataCache[category])
        ? masterDataCache[category]
        : (MASTER_DATA_FALLBACK[category] || []);

    /** Empty string = cleared field; non-null string = valid canonical master label; null = invalid typed text. */
    const resolveCanonicalMaster = (text: string): string | null => {
        const t = text.trim();
        if (!t) return "";
        if (masterOptions.length === 0) return null;
        const exact = masterOptions.find((o) => o === t);
        if (exact !== undefined) return exact;
        const ci = masterOptions.find((o) => o.toLowerCase() === t.toLowerCase());
        return ci !== undefined ? ci : null;
    };

    const initialRaw = fieldValues[fieldName] !== undefined
        ? (typeof fieldValues[fieldName] === "string" ? fieldValues[fieldName] as string : "")
        : (typeof field.data === "string" ? field.data : "");
    const initialResolved = resolveCanonicalMaster(initialRaw);

    const input = document.createElement("input");
    input.type = "text";
    input.setAttribute("autocomplete", "off");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-autocomplete", "list");
    if (initialRaw.trim() && initialResolved === null) {
        input.value = "";
        if (!isViewMode) ctx.updateFieldValue(fieldName, "");
    } else {
        input.value = initialResolved ?? "";
    }
    input.placeholder = "Search or select…";
    input.style.cssText = `
        width: 100%; height: 38px; padding: 12px ${isViewMode ? "36px" : "56px"} 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; text-align: left;
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.setAttribute("aria-label", "Clear selection");
    clearBtn.textContent = "×";
    clearBtn.style.cssText = `
        position: absolute; right: 28px; top: 50%; transform: translateY(-50%);
        width: 22px; height: 22px; padding: 0; margin: 0; border: none; border-radius: 4px;
        background: transparent; color: #6B7280; font-size: ${Math.max(16, fontSize + 2)}px; line-height: 1;
        cursor: pointer; display: none; align-items: center; justify-content: center;
        font-family: 'Inter', sans-serif;
    `;
    clearBtn.addEventListener("mouseenter", () => {
        clearBtn.style.backgroundColor = "#F5F5F7";
        clearBtn.style.color = "#1F2937";
    });
    clearBtn.addEventListener("mouseleave", () => {
        clearBtn.style.backgroundColor = "transparent";
        clearBtn.style.color = "#6B7280";
    });

    const chevron = document.createElement("span");
    chevron.textContent = "▾";
    chevron.setAttribute("aria-hidden", "true");
    chevron.style.cssText = `
        position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
        color: #6B7280; font-size: ${Math.max(12, fontSize)}px; line-height: 1; pointer-events: none;
        font-family: 'Inter', sans-serif;
    `;

    const dropdown = document.createElement("div");
    dropdown.setAttribute("data-pcf-master-dd", overlayNamespace);
    dropdown.setAttribute("role", "listbox");
    dropdown.style.cssText = `
        display: none; box-sizing: border-box; background: #faf9f7; border: 1px solid #E5E7EB; border-radius: 8px;
        overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    `;
    dropdown.addEventListener("mousedown", (e) => e.preventDefault());

    let removeGlobalScrollListener: (() => void) | undefined;
    const onReposition = () => {
        if (dropdown.style.display !== "block") return;
        const r = input.getBoundingClientRect();
        const spaceBelow = window.innerHeight - r.bottom - 8;
        const maxPx = Math.min(200, Math.max(48, spaceBelow));
        dropdown.style.position = "fixed";
        dropdown.style.left = `${r.left}px`;
        dropdown.style.top = `${r.bottom + 4}px`;
        dropdown.style.width = `${r.width}px`;
        dropdown.style.maxHeight = `${maxPx}px`;
        dropdown.style.zIndex = "2147483646";
    };
    const onGlobalScrollCapture = (event: Event) => {
        if (dropdown.style.display !== "block") return;
        const targetNode = event.target as Node | null;
        if (targetNode && dropdown.contains(targetNode)) return;
        hideDropdown();
    };
    const attachGlobalScrollListener = () => {
        window.addEventListener("scroll", onGlobalScrollCapture, true);
        removeGlobalScrollListener = () => window.removeEventListener("scroll", onGlobalScrollCapture, true);
    };

    const updateDropdown = (filter = "") => {
        dropdown.innerHTML = "";
        const filtered = masterOptions.filter((o) => o.toLowerCase().includes(filter.toLowerCase()));
        if (filtered.length === 0 && filter) {
            const noRes = document.createElement("div"); noRes.textContent = "No results found";
            noRes.style.cssText = `padding: 10px 16px; color: #9CA3AF; font-style: italic; font-family: 'Inter', sans-serif; font-size: ${fontSize}px;`;
            dropdown.appendChild(noRes);
        } else {
            filtered.forEach((option) => {
                const div = document.createElement("div"); div.textContent = option;
                div.style.cssText = `padding: 10px 16px; cursor: pointer; font-size: ${fontSize}px; font-family: 'Inter', sans-serif; color: #1F2937; transition: background-color 0.15s ease;`;
                div.addEventListener("mouseenter", () => { div.style.backgroundColor = "#F5F5F7"; });
                div.addEventListener("mouseleave", () => { div.style.backgroundColor = "transparent"; });
                div.addEventListener("click", () => {
                    input.value = option;
                    ctx.updateFieldValue(fieldName, option);
                    hideDropdown();
                    syncClearVisibility();
                });
                dropdown.appendChild(div);
            });
        }
    };

    const hideDropdown = () => {
        input.setAttribute("aria-expanded", "false");
        if (removeGlobalScrollListener) {
            removeGlobalScrollListener();
            removeGlobalScrollListener = undefined;
        }
        window.removeEventListener("resize", onReposition);
        dropdown.style.display = "none";
        wrapper.appendChild(dropdown);
    };

    /** `filter` narrows the list; pass "" to show every master option (e.g. reopening after a selection). */
    const showDropdown = (filter = "") => {
        if (masterOptions.length === 0) return;
        updateDropdown(filter);
        document.body.appendChild(dropdown);
        dropdown.style.display = "block";
        input.setAttribute("aria-expanded", "true");
        onReposition();
        attachGlobalScrollListener();
        window.addEventListener("resize", onReposition);
    };

    const syncClearVisibility = (): void => {
        if (isViewMode) return;
        clearBtn.style.display = input.value.trim() ? "flex" : "none";
    };

    const commitMasterIfValid = (): void => {
        const resolved = resolveCanonicalMaster(input.value);
        if (resolved === null) {
            input.value = "";
            ctx.updateFieldValue(fieldName, "");
            syncClearVisibility();
            return;
        }
        input.value = resolved;
        ctx.updateFieldValue(fieldName, resolved);
        syncClearVisibility();
    };

    if (!isViewMode) {
        clearBtn.addEventListener("mousedown", (e) => e.preventDefault());
        clearBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            input.value = "";
            ctx.updateFieldValue(fieldName, "");
            hideDropdown();
            syncClearVisibility();
            input.focus();
        });

        input.addEventListener("input", () => {
            syncClearVisibility();
            if (input.value && masterOptions.length > 0) {
                showDropdown(input.value);
            } else {
                hideDropdown();
            }
        });
        input.addEventListener("focus", () => {
            input.style.borderColor = "#004687"; input.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; input.style.outline = "none";
            if (masterOptions.length > 0) showDropdown("");
        });
        input.addEventListener("blur", () => {
            input.style.borderColor = "#E5E7EB"; input.style.boxShadow = "none";
            setTimeout(() => {
                hideDropdown();
                commitMasterIfValid();
            }, 150);
        });
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                hideDropdown();
                commitMasterIfValid();
            }
            if (e.key === "Escape") { hideDropdown(); }
        });
        syncClearVisibility();
    } else {
        dropdown.style.display = "none";
    }

    innerRow.appendChild(input);
    if (!isViewMode) innerRow.appendChild(clearBtn);
    innerRow.appendChild(chevron);
    wrapper.appendChild(innerRow);
    wrapper.appendChild(dropdown);
    return wrapper;
}

function createDropdownInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLSelectElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const select = document.createElement("select");
    const options = Array.isArray(field.data) ? field.data : [];
    const cv = fieldValues[fieldName] !== undefined
        ? (typeof fieldValues[fieldName] === "string" ? fieldValues[fieldName] as string : "")
        : (typeof field.data === "string" ? field.data : "");
    select.style.cssText = `
        width: 100%; min-height: 42px; height: 42px; padding: 10px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; line-height: 1.4; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; cursor: ${isViewMode ? "not-allowed" : "pointer"};
        text-align: left; color: ${isViewMode ? "#1F2937" : "#1F2937"};
    `;
    select.disabled = isViewMode;
    const emptyOpt = document.createElement("option"); emptyOpt.value = ""; emptyOpt.textContent = "-- Select --"; select.appendChild(emptyOpt);
    options.forEach((option) => {
        const o = document.createElement("option"); o.value = option; o.textContent = option;
        if (option === cv) o.selected = true;
        select.appendChild(o);
    });
    if (!isViewMode) {
        select.addEventListener("change", () => ctx.updateFieldValue(fieldName, select.value));
        select.addEventListener("focus", () => { select.style.borderColor = "#004687"; select.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; select.style.outline = "none"; });
        select.addEventListener("blur", () => { select.style.borderColor = "#E5E7EB"; select.style.boxShadow = "none"; });
    }
    return select;
}

function stringFromHeaderValue(v: string | number | boolean | null | undefined): string {
    if (v === null || v === undefined) return "";
    if (typeof v === "boolean") return "";
    return String(v);
}

function createNumberInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLInputElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "any";
    const iv = fieldValues[fieldName] !== undefined
        ? stringFromHeaderValue(fieldValues[fieldName])
        : (typeof field.data === "number" ? String(field.data) : typeof field.data === "string" ? field.data : "");
    input.value = iv || "";
    input.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; text-align: left;
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;
    if (!isViewMode) {
        input.addEventListener("input", () => ctx.updateFieldValue(fieldName, input.value));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; input.style.boxShadow = "none"; });
    }
    return input;
}

function formatTimeValueForInput(raw: string | null | undefined): string {
    if (!raw || !raw.trim()) return "";
    const t = raw.trim();
    const hm = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (hm) {
        const h = Math.min(23, Math.max(0, parseInt(hm[1], 10)));
        const m = Math.min(59, Math.max(0, parseInt(hm[2], 10)));
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
    const d = new Date(t);
    if (!isNaN(d.getTime())) {
        const h = d.getHours();
        const m = d.getMinutes();
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
    return "";
}

function createTimeInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLInputElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const input = document.createElement("input");
    input.type = "time";
    const fromValues = fieldValues[fieldName] !== undefined
        ? stringFromHeaderValue(fieldValues[fieldName])
        : "";
    const fromField = typeof field.data === "string" ? field.data : "";
    input.value = formatTimeValueForInput(fromValues || fromField);
    input.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; text-align: left;
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;
    if (!isViewMode) {
        input.addEventListener("change", () => ctx.updateFieldValue(fieldName, input.value || ""));
        input.addEventListener("input", () => ctx.updateFieldValue(fieldName, input.value || ""));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; input.style.boxShadow = "none"; });
    }
    return input;
}

function createDateInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLInputElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const input = document.createElement("input");
    input.type = "date";
    const dv = fieldValues[fieldName] !== undefined
        ? (typeof fieldValues[fieldName] === "string" ? fieldValues[fieldName] as string : null)
        : (typeof field.data === "string" ? field.data : null);
    if (dv) { const d = new Date(dv); if (!isNaN(d.getTime())) input.value = d.toISOString().split("T")[0]; }
    input.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isViewMode ? "#F5F5F7" : "#faf9f7"}; text-align: left;
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;
    if (!isViewMode) {
        input.addEventListener("change", () => ctx.updateFieldValue(fieldName, input.value || null));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.boxShadow = "0 0 0 3px rgba(0,70,135,0.1)"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; input.style.boxShadow = "none"; });
    }
    return input;
}

function createBooleanInput(fieldName: string, field: HeaderField, ctx: RenderContext): HTMLDivElement {
    const { fontSize, isViewMode, fieldValues } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "display: flex; align-items: center; justify-content: flex-start; height: 32px; width: 100%;";
    wrapper.style.pointerEvents = isViewMode ? "none" : "auto";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    const iv = fieldValues[fieldName] !== undefined
        ? (typeof fieldValues[fieldName] === "boolean" ? fieldValues[fieldName] as boolean : false)
        : (typeof field.data === "boolean" ? field.data : false);
    cb.checked = iv; cb.disabled = isViewMode;
    cb.style.cssText = `width: 18px; height: 18px; cursor: ${isViewMode ? "not-allowed" : "pointer"}; margin-right: 8px;`;

    const lbl = document.createElement("label");
    lbl.textContent = iv ? "Yes" : "No";
    lbl.style.cssText = `font-size: ${fontSize}px; color: ${isViewMode ? "#1F2937" : "#1F2937"}; cursor: ${isViewMode ? "not-allowed" : "pointer"}; user-select: none; text-align: left; font-family: 'Inter', sans-serif;`;

    if (!isViewMode) {
        cb.addEventListener("change", () => { lbl.textContent = cb.checked ? "Yes" : "No"; ctx.updateFieldValue(fieldName, cb.checked); });
    }

    wrapper.appendChild(cb); wrapper.appendChild(lbl);
    return wrapper;
}
