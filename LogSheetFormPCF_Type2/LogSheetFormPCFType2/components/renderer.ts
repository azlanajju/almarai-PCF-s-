import { Cell, CellValue, FormRecord, RenderContext, Section } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    BIN_ICON_SVG,
    clampMultiLineText,
    clampSingleLineText,
    DANGER_COLOR,
    HEADER_BG_COLOR,
    isMultiLineTextFieldType,
    isSingleLineTextFieldType,
    PARENT_SECTION_HEADER_BG,
    PRIMARY_COLOR,
    cellHasValue,
    countsTowardRequiredRowValidation,
    generateGuid,
    getAttachmentFileTooLargeMessage,
    getDefaultValue,
    getFileLinkFromMaster,
    getFileNameFromMaster,
    isAttachmentFileTooLarge,
    loadInterFont,
    computeViewModeLongTextMaxWidth,
    VIEW_MODE_LONG_TEXT_MAX_WIDTH_PX,
    VIEW_MODE_LONG_TEXT_THRESHOLD,
    VIEW_ICON_SVG,
} from "./utils";

/** Long attachment file names truncate instead of stretching the table. */
const ATTACHMENT_NAME_MAX_WIDTH = "220px";

function showRequiredBorderForCell(
    columnCell: Cell,
    rowCell: Cell,
    ctx: RenderContext,
    isEmpty: boolean
): boolean {
    return countsTowardRequiredRowValidation(columnCell, rowCell) && ctx.showRequiredBorders && isEmpty;
}

function makeViewIconButton(onClick: (e: Event) => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML = VIEW_ICON_SVG;
    btn.title = "View";
    btn.setAttribute("aria-label", "View full text");
    btn.style.cssText = `
        flex-shrink: 0; width: 22px; height: 22px; padding: 0;
        display: flex; align-items: center; justify-content: center;
        background: white; color: ${PRIMARY_COLOR};
        border: 1px solid ${PRIMARY_COLOR}; border-radius: 4px; cursor: pointer;
        transition: background 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.background = "#F0F7FF"; };
    btn.onmouseleave = () => { btn.style.background = "white"; };
    btn.onclick = onClick;
    return btn;
}

function isNumberOutOfRange(cell: Cell, cellValue: CellValue | undefined): boolean {
    if (!cellValue || cellValue.value === null || cellValue.value === undefined || cellValue.value === "") return false;
    const n = Number(cellValue.value);
    if (Number.isNaN(n)) return true;
    if (cell.minValue != null && cell.minValue !== "") {
        const min = Number(cell.minValue);
        if (!Number.isNaN(min) && n < min) return true;
    }
    if (cell.maxValue != null && cell.maxValue !== "") {
        const max = Number(cell.maxValue);
        if (!Number.isNaN(max) && n > max) return true;
    }
    return false;
}

export function showError(container: HTMLElement, message: string, fontSize: number): void {
    container.innerHTML = "";
    container.style.cssText = `
        width: 100%; height: 100%;
        display: flex; align-items: center; justify-content: center;
        padding: 20px; font-size: ${fontSize}px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;
    const errorDiv = document.createElement("div");
    errorDiv.style.cssText = `
        background: #FFF5F5; border: 2px solid #FF3B30; border-radius: 12px;
        padding: 20px; color: #FF3B30; max-width: 600px; text-align: center;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif;
    `;
    errorDiv.textContent = `Error: ${message}`;
    container.appendChild(errorDiv);
}

export function showInfoModal(message: string, fontSize: number): void {
    showFullTextModal("Notice", message, fontSize, { compact: true });
}

