import { Field, FieldValue, FormRecord, FormStructure, RenderContext, Section } from "./types";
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
    PRIMARY_COLOR,
    fieldValueHasValue,
    generateGuid,
    getDefaultValue,
    getAttachmentFileTooLargeMessage,
    getFileLinkFromMaster,
    getFileNameFromMaster,
    getMasterStringItemsForField,
    isAttachmentFileTooLarge,
    isFieldRequired,
    loadInterFont,
} from "./utils";

/** Section Name column — min width (thead + body cells) */
const MIN_SECTION_NAME_COL_WIDTH = "220px";
/** Check item / field label column — min width */
const MIN_FIELD_LABEL_COL_WIDTH = "280px";
/** Time-slot / value columns — min width for header and each data cell */
const MIN_DATA_COLUMN_WIDTH_PX = 200;

function isNumberOutOfRange(field: Field, fieldValue: FieldValue | undefined): boolean {
    if (!fieldValue || fieldValue.value === null || fieldValue.value === undefined || fieldValue.value === "") return false;
    const n = Number(fieldValue.value);
    if (Number.isNaN(n)) return true;
    if (field.minValue != null && field.minValue !== "") {
        const min = Number(field.minValue);
        if (!Number.isNaN(min) && n < min) return true;
    }
    if (field.maxValue != null && field.maxValue !== "") {
        const max = Number(field.maxValue);
        if (!Number.isNaN(max) && n > max) return true;
    }
    return false;
}

export function showError(container: HTMLElement, message: string, _fontSize: number): void {
    container.innerHTML = "";
    container.style.cssText = `
        width: 100%; height: 100%;
        display: flex; align-items: center; justify-content: center;
        padding: 20px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    `;
    const errorDiv = document.createElement("div");
    errorDiv.style.cssText = `
        background: #fee; border: 2px solid #d13438; border-radius: 8px;
        padding: 20px; color: #d13438; max-width: 600px; text-align: center;
    `;
    errorDiv.textContent = `Error: ${message}`;
    container.appendChild(errorDiv);
}

function showInfoModal(messageText: string, fontSize: number): void {
    const overlay = document.createElement("div");
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex; align-items: center; justify-content: center;
        z-index: 10000; font-family: 'Inter', sans-serif;
    `;

    const modal = document.createElement("div");
    modal.style.cssText = `
        background: white; border-radius: 12px; padding: 24px;
        max-width: 420px; width: 90%;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
    `;

    const message = document.createElement("div");
    message.textContent = messageText;
    message.style.cssText = `font-size: ${fontSize}px; color: #1F2937; margin-bottom: 20px; font-weight: 500;`;

    const okButton = document.createElement("button");
    okButton.textContent = "OK";
    okButton.style.cssText = `
        padding: 10px 20px; background: #004687; color: white;
        border: none; border-radius: 12px; cursor: pointer;
        font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif;
    `;
    okButton.onclick = () => { document.body.removeChild(overlay); };

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = "display: flex; justify-content: flex-end;";
    buttonContainer.appendChild(okButton);

    modal.appendChild(message);
    modal.appendChild(buttonContainer);
    overlay.appendChild(modal);
    overlay.onclick = (e) => { if (e.target === overlay) document.body.removeChild(overlay); };
    document.body.appendChild(overlay);
}

function showConfirmModal(messageText: string, fontSize: number, onConfirm: () => void): void {
    const overlay = document.createElement("div");
    overlay.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex; align-items: center; justify-content: center;
        z-index: 10000; font-family: 'Inter', sans-serif;
    `;

    const modal = document.createElement("div");
    modal.style.cssText = `
        background: white; border-radius: 12px; padding: 24px;
        max-width: 420px; width: 90%;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
    `;

    const message = document.createElement("div");
    message.textContent = messageText;
    message.style.cssText = `font-size: ${fontSize}px; color: #1F2937; margin-bottom: 20px; font-weight: 500;`;

    const close = () => { overlay.remove(); };

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.textContent = "Cancel";
    cancelButton.style.cssText = `
        padding: 10px 20px; background: white; color: #1F2937;
        border: 1px solid #E5E7EB; border-radius: 12px; cursor: pointer;
        font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif;
    `;
    cancelButton.onclick = close;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.style.cssText = `
        padding: 10px 20px; background: ${DANGER_COLOR}; color: white;
        border: none; border-radius: 12px; cursor: pointer;
        font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif;
    `;
    deleteButton.onclick = () => {
        close();
        onConfirm();
    };

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = "display: flex; justify-content: flex-end; gap: 12px;";
    buttonContainer.appendChild(cancelButton);
    buttonContainer.appendChild(deleteButton);

    modal.appendChild(message);
    modal.appendChild(buttonContainer);
    overlay.appendChild(modal);
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    document.body.appendChild(overlay);
    cancelButton.focus();
}

export function renderForm(container: HTMLElement, ctx: RenderContext): void {
    if (!ctx.formStructure) return;

    loadInterFont();

    container.innerHTML = "";
    container.style.cssText = `
        width: 100%; height: 100%; display: flex; flex-direction: column;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        font-size: ${ctx.fontSize}px; line-height: 1.5; color: #1F2937;
        background: #F5F5F7; overflow: hidden;
    `;

    const contentDiv = document.createElement("div");
    contentDiv.style.cssText = `
        flex: 1; overflow-y: auto; overflow-x: auto; padding: 20px;
    `;

    if (ctx.records.length === 0) return;

    renderMainSections(contentDiv, ctx);
    container.appendChild(contentDiv);
}

function renderMainSections(container: HTMLElement, ctx: RenderContext): void {
    const { formStructure, records, currentRecordIndex } = ctx;
    if (!formStructure) return;

    const currentRecord = records[currentRecordIndex];
    if (!currentRecord) return;

    const mainSections = formStructure.sections
        .filter((s) => !s.parentSectionId)
        .sort((a, b) => a.sortOrder - b.sortOrder);

    mainSections.forEach((mainSection) => {
        renderMainSection(container, mainSection, currentRecord, ctx);
    });
}

