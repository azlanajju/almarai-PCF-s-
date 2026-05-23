import { Field, FieldValue, FormRecord, FormStructure, Page, RenderContext, Section } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    clampFormTextValue,
    DANGER_COLOR,
    isMultiLineTextFieldType,
    isSingleLineTextFieldType,
    NOTE_COLOR,
    PRIMARY_COLOR,
    fieldHasValue,
    generateGuid,
    getAttachmentFileTooLargeMessage,
    getFileLinkFromMaster,
    getFileNameFromMaster,
    isAttachmentFileTooLarge,
    loadInterFont,
} from "./utils";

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

// ─── Loading / Error ──────────────────────────────────────────────────────────

export function showLoading(container: HTMLElement, fontSize: number): void {
    container.innerHTML = `
        <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
            <div style="width: 40px; height: 40px; border: 4px solid #E5E7EB; border-top-color: ${PRIMARY_COLOR}; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;"></div>
            <div style="font-size: ${fontSize}px; color: #1F2937; font-weight: 500; font-family: 'Inter', sans-serif;">Loading template...</div>
            <style>@keyframes spin { to { transform: rotate(360deg); } }</style>
        </div>
    `;
}

export function showError(container: HTMLElement, message: string, fontSize: number): void {
    container.innerHTML = `
        <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
            <div style="width: 64px; height: 64px; background: ${DANGER_COLOR}; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 20px; box-shadow: 0 4px 12px rgba(255,59,48,0.3);">
                <span style="color: white; font-size: ${fontSize}px;">⚠</span>
            </div>
            <div style="font-size: ${fontSize}px; font-weight: 600; color: #1F2937; margin-bottom: 8px; font-family: 'Inter', sans-serif;">Error</div>
            <div style="font-size: ${fontSize}px; color: #9CA3AF; max-width: 400px; font-family: 'Inter', sans-serif;">${message}</div>
        </div>
    `;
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
        padding: 10px 20px; background: ${PRIMARY_COLOR}; color: white;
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

// ─── Main render entry point ──────────────────────────────────────────────────

export function renderForm(container: HTMLElement, ctx: RenderContext): void {
    loadInterFont();
    injectSectionScrollStyles();

    container.innerHTML = "";

    const mainDiv = document.createElement("div");
    mainDiv.style.cssText = `
        height: 100%; width: 100%; display: flex; flex-direction: column;
        overflow: hidden;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        background: #F5F5F7;
    `;

    if (ctx.formStructure && ctx.formStructure.pages && ctx.formStructure.pages.length > 0) {
        mainDiv.appendChild(buildPageSelector(ctx));
    }

    const formDiv = document.createElement("div");
    formDiv.id = "form-content";
    formDiv.style.cssText = `
        flex: 1; overflow-y: auto; overflow-x: hidden;
        padding: 24px; background: white; position: relative;
    `;
    if (ctx.record) renderRecordForm(formDiv, ctx.record, ctx);
    mainDiv.appendChild(formDiv);

    container.appendChild(mainDiv);
}

// ─── Page selector header ─────────────────────────────────────────────────────

function buildPageSelector(ctx: RenderContext): HTMLDivElement {
    const { formStructure, selectedPageId, fontSize } = ctx;
    if (!formStructure) return document.createElement("div");

    const wrap = document.createElement("div");
    wrap.style.cssText = `
        flex-shrink: 0; padding: 16px 20px; background: #fff;
        border-bottom: 1px solid #E5E7EB;
        display: flex; justify-content: space-between; align-items: center;
        width: 100%; box-sizing: border-box;
    `;

    const currentIdx = formStructure.pages.findIndex((p) => p.pageId === selectedPageId);
    const indicator = document.createElement("div");
    indicator.textContent = `Page ${currentIdx >= 0 ? currentIdx + 1 : 1} of ${formStructure.pages.length}`;
    indicator.style.cssText = `font-size: ${fontSize}px; font-weight: normal; color: #1F2937; font-family: 'Inter', sans-serif; white-space: nowrap; flex-shrink: 0;`;
    wrap.appendChild(indicator);

    const selectorWrap = document.createElement("div");
    selectorWrap.style.cssText = "display: flex; align-items: center; gap: 12px; flex-shrink: 0; white-space: nowrap;";

    const label = document.createElement("label");
    label.textContent = "Go to:";
    label.style.cssText = `font-size: ${fontSize}px; font-weight: 500; color: #6B7280; font-family: 'Inter', sans-serif; white-space: nowrap; flex-shrink: 0;`;

    const pageSelect = document.createElement("select");
    pageSelect.style.cssText = `
        padding: 8px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; font-family: 'Inter', sans-serif; background: white; color: #1F2937;
        cursor: pointer; min-width: 300px; width: auto; flex-shrink: 0;
    `;
    formStructure.pages.forEach((page: Page) => {
        const opt = document.createElement("option");
        opt.value = page.pageId;
        opt.textContent = page.pageName;
        if (page.pageId === selectedPageId) opt.selected = true;
        pageSelect.appendChild(opt);
    });
    pageSelect.onchange = () => {
        ctx.setSelectedPageId(pageSelect.value);
        ctx.renderForm();
    };

    selectorWrap.appendChild(label);
    selectorWrap.appendChild(pageSelect);
    wrap.appendChild(selectorWrap);
    return wrap;
}

// ─── Record form ──────────────────────────────────────────────────────────────

function renderRecordForm(container: HTMLDivElement, record: FormRecord, ctx: RenderContext): void {
    container.innerHTML = "";
    if (!ctx.formStructure) return;

    const filtered = filterSectionsByPage(ctx.formStructure.sections, ctx.selectedPageId);
    renderSections(container, filtered, record, 0, ctx);

    if (ctx.formStructure.pages && ctx.formStructure.pages.length > 1) {
        container.appendChild(buildPageNavigation(ctx));
    }
}

function filterSectionsByPage(sections: Section[], pageId: string | null): Section[] {
    if (!pageId) return sections;
    return sections
        .filter((s) => s.pageId === pageId || hasSectionInPage(s, pageId))
        .map((s) => ({
            ...s,
            children: s.children ? filterSectionsByPage(s.children, pageId) : undefined,
        }));
}

function hasSectionInPage(section: Section, pageId: string): boolean {
    if (section.pageId === pageId) return true;
    return section.children?.some((c) => hasSectionInPage(c, pageId)) ?? false;
}

function buildPageNavigation(ctx: RenderContext): HTMLDivElement {
    const { formStructure, selectedPageId, fontSize } = ctx;
    if (!formStructure) return document.createElement("div");

    const nav = document.createElement("div");
    nav.style.cssText = `
        display: flex; justify-content: space-between; align-items: center;
        padding: 24px 0; margin-top: 32px; border-top: 2px solid #E5E7EB;
        width: 100%; box-sizing: border-box;
    `;

    const currentIdx = formStructure.pages.findIndex((p) => p.pageId === selectedPageId);
    const isFirst = currentIdx <= 0;
    const isLast = currentIdx >= formStructure.pages.length - 1;

    const prevBtn = document.createElement("button");
    prevBtn.textContent = "Previous";
    prevBtn.type = "button";
    prevBtn.style.cssText = `
        padding: 12px 32px; border: 1px solid #E5E7EB;
        background: ${isFirst ? "#F5F5F7" : "white"};
        color: ${isFirst ? "#9CA3AF" : "#1F2937"};
        border-radius: 8px; font-size: ${fontSize}px; font-weight: 600;
        cursor: ${isFirst ? "not-allowed" : "pointer"};
        font-family: 'Inter', sans-serif; transition: all 0.2s ease; min-width: 120px;
        ${!isFirst ? "box-shadow: 0 2px 4px rgba(0,0,0,0.1);" : ""}
    `;
    if (!isFirst) {
        prevBtn.onclick = () => {
            ctx.setSelectedPageId(formStructure.pages[currentIdx - 1].pageId);
            ctx.renderForm();
        };
        prevBtn.onmouseenter = () => { prevBtn.style.background = "#F9FAFB"; prevBtn.style.borderColor = "#D1D5DB"; };
        prevBtn.onmouseleave = () => { prevBtn.style.background = "white"; prevBtn.style.borderColor = "#E5E7EB"; };
    }

    const nextBtn = document.createElement("button");
    nextBtn.textContent = "Next";
    nextBtn.type = "button";
    nextBtn.style.cssText = `
        padding: 12px 32px; border: none;
        background: ${isLast ? "#F5F5F7" : PRIMARY_COLOR};
        color: ${isLast ? "#9CA3AF" : "white"};
        border-radius: 8px; font-size: ${fontSize}px; font-weight: 600;
        cursor: ${isLast ? "not-allowed" : "pointer"};
        font-family: 'Inter', sans-serif; transition: all 0.2s ease; min-width: 120px;
        ${!isLast ? "box-shadow: 0 2px 4px rgba(0,0,0,0.15);" : ""}
    `;
    if (!isLast) {
        nextBtn.onclick = () => {
            ctx.setSelectedPageId(formStructure.pages[currentIdx + 1].pageId);
            ctx.renderForm();
        };
        nextBtn.onmouseenter = () => { nextBtn.style.opacity = "0.9"; nextBtn.style.transform = "translateY(-1px)"; };
        nextBtn.onmouseleave = () => { nextBtn.style.opacity = "1"; nextBtn.style.transform = "translateY(0)"; };
    }

    nav.appendChild(prevBtn);
    nav.appendChild(nextBtn);
    return nav;
}

// ─── Section rendering ────────────────────────────────────────────────────────

function renderSections(
    container: HTMLDivElement,
    sections: Section[],
    record: FormRecord,
    level: number,
    ctx: RenderContext
): void {
    sections.forEach((section) => {
        const sectionDiv = document.createElement("div");
        const lm = level * 24;
        sectionDiv.style.cssText = `
            margin-left: ${lm}px; margin-right: 0; margin-bottom: 24px;
            width: calc(100% - ${lm}px); min-width: 0; max-width: calc(100% - ${lm}px);
            display: block; overflow: visible; box-sizing: border-box;
        `;

        const sectionCard = document.createElement("div");
        sectionCard.className = "section-card-container";
        sectionCard.style.cssText = `
            background: #FFFFFF; border-radius: 12px;
            border: 2px solid #E5E7EB;
            min-width: 0; width: 100%; max-width: 100%; overflow: visible;
            transition: border-color 0.2s ease; position: relative; box-sizing: border-box;
        `;

        const sectionHeader = document.createElement("div");
        sectionHeader.style.cssText = `
            background: ${PRIMARY_COLOR}; padding: 16px 20px; cursor: pointer;
            font-weight: 800; color: #FFFFFF;
            display: flex; align-items: center; gap: 12px; transition: all 0.2s ease;
            border-radius: 12px 12px 0 0; font-family: 'Inter', sans-serif; user-select: none;
            -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
        `;

        const nameSpan = document.createElement("span");
        nameSpan.textContent = section.sectionName;
        nameSpan.style.cssText = `
            flex: 1; font-size: ${ctx.fontSize + 1}px; font-weight: 800; color: #FFFFFF;
            font-family: 'Inter', sans-serif; text-align: left; user-select: none;
            -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
        `;

        const chevron = document.createElement("span");
        chevron.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 7.5L10 12.5L15 7.5" stroke="#FFFFFF" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        chevron.style.cssText = `
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.3s ease; flex-shrink: 0; width: 20px; height: 20px; user-select: none;
            -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;
        `;

        sectionHeader.appendChild(nameSpan);
        sectionHeader.appendChild(chevron);
        sectionHeader.onmouseenter = () => { sectionHeader.style.opacity = "0.95"; };
        sectionHeader.onmouseleave = () => { sectionHeader.style.opacity = "1"; };

        const sectionContent = document.createElement("div");
        sectionContent.className = "section-content-grid";
        sectionContent.style.cssText = `
            display: flex; flex-direction: column; gap: 0; padding: 20px; position: relative;
            overflow-x: auto; overflow-y: visible; z-index: 1; background: #FFFFFF;
            width: 100%; max-width: 100%; box-sizing: border-box; min-width: 0;
        `;

        let isExpanded = false;
        sectionContent.style.display = "none";
        chevron.style.transform = "rotate(-90deg)";
        sectionHeader.style.borderRadius = "12px";
        sectionHeader.onclick = () => {
            isExpanded = !isExpanded;
            sectionContent.style.display = isExpanded ? "flex" : "none";
            chevron.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";
            sectionHeader.style.borderRadius = isExpanded ? "12px 12px 0 0" : "12px";
            // Notify host so requiredControlHeight reflects collapsed/expanded content.
            ctx.updateOutput();
            requestAnimationFrame(() => ctx.updateOutput());
        };

        section.fields.forEach((field) => {
            const fv = record.values.find(
                (v) => v.sectionName === section.sectionName && v.fieldLabel === field.fieldLabel
            );
            if (fv) {
                const fd = renderField(field, fv, record, ctx);
                if (fd) sectionContent.appendChild(fd);
            }
        });

        if (section.children && section.children.length > 0) {
            const childContainer = document.createElement("div");
            childContainer.style.cssText = "grid-column: 1 / -1; width: 100%; max-width: 100%; display: block; box-sizing: border-box; overflow: hidden;";
            renderSections(childContainer, section.children, record, level + 1, ctx);
            sectionContent.appendChild(childContainer);
        }

        sectionCard.appendChild(sectionHeader);
        sectionCard.appendChild(sectionContent);
        sectionDiv.appendChild(sectionCard);
        container.appendChild(sectionDiv);
    });
}

// ─── Field rendering ──────────────────────────────────────────────────────────

function renderField(field: Field, fieldValue: FieldValue, record: FormRecord, ctx: RenderContext): HTMLDivElement {
    const { fontSize, isViewMode, showRequiredBorders } = ctx;
    const fieldTypeLower = field.fieldType.toLowerCase();

    if (fieldTypeLower === "master") {
        return buildMasterFieldWrapper(field, fieldValue, record, ctx);
    }
    if (fieldTypeLower === "attachment" || fieldTypeLower === "file") {
        return buildAttachmentFieldWrapper(field, fieldValue, record, ctx);
    }

    const fieldDiv = document.createElement("div");
    fieldDiv.style.cssText = `
        display: flex; flex-direction: column; width: 100%; max-width: 100%;
        min-width: 0; padding: 16px; margin-bottom: 0; border-bottom: 1px solid #E5E7EB;
        background: #FFFFFF; box-sizing: border-box; overflow-x: hidden; overflow-y: visible; position: relative;
    `;

    let label: HTMLLabelElement | null = null;
    if (fieldTypeLower !== "checkbox") {
        label = document.createElement("label");
        label.textContent = field.fieldLabel;
        if (field.isRequired) {
            const ast = document.createElement("span");
            ast.textContent = " *"; ast.style.cssText = "color: #FF3B30; font-weight: 600;";
            label.appendChild(ast);
        }
        label.style.cssText = `display: block; margin-bottom: 8px; font-weight: 600; color: #6B7280; font-size: ${fontSize}px; text-align: left; font-family: 'Inter', sans-serif;`;
    }

    let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLDivElement;

    switch (fieldTypeLower) {
        case "text": case "textinput":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).placeholder = "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            break;
        case "multilinetext": case "textarea":
            input = document.createElement("textarea");
            (input as HTMLTextAreaElement).rows = 4;
            (input as HTMLTextAreaElement).placeholder = "";
            applyMultiLineTextMaxLength(input as HTMLTextAreaElement);
            break;
        case "number":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            if (field.minValue) (input as HTMLInputElement).min = field.minValue;
            if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
            break;
        case "continuous":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "number";
            (input as HTMLInputElement).step = "any";
            if (field.minValue) (input as HTMLInputElement).min = field.minValue;
            if (field.maxValue) (input as HTMLInputElement).max = field.maxValue;
            break;
        case "date":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "date";
            break;
        case "time":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "time";
            break;
        case "dropdown": case "choice": {
            input = document.createElement("select");
            (field.options?.split(",") || []).forEach((opt) => {
                const o = document.createElement("option"); o.value = opt.trim(); o.textContent = opt.trim();
                (input as HTMLSelectElement).appendChild(o);
            });
            break;
        }
        case "yesno": {
            input = document.createElement("select");
            ["Yes", "No"].forEach((v) => {
                const o = document.createElement("option"); o.value = v; o.textContent = v;
                (input as HTMLSelectElement).appendChild(o);
            });
            break;
        }
        case "selections":
            input = createSelectionsTiles(field, fieldValue, record, ctx) as any;
            break;
        case "checkbox": {
            const cbContainer = document.createElement("div");
            cbContainer.style.cssText = "display: flex; align-items: center; gap: 12px; width: 100%; padding: 0; margin: 0;";
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.id = `checkbox-${field.fieldId}-${Date.now()}`;
            cb.style.cssText = `width: 20px; height: 20px; min-width: 20px; min-height: 20px; margin: 0; padding: 0; cursor: ${isViewMode ? "not-allowed" : "pointer"}; accent-color: ${PRIMARY_COLOR}; flex-shrink: 0;`;
            const cbLabel = document.createElement("label");
            cbLabel.htmlFor = cb.id;
            cbLabel.textContent = field.fieldLabel;
            if (field.isRequired) {
                const ast = document.createElement("span"); ast.textContent = " *"; ast.style.cssText = "color: #FF3B30; font-weight: 600;"; cbLabel.appendChild(ast);
            }
            cbLabel.style.cssText = `display: flex; align-items: center; margin: 0; font-weight: 500; color: ${isViewMode ? "#1F2937" : "#1F2937"}; font-size: ${fontSize}px; cursor: ${isViewMode ? "default" : "pointer"}; font-family: 'Inter', sans-serif; user-select: none; flex: 1;`;
            cbContainer.appendChild(cb);
            cbContainer.appendChild(cbLabel);
            input = cbContainer as any;
            break;
        }
        default:
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            applySingleLineTextMaxLength(input as HTMLInputElement);
    }

    const isReadOnly = isViewMode;
    if (isReadOnly && fieldTypeLower !== "selections" && fieldTypeLower !== "checkbox") {
        (input as HTMLInputElement).readOnly = true;
        (input as HTMLSelectElement).disabled = true;
    }

    const hasValue = fieldHasValue(field, fieldValue);
    const isNumType = fieldTypeLower === "number" || fieldTypeLower === "continuous";
    const outOfRange = isNumType && isNumberOutOfRange(field, fieldValue);
    const showMinMaxError = outOfRange && !isViewMode;
    const borderColor = (field.isRequired && showRequiredBorders && !hasValue) || showMinMaxError ? "#FF3B30" : "#E5E7EB";

    if (fieldTypeLower === "checkbox") {
        const cbContainer = input as HTMLDivElement;
        const cbInput = cbContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
        const cbLabelEl = cbContainer.querySelector("label") as HTMLLabelElement;
        if (isReadOnly && cbInput) { cbInput.disabled = true; if (cbLabelEl) { cbLabelEl.style.cursor = "default"; cbLabelEl.style.color = "#1F2937"; } }
        const cbHasValue = fieldHasValue(field, fieldValue);
        if (field.isRequired && showRequiredBorders && !cbHasValue) {
            cbContainer.style.border = "1px solid #FF3B30"; cbContainer.style.borderRadius = "8px"; cbContainer.style.padding = "12px 16px"; cbContainer.style.backgroundColor = "#FFF5F5";
        } else {
            cbContainer.style.border = "none"; cbContainer.style.padding = "0"; cbContainer.style.backgroundColor = "transparent";
        }
    }

    if (fieldTypeLower !== "selections" && fieldTypeLower !== "checkbox") {
        input.style.cssText = `
            width: 100%; height: 38px; padding: 12px 16px; border: 1px solid ${borderColor}; border-radius: 8px;
            font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease;
            background: ${isReadOnly ? "#F5F5F7" : "white"}; text-align: left; color: #1F2937;
            ${isReadOnly ? "cursor: not-allowed; color: #1F2937; opacity: 1;" : ""}
        `;
        if (!isReadOnly) {
            input.onfocus = () => { (input as HTMLElement).style.borderColor = PRIMARY_COLOR; (input as HTMLElement).style.boxShadow = `0 0 0 3px rgba(0,70,135,0.1)`; (input as HTMLElement).style.outline = "none"; };
            input.onblur = () => {
                const hv = fieldHasValue(field, fieldValue);
                const outOfRangeNow = isNumType && isNumberOutOfRange(field, fieldValue);
                const showMinMaxErrorNow = outOfRangeNow && !isViewMode;
                (input as HTMLElement).style.borderColor = (field.isRequired && showRequiredBorders && !hv) || showMinMaxErrorNow ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.boxShadow = "none";
            };
        }
    }

    // Set value
    if (fieldTypeLower !== "selections") {
        if (fieldTypeLower === "checkbox") {
            const cbInput = (input as HTMLDivElement).querySelector('input[type="checkbox"]') as HTMLInputElement;
            if (cbInput) cbInput.checked = fieldValue.value === true || fieldValue.value === "true" || fieldValue.value === "Yes";
        } else if (fieldTypeLower === "date" && fieldValue.value) {
            const dv = typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
            (input as HTMLInputElement).value = dv.split("T")[0];
        } else if (fieldTypeLower === "time" && fieldValue.value) {
            const tv = typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
            const m = tv.match(/(\d{2}:\d{2}(?::\d{2})?)/);
            (input as HTMLInputElement).value = m ? m[1].substring(0, 5) : tv.substring(0, 5);
        } else if (fieldTypeLower === "number" || fieldTypeLower === "continuous") {
            (input as HTMLInputElement).value = fieldValue.value !== null && fieldValue.value !== undefined ? String(fieldValue.value) : "";
        } else if (
            !(input instanceof HTMLDivElement) &&
            (isSingleLineTextFieldType(fieldTypeLower) || isMultiLineTextFieldType(fieldTypeLower))
        ) {
            const raw = fieldValue.value ? String(fieldValue.value) : "";
            const clamped = clampFormTextValue(raw, fieldTypeLower);
            (input as HTMLInputElement | HTMLTextAreaElement).value = clamped;
            if (fieldValue.value !== null && fieldValue.value !== undefined && String(fieldValue.value) !== clamped) {
                fieldValue.value = clamped;
            }
        } else if (!(input instanceof HTMLDivElement)) {
            (input as HTMLInputElement).value = fieldValue.value ? String(fieldValue.value) : "";
        }
    }

    // Change handlers
    if (!isReadOnly && fieldTypeLower !== "selections") {
        if (fieldTypeLower === "checkbox") {
            const cbContainer = input as HTMLDivElement;
            const cbInput = cbContainer.querySelector('input[type="checkbox"]') as HTMLInputElement;
            if (cbInput) {
                cbInput.onchange = () => {
                    fieldValue.value = cbInput.checked;
                    const hv = fieldHasValue(field, fieldValue);
                    if (field.isRequired && showRequiredBorders && !hv) {
                        cbContainer.style.border = "1px solid #FF3B30"; cbContainer.style.borderRadius = "8px"; cbContainer.style.padding = "12px 16px"; cbContainer.style.backgroundColor = "#FFF5F5";
                    } else {
                        cbContainer.style.border = "none"; cbContainer.style.padding = "0"; cbContainer.style.backgroundColor = "transparent";
                    }
                    record.isDirty = true; ctx.updateOutput();
                };
            }
        } else {
            (input as HTMLElement).oninput = () => {
                const t = field.fieldType.toLowerCase();
                if (t === "date") {
                    fieldValue.value = (input as HTMLInputElement).value ? new Date((input as HTMLInputElement).value).toISOString() : "";
                } else if (t === "time") {
                    fieldValue.value = (input as HTMLInputElement).value || "";
                } else if (t === "number" || t === "continuous") {
                    const nv = (input as HTMLInputElement).value;
                    fieldValue.value = nv === "" ? null : Number(nv);
                } else if (
                    !(input instanceof HTMLDivElement) &&
                    (isSingleLineTextFieldType(t) || isMultiLineTextFieldType(t))
                ) {
                    const clamped = clampFormTextValue((input as HTMLInputElement | HTMLTextAreaElement).value, t);
                    fieldValue.value = clamped;
                    if ((input as HTMLInputElement | HTMLTextAreaElement).value !== clamped) {
                        (input as HTMLInputElement | HTMLTextAreaElement).value = clamped;
                    }
                } else if (!(input instanceof HTMLDivElement)) {
                    fieldValue.value = (input as HTMLInputElement | HTMLSelectElement).value;
                }
                const hv = fieldHasValue(field, fieldValue);
                const outOfRangeNow = isNumType && isNumberOutOfRange(field, fieldValue);
                const showMinMaxErrorNow = outOfRangeNow && !isViewMode;
                (input as HTMLElement).style.borderColor = (field.isRequired && showRequiredBorders && !hv) || showMinMaxErrorNow ? "#FF3B30" : "#E5E7EB";
                record.isDirty = true; ctx.updateOutput();
            };
        }
    }

    // Assemble
    if (fieldTypeLower === "checkbox") {
        fieldDiv.appendChild(input as HTMLDivElement);
    } else if (fieldTypeLower !== "master" && fieldTypeLower !== "attachment" && fieldTypeLower !== "file") {
        if (label) fieldDiv.appendChild(label);
        fieldDiv.appendChild(fieldTypeLower === "selections" ? (input as HTMLDivElement) : input);
    }

    if (field.unit && label) {
        const u = document.createElement("span"); u.textContent = ` (${field.unit})`; u.style.cssText = `color: #9CA3AF; font-size: ${fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`; label.appendChild(u);
    }
    if (field.unit && fieldTypeLower === "checkbox") {
        const cbLabel = (input as HTMLDivElement).querySelector("label") as HTMLLabelElement;
        if (cbLabel) { const u = document.createElement("span"); u.textContent = ` (${field.unit})`; u.style.cssText = `color: #9CA3AF; font-size: ${fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`; cbLabel.appendChild(u); }
    }
    if (field.placeholderText && fieldTypeLower !== "checkbox") {
        const hint = document.createElement("div"); hint.textContent = field.placeholderText; hint.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`; fieldDiv.appendChild(hint);
    }

    // Separator + Note/Attachment row
    const sep = document.createElement("div");
    sep.style.cssText = "height: 1px; background: #E5E7EB; margin: 16px 0;";
    fieldDiv.appendChild(sep);

    const noteAttachRow = document.createElement("div");
    noteAttachRow.style.cssText = "display: flex; gap: 16px; margin-top: 12px; flex-wrap: wrap; width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden;";
    fieldDiv.appendChild(noteAttachRow);

    buildNoteSection(field, fieldValue, record, noteAttachRow, fieldDiv, ctx);
    buildAttachmentSection(field, fieldValue, record, noteAttachRow, ctx);

    return fieldDiv;
}

// ─── Note section ─────────────────────────────────────────────────────────────

function buildNoteSection(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    noteAttachRow: HTMLDivElement,
    fieldDiv: HTMLDivElement,
    ctx: RenderContext
): void {
    const { fontSize, isViewMode } = ctx;
    const noteLabel = `${field.fieldLabel} - Note`;
    const noteFieldValue = record.values.find(
        (v) => v.sectionName === fieldValue.sectionName && v.fieldLabel === noteLabel
    );
    if (!noteFieldValue) return;

    const addNoteBtn = document.createElement("button");
    addNoteBtn.type = "button";
    addNoteBtn.style.cssText = `
        display: flex; align-items: center; gap: 8px; padding: 10px 16px; border: none;
        background: transparent; color: ${PRIMARY_COLOR}; font-size: ${fontSize}px; font-weight: 500;
        cursor: ${isViewMode ? "default" : "pointer"}; font-family: 'Inter', sans-serif; transition: all 0.2s ease; border-radius: 6px;
    `;
    if (!isViewMode) {
        addNoteBtn.onmouseenter = () => { addNoteBtn.style.background = "#F3F4F6"; };
        addNoteBtn.onmouseleave = () => { addNoteBtn.style.background = "transparent"; };
    }

    const noteIcon = document.createElement("span");
    noteIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 4C4 2.89543 4.89543 2 6 2H10.5858C10.851 2 11.1054 2.10536 11.2929 2.29289L15.7071 6.70711C15.8946 6.89464 16 7.149 16 7.41421V14C16 15.1046 15.1046 16 14 16H6C4.89543 16 4 15.1046 4 14V4Z" stroke="${NOTE_COLOR}" stroke-width="1.5" fill="none"/><path d="M10 2V6C10 6.55228 10.4477 7 11 7H15" stroke="${NOTE_COLOR}" stroke-width="1.5" fill="none"/><path d="M10 12H6" stroke="${NOTE_COLOR}" stroke-width="1.5" stroke-linecap="round"/><path d="M12 14H6" stroke="${NOTE_COLOR}" stroke-width="1.5" stroke-linecap="round"/><circle cx="13" cy="11" r="4" fill="${NOTE_COLOR}"/><path d="M13 9V13M11 11H15" stroke="white" stroke-width="1.2" stroke-linecap="round"/></svg>`;
    noteIcon.style.cssText = "display: flex; align-items: center; justify-content: center; flex-shrink: 0;";

    const noteText = document.createElement("span");
    noteText.style.cssText = `color: ${NOTE_COLOR};`;

    addNoteBtn.appendChild(noteIcon);
    addNoteBtn.appendChild(noteText);

    const noteContainer = document.createElement("div");
    noteContainer.style.cssText = "width: 100%; max-width: 100%; margin-top: 12px; display: none; box-sizing: border-box; overflow: hidden;";

    const noteLabelEl = document.createElement("label");
    noteLabelEl.textContent = "Note";
    noteLabelEl.style.cssText = `display: block; margin-bottom: 8px; font-weight: 600; color: ${NOTE_COLOR}; font-size: ${fontSize}px; font-family: 'Inter', sans-serif; text-align: left;`;

    const noteInput = document.createElement("textarea");
    noteInput.rows = 4;
    noteInput.placeholder = "Enter your note...";
    applyMultiLineTextMaxLength(noteInput);
    const noteRaw = noteFieldValue.value ? String(noteFieldValue.value) : "";
    noteInput.value = clampFormTextValue(noteRaw, "multilinetext");
    if (noteFieldValue.value && String(noteFieldValue.value) !== noteInput.value) {
        noteFieldValue.value = noteInput.value;
    }
    noteInput.style.cssText = `
        width: 100%; padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: ${fontSize}px; box-sizing: border-box; font-family: 'Inter', sans-serif; resize: vertical;
        background: ${isViewMode ? "#F5F5F7" : "white"}; color: #1F2937; ${isViewMode ? "cursor: not-allowed;" : ""}
    `;

    noteContainer.appendChild(noteLabelEl);
    noteContainer.appendChild(noteInput);

    const hasNoteContent = noteFieldValue.value && String(noteFieldValue.value).trim().length > 0;
    noteText.textContent = hasNoteContent ? "Edit note" : "Add note";
    noteContainer.style.display = hasNoteContent ? "block" : "none";

    if (isViewMode) {
        noteInput.readOnly = true;
        if (hasNoteContent) noteContainer.style.display = "block";
    } else {
        addNoteBtn.onclick = () => {
            const cv = noteInput.value.trim();
            if (cv.length === 0) {
                const vis = noteContainer.style.display !== "none";
                noteContainer.style.display = vis ? "none" : "block";
                if (!vis) setTimeout(() => noteInput.focus(), 100);
            } else {
                noteContainer.style.display = "block";
                setTimeout(() => noteInput.focus(), 100);
            }
        };
        noteInput.oninput = () => {
            const clamped = clampFormTextValue(noteInput.value, "multilinetext");
            if (noteInput.value !== clamped) noteInput.value = clamped;
            const cv = clamped.trim();
            noteFieldValue.value = clamped;
            record.isDirty = true;
            ctx.updateOutput();
            noteText.textContent = cv.length > 0 ? "Edit note" : "Add note";
            if (cv.length > 0) noteContainer.style.display = "block";
        };
    }

    noteAttachRow.appendChild(addNoteBtn);
    fieldDiv.appendChild(noteContainer);
}

// ─── Attachment section (per-field) ──────────────────────────────────────────

function buildAttachmentSection(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    noteAttachRow: HTMLDivElement,
    ctx: RenderContext
): void {
    const { fontSize, isViewMode, masterItemsData } = ctx;
    const attachLabel = `${field.fieldLabel} - Attachment`;
    const attachFieldValue = record.values.find(
        (v) => v.sectionName === fieldValue.sectionName && v.fieldLabel === attachLabel
    );
    if (!attachFieldValue) return;

    let existingFileId = attachFieldValue.value ? String(attachFieldValue.value).trim() : null;
    let existingFileLink: string | null = null;
    let existingFileName = "";
    const hasFileData = attachFieldValue._fileData != null;

    if (hasFileData && attachFieldValue._fileData) {
        existingFileName = attachFieldValue._fileData.fileName || "Attached File";
        existingFileId = attachFieldValue._fileData.fileId || null;
        if (existingFileId) {
            existingFileLink = getFileLinkFromMaster(masterItemsData, attachLabel, existingFileId);
            const n = getFileNameFromMaster(masterItemsData, existingFileId);
            if (n && existingFileName === "Attached File") existingFileName = n;
        }
    } else if (existingFileId && existingFileId.length > 20 && existingFileId.includes("-")) {
        existingFileLink = getFileLinkFromMaster(masterItemsData, attachLabel, existingFileId);
        const n = getFileNameFromMaster(masterItemsData, existingFileId);
        if (n) { existingFileName = n; }
        else if (existingFileLink) { try { existingFileName = existingFileLink.split("/").pop() || "Attached File"; } catch { existingFileName = "Attached File"; } }
        else { existingFileName = "File (ID: " + existingFileId.substring(0, 8) + "...)"; }
    }

    const attachBtn = document.createElement("button");
    attachBtn.type = "button";
    attachBtn.style.cssText = `
        display: flex; align-items: center; gap: 8px; padding: 10px 16px; border: none;
        background: transparent; color: ${PRIMARY_COLOR}; font-size: ${fontSize}px; font-weight: 500;
        cursor: ${isViewMode ? "default" : "pointer"}; font-family: 'Inter', sans-serif; transition: all 0.2s ease; border-radius: 6px;
    `;
    if (!isViewMode) {
        attachBtn.onmouseenter = () => { attachBtn.style.background = "#F3F4F6"; };
        attachBtn.onmouseleave = () => { attachBtn.style.background = "transparent"; };
    }
    const attachIcon = document.createElement("span");
    attachIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13.5 4.5L6.5 11.5C5.67157 12.3284 5.67157 13.6716 6.5 14.5C7.32843 15.3284 8.67157 15.3284 9.5 14.5L16.5 7.5C17.8807 6.11929 17.8807 3.88071 16.5 2.5C15.1193 1.11929 12.8807 1.11929 11.5 2.5L4.5 9.5C2.567 11.433 2.567 14.567 4.5 16.5C6.433 18.433 9.567 18.433 11.5 16.5L18.5 9.5" stroke="${NOTE_COLOR}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    attachIcon.style.cssText = "display: flex; align-items: center; justify-content: center; flex-shrink: 0;";
    const attachText = document.createElement("span");
    attachText.textContent = "Attachment";
    attachText.style.cssText = `color: ${NOTE_COLOR};`;
    attachBtn.appendChild(attachIcon);
    attachBtn.appendChild(attachText);

    const attachHost = document.createElement("div");
    attachHost.style.cssText = "display: flex; align-items: center; min-width: 0; flex: 1;";
    noteAttachRow.appendChild(attachHost);

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.style.cssText = "display: none;";
    fileInput.accept = "*/*";

    const renderAttachmentUi = (): void => {
        attachHost.innerHTML = "";

        const currentId = attachFieldValue.value ? String(attachFieldValue.value).trim() : "";
        const currentHasFileData = attachFieldValue._fileData != null;
        const resolvedExistingLink = currentId
            ? getFileLinkFromMaster(masterItemsData, attachLabel, currentId)
            : existingFileLink;
        const shouldShowInfo = (currentId && (resolvedExistingLink || currentHasFileData)) || (currentHasFileData && !currentId);

        if (shouldShowInfo) {
            let resolvedName = attachFieldValue._fileData?.fileName || existingFileName || "Attached File";
            let resolvedId = currentId || attachFieldValue._fileData?.fileId || existingFileId || null;
            let resolvedLink = resolvedId ? getFileLinkFromMaster(masterItemsData, attachLabel, resolvedId) : existingFileLink;
            const masterName = resolvedId ? getFileNameFromMaster(masterItemsData, resolvedId) : null;
            if (masterName) resolvedName = masterName;
            const infoContainer = buildAttachmentInfo(
                resolvedName,
                resolvedLink,
                resolvedId,
                attachFieldValue,
                record,
                ctx,
                attachBtn,
                renderAttachmentUi
            );
            attachHost.appendChild(infoContainer);
            return;
        }

        attachHost.appendChild(attachBtn);
    };

    if (!isViewMode) {
        attachBtn.onclick = (e) => {
            e.stopPropagation();
            fileInput.click();
        };
        fileInput.onchange = (e) => {
            const target = e.target as HTMLInputElement;
            const file = target.files?.[0];
            if (!file) return;
            if (isAttachmentFileTooLarge(file)) {
                showInfoModal(getAttachmentFileTooLargeMessage(), ctx.fontSize);
                target.value = "";
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const b64str = reader.result as string;
                const base64 = b64str.includes(",") ? b64str.split(",")[1] : b64str;
                const fileId = generateGuid();
                const fileData = { fileId, fileName: file.name, fileSize: file.size, fileType: file.type, base64 };
                attachFieldValue._fileData = fileData;
                attachFieldValue.value = fileId;
                record.isDirty = true;
                ctx.updateOutput();
                renderAttachmentUi();
            };
            reader.onerror = () => console.error("Error reading file");
            reader.readAsDataURL(file);
        };
        noteAttachRow.appendChild(fileInput);
    }

    renderAttachmentUi();
}

function buildAttachmentInfo(
    existingFileName: string,
    existingFileLink: string | null,
    existingFileId: string | null,
    attachFieldValue: FieldValue,
    record: FormRecord,
    ctx: RenderContext,
    _attachBtn: HTMLButtonElement,
    onDelete?: () => void
): HTMLDivElement {
    const { fontSize, isViewMode } = ctx;
    const container = document.createElement("div");
    container.style.cssText = `
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 16px; border: 1px solid #E5E7EB; border-radius: 8px;
        background: white; width: 100%; box-sizing: border-box;
    `;

    const leftSide = document.createElement("div");
    leftSide.style.cssText = "display: flex; align-items: center; gap: 12px; flex: 1; overflow: hidden;";
    const fileIcon = document.createElement("span"); fileIcon.innerHTML = "📎"; fileIcon.style.cssText = `font-size: ${fontSize}px; flex-shrink: 0;`;
    const fileNameSpan = document.createElement("span");
    fileNameSpan.textContent = existingFileName;
    fileNameSpan.style.cssText = `font-size: ${fontSize}px; color: #1F2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Inter', sans-serif;`;
    leftSide.appendChild(fileIcon); leftSide.appendChild(fileNameSpan);

    const btnContainer = document.createElement("div");
    btnContainer.style.cssText = "display: flex; align-items: center; gap: 8px; flex-shrink: 0;";

    const isPreAddedMasterDoc = existingFileId && !attachFieldValue._fileData?.base64;
    const showViewForPreAdded = ctx.isOnline && isPreAddedMasterDoc;
    const showViewForNewlyAdded = !!attachFieldValue._fileData?.base64;
    if (showViewForPreAdded || showViewForNewlyAdded) {
        const viewBtn = document.createElement("button");
        viewBtn.textContent = "View";
        viewBtn.style.cssText = `padding: 6px 12px; border: none; background: ${PRIMARY_COLOR}; color: white; border-radius: 6px; cursor: pointer; font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;`;
        viewBtn.onmouseenter = () => { viewBtn.style.opacity = "0.9"; viewBtn.style.transform = "translateY(-1px)"; };
        viewBtn.onmouseleave = () => { viewBtn.style.opacity = "1"; viewBtn.style.transform = "translateY(0)"; };
        viewBtn.onclick = (e) => {
            e.stopPropagation();
            if (existingFileLink) { window.open(existingFileLink, "_blank"); }
            else if (attachFieldValue._fileData?.base64) {
                openBase64(attachFieldValue._fileData.base64, attachFieldValue._fileData.fileType);
            } else if (existingFileId) {
                showInfoModal("File link not available. File ID: " + existingFileId.substring(0, 8) + "...", fontSize);
            }
        };
        btnContainer.appendChild(viewBtn);
    }

    if (!isViewMode) {
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.style.cssText = `padding: 6px 12px; border: 1px solid ${DANGER_COLOR}; background: white; color: ${DANGER_COLOR}; border-radius: 6px; font-size: ${fontSize}px; font-weight: 500; cursor: pointer; font-family: 'Inter', sans-serif; transition: all 0.2s ease;`;
        deleteBtn.onmouseenter = () => { deleteBtn.style.background = "#FEF2F2"; };
        deleteBtn.onmouseleave = () => { deleteBtn.style.background = "white"; };
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            attachFieldValue.value = null; attachFieldValue._fileData = undefined;
            record.isDirty = true; ctx.updateOutput();
            if (onDelete) onDelete();
        };
        btnContainer.appendChild(deleteBtn);
    }

    container.appendChild(leftSide);
    container.appendChild(btnContainer);
    return container;
}

// ─── Master dropdown ──────────────────────────────────────────────────────────

function buildMasterFieldWrapper(field: Field, fieldValue: FieldValue, record: FormRecord, ctx: RenderContext): HTMLDivElement {
    const { fontSize } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "display: flex; flex-direction: column; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; overflow-x: hidden; overflow-y: visible; position: relative;";
    const lbl = document.createElement("label");
    lbl.textContent = field.fieldLabel;
    if (field.isRequired) {
        const ast = document.createElement("span"); ast.textContent = " *"; ast.style.cssText = "color: #FF3B30; font-weight: 600;"; lbl.appendChild(ast);
    }
    lbl.style.cssText = `display: block; margin-bottom: 8px; font-weight: 600; color: #6B7280; font-size: ${fontSize}px; text-align: left; font-family: 'Inter', sans-serif;`;
    wrapper.appendChild(lbl);
    wrapper.appendChild(createMasterDropdown(field, fieldValue, record, ctx));
    if (field.placeholderText) {
        const hint = document.createElement("div"); hint.textContent = field.placeholderText; hint.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`; wrapper.appendChild(hint);
    }
    return wrapper;
}

function createMasterDropdown(field: Field, fieldValue: FieldValue, record: FormRecord, ctx: RenderContext): HTMLDivElement {
    const { fontSize, isViewMode, showRequiredBorders, masterItemsData } = ctx;
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; max-width: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: visible; z-index: 10001; isolation: isolate;";

    let items: string[] = [];
    if (masterItemsData) {
        const cat = (field.options && String(field.options).trim()) || field.fieldLabel;
        const ck = Object.keys(masterItemsData).find((k) => k.toLowerCase() === cat.toLowerCase());
        if (ck && masterItemsData[ck]?.Items) {
            const mi = masterItemsData[ck].Items;
            if (mi.length > 0 && typeof mi[0] === "string") items = mi as string[];
        }
    }

    const searchInput = document.createElement("input");
    const isReadOnly = isViewMode;
    searchInput.type = "text"; searchInput.value = fieldValue.value ? String(fieldValue.value) : ""; searchInput.readOnly = isReadOnly; searchInput.placeholder = "";
    const hasValue = fieldHasValue(field, fieldValue);
    const borderColor = field.isRequired && showRequiredBorders && !hasValue ? "#FF3B30" : "#E5E7EB";
    searchInput.style.cssText = `width: 100%; height: 38px; padding: 0 40px 0 16px; border: 1px solid ${borderColor}; border-radius: 8px; font-size: ${fontSize}px; line-height: 36px; box-sizing: border-box; font-family: 'Inter', sans-serif; transition: all 0.2s ease; background: ${isReadOnly ? "#F5F5F7" : "white"}; text-align: left; color: #1F2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; ${isReadOnly ? "cursor: not-allowed; color: #1F2937; opacity: 1;" : ""}`;

    const arrow = document.createElement("div"); arrow.innerHTML = "▼"; arrow.style.cssText = `position: absolute; right: 12px; top: 50%; transform: translateY(-50%); pointer-events: none; color: #6B7280; font-size: ${fontSize}px; ${isReadOnly ? "opacity: 0.5;" : ""}`;

    const dropdownList = document.createElement("div");
    dropdownList.style.cssText = `display: none; box-sizing: border-box; background: white; border: 1px solid #E5E7EB; border-radius: 8px; max-height: 200px; overflow-y: auto; overflow-x: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.15);`;
    dropdownList.addEventListener("mousedown", (e) => e.preventDefault());

    let isOpen = false;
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
        isOpen = false;
    };
    const showDropdown = (its: string[]) => {
        renderItems(its);
        document.body.appendChild(dropdownList);
        dropdownList.style.display = "block";
        onReposition();
        window.addEventListener("resize", onReposition);
        window.addEventListener("scroll", onGlobalScrollCapture, true);
        removeGlobalScrollListener = () => window.removeEventListener("scroll", onGlobalScrollCapture, true);
        isOpen = true;
    };

    const renderItems = (its: string[]) => {
        dropdownList.innerHTML = "";
        if (its.length === 0) {
            const noRes = document.createElement("div"); noRes.textContent = "No results found"; noRes.style.cssText = `padding: 12px; color: #9CA3AF; text-align: center; font-family: 'Inter', sans-serif;`; dropdownList.appendChild(noRes);
        } else {
            its.forEach((item) => {
                const div = document.createElement("div"); div.textContent = item;
                div.style.cssText = `padding: 10px 16px; cursor: pointer; transition: background 0.2s ease; min-height: 44px; display: flex; align-items: center;`;
                div.onmouseenter = () => { div.style.background = "#F5F5F7"; }; div.onmouseleave = () => { div.style.background = "white"; };
                div.onclick = () => { if (!isReadOnly) { searchInput.value = item; fieldValue.value = item; const hv = fieldHasValue(field, fieldValue); searchInput.style.borderColor = field.isRequired && showRequiredBorders && !hv ? "#FF3B30" : "#E5E7EB"; record.isDirty = true; ctx.updateOutput(); hideDropdown(); } };
                dropdownList.appendChild(div);
            });
        }
    };
    renderItems(items);

    if (!isReadOnly) {
        searchInput.oninput = () => {
            const term = searchInput.value.toLowerCase();
            const filtered = items.filter((i) => i.toLowerCase().includes(term));
            if (term.length > 0) showDropdown(filtered);
            else hideDropdown();
        };
        searchInput.onclick = () => { if (!isOpen) showDropdown(items); };
        searchInput.onfocus = () => { searchInput.style.borderColor = PRIMARY_COLOR; searchInput.style.boxShadow = `0 0 0 3px rgba(0,70,135,0.1)`; searchInput.style.outline = "none"; if (!searchInput.value) showDropdown(items); };
        searchInput.onblur = () => { setTimeout(() => { const hv = fieldHasValue(field, fieldValue); searchInput.style.borderColor = field.isRequired && showRequiredBorders && !hv ? "#FF3B30" : "#E5E7EB"; searchInput.style.boxShadow = "none"; hideDropdown(); }, 200); };
    }

    container.appendChild(searchInput); container.appendChild(arrow); container.appendChild(dropdownList);
    return container;
}

// ─── Selections tiles ─────────────────────────────────────────────────────────

function createSelectionsTiles(field: Field, fieldValue: FieldValue, record: FormRecord, ctx: RenderContext): HTMLDivElement {
    const { fontSize, isViewMode, showRequiredBorders, primaryButtonColor } = ctx;
    const container = document.createElement("div");
    container.style.cssText = "width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden;";
    const options = field.options?.split(",").map((o) => o.trim()) || [];
    const currentValue = fieldValue.value ? String(fieldValue.value) : "";
    const hasValue = fieldHasValue(field, fieldValue);
    const borderColor = field.isRequired && showRequiredBorders && !hasValue ? "#FF3B30" : "#E5E7EB";

    const tilesContainer = document.createElement("div");
    tilesContainer.style.cssText = "display: flex; flex-wrap: wrap; gap: 8px; width: 100%; max-width: 100%; padding: 8px 0; box-sizing: border-box; overflow: hidden;";

    options.forEach((option) => {
        const tile = document.createElement("button");
        tile.type = "button"; tile.textContent = option;
        const isSelected = currentValue === option;
        tile.style.cssText = `
            padding: 8px 14px; border: 2px solid ${isSelected ? "#155DFC" : borderColor}; background: white;
            color: ${isSelected ? "#155DFC" : "#1F2937"}; border-radius: 8px; font-size: ${fontSize}px;
            font-weight: ${isSelected ? "600" : "500"}; cursor: ${isViewMode ? "default" : "pointer"};
            font-family: 'Inter', sans-serif; transition: all 0.2s ease; min-width: 80px; flex: 1 1 auto;
        `;
        if (isViewMode) {
            tile.disabled = true; tile.style.cursor = "not-allowed"; tile.style.opacity = isSelected ? "1" : "0.6";
        } else {
            if (!isSelected) {
                tile.onmouseenter = () => { tile.style.borderColor = primaryButtonColor; tile.style.background = "#F3F4F6"; tile.style.transform = "translateY(-1px)"; };
                tile.onmouseleave = () => { tile.style.borderColor = borderColor; tile.style.background = "white"; tile.style.transform = "translateY(0)"; };
            } else {
                tile.onmouseenter = () => { tile.style.borderColor = "#155DFC"; tile.style.background = "white"; tile.style.color = "#155DFC"; };
                tile.onmouseleave = () => { tile.style.borderColor = "#155DFC"; tile.style.background = "white"; tile.style.color = "#155DFC"; };
            }
            tile.onclick = () => {
                fieldValue.value = option; record.isDirty = true; ctx.updateOutput();
                options.forEach((opt, idx) => {
                    const el = tilesContainer.children[idx] as HTMLButtonElement;
                    if (opt === option) {
                        el.style.borderColor = "#155DFC"; el.style.background = "white"; el.style.color = "#155DFC"; el.style.fontWeight = "600";
                        el.onmouseenter = () => { el.style.borderColor = "#155DFC"; el.style.background = "white"; el.style.color = "#155DFC"; };
                        el.onmouseleave = () => { el.style.borderColor = "#155DFC"; el.style.background = "white"; el.style.color = "#155DFC"; };
                    } else {
                        const nb = field.isRequired && showRequiredBorders && !fieldHasValue(field, fieldValue) ? "#FF3B30" : "#E5E7EB";
                        el.style.borderColor = nb; el.style.background = "white"; el.style.color = "#1F2937"; el.style.fontWeight = "500";
                        el.onmouseenter = () => { el.style.borderColor = primaryButtonColor; el.style.background = "#F3F4F6"; el.style.transform = "translateY(-1px)"; };
                        el.onmouseleave = () => { el.style.borderColor = nb; el.style.background = "white"; el.style.transform = "translateY(0)"; };
                    }
                });
            };
        }
        tilesContainer.appendChild(tile);
    });

    container.appendChild(tilesContainer);
    return container;
}

// ─── Attachment field wrapper ─────────────────────────────────────────────────

function buildAttachmentFieldWrapper(field: Field, fieldValue: FieldValue, record: FormRecord, ctx: RenderContext): HTMLDivElement {
    const { fontSize } = ctx;
    const wrapper = document.createElement("div");
    wrapper.style.cssText = "display: flex; flex-direction: column; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; overflow: hidden;";
    const lbl = document.createElement("label");
    lbl.textContent = field.fieldLabel;
    if (field.isRequired) {
        const ast = document.createElement("span"); ast.textContent = " *"; ast.style.cssText = "color: #FF3B30; font-weight: 600;"; lbl.appendChild(ast);
    }
    lbl.style.cssText = `display: block; margin-bottom: 8px; font-weight: 600; color: #6B7280; font-size: ${fontSize}px; text-align: left; font-family: 'Inter', sans-serif;`;
    wrapper.appendChild(lbl);
    wrapper.appendChild(createStandaloneAttachmentInput(field, fieldValue, record, ctx));
    if (field.placeholderText) {
        const hint = document.createElement("div"); hint.textContent = field.placeholderText; hint.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`; wrapper.appendChild(hint);
    }
    return wrapper;
}

function createStandaloneAttachmentInput(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    ctx: RenderContext
): HTMLDivElement {
    const { fontSize, isViewMode, showRequiredBorders, masterItemsData } = ctx;
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; max-width: 100%; box-sizing: border-box; overflow: hidden;";
    const isReadOnly = isViewMode;

    let existingFileId: string | null = null;
    let existingFileLink: string | null = null;
    let existingFileName = "";
    const hasFileData = fieldValue?._fileData != null;

    if (hasFileData && fieldValue._fileData) {
        existingFileName = fieldValue._fileData.fileName || "Attached File";
        existingFileId = fieldValue._fileData.fileId || null;
        if (existingFileId) {
            existingFileLink = getFileLinkFromMaster(masterItemsData, field.fieldLabel, existingFileId);
            const n = getFileNameFromMaster(masterItemsData, existingFileId);
            if (n && existingFileName === "Attached File") existingFileName = n;
        }
    }
    if (!existingFileId && fieldValue?.value) {
        const vs = String(fieldValue.value).trim();
        if (vs.length > 20 && vs.includes("-")) {
            existingFileId = vs;
            existingFileLink = getFileLinkFromMaster(masterItemsData, field.fieldLabel, existingFileId);
            const n = getFileNameFromMaster(masterItemsData, existingFileId);
            if (n) existingFileName = n;
            else if (existingFileLink) { try { existingFileName = existingFileLink.split("/").pop() || "Attached File"; } catch { existingFileName = "Attached File"; } }
            else existingFileName = "File (ID: " + existingFileId.substring(0, 8) + "...)";
        } else {
            try {
                if (vs.startsWith("{")) {
                    const fd = JSON.parse(vs);
                    existingFileName = fd.fileName || "Attached File";
                    if (fd.fileId && typeof fd.fileId === "string") {
                        existingFileId = fd.fileId;
                        if (existingFileId) {
                            existingFileLink = getFileLinkFromMaster(masterItemsData, field.fieldLabel, existingFileId);
                            const n = getFileNameFromMaster(masterItemsData, existingFileId); if (n) existingFileName = n;
                        }
                    }
                }
            } catch { /* ignore */ }
        }
    }

    const fileInput = document.createElement("input");
    fileInput.type = "file"; fileInput.style.cssText = "display: none;"; fileInput.accept = "*/*";

    const bc = field.isRequired && showRequiredBorders && !existingFileId ? "#FF3B30" : "#E5E7EB";
    const displayArea = document.createElement("div");
    displayArea.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px; border: 1px solid ${bc}; border-radius: 8px;
        background: ${isReadOnly ? "#F5F5F7" : "white"}; box-sizing: border-box;
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        cursor: ${isReadOnly ? "default" : "pointer"}; transition: all 0.2s ease;
    `;

    const fileInfo = document.createElement("div");
    fileInfo.style.cssText = "flex: 1; display: flex; align-items: center; gap: 8px; overflow: hidden;";
    const fileIcon = document.createElement("span"); fileIcon.innerHTML = "📎"; fileIcon.style.cssText = `font-size: ${fontSize}px; flex-shrink: 0;`;
    const fileNameText = document.createElement("span");
    fileNameText.style.cssText = `font-size: ${fontSize}px; color: ${existingFileId ? "#1F2937" : "#9CA3AF"}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Inter', sans-serif;`;
    fileNameText.textContent = existingFileId ? existingFileName : isReadOnly ? "No file attached" : "Click to attach file";
    fileInfo.appendChild(fileIcon); fileInfo.appendChild(fileNameText);
    displayArea.appendChild(fileInfo);

    const btnContainer = document.createElement("div");
    btnContainer.style.cssText = "display: flex; align-items: center; gap: 8px; flex-shrink: 0;";

    const isPreAddedMasterDoc = existingFileId && !fieldValue?._fileData?.base64;
    const showViewForPreAdded = ctx.isOnline && isPreAddedMasterDoc;
    const showViewForNewlyAdded = existingFileId && !!fieldValue?._fileData?.base64;
    let viewButton: HTMLButtonElement | null = null;
    if (existingFileId && (showViewForPreAdded || showViewForNewlyAdded)) {
        viewButton = document.createElement("button");
        viewButton.textContent = "View";
        viewButton.style.cssText = `padding: 6px 12px; border: none; background: ${PRIMARY_COLOR}; color: white; border-radius: 6px; cursor: pointer; font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;`;
        viewButton.onmouseenter = () => { viewButton!.style.opacity = "0.9"; viewButton!.style.transform = "translateY(-1px)"; };
        viewButton.onmouseleave = () => { viewButton!.style.opacity = "1"; viewButton!.style.transform = "translateY(0)"; };
        viewButton.onclick = (e) => {
            e.stopPropagation();
            const link = existingFileLink || (existingFileId ? getFileLinkFromMaster(masterItemsData, field.fieldLabel, existingFileId) : null);
            if (link) window.open(link, "_blank");
            else if (fieldValue?._fileData?.base64) openBase64(fieldValue._fileData.base64, fieldValue._fileData.fileType);
            else if (existingFileId) showInfoModal("File link not available. File ID: " + existingFileId.substring(0, 8) + "...", fontSize);
        };
        btnContainer.appendChild(viewButton);
    }
    let removeButton: HTMLButtonElement | null = null;
    if (existingFileId && !isReadOnly) {
        removeButton = makeRemoveBtn(fontSize, () => {
            fileInput.value = ""; fileNameText.textContent = "Click to attach file"; fileNameText.style.color = "#9CA3AF";
            if (viewButton) { viewButton!.remove(); viewButton = null; }
            if (removeButton) { removeButton!.remove(); removeButton = null; }
            fieldValue.value = null; fieldValue._fileData = undefined;
            if (field.isRequired && showRequiredBorders) displayArea.style.borderColor = "#FF3B30";
            record.isDirty = true; ctx.updateOutput();
        });
        btnContainer.appendChild(removeButton);
    }
    if (btnContainer.children.length > 0) displayArea.appendChild(btnContainer);

    if (!isReadOnly) {
        fileInput.onchange = (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;
            if (isAttachmentFileTooLarge(file)) {
                showInfoModal(getAttachmentFileTooLargeMessage(), fontSize);
                (e.target as HTMLInputElement).value = "";
                fileNameText.textContent = existingFileId ? existingFileName : "Click to attach file";
                fileNameText.style.color = existingFileId ? "#1F2937" : "#9CA3AF";
                return;
            }
            fileNameText.textContent = "Processing..."; fileNameText.style.color = "#9CA3AF";
            const reader = new FileReader();
            reader.onload = () => {
                const b64str = reader.result as string;
                const base64 = b64str.includes(",") ? b64str.split(",")[1] : b64str;
                const newFileId = generateGuid();
                const fileData = { fileId: newFileId, fileName: file.name, fileSize: file.size, fileType: file.type, base64 };
                fieldValue._fileData = fileData; fieldValue.value = newFileId;
                fileNameText.textContent = file.name; fileNameText.style.color = "#1F2937";
                if (field.isRequired && showRequiredBorders) displayArea.style.borderColor = "#E5E7EB";
                if (viewButton) { viewButton!.remove(); viewButton = null; }
                if (removeButton) { removeButton!.remove(); removeButton = null; }
                viewButton = document.createElement("button");
                viewButton.textContent = "View";
                viewButton.style.cssText = `padding: 6px 12px; border: none; background: ${PRIMARY_COLOR}; color: white; border-radius: 6px; cursor: pointer; font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;`;
                viewButton.onmouseenter = () => { viewButton!.style.opacity = "0.9"; viewButton!.style.transform = "translateY(-1px)"; };
                viewButton.onmouseleave = () => { viewButton!.style.opacity = "1"; viewButton!.style.transform = "translateY(0)"; };
                viewButton.onclick = (ev) => { ev.stopPropagation(); openBase64(fileData.base64, fileData.fileType); };
                removeButton = makeRemoveBtn(fontSize, () => {
                    fileInput.value = ""; fileNameText.textContent = "Click to attach file"; fileNameText.style.color = "#86868b";
                    if (viewButton) { viewButton!.remove(); viewButton = null; }
                    if (removeButton) { removeButton!.remove(); removeButton = null; }
                    fieldValue.value = null; fieldValue._fileData = undefined;
                    if (field.isRequired && showRequiredBorders) displayArea.style.borderColor = "#FF3B30";
                    record.isDirty = true; ctx.updateOutput();
                });
                btnContainer.innerHTML = ""; btnContainer.appendChild(viewButton); btnContainer.appendChild(removeButton); displayArea.appendChild(btnContainer);
                record.isDirty = true; ctx.updateOutput();
            };
            reader.onerror = () => { fileNameText.textContent = "Error reading file"; fileNameText.style.color = DANGER_COLOR; };
            reader.readAsDataURL(file);
        };
        displayArea.onclick = () => fileInput.click();
        displayArea.onmouseenter = () => { displayArea.style.borderColor = PRIMARY_COLOR; displayArea.style.boxShadow = `0 0 0 3px rgba(0,70,135,0.1)`; };
        displayArea.onmouseleave = () => {
            const hf = existingFileId;
            displayArea.style.borderColor = field.isRequired && showRequiredBorders && !hf ? "#FF3B30" : "#E5E7EB";
            displayArea.style.boxShadow = "none";
        };
    }

    container.appendChild(fileInput);
    container.appendChild(displayArea);
    return container;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeViewBtn(fontSize: number, link: string): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = "View";
    btn.style.cssText = `padding: 6px 12px; border: none; background: ${PRIMARY_COLOR}; color: white; border-radius: 6px; cursor: pointer; font-size: ${fontSize}px; font-weight: 500; font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;`;
    btn.onmouseenter = () => { btn.style.opacity = "0.9"; btn.style.transform = "translateY(-1px)"; };
    btn.onmouseleave = () => { btn.style.opacity = "1"; btn.style.transform = "translateY(0)"; };
    btn.onclick = (e) => { e.stopPropagation(); window.open(link, "_blank"); };
    return btn;
}

function makeRemoveBtn(fontSize: number, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = "✕"; btn.title = "Remove attached document";
    btn.style.cssText = `width: 28px; height: 28px; border: none; background: ${DANGER_COLOR}; color: white; border-radius: 6px; cursor: pointer; font-size: ${fontSize}px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s ease; font-family: 'Inter', sans-serif;`;
    btn.onmouseenter = () => { btn.style.opacity = "0.9"; }; btn.onmouseleave = () => { btn.style.opacity = "1"; };
    btn.onclick = (e) => { e.stopPropagation(); onClick(); };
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
    } catch (err) { console.error("Error opening file from base64:", err); }
}

function injectSectionScrollStyles(): void {
    if (document.head.querySelector("style[data-section-scroll]")) return;
    const style = document.createElement("style");
    style.setAttribute("data-section-scroll", "true");
    style.textContent = `
        @media (max-width: 768px) {
            .section-card-container { display: flex !important; flex-direction: column !important; overflow: visible !important; }
            .section-content-grid { overflow-x: visible !important; overflow-y: visible !important; width: 100% !important; }
            .section-content-grid::-webkit-scrollbar { height: 8px; }
            .section-content-grid::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 4px; }
            .section-content-grid::-webkit-scrollbar-thumb { background: #888; border-radius: 4px; }
            .section-content-grid::-webkit-scrollbar-thumb:hover { background: #555; }
        }
    `;
    document.head.appendChild(style);
}