function showFullTextModal(
    title: string,
    text: string,
    fontSize: number,
    options?: { compact?: boolean }
): void {
    const overlay = document.createElement("div");
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.5); display: flex;
        align-items: center; justify-content: center;
        z-index: 10000; font-family: 'Inter', sans-serif;
    `;
    const modal = document.createElement("div");
    modal.style.cssText = `
        background: white; border-radius: 12px; padding: 24px;
        max-width: ${options?.compact ? "400px" : "560px"};
        width: 90%; max-height: 85vh; display: flex; flex-direction: column;
        box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    `;
    const titleDiv = document.createElement("div");
    titleDiv.textContent = title;
    titleDiv.style.cssText = `
        font-size: ${fontSize + 2}px; color: #1F2937; margin-bottom: 12px;
        font-weight: 600; font-family: 'Inter', sans-serif;
    `;
    const messageDiv = document.createElement("div");
    messageDiv.textContent = text;
    messageDiv.style.cssText = `
        font-size: ${fontSize}px; color: #1F2937; margin-bottom: 24px;
        font-weight: ${options?.compact ? "500" : "400"}; font-family: 'Inter', sans-serif;
        white-space: pre-wrap; word-break: break-word; line-height: 1.5;
        ${options?.compact ? "" : "padding: 12px; background: #F9FAFB; border-radius: 8px; overflow-y: auto; max-height: 50vh;"}
    `;
    const okButton = document.createElement("button");
    okButton.textContent = "OK";
    okButton.style.cssText = `
        padding: 10px 20px; background: ${PRIMARY_COLOR}; color: white;
        border: none; border-radius: 8px; cursor: pointer; align-self: flex-end;
        font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif;
    `;
    okButton.onclick = () => document.body.removeChild(overlay);
    overlay.onclick = (e) => { if (e.target === overlay) document.body.removeChild(overlay); };
    modal.appendChild(titleDiv);
    modal.appendChild(messageDiv);
    modal.appendChild(okButton);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
}

function getColumnAndHeaderWidths(dataCell: HTMLElement): { columnWidth: number; headerWidth: number } {
    const row = dataCell.parentElement as HTMLTableRowElement | null;
    const table = dataCell.closest("table");
    if (!row || !table) {
        return { columnWidth: 0, headerWidth: 0 };
    }
    const columnWidth = Math.floor(dataCell.getBoundingClientRect().width);
    const cellIndex = Array.from(row.children).indexOf(dataCell);
    if (cellIndex <= 0) {
        return { columnWidth, headerWidth: 0 };
    }
    const headerRows = table.querySelectorAll("thead tr");
    const headerRow = headerRows.length > 0 ? headerRows[headerRows.length - 1] : null;
    const headerCell = headerRow?.children[cellIndex] as HTMLElement | undefined;
    const headerWidth = headerCell ? Math.floor(headerCell.getBoundingClientRect().width) : 0;
    return { columnWidth, headerWidth };
}

function applyViewModeLongTextLayout(container: HTMLDivElement): void {
    const cell = container.parentElement as HTMLTableCellElement | null;
    if (!cell) return;

    const { columnWidth, headerWidth } = getColumnAndHeaderWidths(cell);
    const maxW = computeViewModeLongTextMaxWidth(headerWidth, columnWidth);
    const maxPx = `${maxW}px`;

    container.style.maxWidth = maxPx;
    container.style.overflow = "hidden";

    if (headerWidth > VIEW_MODE_LONG_TEXT_MAX_WIDTH_PX) {
        cell.style.maxWidth = "";
    } else {
        cell.style.maxWidth = maxPx;
    }
    cell.style.overflow = "hidden";
    cell.style.boxSizing = "border-box";
}

function createViewModeSingleLineTextDisplay(
    text: string,
    ctx: RenderContext,
    borderColor: string,
    fieldLabel: string
): HTMLDivElement {
    const container = document.createElement("div");
    container.dataset.longTextView = "true";
    container.style.cssText = `
        display: flex; align-items: center; gap: 4px;
        width: 100%; min-width: 0; max-width: ${VIEW_MODE_LONG_TEXT_MAX_WIDTH_PX}px;
        box-sizing: border-box; overflow: hidden;
        padding: 8px; border: 1px solid ${borderColor}; border-radius: 8px;
        background: #F5F5F7; font-size: ${ctx.fontSize}px;
        font-family: 'Inter', sans-serif;
    `;

    const textEl = document.createElement("span");
    const displayText = text.trim() ? text : "—";
    textEl.textContent = displayText;
    textEl.style.cssText = `
        flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis;
        white-space: nowrap; color: ${text.trim() ? "#1F2937" : "#9CA3AF"};
    `;
    if (text.trim()) {
        textEl.title = text;
    }
    container.appendChild(textEl);

    const isLong = text.length > VIEW_MODE_LONG_TEXT_THRESHOLD;
    if (isLong && text.trim()) {
        const syncLayout = () => applyViewModeLongTextLayout(container);
        requestAnimationFrame(() => {
            syncLayout();
            const cell = container.parentElement;
            if (cell && typeof ResizeObserver !== "undefined") {
                const headerRow = cell.closest("table")?.querySelectorAll("thead tr");
                const lastHeaderRow = headerRow && headerRow.length > 0 ? headerRow[headerRow.length - 1] : null;
                const ro = new ResizeObserver(() => syncLayout());
                ro.observe(cell);
                const cellIndex = Array.from((cell.parentElement as HTMLTableRowElement).children).indexOf(cell);
                const headerCell = lastHeaderRow?.children[cellIndex] as HTMLElement | undefined;
                if (headerCell) ro.observe(headerCell);
            }
        });
        const openModal = (e: Event) => {
            e.stopPropagation();
            showFullTextModal(fieldLabel || "Value", text, ctx.fontSize);
        };
        textEl.style.cursor = "pointer";
        textEl.onclick = openModal;

        container.appendChild(makeViewIconButton(openModal));
    }

    return container;
}

export function renderForm(container: HTMLElement, ctx: RenderContext): void {
    if (!ctx.formStructure) return;

    loadInterFont();

    container.innerHTML = "";
    container.style.cssText = `
        width: 100%; height: 100%; display: flex; flex-direction: column;
        font-size: ${ctx.fontSize}px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
            Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        background: #F5F5F7; overflow: hidden;
    `;

    const contentDiv = document.createElement("div");
    contentDiv.style.cssText = `
        flex: 1; min-width: 0; overflow-y: auto; overflow-x: hidden;
        padding: 20px; font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
    `;

    renderTable(contentDiv, ctx);
    container.appendChild(contentDiv);
}

function renderTable(container: HTMLElement, ctx: RenderContext): void {
    const { formStructure, records, currentRecordIndex } = ctx;
    if (!formStructure) return;

    const currentRecord = records[currentRecordIndex];
    if (!currentRecord) return;

    const rowCells = getRowCells(formStructure.cells);
    const categories = formStructure.sections.filter((s) => !s.parentSectionId);
    const shouldShowCategories = categories.length > 0;

    if (!shouldShowCategories) {
        const columnCells = getColumnCells(formStructure.cells);
        const table = createBaseTable();
        const thead = document.createElement("thead");
        thead.appendChild(createHeaderRow(formStructure.templateName, columnCells, ctx.fontSize));
        table.appendChild(thead);
        const tbody = document.createElement("tbody");
        rowCells.forEach((rowCell) => {
            renderTableRowFromCell(tbody, rowCell, columnCells, currentRecord, formStructure.cells, ctx);
        });
        table.appendChild(tbody);
        container.appendChild(wrapTableInHorizontalScroll(table, "0"));
    } else {
        categories
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .forEach((category) => {
                const categoryColumnCells = getColumnCellsForSection(formStructure.cells, category.sectionId);
                const categoryTable = createBaseTable();

                const categoryThead = document.createElement("thead");
                const categoryHeaderRow = document.createElement("tr");
                categoryHeaderRow.style.cssText = `
                    background: ${HEADER_BG_COLOR};
                    border-bottom: 1px solid rgba(0, 0, 0, 0.12);
                `;
                const categoryHeaderCell = document.createElement("th");
                categoryHeaderCell.colSpan = categoryColumnCells.length + 1;
                categoryHeaderCell.textContent = category.sectionName;
                categoryHeaderCell.style.cssText = `
                    padding: 14px 20px; font-weight: 800; color: #FFFFFF;
                    font-size: ${ctx.fontSize + 1}px; font-family: 'Inter', sans-serif;
                    text-align: left; border-radius: 12px 12px 0 0;
                    letter-spacing: 0.01em;
                `;
                categoryHeaderRow.appendChild(categoryHeaderCell);
                categoryThead.appendChild(categoryHeaderRow);
                categoryTable.appendChild(categoryThead);

                const tableThead = document.createElement("thead");
                tableThead.appendChild(
                    createHeaderRow(formStructure.templateName, categoryColumnCells, ctx.fontSize)
                );
                categoryTable.appendChild(tableThead);

                const categoryTbody = document.createElement("tbody");
                const categoryRowCells = rowCells
                    .filter((rc) => rc.sectionId === category.sectionId)
                    .sort((a, b) => a.sortOrder - b.sortOrder);
                categoryRowCells.forEach((rowCell) => {
                    renderTableRowFromCell(
                        categoryTbody, rowCell, categoryColumnCells, currentRecord, formStructure.cells, ctx
                    );
                });
                categoryTable.appendChild(categoryTbody);
                container.appendChild(wrapTableInHorizontalScroll(categoryTable, "20px"));
            });
    }
}

function createBaseTable(): HTMLTableElement {
    const table = document.createElement("table");
    table.style.cssText = `
        width: 100%; border-collapse: collapse; background: #FFFFFF;
        table-layout: auto;
        border-radius: 12px; overflow: hidden;
        border: 2px solid #E5E7EB;
        box-shadow: none;
    `;
    return table;
}

/** Horizontal scroll per table/section; outer form scrolls vertically only. */
function wrapTableInHorizontalScroll(table: HTMLTableElement, marginBottom: string): HTMLDivElement {
    const wrap = document.createElement("div");
    wrap.style.cssText = `
        width: 100%; min-width: 0; overflow-x: auto; overflow-y: visible;
        -webkit-overflow-scrolling: touch;
        margin-bottom: ${marginBottom};
    `;
    wrap.appendChild(table);
    return wrap;
}

function createHeaderRow(_templateName: string, columnCells: Cell[], fontSize: number): HTMLTableRowElement {
    const headerRow = document.createElement("tr");
    headerRow.style.cssText = `
        background: ${PARENT_SECTION_HEADER_BG};
        font-family: 'Inter', sans-serif;
        user-select: none;
        -webkit-user-select: none;
    `;

    const sectionHeader = document.createElement("th");
    sectionHeader.textContent = "Parameters";
    sectionHeader.style.cssText = `
        padding: 16px 20px; text-align: left; color: #FFFFFF; font-weight: 800;
        font-size: ${fontSize + 1}px; font-family: 'Inter', sans-serif;
        border-right: 1px solid rgba(255,255,255,0.22);
        white-space: nowrap; min-width: max-content; vertical-align: middle;
        letter-spacing: 0.01em;
    `;
    headerRow.appendChild(sectionHeader);

    columnCells.forEach((cell) => {
        const cellHeader = document.createElement("th");
        cellHeader.appendChild(document.createTextNode(cell.cellName));
        if (cell.isRequired) {
            const asterisk = document.createElement("span");
            asterisk.textContent = " *";
            asterisk.style.cssText = "color: #FF3B30; font-weight: bold;";
            cellHeader.appendChild(asterisk);
        }
        cellHeader.style.cssText = `
            padding: 16px 20px; text-align: left; color: #FFFFFF; font-weight: 800;
            font-size: ${fontSize + 1}px; font-family: 'Inter', sans-serif;
            border-right: 1px solid rgba(255,255,255,0.22);
            white-space: nowrap; min-width: max-content; vertical-align: middle;
            letter-spacing: 0.01em;
        `;
        headerRow.appendChild(cellHeader);
    });

    return headerRow;
}

function updateRowRequiredBorder(
    tr: HTMLTableRowElement,
    _rowCell: Cell,
    _record: FormRecord,
    _allCells: Cell[],
    _ctx: RenderContext
): void {
    // Red border only on fields, not on row/cells
    tr.style.borderLeft = "";
    tr.style.boxShadow = "";
}

function renderTableRowFromCell(
    tbody: HTMLTableSectionElement,
    rowCell: Cell,
    columnCells: Cell[],
    currentRecord: FormRecord,
    allCells: Cell[],
    ctx: RenderContext
): void {
    const row = document.createElement("tr");
    row.style.cssText = "border-bottom: 1px solid #E5E7EB; transition: background 0.2s ease;";
    row.onmouseenter = () => { row.style.background = "#f9f9f9"; };
    row.onmouseleave = () => { row.style.background = "white"; };

    const rowLabelCell = document.createElement("td");
    rowLabelCell.appendChild(document.createTextNode(rowCell.cellName));
    if (rowCell.isRequired === true || rowCell.isRequired === 1) {
        const asterisk = document.createElement("span");
        asterisk.textContent = " *";
        asterisk.style.cssText = "color: #FF3B30; font-weight: bold;";
        rowLabelCell.appendChild(asterisk);
    }
    rowLabelCell.style.cssText = `
        padding: 16px 20px; font-weight: 600; font-size: ${ctx.fontSize}px;
        color: #1d1d1f; border-right: 1px solid #E5E7EB; background: #f9f9f9; text-align: left;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    `;
    row.appendChild(rowLabelCell);

    columnCells.forEach((columnCell) => {
        const inputCell = document.createElement("td");
        inputCell.style.cssText = `
            padding: 10px 10px; border-right: 1px solid #E5E7EB;
            vertical-align: top; overflow: hidden;
        `;

        const rowsInSection = allCells.filter(
            (c) => c.sectionId === rowCell.sectionId && c.cellType.toLowerCase() === "row"
        );
        const cellValue = currentRecord.values.find(
            (v) =>
                v.sectionId === rowCell.sectionId &&
                v.cellId === columnCell.cellId &&
                (v.rowCellId === rowCell.cellId ||
                    (!v.rowCellId && rowsInSection.length === 1))
        );

        const cellForInput = getCellForRowColumn(allCells, rowCell.cellId, columnCell.cellId) || columnCell;
        const section: Section = ctx.formStructure!.sections.find(
            (s) => s.sectionId === rowCell.sectionId
        ) || {
            sectionId: rowCell.sectionId,
            sectionName: rowCell.cellName,
            templateId: ctx.formStructure!.templateId,
            parentSectionId: null,
            sortOrder: 0,
        };

        const inputElement = renderCellInput(cellForInput, cellValue, currentRecord, section, rowCell, allCells, ctx);
        inputCell.appendChild(inputElement);
        if (inputElement instanceof HTMLDivElement && inputElement.dataset.longTextView === "true") {
            applyViewModeLongTextLayout(inputElement);
        }
        row.appendChild(inputCell);
    });

    tbody.appendChild(row);
}