function renderMainSection(
    container: HTMLElement,
    mainSection: Section,
    record: FormRecord,
    ctx: RenderContext
): void {
    const { formStructure } = ctx;
    if (!formStructure) return;

    const sectionDiv = document.createElement("div");
    sectionDiv.style.cssText = `
        margin-bottom: 24px; min-width: 0; max-width: 100%;
        display: block; overflow: visible;
    `;

    const sectionCard = document.createElement("div");
    sectionCard.className = "section-card-container";
    sectionCard.style.cssText = `
        background: #FFFFFF; border-radius: 12px;
        border: 2px solid #E5E7EB;
        min-width: 0; width: 100%; max-width: 100%; overflow: hidden;
        transition: border-color 0.2s ease; position: relative;
    `;

    const sectionHeader = document.createElement("div");
    sectionHeader.style.cssText = `
        background: #004687; padding: 16px 20px; cursor: pointer;
        font-weight: 800; color: #FFFFFF;
        display: flex; align-items: center; gap: 12px;
        transition: all 0.2s ease; border-radius: 12px 12px 0 0;
        font-family: 'Inter', sans-serif; user-select: none;
        -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
    `;

    const title = document.createElement("span");
    title.textContent = mainSection.sectionName;
    title.style.cssText = `
        flex: 1; font-size: ${ctx.fontSize + 1}px; font-weight: 800; color: #FFFFFF;
        font-family: 'Inter', sans-serif; text-align: left; user-select: none;
        -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
    `;

    const chevronIcon = document.createElement("span");
    chevronIcon.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M5 7.5L10 12.5L15 7.5" stroke="#FFFFFF" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
    `;
    chevronIcon.style.cssText = `
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.3s ease; flex-shrink: 0; width: 20px; height: 20px;
        user-select: none; -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
    `;

    sectionHeader.appendChild(title);
    sectionHeader.appendChild(chevronIcon);
    sectionHeader.onmouseenter = () => { sectionHeader.style.opacity = "0.95"; };
    sectionHeader.onmouseleave = () => { sectionHeader.style.opacity = "1"; };

    const sectionContent = document.createElement("div");
    sectionContent.className = "section-content-grid";
    sectionContent.style.cssText = `
        display: block; padding: 20px; background: #FFFFFF;
        position: relative; min-width: 0; overflow-x: auto;
    `;

    let isExpanded = true;
    chevronIcon.style.transform = "rotate(0deg)";
    sectionHeader.onclick = () => {
        isExpanded = !isExpanded;
        sectionContent.style.display = isExpanded ? "block" : "none";
        chevronIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";
        sectionHeader.style.borderRadius = isExpanded ? "12px 12px 0 0" : "12px";
        ctx.updateOutput();
        requestAnimationFrame(() => ctx.updateOutput());
    };

    sectionCard.appendChild(sectionHeader);
    sectionCard.appendChild(sectionContent);
    sectionDiv.appendChild(sectionCard);

    const subSections = formStructure.sections
        .filter((s) => s.parentSectionId === mainSection.sectionId)
        .sort((a, b) => a.sortOrder - b.sortOrder);

    if (subSections.length === 0) {
        renderFieldsTable(sectionContent as HTMLDivElement, mainSection, record, ctx);
    } else {
        renderMainSectionTable(
            sectionContent as HTMLDivElement, mainSection, subSections, record, ctx
        );
    }

    container.appendChild(sectionDiv);
}

function getColumnsForSection(record: FormRecord, sectionId: string, formStructure: FormStructure): string[] {
    if (record.sectionColumns) {
        const section = formStructure.sections.find((s) => s.sectionId === sectionId);
        if (section && !section.parentSectionId) {
            const subSections = formStructure.sections.filter((s) => s.parentSectionId === sectionId);
            if (subSections.length > 0) {
                const allColumns = new Set<string>();
                const sc = record.sectionColumns;
                subSections.forEach((sub) => {
                    if (sc[sub.sectionId]) sc[sub.sectionId].forEach((col) => allColumns.add(col));
                });
                if (sc[sectionId]) sc[sectionId].forEach((col) => allColumns.add(col));
                if (allColumns.size > 0) return Array.from(allColumns);
            }
        }
        if (record.sectionColumns[sectionId]) return record.sectionColumns[sectionId];
    }
    return record.columns || [];
}

function buildColumnHeader(
    columnId: string,
    mainSectionId: string,
    record: FormRecord,
    ctx: RenderContext
): HTMLTableHeaderCellElement {
    const columnHeader = document.createElement("th");
    columnHeader.style.cssText = `
        padding: 8px 12px; text-align: left; color: #1F2937; font-weight: 600;
        font-size: ${ctx.fontSize}px; line-height: 1.4; font-family: 'Inter', sans-serif;
        border-right: 1px solid #E5E7EB; min-width: ${MIN_DATA_COLUMN_WIDTH_PX}px; position: relative;
    `;

    const columnNameInput = document.createElement("input");
    columnNameInput.type = "text";
    columnNameInput.value = columnId;
    columnNameInput.style.cssText = `
        width: 100%; padding: 4px 8px; border: 1px solid #E5E7EB; border-radius: 4px;
        background: #f5f5f7; color: #1F2937; font-weight: 600;
        font-size: ${ctx.fontSize}px; line-height: 1.4; font-family: 'Inter', sans-serif;
        box-sizing: border-box; outline: none; cursor: default;
    `;

    // The time is stamped when the column is added and must not be edited afterwards
    columnNameInput.readOnly = true;
    columnHeader.appendChild(columnNameInput);

    if (!ctx.isViewMode) {
        const deleteColBtn = document.createElement("button");
        deleteColBtn.innerHTML = "✕";
        deleteColBtn.style.cssText = `
            position: absolute; top: 4px; right: 4px; width: 20px; height: 20px;
            border: none; background: #E5E7EB; color: #1F2937; border-radius: 4px;
            cursor: pointer; font-size: ${ctx.fontSize}px; font-weight: 600;
            font-family: 'Inter', sans-serif; display: flex; align-items: center;
            justify-content: center; opacity: 0; transition: opacity 0.2s ease;
        `;
        deleteColBtn.onmouseenter = () => {
            deleteColBtn.style.opacity = "1";
            deleteColBtn.style.background = "#FF3B30";
        };
        deleteColBtn.onmouseleave = () => {
            deleteColBtn.style.opacity = "0";
            deleteColBtn.style.background = "#E5E7EB";
        };
        columnHeader.onmouseenter = () => { deleteColBtn.style.opacity = "1"; };
        columnHeader.onmouseleave = () => { deleteColBtn.style.opacity = "0"; };
        deleteColBtn.onclick = (e) => {
            e.stopPropagation();
            showConfirmModal(
                `Delete column "${columnId}"? All values entered in this column will be removed.`,
                ctx.fontSize,
                () => {
                    removeColumn(record, mainSectionId, columnId, ctx.formStructure);
                    ctx.updateOutput();
                    ctx.renderForm();
                }
            );
        };
        columnHeader.appendChild(deleteColBtn);
    }

    return columnHeader;
}

function renderMainSectionTable(
    container: HTMLDivElement,
    mainSection: Section,
    subSections: Section[],
    record: FormRecord,
    ctx: RenderContext
): void {
    const { formStructure } = ctx;
    if (!formStructure) return;

    const columns = getColumnsForSection(record, mainSection.sectionId, formStructure);
    const allFields: { section: Section; field: Field & { sortOrder: number } }[] = [];
    subSections.forEach((subSection) => {
        formStructure.fieldMaps
            .filter((fm) => fm.sectionId === subSection.sectionId)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .forEach((fm) => {
                const field = formStructure.fields.find((f) => f.fieldId === fm.fieldId);
                if (field) allFields.push({ section: subSection, field: { ...field, sortOrder: fm.sortOrder } });
            });
    });
    if (allFields.length === 0) return;

    const scrollContainer = document.createElement("div");
    scrollContainer.style.cssText = `
        width: 100%; overflow-x: auto; overflow-y: visible;
        -webkit-overflow-scrolling: touch; margin-bottom: 20px;
    `;

    const table = document.createElement("table");
    table.style.cssText = `
        width: auto; min-width: 100%; border-collapse: collapse; background: white;
        border-radius: 0px; overflow: hidden;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 0.5px solid #E5E7EB;
    `;

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.style.cssText = `background: ${HEADER_BG_COLOR};`;

    addStaticTh(headerRow, "Section Name", ctx.fontSize, MIN_SECTION_NAME_COL_WIDTH);
    addStaticTh(headerRow, "Check Item Description", ctx.fontSize, MIN_FIELD_LABEL_COL_WIDTH);

    columns.forEach((columnId) => {
        headerRow.appendChild(
            buildColumnHeader(columnId, mainSection.sectionId, record, ctx)
        );
    });

    if (!ctx.isViewMode) {
        const addColHeader = document.createElement("th");
        addColHeader.style.cssText = `padding: 12px 16px; text-align: center; color: #1F2937; font-weight: 600; font-size: ${ctx.fontSize}px; min-width: 60px; width: 60px;`;
        const addColButton = createAddColButton(ctx, () => {
            addColumn(record, mainSection.sectionId, formStructure);
            ctx.updateOutput();
            ctx.renderForm();
        });
        addColHeader.appendChild(addColButton);
        headerRow.appendChild(addColHeader);
    }

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    let currentSubSection: Section | null = null;
    let subSectionRowCount = 0;
    let subSectionStartIndex = 0;

    allFields.forEach((item, index) => {
        const { section: subSection, field } = item;
        if (currentSubSection?.sectionId !== subSection.sectionId) {
            if (currentSubSection && subSectionRowCount > 0) {
                const firstRow = tbody.children[subSectionStartIndex] as HTMLTableRowElement;
                const nameCell = firstRow.cells[0];
                if (nameCell) nameCell.rowSpan = subSectionRowCount;
            }
            currentSubSection = subSection;
            subSectionRowCount = 0;
            subSectionStartIndex = index;
        }

        const row = buildDataRow(subSection, field, columns, record, subSectionRowCount, ctx);
        tbody.appendChild(row);
        subSectionRowCount++;

        if (index === allFields.length - 1 && subSectionRowCount > 0) {
            const firstRow = tbody.children[subSectionStartIndex] as HTMLTableRowElement;
            const nameCell = firstRow.cells[0];
            if (nameCell) nameCell.rowSpan = subSectionRowCount;
        }
    });

    table.appendChild(tbody);
    scrollContainer.appendChild(table);
    container.appendChild(scrollContainer);
}

