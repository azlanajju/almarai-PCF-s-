import { FooterField, FooterRow, RenderContext } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    clampMultiLineText,
    clampSingleLineText,
    formatFieldName,
    PLACEHOLDER_MAP,
} from "./utils";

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

export function render(container: HTMLElement, ctx: RenderContext): void {
    document.querySelectorAll(`[data-pcf-master-dd="${ctx.overlayNamespace}"]`).forEach((el) => el.remove());
    container.innerHTML = "";
    const { footerFields, isViewMode, fontSize, rows } = ctx;
    const fieldKeys = Object.keys(footerFields);

    if (fieldKeys.length === 0) {
        const msg = document.createElement("div");
        msg.textContent = "No footer fields configured";
        msg.style.cssText = `padding: 16px; color: #9CA3AF; font-style: italic; font-family: 'Inter', sans-serif; font-size: ${fontSize}px;`;
        container.appendChild(msg);
        return;
    }

    const tableContainer = document.createElement("div");
    tableContainer.style.cssText = "flex: 1; overflow: auto; width: 100%; padding: 0; box-sizing: border-box; background: #ffffff;";

    const table = document.createElement("table");
    table.style.cssText = "width: 100%; border-collapse: collapse; border-spacing: 0; background: #ffffff;";

    // Header
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.style.cssText = "background-color: #F3F4F6; border-bottom: 1px solid #E5E7EB;";

    const deleteHeader = document.createElement("th");
    deleteHeader.style.cssText = `
        padding: 12px; text-align: center; font-weight: 600; font-size: ${fontSize}px; color: #1F2937;
        border-right: 1px solid #E5E7EB; width: 60px; min-width: 60px;
        position: sticky; left: 0; background-color: #F3F4F6; z-index: 10; font-family: 'Inter', sans-serif;
        ${isViewMode ? "display: none;" : ""}
    `;
    headerRow.appendChild(deleteHeader);

    fieldKeys.forEach((fieldName) => {
        const th = document.createElement("th");
        th.textContent = formatFieldName(fieldName);
        th.style.cssText = `
            padding: 12px 16px; text-align: left; font-weight: 600; font-size: ${fontSize}px; color: #1F2937;
            border-right: 1px solid #E5E7EB; min-width: 200px; background-color: #F3F4F6; font-family: 'Inter', sans-serif;
        `;
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    // Body
    const tbody = document.createElement("tbody");
    rows.forEach((row, rowIndex) => {
        const tr = document.createElement("tr");
        tr.style.cssText = "border-bottom: 1px solid #E5E7EB; background-color: #ffffff;";

        const deleteCell = document.createElement("td");
        deleteCell.style.cssText = `
            padding: 8px; text-align: center; vertical-align: middle; border-right: 1px solid #E5E7EB;
            position: sticky; left: 0; background-color: #ffffff; z-index: 5;
            ${isViewMode ? "display: none;" : ""}
        `;
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = "✕";
        deleteBtn.style.cssText = `
            background-color: #FF3B30; color: white; border: none; border-radius: 50%;
            width: 22px; height: 22px; cursor: pointer; font-size: ${fontSize}px; font-weight: 600; line-height: 1;
            display: flex; align-items: center; justify-content: center; padding: 0; margin: 0 auto;
            font-family: 'Inter', sans-serif; transition: all 0.2s ease; box-shadow: 0 1px 3px rgba(255,59,48,0.3);
        `;
        deleteBtn.addEventListener("mouseenter", () => { deleteBtn.style.backgroundColor = "#E6342A"; deleteBtn.style.transform = "scale(1.1)"; deleteBtn.style.boxShadow = "0 2px 6px rgba(255,59,48,0.4)"; });
        deleteBtn.addEventListener("mouseleave", () => { deleteBtn.style.backgroundColor = "#FF3B30"; deleteBtn.style.transform = "scale(1)"; deleteBtn.style.boxShadow = "0 1px 3px rgba(255,59,48,0.3)"; });
        deleteBtn.addEventListener("click", () => ctx.deleteRow(rowIndex));
        deleteCell.appendChild(deleteBtn);
        tr.appendChild(deleteCell);

        fieldKeys.forEach((fieldName) => {
            const td = document.createElement("td");
            td.style.cssText = "padding: 12px 16px; border-right: 1px solid #E5E7EB; vertical-align: middle;";
            const field = footerFields[fieldName];
            td.appendChild(createCellInput(fieldName, field, row[fieldName], rowIndex, ctx));
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    tableContainer.appendChild(table);
    container.appendChild(tableContainer);

    if (!isViewMode) {
        const btnContainer = document.createElement("div");
        btnContainer.style.cssText = "padding: 16px 20px; border-top: 1px solid #E5E7EB; background-color: #ffffff; display: flex; align-items: center;";
        const addBtn = document.createElement("button");
        addBtn.textContent = "+ Add Row";
        addBtn.style.cssText = `
            background-color: #004687; color: white; border: none; border-radius: 8px;
            padding: 10px 20px; font-size: ${fontSize}px; font-weight: 600; cursor: pointer;
            font-family: 'Inter', sans-serif; transition: background-color 0.2s ease;
        `;
        addBtn.addEventListener("mouseenter", () => { addBtn.style.backgroundColor = "#003366"; });
        addBtn.addEventListener("mouseleave", () => { addBtn.style.backgroundColor = "#004687"; });
        addBtn.addEventListener("click", () => ctx.addRow());
        btnContainer.appendChild(addBtn);
        container.appendChild(btnContainer);
    }
}

// ─── Cell creators ────────────────────────────────────────────────────────────

function createCellInput(
    fieldName: string,
    field: FooterField,
    value: string | number | boolean | null | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLElement {
    switch (field.type) {
        case "Text":     return createTextCell(fieldName, value as string | undefined, rowIndex, ctx);
        case "Master":   return createMasterCell(fieldName, field, value as string | undefined, rowIndex, ctx);
        case "Dropdown": return createDropdownCell(fieldName, field, value as string | undefined, rowIndex, ctx);
        case "Date":     return createDateCell(fieldName, value as string | undefined, rowIndex, ctx);
        case "Boolean":  return createBooleanCell(fieldName, value as boolean | undefined, rowIndex, ctx);
        case "Number":   return createNumberCell(fieldName, value, rowIndex, ctx);
        case "Time":     return createTimeCell(fieldName, value, rowIndex, ctx);
        default:         return createTextCell(fieldName, value as string | undefined, rowIndex, ctx);
    }
}

function createTextCell(
    fieldName: string,
    value: string | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLInputElement {
    const { fontSize, isViewMode } = ctx;
    const input = document.createElement("input");
    input.type = "text";
    input.value = clampSingleLineText(value || "");
    applySingleLineTextMaxLength(input);
    input.placeholder = "Enter value";
    input.readOnly = isViewMode;
    input.style.cssText = `
        width: 100%; height: 36px; padding: 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; color: ${isViewMode ? "#1F2937" : "#1F2937"};
        outline: none; transition: border-color 0.2s ease; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    if (!isViewMode) {
        input.addEventListener("input", () => {
            const v = clampSingleLineText(input.value);
            if (input.value !== v) input.value = v;
            ctx.updateRowValue(rowIndex, fieldName, v);
        });
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; });
    }
    return input;
}

function createMasterCell(
    fieldName: string,
    field: FooterField,
    value: string | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLDivElement {
    const { fontSize, isViewMode, masterDataCache, overlayNamespace } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "position: relative; width: 100%;";

    const innerRow = document.createElement("div");
    innerRow.style.cssText = "position: relative; width: 100%;";

    const category = typeof field.data === "string" ? field.data : "";
    const masterOptions = (category && masterDataCache[category]) ? masterDataCache[category] : [];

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

    const input = document.createElement("input");
    input.type = "text";
    const initialRaw = value || "";
    const initialResolved = resolveCanonicalMaster(initialRaw);
    if (initialRaw.trim() && initialResolved === null) {
        input.value = "";
        if (!isViewMode) ctx.updateRowValue(rowIndex, fieldName, "");
    } else {
        input.value = initialResolved ?? "";
    }
    input.placeholder = "Search or select…";
    input.setAttribute("autocomplete", "off");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-autocomplete", "list");
    input.readOnly = isViewMode;
    input.style.cssText = `
        width: 100%; height: 36px; padding: 8px ${isViewMode ? "32px" : "52px"} 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; color: ${isViewMode ? "#1F2937" : "#1F2937"};
        transition: border-color 0.2s ease; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.setAttribute("aria-label", "Clear selection");
    clearBtn.textContent = "×";
    clearBtn.style.cssText = `
        position: absolute; right: 26px; top: 50%; transform: translateY(-50%);
        width: 22px; height: 22px; padding: 0; margin: 0; border: none; border-radius: 4px;
        background: transparent; color: #6B7280; font-size: ${Math.max(16, fontSize + 2)}px; line-height: 1;
        cursor: pointer; display: none; align-items: center; justify-content: center;
        font-family: 'Inter', sans-serif;
    `;
    clearBtn.addEventListener("mouseenter", () => {
        clearBtn.style.backgroundColor = "#F3F4F6";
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
        display: none; box-sizing: border-box; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 6px;
        overflow-y: auto; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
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
            noRes.style.cssText = `padding: 12px; color: #9CA3AF; font-style: italic; font-family: 'Inter', sans-serif; font-size: ${fontSize}px; text-align: center;`;
            dropdown.appendChild(noRes);
        } else {
            filtered.forEach((option) => {
                const div = document.createElement("div"); div.textContent = option;
                div.style.cssText = `padding: 10px 12px; cursor: pointer; font-size: ${fontSize}px; font-family: 'Inter', sans-serif; color: #1F2937; transition: background-color 0.2s ease;`;
                div.addEventListener("mouseenter", () => { div.style.backgroundColor = "#F3F4F6"; });
                div.addEventListener("mouseleave", () => { div.style.backgroundColor = "transparent"; });
                div.addEventListener("click", () => {
                    input.value = option;
                    ctx.updateRowValue(rowIndex, fieldName, option);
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
            ctx.updateRowValue(rowIndex, fieldName, "");
            syncClearVisibility();
            return;
        }
        input.value = resolved;
        ctx.updateRowValue(rowIndex, fieldName, resolved);
        syncClearVisibility();
    };

    if (!isViewMode) {
        clearBtn.addEventListener("mousedown", (e) => e.preventDefault());
        clearBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            input.value = "";
            ctx.updateRowValue(rowIndex, fieldName, "");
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
            input.style.borderColor = "#004687"; input.style.outline = "none";
            if (masterOptions.length > 0) showDropdown("");
        });
        input.addEventListener("blur", () => {
            input.style.borderColor = "#E5E7EB";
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
    }

    innerRow.appendChild(input);
    if (!isViewMode) innerRow.appendChild(clearBtn);
    innerRow.appendChild(chevron);
    wrapper.appendChild(innerRow);
    wrapper.appendChild(dropdown);
    return wrapper;
}

function createDropdownCell(
    fieldName: string,
    field: FooterField,
    value: string | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLSelectElement {
    const { fontSize, isViewMode } = ctx;
    const select = document.createElement("select");
    const options = Array.isArray(field.data) ? field.data : [];
    select.style.cssText = `
        width: 100%; height: 36px; padding: 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; cursor: ${isViewMode ? "not-allowed" : "pointer"};
        color: ${isViewMode ? "#1F2937" : "#1F2937"}; transition: border-color 0.2s ease;
    `;
    select.disabled = isViewMode;
    const empty = document.createElement("option"); empty.value = ""; empty.textContent = "-- Select --";
    select.appendChild(empty);
    options.forEach((opt) => {
        const o = document.createElement("option"); o.value = opt; o.textContent = opt;
        if (opt === value) o.selected = true;
        select.appendChild(o);
    });
    if (!isViewMode) {
        select.addEventListener("change", () => ctx.updateRowValue(rowIndex, fieldName, select.value));
        select.addEventListener("focus", () => { select.style.borderColor = "#004687"; select.style.outline = "none"; });
        select.addEventListener("blur", () => { select.style.borderColor = "#E5E7EB"; });
    }
    return select;
}

function createNumberCell(
    fieldName: string,
    value: string | number | boolean | null | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLInputElement {
    const { fontSize, isViewMode } = ctx;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "any";
    if (value === null || value === undefined || typeof value === "boolean") input.value = "";
    else input.value = String(value);
    input.placeholder = "0";
    input.readOnly = isViewMode;
    input.style.cssText = `
        width: 100%; height: 36px; padding: 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; color: ${isViewMode ? "#1F2937" : "#1F2937"};
        outline: none; transition: border-color 0.2s ease; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    if (!isViewMode) {
        input.addEventListener("input", () => ctx.updateRowValue(rowIndex, fieldName, input.value));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; });
    }
    return input;
}

function createTimeCell(
    fieldName: string,
    value: string | number | boolean | null | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLInputElement {
    const { fontSize, isViewMode } = ctx;
    const input = document.createElement("input");
    input.type = "time";
    const raw = typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
    input.value = formatTimeValueForInput(raw);
    input.readOnly = isViewMode;
    input.style.cssText = `
        width: 100%; height: 36px; padding: 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; color: ${isViewMode ? "#1F2937" : "#1F2937"};
        transition: border-color 0.2s ease; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    if (!isViewMode) {
        input.addEventListener("change", () => ctx.updateRowValue(rowIndex, fieldName, input.value || ""));
        input.addEventListener("input", () => ctx.updateRowValue(rowIndex, fieldName, input.value || ""));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; });
    }
    return input;
}

function createDateCell(
    fieldName: string,
    value: string | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLInputElement {
    const { fontSize, isViewMode } = ctx;
    const input = document.createElement("input");
    input.type = "date";
    if (value) { const d = new Date(value); if (!isNaN(d.getTime())) input.value = d.toISOString().split("T")[0]; }
    input.style.cssText = `
        width: 100%; height: 36px; padding: 8px 12px; border: 1px solid #E5E7EB; border-radius: 6px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
        background: ${isViewMode ? "#F5F5F7" : "#ffffff"}; color: ${isViewMode ? "#1F2937" : "#1F2937"};
        transition: border-color 0.2s ease; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    input.readOnly = isViewMode;
    if (!isViewMode) {
        input.addEventListener("change", () => ctx.updateRowValue(rowIndex, fieldName, input.value || null));
        input.addEventListener("focus", () => { input.style.borderColor = "#004687"; input.style.outline = "none"; });
        input.addEventListener("blur", () => { input.style.borderColor = "#E5E7EB"; });
    }
    return input;
}

function createBooleanCell(
    fieldName: string,
    value: boolean | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLDivElement {
    const { isViewMode } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "display: flex; align-items: center; justify-content: flex-start; height: 32px; width: 100%;";
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = value || false; cb.disabled = isViewMode;
    cb.style.cssText = `width: 16px; height: 16px; margin: 0; cursor: ${isViewMode ? "not-allowed" : "pointer"};`;
    if (!isViewMode) cb.addEventListener("change", () => ctx.updateRowValue(rowIndex, fieldName, cb.checked));
    wrapper.appendChild(cb);
    return wrapper;
}

// ─── Unused but exported for compatibility ────────────────────────────────────

export function createLargeTextInput(
    fieldName: string,
    value: string | undefined,
    rowIndex: number,
    ctx: RenderContext
): HTMLTextAreaElement {
    const { fontSize, isViewMode } = ctx;
    const ta = document.createElement("textarea");
    ta.value = clampMultiLineText(value || "");
    applyMultiLineTextMaxLength(ta);
    const lowerName = fieldName.toLowerCase();
    const dispName = formatFieldName(fieldName).toLowerCase();
    ta.placeholder = PLACEHOLDER_MAP[lowerName] || PLACEHOLDER_MAP[dispName] || `Enter ${dispName}...`;
    ta.style.cssText = `
        width: 100%; height: 100%; min-height: 300px; padding: 12px 16px;
        border: none; border-radius: 6px; font-size: ${fontSize}px; font-family: 'Inter', sans-serif;
        box-sizing: border-box; background: #ffffff; color: #1F2937; resize: vertical; outline: none; line-height: 1.6;
        ${isViewMode ? "cursor: not-allowed;" : ""}
    `;
    if (!document.head.querySelector("style[data-textarea-placeholder]")) {
        const style = document.createElement("style");
        style.setAttribute("data-textarea-placeholder", "true");
        style.textContent = `textarea::placeholder { color: #9CA3AF; opacity: 1; }`;
        document.head.appendChild(style);
    }
    if (!isViewMode) {
        ta.addEventListener("input", () => {
            const v = clampMultiLineText(ta.value);
            if (ta.value !== v) ta.value = v;
            ctx.updateRowValue(rowIndex, fieldName, v);
        });
        ta.addEventListener("focus", () => { ta.style.outline = "none"; });
    }
    return ta;
}