function renderCellInput(
    cell: Cell,
    cellValue: CellValue | undefined,
    record: FormRecord,
    section: Section,
    rowCell: Cell,
    allCells: Cell[],
    ctx: RenderContext
): HTMLElement {
    const fieldType = cell.cellFieldType.toLowerCase();
    const value = cellValue?.value ?? getDefaultValue(cell.cellFieldType);
    const isReadOnly = ctx.isViewMode;

    if (fieldType === "attachment" || fieldType === "file") {
        return createAttachmentInput(cell, cellValue, record, section, rowCell, allCells, ctx);
    }
    if (fieldType === "master") {
        return createMasterDropdown(cell, cellValue, record, section, rowCell, allCells, ctx);
    }

    const hasValue = cellHasValue(cell, cellValue);
    const isNumType = fieldType === "number" || fieldType === "continuous";
    const outOfRange = isNumType && isNumberOutOfRange(cell, cellValue);
    const showMinMaxError = outOfRange && !ctx.isViewMode;
    const borderColor =
        showRequiredBorderForCell(cell, rowCell, ctx, !hasValue) || showMinMaxError ? "#FF3B30" : "#E5E7EB";

    if (isReadOnly && isSingleLineTextFieldType(fieldType)) {
        const textValue = value ? clampSingleLineText(String(value)) : "";
        return createViewModeSingleLineTextDisplay(textValue, ctx, borderColor, cell.cellName);
    }

    let input: HTMLElement;

    switch (fieldType) {
        case "text":
        case "textinput":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).value = value ? clampSingleLineText(String(value)) : "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            (input as HTMLInputElement).readOnly = isReadOnly;
            (input as HTMLInputElement).placeholder = cell.hintTexts || "";
            break;
        case "multilinetext":
        case "textarea":
            input = document.createElement("textarea");
            (input as HTMLTextAreaElement).value = value ? clampMultiLineText(String(value)) : "";
            applyMultiLineTextMaxLength(input as HTMLTextAreaElement);
            (input as HTMLTextAreaElement).readOnly = isReadOnly;
            (input as HTMLTextAreaElement).placeholder = cell.hintTexts || "";
            (input as HTMLTextAreaElement).rows = 3;
            break;
        case "number":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            (input as HTMLInputElement).value = value !== null ? String(value) : "";
            (input as HTMLInputElement).readOnly = isReadOnly;
            if (cell.minValue) (input as HTMLInputElement).min = cell.minValue;
            if (cell.maxValue) (input as HTMLInputElement).max = cell.maxValue;
            break;
        case "continuous":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            (input as HTMLInputElement).step = "any";
            (input as HTMLInputElement).value = value !== null ? String(value) : "";
            (input as HTMLInputElement).readOnly = isReadOnly;
            if (cell.minValue) (input as HTMLInputElement).min = cell.minValue;
            if (cell.maxValue) (input as HTMLInputElement).max = cell.maxValue;
            break;
        case "date":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "date";
            if (value) {
                const dateValue = typeof value === "string" ? value : String(value);
                (input as HTMLInputElement).value = dateValue.split("T")[0];
            }
            (input as HTMLInputElement).readOnly = isReadOnly;
            break;
        case "time":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "time";
            if (value) {
                const timeValue = typeof value === "string" ? value : String(value);
                const timeMatch = timeValue.match(/(\d{2}:\d{2}(?::\d{2})?)/);
                (input as HTMLInputElement).value = timeMatch ? timeMatch[1].substring(0, 5) : timeValue.substring(0, 5);
            }
            (input as HTMLInputElement).readOnly = isReadOnly;
            break;
        case "yesno":
        case "dropdown":
        case "choice": {
            input = document.createElement("select");
            if (fieldType === "yesno") {
                const emptyOpt = document.createElement("option");
                emptyOpt.value = "";
                emptyOpt.textContent = "— Select —";
                (input as HTMLSelectElement).appendChild(emptyOpt);
                ["Yes", "No"].forEach((v) => {
                    const opt = document.createElement("option");
                    opt.value = v; opt.textContent = v;
                    (input as HTMLSelectElement).appendChild(opt);
                });
            } else if (cell.options) {
                const emptyOpt = document.createElement("option");
                emptyOpt.value = "";
                emptyOpt.textContent = "— Select —";
                (input as HTMLSelectElement).appendChild(emptyOpt);
                cell.options.split(",").forEach((opt) => {
                    const option = document.createElement("option");
                    option.value = opt.trim(); option.textContent = opt.trim();
                    (input as HTMLSelectElement).appendChild(option);
                });
            }
            const emptyOrFalsy = value === null || value === undefined || value === "" || value === false;
            (input as HTMLSelectElement).value = emptyOrFalsy ? "" : String(value);
            (input as HTMLSelectElement).disabled = isReadOnly;
            break;
        }
        case "checkbox":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "checkbox";
            (input as HTMLInputElement).checked = value === true || value === "true" || value === "Yes";
            (input as HTMLInputElement).disabled = isReadOnly;
            break;
        default:
            if (isReadOnly) {
                const textValue = value ? clampSingleLineText(String(value)) : "";
                return createViewModeSingleLineTextDisplay(textValue, ctx, borderColor, cell.cellName);
            }
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).value = value ? clampSingleLineText(String(value)) : "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            (input as HTMLInputElement).readOnly = isReadOnly;
    }

    const isSelect = fieldType === "yesno" || fieldType === "dropdown" || fieldType === "choice";
    const isMultiLine = isMultiLineTextFieldType(fieldType);
    input.style.cssText = `
        width: 100%; padding: 8px 8px; border: ${isSelect ? "none" : `1px solid ${borderColor}`}; border-radius: 8px;
        font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif; color: #1F2937;
        box-sizing: border-box; transition: all 0.2s ease;
        background: ${isReadOnly ? "#F5F5F7" : "white"};
        ${isReadOnly ? "cursor: not-allowed; color: #1F2937; opacity: 1;" : ""}
        ${isMultiLine ? "min-width: 0; max-width: 100%; resize: vertical;" : ""}
        ${isMultiLine && isReadOnly ? "resize: none;" : ""}
    `;

    let borderTarget: HTMLElement = input as HTMLElement;
    let wrapper: HTMLDivElement | null = null;
    if (isSelect) {
        wrapper = document.createElement("div");
        wrapper.style.cssText = `
            border: 1px solid ${borderColor}; border-radius: 8px;
            box-sizing: border-box; width: 100%;
        `;
        wrapper.appendChild(input);
        borderTarget = wrapper;
    }

    if (!isReadOnly) {
        if (!input.id) {
            input.id = `input-${section.sectionId}-${cell.cellId}-${Date.now()}`;
        }

        const rowsInSection = allCells.filter(
            (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
        );

        const updateValue = () => {
            ctx.setIsUpdatingValues(true);
            if (!cellValue) {
                const newValue: CellValue = {
                    sectionId: section.sectionId,
                    sectionName: section.sectionName,
                    cellId: cell.cellId,
                    cellName: cell.cellName,
                    cellFieldType: cell.cellFieldType,
                    value: getInputValue(input, fieldType),
                    rowCellId: rowCell.cellId,
                    rowCellName: rowCell.cellName,
                };
                record.values.push(newValue);
            } else {
                cellValue.value = getInputValue(input, fieldType);
                if (!cellValue.rowCellId) cellValue.rowCellId = rowCell.cellId;
                if (!cellValue.rowCellName) cellValue.rowCellName = rowCell.cellName;
            }
            const hv = cellHasValue(cell, cellValue);
            const outOfRangeNow = (fieldType === "number" || fieldType === "continuous") && isNumberOutOfRange(cell, cellValue);
            const showMinMaxErrorNow = outOfRangeNow && !ctx.isViewMode;
            const bc =
                showRequiredBorderForCell(cell, rowCell, ctx, !hv) || showMinMaxErrorNow ? "#FF3B30" : "#E5E7EB";
            borderTarget.style.borderColor = bc;
            record.isDirty = true;
            ctx.updateOutput();
            const tr = (input as HTMLElement).closest("tr");
            if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
        };

        if (fieldType === "checkbox") {
            (input as HTMLInputElement).onchange = updateValue;
        } else {
            (input as HTMLElement).oninput = updateValue;
            (input as HTMLElement).onchange = updateValue;
        }

        input.onfocus = () => { (input as HTMLElement).style.outline = "none"; };
        input.onblur = () => {
            const updatedCellValue =
                record.values.find(
                    (v) =>
                        v.sectionId === section.sectionId &&
                        v.cellId === cell.cellId &&
                        (v.rowCellId === rowCell.cellId ||
                            (!v.rowCellId && rowsInSection.length === 1))
                ) || cellValue;
            const hv = cellHasValue(cell, updatedCellValue);
            const outOfRangeNow = (fieldType === "number" || fieldType === "continuous") && isNumberOutOfRange(cell, updatedCellValue);
            const showMinMaxErrorNow = outOfRangeNow && !ctx.isViewMode;
            const bc =
                showRequiredBorderForCell(cell, rowCell, ctx, !hv) || showMinMaxErrorNow ? "#FF3B30" : "#E5E7EB";
            borderTarget.style.borderColor = bc;
            const tr = (input as HTMLElement).closest("tr");
            if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
        };
    }

    return wrapper || (input as HTMLElement);
}