function renderFieldsTable(
    container: HTMLDivElement,
    section: Section,
    record: FormRecord,
    ctx: RenderContext
): void {
    const { formStructure } = ctx;
    if (!formStructure) return;

    const columns = getColumnsForSection(record, section.sectionId, formStructure);
    const sectionFieldMaps = formStructure.fieldMaps
        .filter((fm) => fm.sectionId === section.sectionId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
    if (sectionFieldMaps.length === 0) return;

    const sectionFields = sectionFieldMaps
        .map((fm) => {
            const f = formStructure.fields.find((f) => f.fieldId === fm.fieldId);
            return f ? { ...f, sortOrder: fm.sortOrder } : null;
        })
        .filter((f) => f !== null) as (Field & { sortOrder: number })[];
    if (sectionFields.length === 0) return;

    const scrollContainer = document.createElement("div");
    scrollContainer.style.cssText = `
        width: 100%; overflow-x: auto; overflow-y: visible;
        -webkit-overflow-scrolling: touch; margin-bottom: 20px;
    `;

    const table = document.createElement("table");
    table.style.cssText = `
        width: auto; min-width: 100%; border-collapse: collapse; background: white;
        border-radius: 12px; overflow: hidden;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 0.5px solid #E5E7EB;
    `;

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.style.cssText = `background: ${HEADER_BG_COLOR};`;

    addStaticTh(headerRow, "Section Name", ctx.fontSize, MIN_SECTION_NAME_COL_WIDTH);
    addStaticTh(headerRow, "Check Item Description", ctx.fontSize, MIN_FIELD_LABEL_COL_WIDTH);

    columns.forEach((columnId) => {
        headerRow.appendChild(
            buildColumnHeader(columnId, section.sectionId, record, ctx)
        );
    });

    if (!ctx.isViewMode) {
        const addColHeader = document.createElement("th");
        addColHeader.style.cssText = `padding: 12px 16px; text-align: center; color: #1F2937; font-weight: 600; font-size: ${ctx.fontSize}px; min-width: 60px; width: 60px;`;
        const addColButton = createAddColButton(ctx, () => {
            addColumn(record, section.sectionId, formStructure);
            ctx.updateOutput();
            ctx.renderForm();
        });
        addColHeader.appendChild(addColButton);
        headerRow.appendChild(addColHeader);
    }

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    sectionFields.forEach((field, index) => {
        const row = buildDataRow(section, field, columns, record, index, ctx);
        tbody.appendChild(row);
    });

    // Set rowSpan for section name cells (all rows belong to same section here)
    if (tbody.children.length > 0) {
        const firstRow = tbody.children[0] as HTMLTableRowElement;
        const nameCell = firstRow.cells[0];
        if (nameCell) nameCell.rowSpan = sectionFields.length;
        // Hide section name cells in subsequent rows
        for (let i = 1; i < tbody.children.length; i++) {
            const row = tbody.children[i] as HTMLTableRowElement;
            if (row.cells[0]) row.cells[0].style.display = "none";
        }
    }

    table.appendChild(tbody);
    scrollContainer.appendChild(table);
    container.appendChild(scrollContainer);
}

function addStaticTh(row: HTMLTableRowElement, text: string, fontSize: number, width: string): void {
    const th = document.createElement("th");
    th.textContent = text;
    th.style.cssText = `
        padding: 12px 16px; text-align: left; color: #1F2937; font-weight: 600;
        font-size: ${fontSize}px; border-right: 1px solid #E5E7EB; width: ${width}; min-width: ${width};
    `;
    row.appendChild(th);
}

function createAddColButton(ctx: RenderContext, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`;
    btn.style.cssText = `
        width: 32px; height: 32px; border: none; background: ${PRIMARY_COLOR}; color: white;
        border-radius: 8px; cursor: pointer; display: flex; align-items: center;
        justify-content: center; transition: all 0.2s ease;
        box-shadow: 0 2px 4px rgba(0,70,135,0.25);
    `;
    btn.onmouseenter = () => {
        btn.style.background = "#003366";
        btn.style.transform = "scale(1.05)";
    };
    btn.onmouseleave = () => {
        btn.style.background = PRIMARY_COLOR;
        btn.style.transform = "scale(1)";
    };
    btn.onclick = onClick;
    return btn;
}

function buildDataRow(
    section: Section,
    field: Field & { sortOrder?: number },
    columns: string[],
    record: FormRecord,
    rowIndexInSection: number,
    ctx: RenderContext
): HTMLTableRowElement {
    const row = document.createElement("tr");
    row.style.cssText = "border-bottom: 1px solid #E5E7EB; transition: background 0.2s ease;";
    row.onmouseenter = () => { row.style.background = "#f9f9f9"; };
    row.onmouseleave = () => { row.style.background = "white"; };

    // Section name cell (rendered for every row; caller can set rowSpan)
    const sectionNameCell = document.createElement("td");
    if (rowIndexInSection === 0) {
        sectionNameCell.textContent = section.sectionName;
        sectionNameCell.style.cssText = `
            padding: 12px 16px; font-weight: 600; font-size: ${ctx.fontSize}px;
            line-height: 1.5; font-family: 'Inter', sans-serif; color: #1d1d1f;
            border-right: 1px solid #E5E7EB; background: #f9f9f9; vertical-align: top;
            width: ${MIN_SECTION_NAME_COL_WIDTH}; min-width: ${MIN_SECTION_NAME_COL_WIDTH};
        `;
    } else {
        sectionNameCell.style.display = "none";
    }
    row.appendChild(sectionNameCell);

    // Field label cell
    const fieldLabelCell = document.createElement("td");
    fieldLabelCell.appendChild(document.createTextNode(field.fieldLabel));
    if (isFieldRequired(field)) {
        const asterisk = document.createElement("span");
        asterisk.textContent = " *";
        asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
        fieldLabelCell.appendChild(asterisk);
    }
    fieldLabelCell.style.cssText = `
        padding: 12px 16px; font-weight: 600; font-size: ${ctx.fontSize}px;
        line-height: 1.5; font-family: 'Inter', sans-serif; color: #1d1d1f;
        border-right: 1px solid #E5E7EB; background: #f9f9f9;
        width: ${MIN_FIELD_LABEL_COL_WIDTH}; min-width: ${MIN_FIELD_LABEL_COL_WIDTH}; vertical-align: top;
    `;
    row.appendChild(fieldLabelCell);

    // Input cells for each column
    columns.forEach((columnId) => {
        const inputCell = document.createElement("td");
        inputCell.style.cssText = `padding: 8px 12px; border-right: 1px solid #E5E7EB; min-width: ${MIN_DATA_COLUMN_WIDTH_PX}px; vertical-align: top;`;
        const fieldValue = record.values.find(
            (v) => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
        );
        inputCell.appendChild(renderFieldInput(field, fieldValue, record, section, columnId, ctx));
        row.appendChild(inputCell);
    });

    if (!ctx.isViewMode) {
        const emptyCell = document.createElement("td");
        emptyCell.style.cssText = "padding: 8px;";
        row.appendChild(emptyCell);
    }

    return row;
}

