import { Field, FieldValue, FormRecord, RenderContext, Section } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    BIN_ICON_SVG,
    clampFormTextValue,
    fieldHasValue,
    generateGuid,
    getAttachmentFileTooLargeMessage,
    getFileLinkFromMaster,
    getFileNameFromMaster,
    getMasterStringItems,
    isAttachmentFileTooLarge,
    isMultiLineTextFieldType,
    isSingleLineTextFieldType,
    loadInterFont,
} from "./utils";

let narrowStylesInjected = false;

function isNumberOutOfRange(field: Field, fieldValue: FieldValue): boolean {
    if (fieldValue.value === null || fieldValue.value === undefined || fieldValue.value === "") return false;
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

export function showLoading(container: HTMLElement, fontSize: number): void {
    container.innerHTML = `
        <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
            <div style="width: 40px; height: 40px; border: 4px solid #E5E7EB; border-top-color: #004687; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;"></div>
            <div style="font-size: ${fontSize}px; color: #1F2937; font-weight: 500; font-family: 'Inter', sans-serif;">Loading template...</div>
            <style>
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            </style>
        </div>
    `;
}

export function showError(container: HTMLElement, message: string, fontSize: number): void {
    container.innerHTML = `
        <div style="padding: 60px; text-align: center; background: #F5F5F7; height: 100%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: 'Inter', sans-serif;">
            <div style="width: 64px; height: 64px; background: #FF3B30; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 20px; box-shadow: 0 4px 12px rgba(255, 59, 48, 0.3);">
                <span style="color: white; font-size: ${fontSize}px;">⚠</span>
            </div>
            <div style="font-size: ${fontSize}px; font-weight: 600; color: #1F2937; margin-bottom: 8px; font-family: 'Inter', sans-serif;">Error</div>
            <div style="font-size: ${fontSize}px; color: #9CA3AF; max-width: 400px; font-family: 'Inter', sans-serif;">${message}</div>
        </div>
    `;
}

export function showDeleteConfirmationModal(onConfirm: () => void, fontSize: number): void {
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
        max-width: 400px; width: 90%;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        animation: modalFadeIn 0.2s ease;
    `;

    if (!document.head.querySelector("style[data-modal-animation]")) {
        const style = document.createElement("style");
        style.setAttribute("data-modal-animation", "true");
        style.textContent = `
            @keyframes modalFadeIn {
                from { opacity: 0; transform: scale(0.95); }
                to   { opacity: 1; transform: scale(1); }
            }
        `;
        document.head.appendChild(style);
    }

    const message = document.createElement("div");
    message.textContent = "Are you sure you want to delete this record?";
    message.style.cssText = `font-size: ${fontSize}px; color: #1F2937; margin-bottom: 24px; font-weight: 500; font-family: 'Inter', sans-serif;`;

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = `display: flex; gap: 12px; justify-content: flex-end;`;

    const cancelButton = document.createElement("button");
    cancelButton.textContent = "Cancel";
    cancelButton.style.cssText = `
        padding: 10px 20px; background: white; color: #6B7280;
        border: 1px solid #E5E7EB; border-radius: 12px; cursor: pointer;
        font-size: ${fontSize}px; font-weight: 500; transition: all 0.2s ease;
        font-family: 'Inter', sans-serif;
    `;
    cancelButton.onmouseenter = () => { cancelButton.style.background = "#F5F5F7"; };
    cancelButton.onmouseleave = () => { cancelButton.style.background = "white"; };
    cancelButton.onclick = () => { document.body.removeChild(overlay); };

    const confirmButton = document.createElement("button");
    confirmButton.textContent = "Delete";
    confirmButton.style.cssText = `
        padding: 10px 20px; background: #FF3B30; color: white;
        border: none; border-radius: 12px; cursor: pointer;
        font-size: ${fontSize}px; font-weight: 500; transition: all 0.2s ease;
        font-family: 'Inter', sans-serif;
    `;
    confirmButton.onmouseenter = () => { confirmButton.style.opacity = "0.9"; };
    confirmButton.onmouseleave = () => { confirmButton.style.opacity = "1"; };
    confirmButton.onclick = () => {
        document.body.removeChild(overlay);
        onConfirm();
    };

    buttonContainer.appendChild(cancelButton);
    buttonContainer.appendChild(confirmButton);
    modal.appendChild(message);
    modal.appendChild(buttonContainer);
    overlay.appendChild(modal);

    overlay.onclick = (e) => {
        if (e.target === overlay) document.body.removeChild(overlay);
    };

    document.body.appendChild(overlay);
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
        font-size: ${fontSize}px; font-weight: 500;
        font-family: 'Inter', sans-serif;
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

export function renderForm(container: HTMLElement, ctx: RenderContext): void {
    container.innerHTML = "";

    loadInterFont();

    if (!document.head.querySelector("style[data-section-scroll]")) {
        const sectionScrollStyle = document.createElement("style");
        sectionScrollStyle.setAttribute("data-section-scroll", "true");
        sectionScrollStyle.textContent = `
            @media (max-width: 768px) {
                .section-card-container {
                    display: flex !important; flex-direction: column !important; overflow: visible !important;
                }
                .section-content-grid {
                    overflow-x: auto !important; overflow-y: visible !important;
                    -webkit-overflow-scrolling: touch !important; width: 100% !important;
                    grid-template-columns: repeat(auto-fill, minmax(280px, auto)) !important;
                }
                .section-content-grid::-webkit-scrollbar { height: 8px; }
                .section-content-grid::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 4px; }
                .section-content-grid::-webkit-scrollbar-thumb { background: #888; border-radius: 4px; }
                .section-content-grid::-webkit-scrollbar-thumb:hover { background: #555; }
            }
        `;
        document.head.appendChild(sectionScrollStyle);
    }

    const mainDiv = document.createElement("div");
    mainDiv.className = "pcf-main";
    mainDiv.style.cssText = `
        height: 100%; width: 100%; min-width: 0;
        display: flex; flex-direction: column; overflow: hidden;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
            'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        background: #F5F5F7;
    `;

    const recordsContainer = document.createElement("div");
    recordsContainer.style.cssText = `
        flex-shrink: 0; min-width: 0; max-width: 100%;
        padding: 10px 20px; background: #ffffff;
    `;

    const recordsCard = document.createElement("div");
    recordsCard.style.cssText = `
        background: white; border: 0.5px solid #E5E7EB; border-radius: 12px;
        min-width: 0; max-width: 100%; overflow: hidden;
        display: flex; flex-direction: column;
    `;

    const topSection = document.createElement("div");
    topSection.style.cssText = `padding: 10px 20px; display: flex; align-items: center; gap: 8px;`;
    topSection.appendChild(createTabs(ctx));
    recordsCard.appendChild(topSection);

    recordsContainer.appendChild(recordsCard);
    mainDiv.appendChild(recordsContainer);

    const formDiv = document.createElement("div");
    formDiv.id = "form-content";
    formDiv.style.cssText = `
        flex: 1; min-width: 0; overflow-x: auto; overflow-y: auto;
        padding: 24px; background: white; position: relative;
        -webkit-overflow-scrolling: touch;
    `;
    renderRecordForm(formDiv, ctx.records[ctx.currentRecordIndex], ctx);
    mainDiv.appendChild(formDiv);

    container.appendChild(mainDiv);

    applyNarrowMode(container);
    enableSectionHorizontalScroll();
}

function createTabs(ctx: RenderContext): HTMLDivElement {
    const tabsDiv = document.createElement("div");
    tabsDiv.style.cssText = `
        display: flex; gap: 8px; align-items: center;
        overflow-x: auto; overflow-y: hidden;
        scrollbar-width: thin; scrollbar-color: #c1c1c1 transparent;
        -webkit-overflow-scrolling: touch;
    `;

    if (!document.head.querySelector("style[data-tabs-scrollbar]")) {
        const style = document.createElement("style");
        style.setAttribute("data-tabs-scrollbar", "true");
        style.textContent = `
            div::-webkit-scrollbar { height: 6px; }
            div::-webkit-scrollbar-track { background: transparent; }
            div::-webkit-scrollbar-thumb { background: #c1c1c1; border-radius: 3px; }
            div::-webkit-scrollbar-thumb:hover { background: #a1a1a1; }
        `;
        document.head.appendChild(style);
    }

    ctx.records.forEach((record, index) => {
        const tab = document.createElement("button");
        const isActive = index === ctx.currentRecordIndex;
        const recordHasMissing = ctx.recordHasMissingRequired(record);
        const showErrorBorder = ctx.showRequiredBorders && recordHasMissing;
        tab.style.cssText = `
            padding: 8px 6px 8px 14px;
            background: ${isActive ? "#004687" : "#E5E7EB"};
            color: ${isActive ? "white" : "#1F2937"};
            border: ${showErrorBorder ? "1px solid #FF3B30" : "none"};
            border-radius: 20px; cursor: pointer;
            font-size: ${ctx.fontSize}px; font-weight: ${isActive ? "600" : "500"};
            transition: all 0.2s ease; flex-shrink: 0; white-space: nowrap;
            font-family: 'Inter', sans-serif;
            display: inline-flex; align-items: center; gap: 8px;
        `;
        tab.onmouseenter = () => { if (!isActive) tab.style.background = "#D1D5DB"; };
        tab.onmouseleave = () => { if (!isActive) tab.style.background = "#E5E7EB"; };
        tab.onclick = () => {
            ctx.setCurrentRecordIndex(index);
            ctx.renderForm();
        };

        const tabText = document.createElement("span");
        tabText.textContent = `Record ${index + 1}`;
        tab.appendChild(tabText);

        if (!ctx.isViewMode && ctx.records.length > 1) {
            const closeButton = document.createElement("span");
            closeButton.textContent = "×";
            closeButton.title = "Delete record";
            closeButton.style.cssText = `
                display: inline-flex; align-items: center; justify-content: center;
                width: 18px; height: 18px; border-radius: 50%;
                font-size: ${ctx.fontSize + 2}px; line-height: 1; font-weight: 500;
                color: ${isActive ? "white" : "#6B7280"};
                transition: background 0.2s ease;
                margin-left: 2px;
            `;
            closeButton.onmouseenter = () => {
                closeButton.style.background = isActive ? "rgba(255,255,255,0.2)" : "#D1D5DB";
            };
            closeButton.onmouseleave = () => {
                closeButton.style.background = "transparent";
            };
            closeButton.onclick = (event) => {
                event.stopPropagation();
                ctx.setCurrentRecordIndex(index);
                showDeleteConfirmationModal(() => ctx.deleteRecord(), ctx.fontSize);
            };
            tab.appendChild(closeButton);
        }

        tabsDiv.appendChild(tab);
    });

    if (!ctx.isViewMode) {
        const addTab = document.createElement("button");
        addTab.textContent = "+";
        addTab.title = "Add record";
        addTab.style.cssText = `
            width: 34px; height: 34px; border-radius: 50%;
            border: 1px dashed #9CA3AF; background: #F9FAFB; color: #374151;
            cursor: pointer; flex-shrink: 0;
            font-size: ${ctx.fontSize + 4}px; font-weight: 500; line-height: 1;
            display: inline-flex; align-items: center; justify-content: center;
            transition: all 0.2s ease; font-family: 'Inter', sans-serif;
        `;
        addTab.onmouseenter = () => {
            addTab.style.background = "#EEF2FF";
            addTab.style.borderColor = "#6366F1";
        };
        addTab.onmouseleave = () => {
            addTab.style.background = "#F9FAFB";
            addTab.style.borderColor = "#9CA3AF";
        };
        addTab.onclick = () => {
            ctx.createNewRecord();
            ctx.renderForm();
            ctx.updateOutput();
        };
        tabsDiv.appendChild(addTab);
    }

    // Keep the newest tab in view after adding records.
    if (ctx.currentRecordIndex === ctx.records.length - 1) {
        requestAnimationFrame(() => {
            tabsDiv.scrollLeft = tabsDiv.scrollWidth;
        });
    }

    return tabsDiv;
}

function renderRecordForm(container: HTMLDivElement, record: FormRecord, ctx: RenderContext): void {
    container.innerHTML = "";
    if (!record) return;

    const formContentInner = document.createElement("div");
    formContentInner.id = "form-content-inner";
    formContentInner.style.cssText = `min-width: 0; width: 100%; max-width: 100%;`;
    renderSections(formContentInner, ctx.formSections, record, 0, ctx);
    container.appendChild(formContentInner);

    setTimeout(() => enableSectionHorizontalScroll(), 0);
}

function applyNarrowMode(container: HTMLElement): void {
    const width = container.offsetWidth ?? 0;
    const narrow = width > 0 && width < 400;
    if (narrow) {
        container.classList.add("pcf-narrow");
    } else {
        container.classList.remove("pcf-narrow");
    }
    injectNarrowStyles();
}

function injectNarrowStyles(): void {
    if (narrowStylesInjected) return;
    narrowStylesInjected = true;
    const style = document.createElement("style");
    style.setAttribute("data-pcf-narrow", "true");
    style.textContent = `
        .pcf-narrow #form-content { padding: 6px !important; }
        .pcf-narrow #form-content-inner { min-width: 0 !important; }
        .pcf-narrow .pcf-main > div:first-of-type { padding: 8px 10px !important; }
        .pcf-narrow .section-card-container { border-radius: 8px; }
        .pcf-narrow .section-card-container > div:first-child { padding: 8px 10px !important; gap: 6px !important; }
        .pcf-narrow .section-content-grid { gap: 6px !important; padding: 8px !important; }
        .pcf-narrow [data-section-level] { margin-left: 0 !important; margin-bottom: 12px !important; width: 100% !important; }
    `;
    document.head.appendChild(style);
}

function enableSectionHorizontalScroll(): void {
    const isMobile = window.innerWidth <= 768;
    const sectionContentGrids = document.querySelectorAll(".section-content-grid") as NodeListOf<HTMLElement>;
    sectionContentGrids.forEach((grid) => {
        if (isMobile) {
            grid.style.overflowX = "auto";
            grid.style.overflowY = "visible";
            grid.style.setProperty("-webkit-overflow-scrolling", "touch");
            const computedStyle = window.getComputedStyle(grid);
            let gridColumns = computedStyle.gridTemplateColumns;
            if (gridColumns && gridColumns.includes("1fr")) {
                gridColumns = gridColumns.replace(/1fr/g, "auto");
                grid.style.gridTemplateColumns = gridColumns;
            } else if (!gridColumns || gridColumns === "none") {
                grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(280px, auto))";
            }
        } else {
            grid.style.overflowX = "";
            grid.style.overflowY = "";
            grid.style.removeProperty("-webkit-overflow-scrolling");
        }
    });
}

function renderSections(
    container: HTMLDivElement,
    sections: Section[],
    record: FormRecord,
    level: number,
    ctx: RenderContext
): void {
    if (!sections) return;
    sections.forEach((section) => {
        const sectionDiv = document.createElement("div");
        sectionDiv.setAttribute("data-section-level", String(level));
        const leftMargin = level * 24;
        sectionDiv.style.cssText = `
            margin-left: ${leftMargin}px; margin-right: 0; margin-bottom: 24px;
            width: calc(100% - ${leftMargin}px); min-width: 0; max-width: 100%;
            display: block; overflow: visible;
        `;

        const sectionCard = document.createElement("div");
        sectionCard.className = "section-card-container";
        sectionCard.style.cssText = `
            background: #FFFFFF; border-radius: 12px;
            border: 2px solid #E5E7EB;
            min-width: 0; width: 100%; max-width: 100%; overflow: visible;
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

        const sectionNameSpan = document.createElement("span");
        sectionNameSpan.textContent = section.sectionName;
        sectionNameSpan.style.cssText = `flex: 1; font-size: ${ctx.fontSize + 1}px; font-weight: 800; color: #FFFFFF; font-family: 'Inter', sans-serif; text-align: left; user-select: none; -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none;`;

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

        sectionHeader.appendChild(sectionNameSpan);
        sectionHeader.appendChild(chevronIcon);
        sectionHeader.onmouseenter = () => { sectionHeader.style.opacity = "0.95"; };
        sectionHeader.onmouseleave = () => { sectionHeader.style.opacity = "1"; };

        const sectionContent = document.createElement("div");
        sectionContent.className = "section-content-grid";
        sectionContent.style.cssText = `
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
            gap: 20px; padding: 20px; align-items: start;
            position: relative; min-width: 0; overflow: visible; z-index: 1;
        `;

        let isExpanded = false;
        sectionContent.style.display = "none";
        chevronIcon.style.transform = "rotate(-90deg)";
        sectionHeader.style.borderRadius = "12px";
        sectionHeader.onclick = () => {
            isExpanded = !isExpanded;
            sectionContent.style.display = isExpanded ? "grid" : "none";
            chevronIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";
            sectionHeader.style.borderRadius = isExpanded ? "12px 12px 0 0" : "12px";
            // Notify host so requiredControlHeight can be recalculated after expand/collapse.
            ctx.updateOutput();
            requestAnimationFrame(() => ctx.updateOutput());
        };

        section.fields.forEach((field) => {
            const fieldValue = record.values.find(
                (v) => v.sectionName === section.sectionName && v.fieldLabel === field.fieldLabel
            );
            if (fieldValue) {
                const fieldDiv = renderField(field, fieldValue, record, ctx);
                if (fieldDiv) sectionContent.appendChild(fieldDiv);
            }
        });

        if (section.children && section.children.length > 0) {
            const childSectionsContainer = document.createElement("div");
            childSectionsContainer.style.cssText = `grid-column: 1 / -1; width: 100%; display: block;`;
            renderSections(childSectionsContainer, section.children, record, level + 1, ctx);
            sectionContent.appendChild(childSectionsContainer);
        }

        sectionCard.appendChild(sectionHeader);
        sectionCard.appendChild(sectionContent);
        sectionDiv.appendChild(sectionCard);
        container.appendChild(sectionDiv);
    });
}

function renderField(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    ctx: RenderContext
): HTMLDivElement {
    const fieldDiv = document.createElement("div");
    fieldDiv.style.cssText = `display: flex; flex-direction: column; width: 100%; min-width: 0; max-width: 100%; overflow: visible;`;

    const label = document.createElement("label");
    label.textContent = field.fieldLabel;
    if (field.isRequired) {
        const asterisk = document.createElement("span");
        asterisk.textContent = " *";
        asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
        label.appendChild(asterisk);
    }
    label.style.cssText = `
        display: block; margin-bottom: 8px; font-weight: 600; color: #374151;
        font-size: ${ctx.fontSize}px; text-align: left; font-family: 'Inter', sans-serif;
    `;

    const fieldTypeLower = field.fieldType.toLowerCase();
    let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

    switch (fieldTypeLower) {
        case "text":
        case "textinput":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            (input as HTMLInputElement).placeholder = "";
            applySingleLineTextMaxLength(input as HTMLInputElement);
            break;

        case "multilinetext":
        case "textarea":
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

        case "dropdown":
        case "choice": {
            input = document.createElement("select");
            const options = field.options?.split(",") || [];
            options.forEach((opt) => {
                const option = document.createElement("option");
                option.value = opt.trim();
                option.textContent = opt.trim();
                (input as HTMLSelectElement).appendChild(option);
            });
            break;
        }

        case "yesno": {
            input = document.createElement("select");
            const yesOption = document.createElement("option");
            yesOption.value = "Yes";
            yesOption.textContent = "Yes";
            const noOption = document.createElement("option");
            noOption.value = "No";
            noOption.textContent = "No";
            (input as HTMLSelectElement).appendChild(yesOption);
            (input as HTMLSelectElement).appendChild(noOption);
            break;
        }

        case "checkbox":
            input = document.createElement("input");
            (input as HTMLInputElement).type = "checkbox";
            break;

        case "master": {
            const masterContainer = createMasterDropdown(field, fieldValue, record, ctx);
            const masterFieldDiv = document.createElement("div");
            masterFieldDiv.style.cssText = `display: flex; flex-direction: column; width: 100%; min-width: 0;`;
            const masterLabel = document.createElement("label");
            masterLabel.textContent = field.fieldLabel;
            if (field.isRequired) {
                const asterisk = document.createElement("span");
                asterisk.textContent = " *";
                asterisk.style.cssText = "color: #FF3B30; font-weight: 600;";
                masterLabel.appendChild(asterisk);
            }
            masterLabel.style.cssText = `
                display: block; margin-bottom: 8px; font-weight: 600; color: #374151;
                font-size: ${ctx.fontSize}px; text-align: left; font-family: 'Inter', sans-serif;
            `;
            masterFieldDiv.appendChild(masterLabel);
            masterFieldDiv.appendChild(masterContainer);
            if (field.placeholderText) {
                const hintDiv = document.createElement("div");
                hintDiv.textContent = field.placeholderText;
                hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${ctx.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
                masterFieldDiv.appendChild(hintDiv);
            }
            return masterFieldDiv;
        }

        case "attachment":
        case "file": {
            const attachmentContainer = createAttachmentInput(field, fieldValue, record, ctx);
            const attachmentFieldDiv = document.createElement("div");
            attachmentFieldDiv.style.cssText = `display: flex; flex-direction: column; width: 100%; min-width: 0;`;
            attachmentFieldDiv.appendChild(label);
            attachmentFieldDiv.appendChild(attachmentContainer);
            if (field.placeholderText) {
                const hintDiv = document.createElement("div");
                hintDiv.textContent = field.placeholderText;
                hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${ctx.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
                attachmentFieldDiv.appendChild(hintDiv);
            }
            return attachmentFieldDiv;
        }

        default:
            input = document.createElement("input");
            (input as HTMLInputElement).type = "text";
            applySingleLineTextMaxLength(input as HTMLInputElement);
    }

    const isReadOnlyField = ctx.isViewMode;
    const hasValue = fieldHasValue(field, fieldValue, ctx.masterItemsData);
    const isNumType = fieldTypeLower === "number" || fieldTypeLower === "continuous";
    const outOfRange = isNumType && isNumberOutOfRange(field, fieldValue);
    const showMinMaxError = outOfRange && !ctx.isViewMode;
    const borderColor =
        (field.isRequired && ctx.showRequiredBorders && !hasValue) || showMinMaxError ? "#FF3B30" : "#E5E7EB";

    if (isReadOnlyField) {
        if (fieldTypeLower === "checkbox") {
            (input as HTMLInputElement).disabled = true;
        } else {
            (input as HTMLInputElement).readOnly = true;
            (input as HTMLSelectElement).disabled = true;
        }
    }

    input.style.cssText = `
        width: 100%; max-width: 100%; height: 38px;
        padding: 0 16px; border: 1px solid ${borderColor}; border-radius: 8px;
        font-size: ${ctx.fontSize}px; box-sizing: border-box;
        font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isReadOnlyField ? "#F5F5F7" : "white"}; text-align: left;
        color: #1F2937; min-width: 0;
        ${isReadOnlyField ? "cursor: not-allowed; color: #1F2937; opacity: 1; -webkit-text-fill-color: #1F2937;" : ""}
    `;

    if (isReadOnlyField && (fieldTypeLower === "dropdown" || fieldTypeLower === "choice" || fieldTypeLower === "yesno")) {
        (input as HTMLSelectElement).style.opacity = "1";
        (input as HTMLSelectElement).style.color = "#1F2937";
        (input as HTMLSelectElement).style.webkitTextFillColor = "#1F2937";
    }

    if (fieldTypeLower === "checkbox") {
        input.style.cssText = `
            width: 16px; height: 16px; max-width: 16px;
            padding: 0; margin: 0;
            border: 1px solid ${borderColor}; border-radius: 4px;
            box-sizing: border-box; align-self: flex-start;
            accent-color: #004687;
            background: ${isReadOnlyField ? "#F5F5F7" : "white"};
            ${isReadOnlyField ? "cursor: not-allowed;" : "cursor: pointer;"}
        `;
    }

    if (fieldTypeLower === "textarea" || fieldTypeLower === "multilinetext") {
        (input as HTMLTextAreaElement).style.cssText += `
            height: auto; min-height: 80px; resize: vertical;
            overflow-x: hidden; overflow-wrap: break-word;
        `;
    }

    if (!isReadOnlyField) {
        input.onfocus = () => {
            (input as HTMLElement).style.borderColor = "#004687";
            (input as HTMLElement).style.boxShadow =
                fieldTypeLower === "checkbox" ? `0 0 0 2px rgba(0, 70, 135, 0.12)` : `0 0 0 3px rgba(0, 70, 135, 0.1)`;
            (input as HTMLElement).style.outline = "none";
        };
        input.onblur = () => {
            if (fieldTypeLower === "number" || fieldTypeLower === "continuous") {
                const outOfRangeNow = isNumberOutOfRange(field, fieldValue);
                if (outOfRangeNow) {
                    fieldValue.value = null;
                    (input as HTMLInputElement).value = "";
                    record.isDirty = true;
                    ctx.updateOutput();
                }
            }
            const hasValueNow = fieldHasValue(field, fieldValue, ctx.masterItemsData);
            const outOfRangeNow =
                (fieldTypeLower === "number" || fieldTypeLower === "continuous") && isNumberOutOfRange(field, fieldValue);
            const borderColorNow =
                (field.isRequired && ctx.showRequiredBorders && !hasValueNow) || outOfRangeNow ? "#FF3B30" : "#E5E7EB";
            (input as HTMLElement).style.borderColor = borderColorNow;
            (input as HTMLElement).style.boxShadow = "none";
        };
    }

    if (fieldTypeLower === "checkbox") {
        (input as HTMLInputElement).checked =
            fieldValue.value === true || fieldValue.value === "true" || fieldValue.value === "Yes";
    } else if (fieldTypeLower === "date" && fieldValue.value) {
        const dateValue =
            typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
        (input as HTMLInputElement).value = dateValue.split("T")[0];
    } else if (fieldTypeLower === "time" && fieldValue.value) {
        const timeValue =
            typeof fieldValue.value === "string" ? fieldValue.value : String(fieldValue.value);
        const timeMatch = timeValue.match(/(\d{2}:\d{2}(?::\d{2})?)/);
        if (timeMatch) {
            (input as HTMLInputElement).value = timeMatch[1].substring(0, 5);
        } else {
            (input as HTMLInputElement).value = timeValue.substring(0, 5);
        }
    } else if (fieldTypeLower === "number" || fieldTypeLower === "continuous") {
        (input as HTMLInputElement).value =
            fieldValue.value !== null && fieldValue.value !== undefined ? String(fieldValue.value) : "";
    } else if (isSingleLineTextFieldType(fieldTypeLower) || isMultiLineTextFieldType(fieldTypeLower)) {
        const raw = fieldValue.value ? String(fieldValue.value) : "";
        const clamped = clampFormTextValue(raw, fieldTypeLower);
        input.value = clamped;
        if (fieldValue.value !== null && fieldValue.value !== undefined && String(fieldValue.value) !== clamped) {
            fieldValue.value = clamped;
        }
    } else {
        input.value = fieldValue.value ? String(fieldValue.value) : "";
    }

    if (!isReadOnlyField) {
        if (fieldTypeLower === "checkbox") {
            (input as HTMLInputElement).onchange = () => {
                fieldValue.value = (input as HTMLInputElement).checked;
                const hasValueNow = fieldHasValue(field, fieldValue, ctx.masterItemsData);
                const borderColorNow =
                    field.isRequired && ctx.showRequiredBorders && !hasValueNow ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.borderColor = borderColorNow;
                record.isDirty = true;
                ctx.updateOutput();
            };
        } else {
            input.oninput = () => {
                const t = field.fieldType.toLowerCase();
                if (t === "date") {
                    fieldValue.value = (input as HTMLInputElement).value
                        ? new Date((input as HTMLInputElement).value).toISOString()
                        : "";
                } else if (t === "time") {
                    fieldValue.value = (input as HTMLInputElement).value || "";
                } else if (t === "number" || t === "continuous") {
                    const numValue = (input as HTMLInputElement).value;
                    fieldValue.value = numValue === "" ? null : Number(numValue);
                } else if (isSingleLineTextFieldType(t) || isMultiLineTextFieldType(t)) {
                    const clamped = clampFormTextValue(input.value, t);
                    fieldValue.value = clamped;
                    if (input.value !== clamped) input.value = clamped;
                } else {
                    fieldValue.value = input.value;
                }
                const hasValueNow = fieldHasValue(field, fieldValue, ctx.masterItemsData);
                const outOfRangeNow =
                    (t === "number" || t === "continuous") && isNumberOutOfRange(field, fieldValue);
                const borderColorNow =
                    (field.isRequired && ctx.showRequiredBorders && !hasValueNow) || outOfRangeNow ? "#FF3B30" : "#E5E7EB";
                (input as HTMLElement).style.borderColor = borderColorNow;
                record.isDirty = true;
                ctx.updateOutput();
            };
        }
    }

    fieldDiv.appendChild(label);
    if (fieldTypeLower !== "master" && fieldTypeLower !== "attachment" && fieldTypeLower !== "file") {
        fieldDiv.appendChild(input);
    }

    if (field.unit) {
        const unitSpan = document.createElement("span");
        unitSpan.textContent = ` (${field.unit})`;
        unitSpan.style.cssText = `color: #9CA3AF; font-size: ${ctx.fontSize}px; font-weight: 400; margin-left: 4px; font-family: 'Inter', sans-serif;`;
        label.appendChild(unitSpan);
    }

    if (field.placeholderText) {
        const hintDiv = document.createElement("div");
        hintDiv.textContent = field.placeholderText;
        hintDiv.style.cssText = `margin-top: 6px; color: #9CA3AF; font-size: ${ctx.fontSize}px; font-style: italic; text-align: left; font-family: 'Inter', sans-serif;`;
        fieldDiv.appendChild(hintDiv);
    }

    if ((fieldTypeLower === "number" || fieldTypeLower === "continuous") && (field.minValue || field.maxValue)) {
        const minMaxParts: string[] = [];
        if (field.minValue != null && field.minValue !== "") minMaxParts.push(`Min: ${field.minValue}`);
        if (field.maxValue != null && field.maxValue !== "") minMaxParts.push(`Max: ${field.maxValue}`);
        const minMaxHint = document.createElement("div");
        minMaxHint.textContent = minMaxParts.join(" · ");
        minMaxHint.style.cssText = `margin-top: 6px; color: #6B7280; font-size: ${ctx.fontSize}px; text-align: left; font-family: 'Inter', sans-serif;`;
        fieldDiv.appendChild(minMaxHint);
    }

    if (!document.head.querySelector("style[data-responsive-fields]")) {
        const style = document.createElement("style");
        style.setAttribute("data-responsive-fields", "true");
        style.textContent = `
            @media (max-width: 600px) {
                .section-content-grid { grid-template-columns: 1fr !important; min-width: 0 !important; }
            }
            @media (min-width: 601px) and (max-width: 900px) {
                .section-content-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)) !important; }
            }
        `;
        document.head.appendChild(style);
    }

    return fieldDiv;
}

function createMasterDropdown(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%; z-index: 10001; isolation: isolate;";

    const items: string[] = getMasterStringItems(field, ctx.masterItemsData);

    const isReadOnlyField = ctx.isViewMode;
    const searchInput = document.createElement("input");
    searchInput.type = "text";
    if (fieldValue.value != null) {
        const initialText = String(fieldValue.value).trim();
        if (initialText !== "" && items.indexOf(initialText) === -1) {
            fieldValue.value = null;
            record.isDirty = true;
            ctx.updateOutput();
        }
    }
    searchInput.value =
        fieldValue.value != null && String(fieldValue.value).trim() !== ""
            ? String(fieldValue.value)
            : "";
    searchInput.readOnly = isReadOnlyField;
    searchInput.placeholder = "";

    const hasValue = fieldHasValue(field, fieldValue, ctx.masterItemsData);
    const borderColor = field.isRequired && ctx.showRequiredBorders && !hasValue ? "#FF3B30" : "#E5E7EB";

    searchInput.style.cssText = `
        width: 100%; height: 38px; padding: 0 40px 0 16px;
        border: 1px solid ${borderColor}; border-radius: 8px;
        font-size: ${ctx.fontSize}px; box-sizing: border-box;
        font-family: 'Inter', sans-serif; transition: all 0.2s ease;
        background: ${isReadOnlyField ? "#F5F5F7" : "white"};
        text-align: left; color: #1F2937;
        ${isReadOnlyField ? "cursor: not-allowed; color: #1F2937; opacity: 1; -webkit-text-fill-color: #1F2937;" : ""}
    `;

    const arrowIcon = document.createElement("div");
    arrowIcon.innerHTML = "▼";
    arrowIcon.style.cssText = `
        position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
        pointer-events: none; color: #6B7280; font-size: ${ctx.fontSize}px;
        ${isReadOnlyField ? "opacity: 0.5;" : ""}
    `;

    const dropdownList = document.createElement("div");
    const listMaxHeight = Math.min(260, Math.max(120, Math.min(items.length, 8) * (ctx.fontSize * 1.5 + 20)));
    dropdownList.style.cssText = `
        display: none; box-sizing: border-box; background: white; border: 1px solid #E5E7EB; border-radius: 8px;
        max-height: ${listMaxHeight}px; overflow-y: auto; overflow-x: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    `;
    dropdownList.addEventListener("mousedown", (e) => e.preventDefault());

    let isDropdownOpen = false;
    let filteredItems = [...items];
    let removeGlobalScrollListener: (() => void) | undefined;
    const onReposition = () => {
        if (dropdownList.style.display !== "block") return;
        const r = searchInput.getBoundingClientRect();
        const spaceBelow = window.innerHeight - r.bottom - 8;
        const maxPx = Math.min(listMaxHeight, Math.max(48, spaceBelow));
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
            noResults.style.cssText =
                `padding: 12px; color: #9CA3AF; text-align: center; font-family: 'Inter', sans-serif; font-size: ${ctx.fontSize}px;`;
            dropdownList.appendChild(noResults);
        } else {
            const itemMinHeight = Math.round(ctx.fontSize * 1.5 + 16);
            itemsToShow.forEach((item) => {
                const itemDiv = document.createElement("div");
                itemDiv.textContent = item;
                itemDiv.style.cssText = `
                    padding: 8px 16px; cursor: pointer; transition: background 0.2s ease;
                    min-height: ${itemMinHeight}px; line-height: 1.4; display: flex; align-items: center;
                    font-size: ${ctx.fontSize}px; font-family: 'Inter', sans-serif; box-sizing: border-box;
                `;
                itemDiv.onmouseenter = () => { itemDiv.style.background = "#F5F5F7"; };
                itemDiv.onmouseleave = () => { itemDiv.style.background = "white"; };
                itemDiv.onclick = () => {
                    if (!isReadOnlyField) {
                        searchInput.value = item;
                        fieldValue.value = item;
                        const hasValueNow = fieldHasValue(field, fieldValue, ctx.masterItemsData);
                        const borderColorNow =
                            field.isRequired && ctx.showRequiredBorders && !hasValueNow ? "#FF3B30" : "#E5E7EB";
                        searchInput.style.borderColor = borderColorNow;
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

    if (!isReadOnlyField) {
        searchInput.oninput = () => {
            const searchTerm = searchInput.value.toLowerCase();
            filteredItems = items.filter((item) => item.toLowerCase().includes(searchTerm));
            if (searchTerm.length > 0) {
                showDropdown(filteredItems);
            } else {
                hideDropdown();
            }
            const storedValue =
                fieldValue.value != null && String(fieldValue.value).trim() !== ""
                    ? String(fieldValue.value)
                    : "";
            if (storedValue !== "" && searchInput.value !== storedValue) {
                fieldValue.value = null;
                record.isDirty = true;
                ctx.updateOutput();
            }
            const hasValueNow = fieldHasValue(field, fieldValue, ctx.masterItemsData);
            const borderColorNow =
                field.isRequired && ctx.showRequiredBorders && !hasValueNow ? "#FF3B30" : "#E5E7EB";
            searchInput.style.borderColor = borderColorNow;
        };

        searchInput.onclick = () => {
            if (!isDropdownOpen) showDropdown(items);
        };

        searchInput.onfocus = () => {
            searchInput.style.borderColor = "#004687";
            searchInput.style.boxShadow = `0 0 0 3px rgba(0, 70, 135, 0.1)`;
            searchInput.style.outline = "none";
            if (searchInput.value === "") showDropdown(items);
        };

        searchInput.onblur = () => {
            setTimeout(() => {
                const typedValue = searchInput.value.trim();
                if (items.length > 0) {
                    if (typedValue === "") {
                        if (fieldValue.value != null && String(fieldValue.value).trim() !== "") {
                            fieldValue.value = null;
                            record.isDirty = true;
                            ctx.updateOutput();
                        }
                    } else if (items.indexOf(typedValue) === -1) {
                        searchInput.value = "";
                        if (fieldValue.value != null && String(fieldValue.value).trim() !== "") {
                            fieldValue.value = null;
                            record.isDirty = true;
                            ctx.updateOutput();
                        }
                    } else if (String(fieldValue.value ?? "").trim() !== typedValue) {
                        fieldValue.value = typedValue;
                        record.isDirty = true;
                        ctx.updateOutput();
                    }
                } else {
                    searchInput.value = "";
                    if (fieldValue.value != null && String(fieldValue.value).trim() !== "") {
                        fieldValue.value = null;
                        record.isDirty = true;
                        ctx.updateOutput();
                    }
                }
                const hv = fieldHasValue(field, fieldValue, ctx.masterItemsData);
                const bc = field.isRequired && ctx.showRequiredBorders && !hv ? "#FF3B30" : "#E5E7EB";
                searchInput.style.borderColor = bc;
                searchInput.style.boxShadow = "none";
                hideDropdown();
            }, 200);
        };
    }

    container.appendChild(searchInput);
    container.appendChild(arrowIcon);
    container.appendChild(dropdownList);
    return container;
}

function createAttachmentInput(
    field: Field,
    fieldValue: FieldValue,
    record: FormRecord,
    ctx: RenderContext
): HTMLDivElement {
    const container = document.createElement("div");
    container.style.cssText = "position: relative; width: 100%;";

    const isReadOnly = ctx.isViewMode;

    let existingFileId: string | null = null;
    let existingFileLink: string | null = null;
    let existingFileName = "";
    const hasFileData = fieldValue?._fileData != null;

    if (hasFileData && fieldValue._fileData) {
        existingFileName = fieldValue._fileData.fileName || "Attached File";
        if (fieldValue._fileData.fileId) {
            existingFileId = fieldValue._fileData.fileId;
            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
            if (existingFileName === "Attached File") {
                const nameFromMaster = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
                if (nameFromMaster) {
                    existingFileName = nameFromMaster;
                } else if (existingFileLink) {
                    try {
                        const urlParts = existingFileLink.split("/");
                        existingFileName = urlParts[urlParts.length - 1] || "Attached File";
                    } catch {
                        existingFileName = "Attached File";
                    }
                }
            }
        } else {
            existingFileId = fieldValue._fileData.fileId || null;
        }
    }
    if (!existingFileId && fieldValue?.value) {
        const valueStr = String(fieldValue.value).trim();
        if (valueStr.length > 20 && valueStr.includes("-")) {
            existingFileId = valueStr;
            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
            const nameFromMaster = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
            if (nameFromMaster) {
                existingFileName = nameFromMaster;
            } else if (existingFileLink) {
                try {
                    const urlParts = existingFileLink.split("/");
                    existingFileName = urlParts[urlParts.length - 1] || "Attached File";
                } catch {
                    existingFileName = "Attached File";
                }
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
                            existingFileLink = getFileLinkFromMaster(ctx.masterItemsData, field.fieldLabel, existingFileId);
                            const nameFromMaster = getFileNameFromMaster(ctx.masterItemsData, existingFileId);
                            if (nameFromMaster) existingFileName = nameFromMaster;
                        }
                    }
                }
            } catch {
                // Not JSON, ignore
            }
        }
    }

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.style.cssText = "display: none;";
    fileInput.accept = "*/*";

    const borderColor = field.isRequired && ctx.showRequiredBorders && !existingFileId ? "#FF3B30" : "#E5E7EB";
    const displayArea = document.createElement("div");
    displayArea.style.cssText = `
        width: 100%; height: 38px; padding: 12px 16px;
        border: 1px solid ${borderColor}; border-radius: 8px;
        background: ${isReadOnly ? "#F5F5F7" : "white"};
        box-sizing: border-box; display: flex; align-items: center;
        justify-content: space-between; gap: 12px;
        cursor: ${isReadOnly ? "default" : existingFileId || hasFileData ? "default" : "pointer"};
        transition: all 0.2s ease;
    `;

    const fileInfo = document.createElement("div");
    fileInfo.style.cssText = `flex: 1; display: flex; align-items: center; gap: 8px; overflow: hidden;`;

    const fileIcon = document.createElement("span");
    fileIcon.innerHTML = "📎";
    fileIcon.style.cssText = `font-size: ${ctx.fontSize}px; flex-shrink: 0;`;

    const fileNameText = document.createElement("span");
    fileNameText.style.cssText = `
        font-size: ${ctx.fontSize}px;
        color: ${existingFileId ? "#1F2937" : "#9CA3AF"};
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        font-family: 'Inter', sans-serif;
    `;
    fileNameText.textContent =
        existingFileId || hasFileData
            ? existingFileName
            : isReadOnly
            ? "No file attached"
            : "Click to attach file";

    fileInfo.appendChild(fileIcon);
    fileInfo.appendChild(fileNameText);
    displayArea.appendChild(fileInfo);

    const buttonContainer = document.createElement("div");
    buttonContainer.style.cssText = `display: flex; align-items: center; gap: 8px; flex-shrink: 0;`;

    let viewButton: HTMLButtonElement | null = null;
    const isPreAddedMasterDoc = (existingFileId || hasFileData) && !fieldValue?._fileData?.base64;
    const showViewForPreAdded = ctx.isOnline && isPreAddedMasterDoc;
    const showViewForNewlyAdded = (existingFileId || hasFileData) && fieldValue?._fileData?.base64;
    if (showViewForPreAdded || showViewForNewlyAdded) {
        viewButton = document.createElement("button");
        viewButton.textContent = "View";
        viewButton.style.cssText = `
            padding: 5px 10px; border: 1px solid #004687; background: white; color: #004687;
            border-radius: 6px; cursor: pointer; font-size: ${ctx.fontSize}px; font-weight: 500;
            font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;
        `;
        viewButton.onmouseenter = () => { if (viewButton) viewButton.style.background = "#F0F7FF"; };
        viewButton.onmouseleave = () => { if (viewButton) viewButton.style.background = "white"; };
        viewButton.onclick = (e) => {
            e.stopPropagation();
            if (existingFileLink) {
                window.open(existingFileLink, "_blank");
            } else if (fieldValue._fileData?.base64) {
                try {
                    const base64 = fieldValue._fileData.base64;
                    const mimeType = fieldValue._fileData.fileType || "application/octet-stream";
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
            } else if (existingFileId) {
                showInfoModal("File link not available. File ID: " + existingFileId!.substring(0, 8) + "...", ctx.fontSize);
            }
        };
        buttonContainer.appendChild(viewButton);
    }

    let removeButton: HTMLButtonElement | null = null;
    if ((existingFileId || hasFileData) && !isReadOnly) {
        removeButton = document.createElement("button");
        removeButton.innerHTML = BIN_ICON_SVG;
        removeButton.title = "Remove attached document";
        removeButton.style.cssText = `
            width: 28px; height: 28px; border: 1px solid #FF3B30; background: white;
            color: #FF3B30; border-radius: 8px; cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            flex-shrink: 0; transition: all 0.2s ease; font-family: 'Inter', sans-serif;
        `;
        removeButton.onmouseenter = () => { if (removeButton) removeButton.style.background = "#FFF5F5"; };
        removeButton.onmouseleave = () => { if (removeButton) removeButton.style.background = "white"; };
        removeButton.onclick = (e) => {
            e.stopPropagation();
            fileInput.value = "";
            fileNameText.textContent = "Click to attach file";
            fileNameText.style.color = "#9CA3AF";
            if (viewButton) { viewButton.remove(); viewButton = null; }
            if (removeButton) { removeButton.remove(); removeButton = null; }
            fieldValue.value = null;
            fieldValue._fileData = undefined;
            if (field.isRequired && ctx.showRequiredBorders) {
                displayArea.style.borderColor = "#FF3B30";
            }
            record.isDirty = true;
            ctx.updateOutput();
        };
        buttonContainer.appendChild(removeButton);
    }

    if (buttonContainer.children.length > 0) {
        displayArea.appendChild(buttonContainer);
    }

    if (!isReadOnly) {
        fileInput.onchange = (e) => {
            const target = e.target as HTMLInputElement;
            const file = target.files?.[0];
            if (file) {
                if (isAttachmentFileTooLarge(file)) {
                    showInfoModal(getAttachmentFileTooLargeMessage(), ctx.fontSize);
                    target.value = "";
                    fileNameText.textContent =
                        existingFileId || hasFileData
                            ? existingFileName
                            : isReadOnly
                            ? "No file attached"
                            : "Click to attach file";
                    fileNameText.style.color = existingFileId || hasFileData ? "#1F2937" : "#9CA3AF";
                    return;
                }
                fileNameText.textContent = "Processing...";
                fileNameText.style.color = "#9CA3AF";

                const reader = new FileReader();
                reader.onload = () => {
                    const base64String = reader.result as string;
                    const base64 = base64String.includes(",") ? base64String.split(",")[1] : base64String;
                    const newFileId = generateGuid();
                    const fileData = {
                        fileId: newFileId,
                        fileName: file.name,
                        fileSize: file.size,
                        fileType: file.type,
                        base64: base64,
                    };

                    fieldValue._fileData = fileData;
                    fileNameText.textContent = file.name;
                    fileNameText.style.color = "#1F2937";

                    if (field.isRequired && ctx.showRequiredBorders) {
                        displayArea.style.borderColor = "#E5E7EB";
                    }
                    fieldValue.value = newFileId;

                    if (viewButton) { viewButton.remove(); viewButton = null; }
                    if (removeButton) { removeButton.remove(); removeButton = null; }

                    viewButton = document.createElement("button");
                    viewButton.textContent = "View";
                    viewButton.style.cssText = `
                        padding: 5px 10px; border: 1px solid #004687; background: white; color: #004687;
                        border-radius: 6px; cursor: pointer; font-size: ${ctx.fontSize}px; font-weight: 500;
                        font-family: 'Inter', sans-serif; transition: all 0.2s ease; white-space: nowrap;
                    `;
                    viewButton.onmouseenter = () => { if (viewButton) viewButton.style.background = "#F0F7FF"; };
                    viewButton.onmouseleave = () => { if (viewButton) viewButton.style.background = "white"; };
                    viewButton.onclick = (ev) => {
                        ev.stopPropagation();
                        if (fileData.base64) {
                            try {
                                const mimeType = fileData.fileType || "application/octet-stream";
                                const byteCharacters = atob(fileData.base64);
                                const byteNumbers = new Array(byteCharacters.length);
                                for (let i = 0; i < byteCharacters.length; i++) {
                                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                                }
                                const byteArray = new Uint8Array(byteNumbers);
                                const blob = new Blob([byteArray], { type: mimeType });
                                const blobUrl = URL.createObjectURL(blob);
                                window.open(blobUrl, "_blank");
                                setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
                            } catch (error) {
                                console.error("Error opening file from base64:", error);
                            }
                        }
                    };

                    removeButton = document.createElement("button");
                    removeButton.innerHTML = BIN_ICON_SVG;
                    removeButton.title = "Remove attached document";
                    removeButton.style.cssText = `
                        width: 28px; height: 28px; border: 1px solid #FF3B30; background: white;
                        color: #FF3B30; border-radius: 8px; cursor: pointer;
                        display: flex; align-items: center; justify-content: center;
                        flex-shrink: 0; transition: all 0.2s ease;
                    `;
                    removeButton.onmouseenter = () => { if (removeButton) removeButton.style.background = "#FFF5F5"; };
                    removeButton.onmouseleave = () => { if (removeButton) removeButton.style.background = "white"; };
                    removeButton.onclick = (ev) => {
                        ev.stopPropagation();
                        fileInput.value = "";
                        fileNameText.textContent = "Click to attach file";
                        fileNameText.style.color = "#9CA3AF";
                        if (viewButton) { viewButton.remove(); viewButton = null; }
                        if (removeButton) { removeButton.remove(); removeButton = null; }
                        fieldValue.value = null;
                        fieldValue._fileData = undefined;
                        if (field.isRequired && ctx.showRequiredBorders) {
                            displayArea.style.borderColor = "#FF3B30";
                        }
                        record.isDirty = true;
                        ctx.updateOutput();
                    };

                    buttonContainer.innerHTML = "";
                    buttonContainer.appendChild(viewButton);
                    buttonContainer.appendChild(removeButton);
                    displayArea.appendChild(buttonContainer);

                    record.isDirty = true;
                    ctx.updateOutput();
                };
                reader.onerror = () => {
                    fileNameText.textContent = "Error reading file";
                    fileNameText.style.color = "#FF3B30";
                };
                reader.readAsDataURL(file);
            }
        };

        displayArea.onclick = () => { if (!isReadOnly) fileInput.click(); };
        displayArea.onmouseenter = () => {
            if (!isReadOnly) {
                displayArea.style.borderColor = "#004687";
                displayArea.style.boxShadow = `0 0 0 3px rgba(0, 70, 135, 0.1)`;
            }
        };
        displayArea.onmouseleave = () => {
            if (!isReadOnly) {
                const bc = field.isRequired && ctx.showRequiredBorders && !existingFileId ? "#FF3B30" : "#E5E7EB";
                displayArea.style.borderColor = bc;
                displayArea.style.boxShadow = "none";
            }
        };
    }

    container.appendChild(fileInput);
    container.appendChild(displayArea);
    return container;
}

/**
 * Wires up a resize observer and window resize listener on the container.
 * Returns a cleanup function that removes the listeners.
 */
export function setupResizeHandlers(
    container: HTMLElement,
    onResize: () => void
): { observer: ResizeObserver; handler: () => void } {
    const observer = new ResizeObserver(() => {
        applyNarrowMode(container);
        enableSectionHorizontalScroll();
        onResize();
    });
    observer.observe(container);

    const handler = () => enableSectionHorizontalScroll();
    window.addEventListener("resize", handler);

    return { observer, handler };
}

/**
 * Renders the record form sections. Requires the form sections to be passed explicitly
 * because renderer.ts has no direct reference to the class instance.
 */
export function renderRecordSections(
    container: HTMLDivElement,
    sections: Section[],
    record: FormRecord,
    ctx: RenderContext
): void {
    renderSections(container, sections, record, 0, ctx);
}