function getInputValue(input: HTMLElement, fieldType: string): string | number | boolean | null {
    const type = fieldType.toLowerCase();
    if (type === "checkbox") return (input as HTMLInputElement).checked;
    if (type === "number" || type === "continuous") {
        const numValue = (input as HTMLInputElement).value;
        return numValue === "" ? null : Number(numValue);
    }
    const strValue = (input as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
    if (strValue === "") return null;
    if (isMultiLineTextFieldType(type)) return clampMultiLineText(strValue);
    if (isSingleLineTextFieldType(type)) return clampSingleLineText(strValue);
    return strValue;
}

function createAttachmentInput(
    cell: Cell,
    cellValue: CellValue | undefined,
    record: FormRecord,
    section: Section,
    rowCell: Cell,
    allCells: Cell[],
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; min-width: 0; max-width: 100%; overflow: hidden;";

    const isReadOnly = ctx.isViewMode;
    let existingFileId: string | null = null;
    let existingFileLink: string | null = null;
    let existingFileName = "";

    if (cellValue?._fileData?.fileId) {
        existingFileId = cellValue._fileData.fileId;
        existingFileName = cellValue._fileData.fileName || "Attached File";
        existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, cell.cellName, existingFileId);
        if (existingFileName === "Attached File") {
            const n = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
            if (n) {
                existingFileName = n;
            } else if (existingFileLink) {
                try {
                    const parts = existingFileLink.split("/");
                    existingFileName = parts[parts.length - 1] || "Attached File";
                } catch { existingFileName = "Attached File"; }
            }
        }
    } else if (cellValue?.value) {
        const valueStr = String(cellValue.value).trim();
        if (valueStr.length > 20 && valueStr.includes("-")) {
            existingFileId = valueStr;
            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, cell.cellName, existingFileId);
            const n = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
            if (n) {
                existingFileName = n;
            } else if (existingFileLink) {
                try {
                    const parts = existingFileLink.split("/");
                    existingFileName = parts[parts.length - 1] || "Attached File";
                } catch { existingFileName = "Attached File"; }
            } else {
                existingFileName = "File (ID: " + existingFileId.substring(0, 8) + "...)";
            }
        } else {
            try {
                if (valueStr.startsWith("{")) {
                    const fileData = JSON.parse(valueStr);
                    existingFileName = fileData.fileName || "Attached File";
                    if (fileData.fileId && typeof fileData.fileId === "string") {
                        existingFileId = fileData.fileId;
                        if (existingFileId) {
                            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, cell.cellName, existingFileId);
                            const n = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
                            if (n) existingFileName = n;
                        }
                    }
                }
            } catch { /* ignore */ }
        }
    }

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.style.cssText = "display: none;";
    fileInput.accept = "*/*";
    const hasExistingFile = existingFileId || cellValue?._fileData;
    if (hasExistingFile) fileInput.disabled = true;

    const hasFile = existingFileId || cellValue?._fileData;
    const borderColor = showRequiredBorderForCell(cell, rowCell, ctx, !hasFile) ? "#FF3B30" : "#E5E7EB";

    const displayArea = document.createElement("div");
    displayArea.style.cssText = `
        width: 100%; min-height: 44px; padding: 12px 16px;
        border: 1px solid ${borderColor}; border-radius: 8px;
        background: ${isReadOnly ? "#F5F5F7" : "white"};
        box-sizing: border-box; display: flex; align-items: center;
        justify-content: space-between; gap: 12px;
        cursor: ${isReadOnly ? "not-allowed" : existingFileId ? "default" : "pointer"};
        transition: all 0.2s ease; font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
        min-width: 0; max-width: 100%; overflow: hidden;
    `;

    const fileInfo = document.createElement("div");
    fileInfo.style.cssText = "flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; overflow: hidden;";
    const fileIcon = document.createElement("span");
    fileIcon.innerHTML = "📎";
    fileIcon.style.cssText = `font-size: ${ctx.fontSize}px; flex-shrink: 0;`;
    const fileNameText = document.createElement("span");
    fileNameText.style.cssText = `
        flex: 1; min-width: 0; max-width: ${ATTACHMENT_NAME_MAX_WIDTH}; display: block;
        font-size: ${ctx.fontSize}px; color: ${existingFileName ? "#1F2937" : "#6B7280"};
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Inter', sans-serif;
    `;
    fileNameText.textContent = existingFileId
        ? existingFileName
        : isReadOnly ? "No file attached" : "Click to attach file";
    fileInfo.appendChild(fileIcon);
    fileInfo.appendChild(fileNameText);
    displayArea.appendChild(fileInfo);

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = "display: flex; align-items: center; gap: 8px; flex-shrink: 0;";

    let viewButton: HTMLButtonElement | null = null;
    const isPreAddedMasterDoc = existingFileId && !cellValue?._fileData?.base64;
    const showViewForPreAdded = ctx.isOnline && isPreAddedMasterDoc;
    const showViewForNewlyAdded = existingFileId && cellValue?._fileData?.base64;
    if (existingFileId && (showViewForPreAdded || showViewForNewlyAdded)) {
        viewButton = document.createElement("button");
        viewButton.textContent = "View";
        viewButton.style.cssText = `
            padding: 5px 10px; border: 1px solid ${PRIMARY_COLOR}; background: white; color: ${PRIMARY_COLOR};
            border-radius: 6px; cursor: pointer; font-size: ${ctx.fontSize}px; font-weight: 500;
            font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;
        `;
        viewButton.onmouseenter = () => { if (viewButton) viewButton.style.background = "#F0F7FF"; };
        viewButton.onmouseleave = () => { if (viewButton) viewButton.style.background = "white"; };
        viewButton.onclick = (e) => {
            e.stopPropagation();
            let fileLink = existingFileLink;
            if (!fileLink && existingFileId) {
                fileLink = getFileLinkFromMaster(ctx.masterItemsData, cell.cellName, existingFileId);
            }
            if (fileLink) {
                window.open(fileLink, "_blank");
            } else if (cellValue?._fileData?.base64) {
                openBase64File(cellValue._fileData.base64, cellValue._fileData.fileType);
            } else if (existingFileId) {
                showInfoModal("File link not available. File ID: " + existingFileId!.substring(0, 8) + "...", ctx.fontSize);
            }
        };
        buttonContainer.appendChild(viewButton);
    }

    let removeButton: HTMLButtonElement | null = null;
    if (existingFileId && !isReadOnly) {
        removeButton = document.createElement("button");
        removeButton.innerHTML = BIN_ICON_SVG;
        removeButton.title = "Remove attached document";
        removeButton.style.cssText = `
            width: 26px; height: 24px; border: 1px solid ${DANGER_COLOR}; background: white;
            color: ${DANGER_COLOR}; border-radius: 6px; cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            flex-shrink: 0; transition: all 0.2s ease;
        `;
        removeButton.onmouseenter = () => { if (removeButton) removeButton.style.background = "#FFF5F5"; };
        removeButton.onmouseleave = () => { if (removeButton) removeButton.style.background = "white"; };
        removeButton.onclick = (e) => {
            e.stopPropagation();
            fileInput.value = "";
            fileInput.disabled = false;
            existingFileId = null;
            displayArea.style.cursor = "pointer";
            fileNameText.textContent = "Click to attach file";
            fileNameText.style.color = "#6B7280";
            if (viewButton) { viewButton.remove(); viewButton = null; }
            if (removeButton) { removeButton.remove(); removeButton = null; }
            const rowsInSection = allCells.filter(
                (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
            );
            if (cellValue) {
                cellValue.value = null;
                cellValue._fileData = undefined;
            } else {
                const idx = record.values.findIndex(
                    (v) =>
                        v.sectionId === section.sectionId &&
                        v.cellId === cell.cellId &&
                        (v.rowCellId === rowCell.cellId || (!v.rowCellId && rowsInSection.length === 1))
                );
                if (idx >= 0) record.values.splice(idx, 1);
            }
            displayArea.style.borderColor = showRequiredBorderForCell(cell, rowCell, ctx, true)
                ? "#FF3B30"
                : "#E5E7EB";
            record.isDirty = true;
            ctx.updateOutput();
            const tr = displayArea.closest("tr");
            if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
        };
        buttonContainer.appendChild(removeButton);
    }

    if (buttonContainer.children.length > 0) displayArea.appendChild(buttonContainer);

    if (!isReadOnly) {
        fileInput.onchange = (e) => {
            const target = e.target as HTMLInputElement;
            const file = target.files?.[0];
            if (!file) return;

            if (isAttachmentFileTooLarge(file)) {
                showInfoModal(getAttachmentFileTooLargeMessage(), ctx.fontSize);
                target.value = "";
                const hasFileNow = existingFileId || cellValue?._fileData;
                fileNameText.textContent = hasFileNow
                    ? existingFileName
                    : isReadOnly
                    ? "No file attached"
                    : "Click to attach file";
                fileNameText.style.color = hasFileNow ? "#1F2937" : "#6B7280";
                return;
            }

            fileNameText.textContent = "Processing...";
            fileNameText.style.color = "#6B7280";

            const reader = new FileReader();
            reader.onload = () => {
                const base64String = reader.result as string;
                const base64 = base64String.includes(",") ? base64String.split(",")[1] : base64String;
                const newFileId = generateGuid();
                const fileData = { fileId: newFileId, fileName: file.name, fileSize: file.size, fileType: file.type, base64 };

                if (cellValue) { cellValue._fileData = fileData; }
                fileNameText.textContent = file.name;
                fileNameText.style.color = "#1F2937";
                displayArea.style.borderColor = "#E5E7EB";
                existingFileId = newFileId;
                const tr = displayArea.closest("tr");
                if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);

                if (viewButton) { viewButton.remove(); viewButton = null; }
                if (removeButton) { removeButton.remove(); removeButton = null; }

                viewButton = document.createElement("button");
                viewButton.textContent = "View";
                viewButton.style.cssText = `
                    padding: 5px 10px; border: 1px solid ${PRIMARY_COLOR}; background: white; color: ${PRIMARY_COLOR};
                    border-radius: 6px; cursor: pointer; font-size: ${ctx.fontSize}px; font-weight: 500;
                    font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;
                `;
                viewButton.onmouseenter = () => { if (viewButton) viewButton.style.background = "#F0F7FF"; };
                viewButton.onmouseleave = () => { if (viewButton) viewButton.style.background = "white"; };
                viewButton.onclick = (ev) => {
                    ev.stopPropagation();
                    openBase64File(fileData.base64, fileData.fileType);
                };

                removeButton = document.createElement("button");
                removeButton.innerHTML = BIN_ICON_SVG;
                removeButton.title = "Remove attached document";
                removeButton.style.cssText = `
                    width: 28px; height: 28px; border: 1px solid ${DANGER_COLOR}; background: white;
                    color: ${DANGER_COLOR}; border-radius: 8px; cursor: pointer;
                    display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s ease;
                `;
                removeButton.onmouseenter = () => { if (removeButton) removeButton.style.background = "#FFF5F5"; };
                removeButton.onmouseleave = () => { if (removeButton) removeButton.style.background = "white"; };
                removeButton.onclick = (ev) => {
                    ev.stopPropagation();
                    fileInput.value = "";
                    fileInput.disabled = false;
                    existingFileId = null;
                    displayArea.style.cursor = "pointer";
                    fileNameText.textContent = "Click to attach file";
                    fileNameText.style.color = "#6B7280";
                    if (viewButton) { viewButton.remove(); viewButton = null; }
                    if (removeButton) { removeButton.remove(); removeButton = null; }
                    const rowsInSection = allCells.filter(
                        (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                    );
                    if (cellValue) { cellValue.value = null; cellValue._fileData = undefined; }
                    else {
                        const idx = record.values.findIndex(
                            (v) => v.sectionId === section.sectionId && v.cellId === cell.cellId &&
                                (v.rowCellId === rowCell.cellId || (!v.rowCellId && rowsInSection.length === 1))
                        );
                        if (idx >= 0) record.values.splice(idx, 1);
                    }
                    const bc = showRequiredBorderForCell(cell, rowCell, ctx, true) ? "#FF3B30" : "#E5E7EB";
                    displayArea.style.borderColor = bc;
                    record.isDirty = true;
                    ctx.updateOutput();
                    const tr = displayArea.closest("tr");
                    if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
                };

                buttonContainer.innerHTML = "";
                buttonContainer.appendChild(viewButton);
                buttonContainer.appendChild(removeButton);
                displayArea.appendChild(buttonContainer);

                ctx.setIsUpdatingValues(true);
                const rowsInSection = allCells.filter(
                    (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                );
                if (!cellValue) {
                    const newValue: CellValue = {
                        sectionId: section.sectionId,
                        sectionName: section.sectionName,
                        cellId: cell.cellId,
                        cellName: cell.cellName,
                        cellFieldType: cell.cellFieldType,
                        value: newFileId,
                        rowCellId: rowCell.cellId,
                        rowCellName: rowCell.cellName,
                        _fileData: fileData,
                    };
                    record.values.push(newValue);
                } else {
                    cellValue.value = newFileId;
                    cellValue._fileData = fileData;
                    if (!cellValue.rowCellId) cellValue.rowCellId = rowCell.cellId;
                    if (!cellValue.rowCellName) cellValue.rowCellName = rowCell.cellName;
                }
                fileInput.disabled = true;
                displayArea.style.cursor = "default";
                record.isDirty = true;
                ctx.updateOutput();
                void rowsInSection; // suppress unused warning
            };
            reader.onerror = () => {
                fileNameText.textContent = "Error reading file";
                fileNameText.style.color = "#FF3B30";
            };
            reader.readAsDataURL(file);
        };

        displayArea.onclick = () => {
            const hf = existingFileId || cellValue?._fileData;
            if (!isReadOnly && !hf && !fileInput.disabled) fileInput.click();
        };

        displayArea.onmouseleave = () => {
            if (!isReadOnly) {
                const rowsInSection = allCells.filter(
                    (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
                );
                const currentCellValue =
                    record.values.find(
                        (v) =>
                            v.sectionId === section.sectionId &&
                            v.cellId === cell.cellId &&
                            (v.rowCellId === rowCell.cellId || (!v.rowCellId && rowsInSection.length === 1))
                    );
                const currentFileId =
                    currentCellValue?.value &&
                    typeof currentCellValue.value === "string" &&
                    String(currentCellValue.value).trim().length > 20 &&
                    String(currentCellValue.value).includes("-")
                        ? String(currentCellValue.value).trim()
                        : null;
                const hf = currentFileId || currentCellValue?._fileData || existingFileId;
                const bc = showRequiredBorderForCell(cell, rowCell, ctx, !hf) ? "#FF3B30" : "#E5E7EB";
                displayArea.style.borderColor = bc;
                const tr = displayArea.closest("tr");
                if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
            }
        };
    }

    container.appendChild(fileInput);
    container.appendChild(displayArea);
    return container;
}

function createMasterDropdown(
    cell: Cell,
    cellValue: CellValue | undefined,
    record: FormRecord,
    section: Section,
    rowCell: Cell,
    allCells: Cell[],
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; z-index: 10001; isolation: isolate;";

    const masterData = ctx.masterItemsData;
    let items: string[] = [];
    if (masterData) {
        const masterCategory = (cell.options && String(cell.options).trim()) || cell.cellName;
        const categoryKey = Object.keys(masterData).find(
            (key) => key.toLowerCase() === masterCategory.toLowerCase()
        );
        if (categoryKey && masterData[categoryKey]?.Items) {
            const masterItems = masterData[categoryKey].Items;
            if (masterItems.length > 0 && typeof masterItems[0] === "string") {
                items = masterItems as string[];
            }
        }
    }

    const isReadOnly = ctx.isViewMode;
    const rowsInSection = allCells.filter(
        (c) => c.sectionId === section.sectionId && c.cellType.toLowerCase() === "row"
    );
    const findCellValue = (): CellValue | undefined =>
        record.values.find(
            (v) =>
                v.sectionId === section.sectionId &&
                v.cellId === cell.cellId &&
                (v.rowCellId === rowCell.cellId || (!v.rowCellId && rowsInSection.length === 1))
        );

    const searchInput = document.createElement("input");
    if (!searchInput.id) {
        searchInput.id = `input-${section.sectionId}-${cell.cellId}-${Date.now()}`;
    }
    searchInput.type = "text";
    const initialCellValue = findCellValue() || cellValue;
    if (initialCellValue?.value != null) {
        const initialText = String(initialCellValue.value).trim();
        if (initialText !== "" && items.indexOf(initialText) === -1) {
            initialCellValue.value = null;
            record.isDirty = true;
            ctx.setIsUpdatingValues(true);
            ctx.updateOutput();
        }
    }
    const sanitizedInitialCellValue = findCellValue() || cellValue;
    searchInput.value =
        sanitizedInitialCellValue?.value != null && String(sanitizedInitialCellValue.value).trim() !== ""
            ? String(sanitizedInitialCellValue.value)
            : "";
    searchInput.readOnly = isReadOnly;
    searchInput.placeholder = cell.hintTexts || "Type to search...";

    const hasValue = cellHasValue(cell, cellValue);
    const borderColor = showRequiredBorderForCell(cell, rowCell, ctx, !hasValue) ? "#FF3B30" : "#E5E7EB";
    searchInput.style.cssText = `
        width: 100%; padding: 12px 16px; padding-right: 40px;
        border: 1px solid ${borderColor}; border-radius: 8px;
        font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
        color: #1F2937; box-sizing: border-box; transition: all 0.2s ease;
        background: ${isReadOnly ? "#F5F5F7" : "white"};
        ${isReadOnly ? "cursor: not-allowed; color: #1F2937; opacity: 1;" : ""}
    `;

    const arrowIcon = document.createElement("div");
    arrowIcon.innerHTML = "▼";
    arrowIcon.style.cssText = `
        position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
        pointer-events: none; color: #605e5c; font-size: ${ctx.fontSize}px;
        ${isReadOnly ? "opacity: 0.5;" : ""}
    `;

    const dropdownList = document.createElement("div");
    dropdownList.style.cssText = `
        display: none; box-sizing: border-box; background: white; border: 1px solid #E5E7EB; border-radius: 8px;
        max-height: 200px; overflow-y: auto; overflow-x: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
    `;
    dropdownList.addEventListener("mousedown", (e) => e.preventDefault());

    let isDropdownOpen = false;
    let filteredItems = [...items];
    let removeGlobalScrollListener: (() => void) | undefined;
    const onReposition = () => {
        if (dropdownList.style.display !== "block") return;
        const r = searchInput.getBoundingClientRect();
        const spaceBelow = window.innerHeight - r.bottom - 8;
        const maxPx = Math.min(200, Math.max(48, spaceBelow));
        dropdownList.style.position = "fixed";
        dropdownList.style.left = `${r.left}px`;
        dropdownList.style.top = `${r.bottom + 4}px`;
        dropdownList.style.width = `${r.width}px`;
        dropdownList.style.maxHeight = `${maxPx}px`;
        dropdownList.style.zIndex = "2147483646";
    };
    const onGlobalScrollCapture = (event: Event) => {
        if (dropdownList.style.display !== "block") return;
        const targetNode = event.target as Node | null;
        if (targetNode && dropdownList.contains(targetNode)) return;
        hideDropdown();
    };
    const hideDropdown = () => {
        if (removeGlobalScrollListener) {
            removeGlobalScrollListener();
            removeGlobalScrollListener = undefined;
        }
        window.removeEventListener("resize", onReposition);
        dropdownList.style.display = "none";
        container.appendChild(dropdownList);
        isDropdownOpen = false;
    };
    const showDropdown = (itemsToShow: string[]) => {
        renderDropdownItems(itemsToShow);
        document.body.appendChild(dropdownList);
        dropdownList.style.display = "block";
        onReposition();
        window.addEventListener("resize", onReposition);
        window.addEventListener("scroll", onGlobalScrollCapture, true);
        removeGlobalScrollListener = () => window.removeEventListener("scroll", onGlobalScrollCapture, true);
        isDropdownOpen = true;
    };

    const renderDropdownItems = (itemsToShow: string[]) => {
        dropdownList.innerHTML = "";
        if (itemsToShow.length === 0) {
            const noResults = document.createElement("div");
            noResults.textContent = "No results found";
            noResults.style.cssText = `padding: 12px; color: #6B7280; text-align: center; font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;`;
            dropdownList.appendChild(noResults);
        } else {
            itemsToShow.forEach((item) => {
                const itemDiv = document.createElement("div");
                itemDiv.textContent = item;
                itemDiv.style.cssText = `
                    padding: 10px 16px; cursor: pointer; transition: background 0.2s ease;
                    min-height: 44px; display: flex; align-items: center;
                    font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
                `;
                itemDiv.onmouseenter = () => { itemDiv.style.background = "#f5f5f7"; };
                itemDiv.onmouseleave = () => { itemDiv.style.background = "white"; };
                itemDiv.onclick = () => {
                    if (!isReadOnly) {
                        searchInput.value = item;
                        let updatedCellValue = cellValue;
                        if (!cellValue) {
                            const newValue: CellValue = {
                                sectionId: section.sectionId,
                                sectionName: section.sectionName,
                                cellId: cell.cellId,
                                cellName: cell.cellName,
                                cellFieldType: cell.cellFieldType,
                                value: item,
                                rowCellId: rowCell.cellId,
                                rowCellName: rowCell.cellName,
                            };
                            record.values.push(newValue);
                            updatedCellValue = newValue;
                        } else {
                            cellValue.value = item;
                            if (!cellValue.rowCellId) cellValue.rowCellId = rowCell.cellId;
                            if (!cellValue.rowCellName) cellValue.rowCellName = rowCell.cellName;
                            updatedCellValue = cellValue;
                        }
                        const hv = cellHasValue(cell, updatedCellValue);
                        const bc = showRequiredBorderForCell(cell, rowCell, ctx, !hv) ? "#FF3B30" : "#E5E7EB";
                        searchInput.style.borderColor = bc;
                        record.isDirty = true;
                        ctx.updateOutput();
                        hideDropdown();
                        const tr = searchInput.closest("tr");
                        if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
                    }
                };
                dropdownList.appendChild(itemDiv);
            });
        }
    };

    renderDropdownItems(items);

    if (!isReadOnly) {
        searchInput.oninput = () => {
            const searchTerm = searchInput.value.toLowerCase();
            filteredItems = items.filter((item) => item.toLowerCase().includes(searchTerm));
            if (searchTerm.length > 0) {
                showDropdown(filteredItems);
            } else {
                hideDropdown();
            }
            const storedCellValue = findCellValue() || cellValue;
            const storedValue =
                storedCellValue?.value != null && String(storedCellValue.value).trim() !== ""
                    ? String(storedCellValue.value)
                    : "";
            if (storedValue !== "" && searchInput.value !== storedValue) {
                ctx.setIsUpdatingValues(true);
                if (storedCellValue) {
                    storedCellValue.value = null;
                }
                record.isDirty = true;
                ctx.updateOutput();
            }
        };

        searchInput.onclick = () => {
            if (!isDropdownOpen) {
                showDropdown(items);
            }
        };

        searchInput.onfocus = () => {
            searchInput.style.outline = "none";
            if (searchInput.value === "") {
                showDropdown(items);
            }
        };

        searchInput.onblur = () => {
            setTimeout(() => {
                const typedValue = searchInput.value.trim();
                if (items.length > 0) {
                    if (typedValue === "") {
                        const storedCellValue = findCellValue() || cellValue;
                        if (storedCellValue?.value != null && String(storedCellValue.value).trim() !== "") {
                            ctx.setIsUpdatingValues(true);
                            storedCellValue.value = null;
                            record.isDirty = true;
                            ctx.updateOutput();
                        }
                    } else if (items.indexOf(typedValue) === -1) {
                        searchInput.value = "";
                        const storedCellValue = findCellValue() || cellValue;
                        if (storedCellValue?.value != null && String(storedCellValue.value).trim() !== "") {
                            ctx.setIsUpdatingValues(true);
                            storedCellValue.value = null;
                            record.isDirty = true;
                            ctx.updateOutput();
                        }
                    } else {
                        ctx.setIsUpdatingValues(true);
                        const storedCellValue = findCellValue() || cellValue;
                        if (!storedCellValue) {
                            const newValue: CellValue = {
                                sectionId: section.sectionId,
                                sectionName: section.sectionName,
                                cellId: cell.cellId,
                                cellName: cell.cellName,
                                cellFieldType: cell.cellFieldType,
                                value: typedValue,
                                rowCellId: rowCell.cellId,
                                rowCellName: rowCell.cellName,
                            };
                            record.values.push(newValue);
                        } else {
                            storedCellValue.value = typedValue;
                            if (!storedCellValue.rowCellId) storedCellValue.rowCellId = rowCell.cellId;
                            if (!storedCellValue.rowCellName) storedCellValue.rowCellName = rowCell.cellName;
                        }
                        record.isDirty = true;
                        ctx.updateOutput();
                    }
                } else {
                    searchInput.value = "";
                    const storedCellValue = findCellValue() || cellValue;
                    if (storedCellValue?.value != null && String(storedCellValue.value).trim() !== "") {
                        ctx.setIsUpdatingValues(true);
                        storedCellValue.value = null;
                        record.isDirty = true;
                        ctx.updateOutput();
                    }
                }
                const updatedCellValue = findCellValue() || cellValue;
                const hv = cellHasValue(cell, updatedCellValue);
                const bc = showRequiredBorderForCell(cell, rowCell, ctx, !hv) ? "#FF3B30" : "#E5E7EB";
                searchInput.style.borderColor = bc;
                hideDropdown();
                const tr = searchInput.closest("tr");
                if (tr) updateRowRequiredBorder(tr, rowCell, record, allCells, ctx);
            }, 200);
        };
    }

    container.appendChild(searchInput);
    container.appendChild(arrowIcon);
    container.appendChild(dropdownList);
    return container;
}

// ─── Cell query helpers ──────────────────────────────────────────────────────

function getColumnCells(cells: Cell[]): Cell[] {
    const cellMap = new Map<string, Cell>();
    cells
        .filter((c) => c.cellType.toLowerCase() === "column")
        .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
    return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

function getColumnCellsForSection(cells: Cell[], sectionId: string): Cell[] {
    const cellMap = new Map<string, Cell>();
    cells
        .filter((c) => c.cellType.toLowerCase() === "column" && c.sectionId === sectionId)
        .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
    return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

function getRowCells(cells: Cell[]): Cell[] {
    const cellMap = new Map<string, Cell>();
    cells
        .filter((c) => c.cellType.toLowerCase() === "row")
        .forEach((c) => { if (!cellMap.has(c.cellId)) cellMap.set(c.cellId, c); });
    return Array.from(cellMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

function getCellForRowColumn(cells: Cell[], rowCellId: string, columnCellId: string): Cell | null {
    const rowCell = cells.find((c) => c.cellId === rowCellId && c.cellType.toLowerCase() === "row");
    if (!rowCell) return null;
    let columnCell = cells.find(
        (c) => c.sectionId === rowCell.sectionId && c.cellId === columnCellId && c.cellType.toLowerCase() === "column"
    );
    if (!columnCell) {
        columnCell = cells.find((c) => c.cellId === columnCellId && c.cellType.toLowerCase() === "column");
    }
    return columnCell || null;
}

function openBase64File(base64: string, fileType: string): void {
    try {
        const mimeType = fileType || "application/octet-stream";
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, "_blank");
        setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
    } catch (err) {
        console.error("Error opening file from base64:", err);
    }
}