function renderFieldInput(
    field: Field,
    fieldValue: FieldValue | undefined,
    record: FormRecord,
    section: Section,
    columnId: string,
    ctx: RenderContext
): HTMLElement {
    const fieldType = field.fieldType.toLowerCase();
    const value = fieldValue?.value ?? getDefaultValue(field.fieldType);
    const isReadOnly = ctx.isViewMode;

    if (fieldType === "attachment" || fieldType === "file") {
        return createAttachmentInput(field, fieldValue, record, section, columnId, ctx);
    }
    if (fieldType === "master") {
        return createMasterDropdown(field, fieldValue, record, section, columnId, ctx);
    }

    let input: HTMLElement;

    switch (fieldType) {
        case "text":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).value = value ? clampSingleLineText(String(value)) : "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            (input as HTMLInputElement).readOnly = isReadOnly;
            (input as HTMLInputElement).placeholder = field.placeholderText || "";
            break;
        case "multilinetext": case "textarea":
            input = document.createElement("textarea");
            (input as HTMLTextAreaElement).value = value ? clampMultiLineText(String(value)) : "";
            applyMultiLineTextMaxLength(input as HTMLTextAreaElement);
            (input as HTMLTextAreaElement).readOnly = isReadOnly;
            (input as HTMLTextAreaElement).placeholder = field.placeholderText || "";
            (input as HTMLTextAreaElement).rows = 2;
            break;
        case "number":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            (input as HTMLInputElement).value = value != null && value !== "" ? String(value) : "";
            (input as HTMLInputElement).readOnly = isReadOnly;
            if (field.minValue) (input as HTMLInputElement).min = field.minValue;
            if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
            break;
        case "continuous":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            (input as HTMLInputElement).step = "any";
            (input as HTMLInputElement).value = value != null && value !== "" ? String(value) : "";
            (input as HTMLInputElement).readOnly = isReadOnly;
            if (field.minValue) (input as HTMLInputElement).min = field.minValue;
            if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
            break;
        case "date":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "date";
            if (value) {
                const dv = typeof value === "string" ? value : String(value);
                (input as HTMLInputElement).value = dv.split("T")[0];
            }
            (input as HTMLInputElement).readOnly = isReadOnly;
            break;
        case "time":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "time";
            if (value) {
                const tv = typeof value === "string" ? value : String(value);
                const m = tv.match(/(\d{2}:\d{2}(?::\d{2})?)/);
                (input as HTMLInputElement).value = m ? m[1].substring(0, 5) : tv.substring(0, 5);
            }
            (input as HTMLInputElement).readOnly = isReadOnly;
            break;
        case "yesno": case "dropdown": case "choice":
            input = document.createElement("select");
            if (fieldType === "yesno") {
                const emptyOpt = document.createElement("option");
                emptyOpt.value = "";
                emptyOpt.textContent = "-- Select --";
                (input as HTMLSelectElement).appendChild(emptyOpt);
                ["Yes", "No"].forEach((v) => {
                    const opt = document.createElement("option");
                    opt.value = v; opt.textContent = v;
                    (input as HTMLSelectElement).appendChild(opt);
                });
            } else if (field.options) {
                field.options.split(",").forEach((opt) => {
                    const option = document.createElement("option");
                    option.value = opt.trim(); option.textContent = opt.trim();
                    (input as HTMLSelectElement).appendChild(option);
                });
            }
            (input as HTMLSelectElement).value = value ? String(value) : "";
            (input as HTMLSelectElement).disabled = isReadOnly;
            break;
        case "checkbox":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "checkbox";
            (input as HTMLInputElement).checked = value === true || value === "true" || value === "Yes";
            (input as HTMLInputElement).disabled = isReadOnly;
            break;
        default:
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).value = value ? clampSingleLineText(String(value)) : "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            (input as HTMLInputElement).readOnly = isReadOnly;
    }

    const isNumType = fieldType === "number" || fieldType === "continuous";
    const outOfRange = isNumType && isNumberOutOfRange(field, fieldValue);
    const showMinMaxError = outOfRange && !ctx.isViewMode;
    const hasValueForRequired = fieldValue ? fieldValueHasValue(field, fieldValue, ctx.masterItemsData) : false;
    const showRequiredEmpty = isFieldRequired(field) && ctx.showRequiredBorders && !hasValueForRequired;
    const borderColor =
        showMinMaxError || showRequiredEmpty ? "#FF3B30" : "#E5E7EB";
    input.style.cssText = `
        width: 100%; padding: 8px 10px; border: 2px solid ${borderColor}; border-radius: 4px;
        font-size: ${ctx.fontSize}px; font-weight: 400; line-height: 1.5;
        font-family: 'Inter', sans-serif; box-sizing: border-box; transition: all 0.2s ease;
        background: ${isReadOnly ? "#f5f5f7" : "white"};
        color: ${isReadOnly ? "#1d1d1f" : "#1d1d1f"};
        ${isReadOnly ? "cursor: not-allowed;" : ""}
    `;

    if (!isReadOnly) {
        if (!input.id) {
            input.id = `input-${section.sectionId}-${field.fieldId}-${columnId}-${Date.now()}`;
        }
        const refreshBorder = () => {
            const cv = record.values.find(
                (v) => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
            );
            const mm = isNumType && isNumberOutOfRange(field, cv) && !ctx.isViewMode;
            const hv = cv ? fieldValueHasValue(field, cv, ctx.masterItemsData) : false;
            const req = isFieldRequired(field) && ctx.showRequiredBorders && !hv;
            (input as HTMLElement).style.borderColor = mm || req ? "#FF3B30" : "#E5E7EB";
        };
        const updateValue = () => {
            ctx.setIsUpdatingValues(true);
            if (!fieldValue) {
                const newValue: FieldValue = {
                    sectionId: section.sectionId,
                    sectionName: section.sectionName,
                    fieldId: field.fieldId,
                    fieldLabel: field.fieldLabel,
                    fieldType: field.fieldType,
                    columnId: columnId,
                    value: getFieldInputValue(input, fieldType),
                };
                record.values.push(newValue);
            } else {
                fieldValue.value = getFieldInputValue(input, fieldType);
            }
            record.isDirty = true;
            ctx.updateOutput();
            refreshBorder();
        };
        if (fieldType === "checkbox") {
            (input as HTMLInputElement).onchange = updateValue;
        } else {
            (input as HTMLElement).oninput = updateValue;
            (input as HTMLElement).onchange = updateValue;
        }
        input.onfocus = () => {
            (input as HTMLElement).style.borderColor = "#9CA3AF";
            (input as HTMLElement).style.outline = "none";
        };
        input.onblur = () => {
            refreshBorder();
        };
    }

    return input;
}

function getFieldInputValue(input: HTMLElement, fieldType: string): string | number | boolean | null {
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
    field: Field,
    fieldValue: FieldValue | undefined,
    record: FormRecord,
    section: Section,
    columnId: string,
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%;";
    const isReadOnly = ctx.isViewMode;

    let existingFileId: string | null = null;
    let existingFileLink: string | null = null;
    let existingFileName = "";

    if (fieldValue?._fileData?.fileId) {
        existingFileId = fieldValue._fileData.fileId;
        existingFileName = fieldValue._fileData.fileName || "Attached File";
        existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
        const n = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
        if (n) existingFileName = n;
        else if (existingFileLink) {
            try { existingFileName = existingFileLink.split("/").pop() || "Attached File"; } catch { /* */ }
        }
    } else if (fieldValue?.value) {
        const vs = String(fieldValue.value).trim();
        if (vs.length > 20 && vs.includes("-")) {
            existingFileId = vs;
            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
            const n = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
            if (n) {
                existingFileName = n;
            } else if (existingFileLink) {
                try { existingFileName = existingFileLink.split("/").pop() || "Attached File"; } catch { /* */ }
            } else {
                existingFileName = "File (ID: " + existingFileId.substring(0, 8) + "...)";
            }
        } else {
            try {
                if (vs.startsWith("{")) {
                    const fd = JSON.parse(vs);
                    existingFileName = fd.fileName || "Attached File";
                    if (fd.fileId && typeof fd.fileId === "string") {
                        existingFileId = fd.fileId;
                        if (existingFileId) {
                            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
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
    const hasFileInitially = fieldValue ? fieldValueHasValue(field, fieldValue, ctx.masterItemsData) : false;
    const borderColor =
        isFieldRequired(field) && ctx.showRequiredBorders && !hasFileInitially ? "#FF3B30" : "#E5E7EB";
    fileInput.accept = "*/*";
    if (existingFileId || fieldValue?._fileData) fileInput.disabled = true;

    const displayArea = document.createElement("div");
    const refreshAttachmentBorder = (): void => {
        const cv = record.values.find(
            (v) => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
        );
        const has = cv ? fieldValueHasValue(field, cv, ctx.masterItemsData) : false;
        displayArea.style.borderColor =
            isFieldRequired(field) && ctx.showRequiredBorders && !has ? "#FF3B30" : "#E5E7EB";
    };
    displayArea.style.cssText = `
        width: 100%; min-height: 44px; padding: 8px 10px;
        border: 2px solid ${borderColor}; border-radius: 4px;
        background: ${isReadOnly ? "#f5f5f7" : "white"};
        box-sizing: border-box; display: flex; align-items: center;
        justify-content: space-between; gap: 8px;
        cursor: ${isReadOnly ? "not-allowed" : existingFileId ? "default" : "pointer"};
        font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;
    `;

    const fileInfo = document.createElement("div");
    fileInfo.style.cssText = "flex: 1; display: flex; align-items: center; gap: 6px; overflow: hidden;";
    const fileIcon = document.createElement("span");
    fileIcon.innerHTML = "📎";
    fileIcon.style.cssText = `font-size: ${ctx.fontSize}px; flex-shrink: 0;`;
    const fileNameText = document.createElement("span");
    fileNameText.style.cssText = `
        font-size: ${ctx.fontSize}px; color: ${existingFileName ? "#1d1d1f" : "#6B7280"};
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Inter', sans-serif;
    `;
    fileNameText.textContent = existingFileId
        ? existingFileName
        : isReadOnly ? "No file attached" : "Click to attach file";
    fileInfo.appendChild(fileIcon);
    fileInfo.appendChild(fileNameText);
    displayArea.appendChild(fileInfo);

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = "display: flex; align-items: center; gap: 6px; flex-shrink: 0;";

    let viewButton: HTMLButtonElement | null = null;
    const isPreAddedMasterDoc = existingFileId && !fieldValue?._fileData?.base64;
    const showViewForPreAdded = ctx.isOnline && isPreAddedMasterDoc;
    const showViewForNewlyAdded = existingFileId && fieldValue?._fileData?.base64;
    if (existingFileId && (showViewForPreAdded || showViewForNewlyAdded)) {
        viewButton = makeViewButton(ctx.fontSize, () => {
            const link = existingFileLink || getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId!);
            if (link) {
                window.open(link, "_blank");
            } else if (fieldValue?._fileData?.base64) {
                openBase64(fieldValue._fileData.base64, fieldValue._fileData.fileType);
            } else if (existingFileId) {
                showInfoModal("File link not available. File ID: " + existingFileId!.substring(0, 8) + "...", ctx.fontSize);
            }
        });
        buttonContainer.appendChild(viewButton);
    }

    let removeButton: HTMLButtonElement | null = null;
    if (existingFileId && !isReadOnly) {
        removeButton = makeRemoveButton(ctx.fontSize, () => {
            fileInput.value = "";
            fileInput.disabled = false;
            existingFileId = null;
            displayArea.style.cursor = "pointer";
            fileNameText.textContent = "Click to attach file";
            fileNameText.style.color = "#6B7280";
            if (viewButton) { viewButton!.remove(); viewButton = null; }
            if (removeButton) { removeButton!.remove(); removeButton = null; }
            if (fieldValue) { fieldValue.value = null; fieldValue._fileData = undefined; }
            refreshAttachmentBorder();
            record.isDirty = true;
            ctx.updateOutput();
        });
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
                const hasFileNow = existingFileId || fieldValue?._fileData;
                fileNameText.textContent = hasFileNow
                    ? existingFileName
                    : isReadOnly
                    ? "No file attached"
                    : "Click to attach file";
                fileNameText.style.color = hasFileNow ? "#1d1d1f" : "#6B7280";
                return;
            }
            fileNameText.textContent = "Processing...";
            fileNameText.style.color = "#6B7280";
            const reader = new FileReader();
            reader.onload = () => {
                const b64str = reader.result as string;
                const base64 = b64str.includes(",") ? b64str.split(",")[1] : b64str;
                const newFileId = generateGuid();
                const fileData = { fileId: newFileId, fileName: file.name, fileSize: file.size, fileType: file.type, base64 };
                if (fieldValue) fieldValue._fileData = fileData;
                else {
                    const nv: FieldValue = {
                        sectionId: section.sectionId, sectionName: section.sectionName,
                        fieldId: field.fieldId, fieldLabel: field.fieldLabel, fieldType: field.fieldType,
                        columnId, value: newFileId, _fileData: fileData
                    };
                    record.values.push(nv);
                }
                fileNameText.textContent = file.name;
                fileNameText.style.color = "#1d1d1f";
                refreshAttachmentBorder();
                existingFileId = newFileId;
                if (fieldValue) { fieldValue.value = newFileId; fieldValue._fileData = fileData; }

                if (viewButton) { viewButton!.remove(); viewButton = null; }
                if (removeButton) { removeButton!.remove(); removeButton = null; }

                viewButton = makeViewButton(ctx.fontSize, () => openBase64(fileData.base64, fileData.fileType));
                removeButton = makeRemoveButton(ctx.fontSize, () => {
                    fileInput.value = "";
                    fileInput.disabled = false;
                    existingFileId = null;
                    displayArea.style.cursor = "pointer";
                    fileNameText.textContent = "Click to attach file";
                    fileNameText.style.color = "#6B7280";
                    if (viewButton) { viewButton!.remove(); viewButton = null; }
                    if (removeButton) { removeButton!.remove(); removeButton = null; }
                    if (fieldValue) { fieldValue.value = null; fieldValue._fileData = undefined; }
                    refreshAttachmentBorder();
                    record.isDirty = true;
                    ctx.updateOutput();
                });
                buttonContainer.innerHTML = "";
                buttonContainer.appendChild(viewButton);
                buttonContainer.appendChild(removeButton);
                displayArea.appendChild(buttonContainer);
                fileInput.disabled = true;
                displayArea.style.cursor = "default";
                record.isDirty = true;
                ctx.updateOutput();
            };
            reader.onerror = () => {
                fileNameText.textContent = "Error reading file";
                fileNameText.style.color = DANGER_COLOR;
            };
            reader.readAsDataURL(file);
        };

        displayArea.onclick = () => {
            const cv = record.values.find(
                (v) => v.sectionId === section.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
            );
            const hasFile = (cv?.value && typeof cv.value === "string" && String(cv.value).trim().length > 0) || cv?._fileData;
            if (!isReadOnly && !hasFile && !fileInput.disabled) fileInput.click();
        };

        displayArea.onmouseenter = () => { if (!isReadOnly) displayArea.style.borderColor = "#9CA3AF"; };
        displayArea.onmouseleave = () => {
            if (!isReadOnly) refreshAttachmentBorder();
        };
    }

    container.appendChild(fileInput);
    container.appendChild(displayArea);
    return container;
}

function createMasterDropdown(
    field: Field,
    fieldValue: FieldValue | undefined,
    record: FormRecord,
    section: Section,
    columnId: string,
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; z-index: 10001;";

    const items = getMasterStringItemsForField(field, ctx.masterItemsData);

    const findFv = (): FieldValue | undefined =>
        record.values.find(
            (v) =>
                v.sectionId === section.sectionId &&
                v.fieldId === field.fieldId &&
                v.columnId === columnId
        );

    const applyMasterBorder = (): void => {
        const fv = findFv();
        const hv = fv ? fieldValueHasValue(field, fv, ctx.masterItemsData) : false;
        searchInput.style.borderColor =
            isFieldRequired(field) && ctx.showRequiredBorders && !hv ? "#FF3B30" : "#E5E7EB";
    };

    const clearMasterStoredValue = (): void => {
        ctx.setIsUpdatingValues(true);
        const fv = findFv();
        if (fv) {
            fv.value = null;
        }
        record.isDirty = true;
        ctx.updateOutput();
        applyMasterBorder();
    };

    const isReadOnly = ctx.isViewMode;
    const searchInput = document.createElement("input");
    if (!searchInput.id) {
        searchInput.id = `input-${section.sectionId}-${field.fieldId}-${columnId}-${Date.now()}`;
    }
    searchInput.type = "text";

    const fvInitial = findFv();
    if (items.length > 0 && fvInitial?.value != null) {
        const s = String(fvInitial.value).trim();
        if (s !== "" && !items.includes(s)) {
            fvInitial.value = null;
            record.isDirty = true;
            ctx.setIsUpdatingValues(true);
            ctx.updateOutput();
        }
    }
    const fvAfterSanitize = findFv();
    searchInput.value =
        fvAfterSanitize?.value != null && String(fvAfterSanitize.value).trim() !== ""
            ? String(fvAfterSanitize.value)
            : "";
    const masterHasValue = fvAfterSanitize
        ? fieldValueHasValue(field, fvAfterSanitize, ctx.masterItemsData)
        : false;
    const bc = isFieldRequired(field) && ctx.showRequiredBorders && !masterHasValue ? "#FF3B30" : "#E5E7EB";
    searchInput.readOnly = isReadOnly;
    searchInput.placeholder = field.placeholderText || "Type to search...";

    searchInput.style.cssText = `
        width: 100%; padding: 8px 10px; padding-right: 30px;
        border: 2px solid ${bc}; border-radius: 4px;
        font-size: ${ctx.fontSize}px; font-weight: 400; line-height: 1.5;
        box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isReadOnly ? "#f5f5f7" : "white"};
        color: ${isReadOnly ? "#1d1d1f" : "#1d1d1f"};
        ${isReadOnly ? "cursor: not-allowed;" : ""}
    `;

    const arrowIcon = document.createElement("div");
    arrowIcon.innerHTML = "▼";
    arrowIcon.style.cssText = `
        position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
        pointer-events: none; color: #605e5c; font-size: ${ctx.fontSize}px;
        ${isReadOnly ? "opacity: 0.5;" : ""}
    `;

    const dropdownList = document.createElement("div");
    dropdownList.style.cssText = `
        display: none; box-sizing: border-box; background: white; border: 2px solid #E5E7EB; border-radius: 4px;
        max-height: 120px; overflow-y: auto; overflow-x: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    dropdownList.addEventListener("mousedown", (e) => e.preventDefault());

    let isDropdownOpen = false;
    let filteredItems = [...items];
    let removeGlobalScrollListener: (() => void) | undefined;
    const onReposition = () => {
        if (dropdownList.style.display !== "block") return;
        const r = searchInput.getBoundingClientRect();
        const spaceBelow = window.innerHeight - r.bottom - 8;
        const maxPx = Math.min(120, Math.max(48, spaceBelow));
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

    const renderDropdownItems = (its: string[]) => {
        dropdownList.innerHTML = "";
        if (its.length === 0) {
            const noRes = document.createElement("div");
            noRes.textContent = "No results found";
            noRes.style.cssText = `padding: 10px; color: #86868b; text-align: center; font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif;`;
            dropdownList.appendChild(noRes);
        } else {
            its.forEach((item) => {
                const itemDiv = document.createElement("div");
                itemDiv.textContent = item;
                itemDiv.style.cssText = `
                    padding: 8px 12px; cursor: pointer; transition: background 0.2s ease;
                    font-size: ${ctx.fontSize}px; font-weight: 400; line-height: 1.5; font-family: 'Inter', sans-serif;
                `;
                itemDiv.onmouseenter = () => { itemDiv.style.background = "#f5f5f7"; };
                itemDiv.onmouseleave = () => { itemDiv.style.background = "white"; };
                itemDiv.onclick = () => {
                    if (!isReadOnly) {
                        ctx.setIsUpdatingValues(true);
                        searchInput.value = item;
                        if (!fieldValue) {
                            const nv: FieldValue = {
                                sectionId: section.sectionId, sectionName: section.sectionName,
                                fieldId: field.fieldId, fieldLabel: field.fieldLabel, fieldType: field.fieldType,
                                columnId, value: item
                            };
                            record.values.push(nv);
                        } else {
                            fieldValue.value = item;
                        }
                        const fvAfter = record.values.find(
                            (v) =>
                                v.sectionId === section.sectionId &&
                                v.fieldId === field.fieldId &&
                                v.columnId === columnId
                        );
                        const hv = fvAfter ? fieldValueHasValue(field, fvAfter, ctx.masterItemsData) : false;
                        searchInput.style.borderColor =
                            isFieldRequired(field) && ctx.showRequiredBorders && !hv ? "#FF3B30" : "#E5E7EB";
                        record.isDirty = true;
                        ctx.updateOutput();
                        hideDropdown();
                    }
                };
                dropdownList.appendChild(itemDiv);
            });
        }
    };

    renderDropdownItems(items);

    if (!isReadOnly) {
        searchInput.oninput = () => {
            const term = searchInput.value.toLowerCase();
            filteredItems = items.filter((i) => i.toLowerCase().includes(term));
            if (term.length > 0) showDropdown(filteredItems);
            else hideDropdown();

            const fv = findFv();
            const stored =
                fv?.value !== null && fv?.value !== undefined && String(fv.value).trim() !== ""
                    ? String(fv.value)
                    : "";
            if (stored !== "" && searchInput.value !== stored) {
                clearMasterStoredValue();
            } else {
                applyMasterBorder();
            }
        };
        searchInput.onclick = () => {
            if (!isDropdownOpen) showDropdown(items);
        };
        searchInput.onfocus = () => {
            searchInput.style.borderColor = "#9CA3AF";
            searchInput.style.outline = "none";
            if (searchInput.value === "") showDropdown(items);
        };
        searchInput.onblur = () => {
            setTimeout(() => {
                const t = searchInput.value.trim();
                if (items.length > 0) {
                    if (t === "") {
                        const fv = findFv();
                        if (fv?.value != null && String(fv.value).trim() !== "") {
                            clearMasterStoredValue();
                        }
                    } else if (!items.includes(t)) {
                        searchInput.value = "";
                        clearMasterStoredValue();
                    } else {
                        ctx.setIsUpdatingValues(true);
                        let fv = findFv();
                        if (!fv) {
                            const nv: FieldValue = {
                                sectionId: section.sectionId,
                                sectionName: section.sectionName,
                                fieldId: field.fieldId,
                                fieldLabel: field.fieldLabel,
                                fieldType: field.fieldType,
                                columnId,
                                value: t
                            };
                            record.values.push(nv);
                        } else {
                            fv.value = t;
                        }
                        record.isDirty = true;
                        ctx.updateOutput();
                    }
                } else {
                    searchInput.value = "";
                    clearMasterStoredValue();
                }
                applyMasterBorder();
                hideDropdown();
            }, 200);
        };
    }

    container.appendChild(searchInput);
    container.appendChild(arrowIcon);
    container.appendChild(dropdownList);
    return container;
}

// ─── Column management ────────────────────────────────────────────────────────

export function addColumn(record: FormRecord, sectionId: string, formStructure: FormStructure | null): void {
    if (!record.sectionColumns) record.sectionColumns = {};

    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const dh = hours % 12 || 12;
    const dm = minutes < 10 ? `0${minutes}` : `${minutes}`;
    let columnId = `${dh}:${dm} ${ampm}`;

    let sectionsToAdd: string[] = [sectionId];
    if (formStructure) {
        const section = formStructure.sections.find((s) => s.sectionId === sectionId);
        if (section && !section.parentSectionId) {
            const subs = formStructure.sections.filter((s) => s.parentSectionId === sectionId);
            if (subs.length > 0) sectionsToAdd = subs.map((s) => s.sectionId);
        }
    }

    let counter = 1;
    const baseId = columnId;
    while (true) {
        let dup = false;
        for (const tid of sectionsToAdd) {
            if (!record.sectionColumns[tid]) record.sectionColumns[tid] = [];
            if (record.sectionColumns[tid].includes(columnId)) { dup = true; break; }
        }
        if (!dup) break;
        columnId = `${baseId} (${counter++})`;
    }

    const sc = record.sectionColumns;
    sectionsToAdd.forEach((tid) => {
        if (!sc[tid]) sc[tid] = [];
        sc[tid].push(columnId);
    });
    record.isDirty = true;

    if (formStructure) {
        const section = formStructure.sections.find((s) => s.sectionId === sectionId);
        if (!section) return;
        const subs = formStructure.sections.filter((s) => s.parentSectionId === sectionId);
        const sectionsToProcess = subs.length > 0 ? subs : [section];
        sectionsToProcess.forEach((targetSection) => {
            formStructure.fieldMaps
                .filter((fm) => fm.sectionId === targetSection.sectionId)
                .forEach((fm) => {
                    const field = formStructure.fields.find((f) => f.fieldId === fm.fieldId);
                    if (field) {
                        const exists = record.values.find(
                            (v) => v.sectionId === targetSection.sectionId && v.fieldId === field.fieldId && v.columnId === columnId
                        );
                        if (!exists) {
                            record.values.push({
                                sectionId: targetSection.sectionId, sectionName: targetSection.sectionName,
                                fieldId: field.fieldId, fieldLabel: field.fieldLabel, fieldType: field.fieldType,
                                columnId, value: getDefaultValue(field.fieldType)
                            });
                        }
                    }
                });
        });
    }
}

export function removeColumn(
    record: FormRecord,
    sectionId: string,
    columnId: string,
    formStructure: FormStructure | null
): void {
    let sectionsToRemove: string[] = [sectionId];
    if (formStructure && record.sectionColumns) {
        const section = formStructure.sections.find((s) => s.sectionId === sectionId);
        if (section && !section.parentSectionId) {
            const subs = formStructure.sections.filter((s) => s.parentSectionId === sectionId);
            if (subs.length > 0) {
                sectionsToRemove = subs.map((s) => s.sectionId);
                if (record.sectionColumns[sectionId]) sectionsToRemove.push(sectionId);
            }
        }
    }

    const sc = record.sectionColumns;
    if (sc) {
        sectionsToRemove.forEach((tid) => {
            if (sc[tid]) {
                const idx = sc[tid].indexOf(columnId);
                if (idx >= 0) sc[tid].splice(idx, 1);
            }
        });
    }

    if (record.columns) {
        const li = record.columns.indexOf(columnId);
        if (li >= 0) record.columns.splice(li, 1);
    }

    record.values = record.values.filter(
        (v) => !(sectionsToRemove.includes(v.sectionId) && v.columnId === columnId)
    );
    record.isDirty = true;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeViewButton(fontSize: number, onClick: (e: MouseEvent) => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = "View";
    btn.style.cssText = `
        padding: 4px 8px; border: 1px solid ${PRIMARY_COLOR}; background: white; color: ${PRIMARY_COLOR};
        border-radius: 4px; cursor: pointer; font-size: ${fontSize}px; font-weight: 500;
        font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;
    `;
    btn.onmouseenter = () => { btn.style.background = "#F0F7FF"; };
    btn.onmouseleave = () => { btn.style.background = "white"; };
    btn.onclick = (e) => { e.stopPropagation(); onClick(e); };
    return btn;
}

function makeRemoveButton(fontSize: number, onClick: (e: MouseEvent) => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.innerHTML = BIN_ICON_SVG;
    btn.title = "Remove attached document";
    btn.style.cssText = `
        width: 26px; height: 26px; border: 1px solid ${DANGER_COLOR}; background: white;
        color: ${DANGER_COLOR}; border-radius: 4px; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0; transition: all 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.background = "#FFF5F5"; };
    btn.onmouseleave = () => { btn.style.background = "white"; };
    btn.onclick = (e) => { e.stopPropagation(); onClick(e); };
    return btn;
}

function openBase64(base64: string, fileType: string): void {
    try {
        const mimeType = fileType || "application/octet-stream";
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
        const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, "_blank");
        setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
    } catch (err) {
        console.error("Error opening file from base64:", err);
    }
}
