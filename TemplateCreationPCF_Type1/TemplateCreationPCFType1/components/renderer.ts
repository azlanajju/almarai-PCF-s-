import { FieldMap, FIELD_TYPES, HeaderFooterField, HeaderFooterFields, RenderContext, Section, Template } from "./types";
import { applyMultiLineTextMaxLength, applySingleLineTextMaxLength, DANGER_COLOR, PRIMARY_COLOR } from "./utils";

// ─── Top-level render ─────────────────────────────────────────────────────────

export function render(container: HTMLElement, ctx: RenderContext): void {
    container.innerHTML = "";
    ensureFontInheritStyle(container);

    const tabsContainer = document.createElement("div");
    tabsContainer.style.cssText = `
        background: white; border-bottom: 1px solid #E5E7EB; display: flex;
        padding: 16px 24px; flex-shrink: 0; align-items: center;
    `;

    const segmentedControl = document.createElement("div");
    segmentedControl.style.cssText = `
        background: #F5F5F7; border-radius: 6px; display: inline-flex; padding: 4px; position: relative;
    `;

    const tabs = [
        { id: "template", label: "Template Details" },
        { id: "sectionsAndFields", label: "Section and Fields" },
        { id: "headerAndFooter", label: "Header and Footer" },
    ] as const;

    tabs.forEach((tab) => {
        const tabButton = document.createElement("button");
        tabButton.textContent = tab.label;
        const isActive = ctx.activeTab === tab.id;
        tabButton.style.cssText = `
            padding: 8px 20px; border: none; background: ${isActive ? PRIMARY_COLOR : "transparent"};
            color: ${isActive ? "white" : "#605e5c"}; font-size: 14px;
            font-weight: ${isActive ? "600" : "400"}; font-family: 'Inter', sans-serif;
            cursor: pointer; border-radius: 6px; transition: all 0.2s ease; white-space: nowrap; outline: none;
        `;
        tabButton.onclick = () => { ctx.setActiveTab(tab.id); ctx.render(); };
        tabButton.onmouseenter = () => { if (!isActive) tabButton.style.opacity = "0.7"; };
        tabButton.onmouseleave = () => { if (!isActive) tabButton.style.opacity = "1"; };
        segmentedControl.appendChild(tabButton);
    });

    tabsContainer.appendChild(segmentedControl);
    container.appendChild(tabsContainer);

    const content = document.createElement("div");
    content.setAttribute("data-scrollable-content", "1");
    content.style.cssText = `
        flex: 1 1 0%; min-height: 0; height: 0; overflow-y: auto; overflow-x: hidden;
        padding: 24px; background: #fff; box-sizing: border-box;
    `;

    switch (ctx.activeTab) {
        case "template":        renderTemplateForm(content, ctx); break;
        case "sectionsAndFields": renderSectionsAndFields(content, ctx); break;
        case "headerAndFooter": renderHeaderAndFooter(content, ctx); break;
    }

    container.appendChild(content);
}

function ensureFontInheritStyle(container: HTMLElement): void {
    if (container.querySelector("style[data-pcf-font-inherit]")) return;
    const style = document.createElement("style");
    style.setAttribute("data-pcf-font-inherit", "1");
    style.textContent = `.template-creation-root, .template-creation-root * { font-size: var(--pcf-font-size) !important; }`;
    container.appendChild(style);
}

// ─── Template Details tab ─────────────────────────────────────────────────────

function renderTemplateForm(container: HTMLDivElement, ctx: RenderContext): void {
    container.innerHTML = "";
    const form = document.createElement("div");
    form.style.cssText = `
        max-width: 800px; background: #f5f5f7; border-radius: 12px; padding: 32px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 0.5px solid #E5E7EB;
    `;

    if (!ctx.template.lstemplateid) ctx.updateTemplate("lstemplateid", ctx.generateGuid());

    const fields: Array<{ key: keyof Template; label: string; type: string; required: boolean }> = [
        { key: "lstemplatename", label: "Logsheet Name", type: "text", required: true },
        { key: "instructions", label: "Logsheet Description", type: "textarea", required: false },
    ];

    fields.forEach((field) => {
        const fieldDiv = document.createElement("div");
        fieldDiv.style.cssText = "margin-bottom: 24px;";
        const label = document.createElement("label");
        label.textContent = field.label + (field.required ? " *" : "");
        label.style.cssText = `
            display: block; margin-bottom: 8px; font-weight: 500; color: #6B7280;
            font-size: 14px; font-family: 'Inter', sans-serif; text-align: left;
        `;
        fieldDiv.appendChild(label);

        let input: HTMLInputElement | HTMLTextAreaElement;
        if (field.type === "textarea") {
            input = document.createElement("textarea");
            (input as HTMLTextAreaElement).rows = 4;
            applyMultiLineTextMaxLength(input as HTMLTextAreaElement);
            input.style.cssText = `
                width: 100%; padding: 5px 12px; border: 1px solid #E5E7EB; border-radius: 8px;
                font-size: 14px; font-family: 'Inter', sans-serif; background: white; color: #1F2937;
                resize: vertical; box-sizing: border-box;
            `;
        } else {
            input = document.createElement("input");
            (input as HTMLInputElement).type = field.type;
            if (field.type === "text") applySingleLineTextMaxLength(input as HTMLInputElement);
            input.style.cssText = `
                width: 100%; height: 38px; padding: 5px 12px; border: 1px solid #E5E7EB; border-radius: 8px;
                font-size: 14px; font-family: 'Inter', sans-serif; background: white; color: #1F2937; box-sizing: border-box;
            `;
        }
        const val = ctx.template[field.key];
        input.value = val !== undefined && val !== null ? String(val) : "";
        input.oninput = () => {
            ctx.updateTemplate(field.key, input.value);
            ctx.updateOutput();
        };
        fieldDiv.appendChild(input);
        form.appendChild(fieldDiv);
    });

    container.appendChild(form);
}

// ─── Sections & Fields tab ────────────────────────────────────────────────────

function renderSectionsAndFields(container: HTMLDivElement, ctx: RenderContext): void {
    container.innerHTML = "";
    const sectionsContainer = document.createElement("div");
    sectionsContainer.style.cssText = "margin-top: 0;";

    const sectionsHeader = document.createElement("div");
    sectionsHeader.style.cssText = `
        display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;
    `;

    const sectionsTitle = document.createElement("h2");
    sectionsTitle.textContent = "Form Structure";
    sectionsTitle.style.cssText = `
        margin: 0; font-size: 20px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif;
    `;
    sectionsHeader.appendChild(sectionsTitle);

    const addTopSectionBtn = document.createElement("button");
    addTopSectionBtn.textContent = "+ Add Section";
    addTopSectionBtn.style.cssText = `
        padding: 10px 20px; background: ${PRIMARY_COLOR}; color: white; border: none; border-radius: 12px;
        font-size: 14px; font-weight: 500; font-family: 'Inter', sans-serif; cursor: pointer; transition: all 0.2s ease;
    `;
    addTopSectionBtn.onmouseenter = () => { addTopSectionBtn.style.opacity = "0.9"; addTopSectionBtn.style.transform = "translateY(-1px)"; };
    addTopSectionBtn.onmouseleave = () => { addTopSectionBtn.style.opacity = "1"; addTopSectionBtn.style.transform = "translateY(0)"; };
    addTopSectionBtn.onclick = () => { ctx.setEditingSectionId(null); showSectionModal(ctx, null); };
    sectionsHeader.appendChild(addTopSectionBtn);
    sectionsContainer.appendChild(sectionsHeader);

    if (ctx.expandedSections.size === 0 && ctx.sections.length > 0) {
        ctx.sections.forEach((s) => ctx.toggleExpandedSection(s.sectionid));
    }

    const sectionsList = document.createElement("div");
    sectionsList.style.cssText = "display: flex; flex-direction: column; gap: 12px;";

    const topLevelSections = ctx.sections
        .filter((s) => !s.parentsectionid)
        .sort((a, b) => a.sortorder - b.sortorder);

    if (topLevelSections.length === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.textContent = "No sections yet. Click 'Add Section' to create your first section.";
        emptyMsg.style.cssText = `
            text-align: left; padding: 40px; color: #9CA3AF; font-size: 14px; font-family: 'Inter', sans-serif;
            background: white; border-radius: 8px; border: 2px dashed #E5E7EB;
        `;
        sectionsList.appendChild(emptyMsg);
    } else {
        topLevelSections.forEach((section) => {
            sectionsList.appendChild(renderSectionTree(section, 0, ctx));
        });
    }

    sectionsContainer.appendChild(sectionsList);
    container.appendChild(sectionsContainer);
}

function renderSectionTree(section: Section, level: number, ctx: RenderContext): HTMLDivElement {
    const sectionDiv = document.createElement("div");
    const indent = level * 32;
    sectionDiv.style.cssText = `
        margin-left: ${indent}px; background: white; border-radius: 12px; border: 0.5px solid #E5E7EB;
        overflow: hidden; transition: all 0.2s ease; box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    `;
    sectionDiv.onmouseenter = () => { sectionDiv.style.boxShadow = `0 2px 8px ${PRIMARY_COLOR}20`; };
    sectionDiv.onmouseleave = () => { sectionDiv.style.borderColor = "#E5E7EB"; sectionDiv.style.boxShadow = "0 2px 8px rgba(0,0,0,0.06)"; };

    const sectionHeader = document.createElement("div");
    sectionHeader.style.cssText = `
        padding: 16px 20px; background: #F5F5F7; display: flex; justify-content: space-between;
        align-items: center; cursor: pointer; border-radius: 12px 12px 0 0;
    `;

    const headerLeft = document.createElement("div");
    headerLeft.style.cssText = "display: flex; align-items: center; gap: 12px; flex: 1;";

    const expandIcon = document.createElement("span");
    expandIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M5 7.5L10 12.5L15 7.5" stroke="#6B7280" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    expandIcon.style.cssText = `
        display: flex; align-items: center; justify-content: center; transition: transform 0.3s ease;
        flex-shrink: 0; width: 20px; height: 20px;
    `;

    const titleEl = document.createElement("div");
    titleEl.style.cssText = "flex: 1;";
    const nameEl = document.createElement("div");
    nameEl.textContent = section.sectionname;
    nameEl.style.cssText = `font-weight: 600; font-size: 16px; color: #1F2937; margin-bottom: 2px; text-align: left; font-family: 'Inter', sans-serif;`;
    const detailsEl = document.createElement("div");
    const fieldCount = ctx.fieldmaps.filter((fm) => fm.sectionid === section.sectionid).length;
    const childCount = ctx.sections.filter((s) => s.parentsectionid === section.sectionid).length;
    detailsEl.textContent = `${fieldCount} field${fieldCount !== 1 ? "s" : ""} · ${childCount} sub-section${childCount !== 1 ? "s" : ""}`;
    detailsEl.style.cssText = `font-size: 12px; color: #9CA3AF; text-align: left; font-family: 'Inter', sans-serif;`;
    titleEl.appendChild(nameEl);
    titleEl.appendChild(detailsEl);
    headerLeft.appendChild(expandIcon);
    headerLeft.appendChild(titleEl);
    sectionHeader.appendChild(headerLeft);

    // Action buttons
    const actions = document.createElement("div");
    actions.style.cssText = "display: flex; gap: 8px; align-items: center;";

    const addFieldBtn = makePrimaryBtn("+ Add Field", ctx);
    addFieldBtn.onclick = (e) => {
        e.stopPropagation();
        ctx.setEditingFieldMapId(null);
        showFieldmapModal(ctx, section.sectionid);
    };
    actions.appendChild(addFieldBtn);

    const addSubBtn = makePrimaryBtn("+ Sub-section", ctx);
    addSubBtn.onclick = (e) => {
        e.stopPropagation();
        ctx.setEditingSectionId(null);
        showSectionModal(ctx, section.sectionid);
    };
    actions.appendChild(addSubBtn);

    const editBtn = makeIconEditBtn(ctx);
    editBtn.title = "Edit Section";
    editBtn.onclick = (e) => {
        e.stopPropagation();
        ctx.setEditingSectionId(section.sectionid);
        showSectionModal(ctx, section.parentsectionid);
    };
    actions.appendChild(editBtn);

    const deleteBtn = makeIconDeleteBtn();
    deleteBtn.title = "Delete Section";
    deleteBtn.onclick = async (e) => {
        e.stopPropagation();
        if (await showConfirm(`Delete section "${section.sectionname}" and all its sub-sections and fields?`)) {
            const idsToDelete = getSectionAndChildrenIds(section.sectionid, ctx.sections);
            ctx.setSections(ctx.sections.filter((s) => !idsToDelete.includes(s.sectionid)));
            ctx.setFieldmaps(ctx.fieldmaps.filter((fm) => !idsToDelete.includes(fm.sectionid)));
            ctx.render();
            ctx.updateOutput();
        }
    };
    actions.appendChild(deleteBtn);
    sectionHeader.appendChild(actions);
    sectionDiv.appendChild(sectionHeader);

    // Content
    const sectionContent = document.createElement("div");
    sectionContent.id = `content-${section.sectionid}`;
    const isExpanded = ctx.expandedSections.has(section.sectionid);
    sectionContent.style.cssText = `padding: 20px; display: ${isExpanded ? "block" : "none"};`;

    const sectionFields = ctx.fieldmaps
        .filter((fm) => fm.sectionid === section.sectionid)
        .sort((a, b) => a.sortorder - b.sortorder);

    if (sectionFields.length > 0) {
        const fieldsContainer = document.createElement("div");
        fieldsContainer.style.cssText = "margin-bottom: 16px;";
        sectionFields.forEach((fm, index) => {
            fieldsContainer.appendChild(renderFieldItem(fm, index, sectionFields.length, section.sectionid, ctx));
        });
        sectionContent.appendChild(fieldsContainer);
    }

    const childSections = ctx.sections
        .filter((s) => s.parentsectionid === section.sectionid)
        .sort((a, b) => a.sortorder - b.sortorder);

    if (childSections.length > 0) {
        const childrenContainer = document.createElement("div");
        childrenContainer.style.cssText = "display: flex; flex-direction: column; gap: 12px;";
        childSections.forEach((child) => {
            childrenContainer.appendChild(renderSectionTree(child, level + 1, ctx));
        });
        sectionContent.appendChild(childrenContainer);
    }

    sectionHeader.onclick = () => {
        ctx.toggleExpandedSection(section.sectionid);
        const expanded = ctx.expandedSections.has(section.sectionid);
        sectionContent.style.display = expanded ? "block" : "none";
        expandIcon.style.transform = expanded ? "rotate(0deg)" : "rotate(-90deg)";
    };
    expandIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";

    sectionDiv.appendChild(sectionContent);
    return sectionDiv;
}

function renderFieldItem(fieldmap: FieldMap, index: number, totalCount: number, sectionId: string, ctx: RenderContext): HTMLDivElement {
    const fieldDiv = document.createElement("div");
    fieldDiv.style.cssText = `
        padding: 12px; margin-bottom: 8px; background: white; border: 1px solid #E5E7EB;
        border-radius: 8px; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;
    `;
    fieldDiv.onmouseenter = () => { fieldDiv.style.background = "#F5F5F7"; };
    fieldDiv.onmouseleave = () => { fieldDiv.style.background = "white"; fieldDiv.style.borderColor = "#E5E7EB"; };

    const fieldInfo = document.createElement("div");
    fieldInfo.style.cssText = "flex: 1;";
    const nameEl = document.createElement("div");
    nameEl.textContent = fieldmap.fieldlabel;
    nameEl.style.cssText = `font-weight: 500; font-size: 14px; color: #1F2937; font-family: 'Inter', sans-serif; margin-bottom: 4px; text-align: left;`;
    const detailsEl = document.createElement("div");
    detailsEl.textContent = `Type: ${fieldmap.fieldtype}${fieldmap.isrequired ? " | Required" : ""} | Sort: ${fieldmap.sortorder}`;
    detailsEl.style.cssText = `font-size: 12px; color: #9CA3AF; font-family: 'Inter', sans-serif; text-align: left;`;
    fieldInfo.appendChild(nameEl);
    fieldInfo.appendChild(detailsEl);
    fieldDiv.appendChild(fieldInfo);

    const actions = document.createElement("div");
    actions.style.cssText = "display: flex; gap: 6px;";

    const moveUpBtn = makeArrowBtn("↑", index === 0);
    moveUpBtn.onclick = (e) => {
        e.stopPropagation();
        if (index > 0) {
            const sorted = ctx.fieldmaps.filter((fm) => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
            const temp = sorted[index].sortorder;
            sorted[index].sortorder = sorted[index - 1].sortorder;
            sorted[index - 1].sortorder = temp;
            ctx.render(); ctx.updateOutput();
        }
    };
    actions.appendChild(moveUpBtn);

    const moveDownBtn = makeArrowBtn("↓", index === totalCount - 1);
    moveDownBtn.onclick = (e) => {
        e.stopPropagation();
        if (index < totalCount - 1) {
            const sorted = ctx.fieldmaps.filter((fm) => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
            const temp = sorted[index].sortorder;
            sorted[index].sortorder = sorted[index + 1].sortorder;
            sorted[index + 1].sortorder = temp;
            ctx.render(); ctx.updateOutput();
        }
    };
    actions.appendChild(moveDownBtn);

    const editBtn = makeIconEditBtn(ctx);
    editBtn.title = "Edit Field";
    editBtn.onclick = (e) => {
        e.stopPropagation();
        ctx.setEditingFieldMapId(fieldmap.fieldid);
        showFieldmapModal(ctx, sectionId);
    };
    actions.appendChild(editBtn);

    const deleteBtn = makeIconDeleteBtn();
    deleteBtn.title = "Delete Field";
    deleteBtn.onclick = async (e) => {
        e.stopPropagation();
        if (await showConfirm(`Delete field "${fieldmap.fieldlabel}"?`)) {
            ctx.setFieldmaps(ctx.fieldmaps.filter((fm) => fm.fieldid !== fieldmap.fieldid));
            ctx.render(); ctx.updateOutput();
        }
    };
    actions.appendChild(deleteBtn);

    fieldDiv.appendChild(actions);
    return fieldDiv;
}

// ─── Section modal ────────────────────────────────────────────────────────────

function showSectionModal(ctx: RenderContext, preSelectedParentId: string | null = null): void {
    const isEditing = !!ctx.editingSectionId;
    const existingSection = isEditing
        ? ctx.sections.find((s) => s.sectionid === ctx.editingSectionId)
        : null;

    const section: Record<string, string | number | null> = existingSection
        ? { ...existingSection }
        : {
            sectionid: ctx.generateGuid(),
            sectionname: "",
            templateid: ctx.template.lstemplateid || ctx.generateGuid(),
            parentsectionid: preSelectedParentId,
            sortorder: ctx.sections.length > 0 ? Math.max(...ctx.sections.map((s) => s.sortorder)) + 1 : 1,
        };

    const modal = createModalOverlay();
    const modalContent = createModalContent();

    const title = document.createElement("h2");
    title.textContent = isEditing ? "Edit Section" : "Add Section";
    title.style.cssText = `margin: 0 0 24px 0; font-size: 20px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif;`;
    modalContent.appendChild(title);

    // Section Name
    modalContent.appendChild(createFormGroup("Section Name *", () => {
        const input = createTextInput(String(section.sectionname || ""));
        input.oninput = () => { section.sectionname = input.value || null; };
        return input;
    }));

    // Parent section selector
    const excludedIds = new Set<string>();
    if (ctx.editingSectionId) {
        getSectionAndChildrenIds(ctx.editingSectionId, ctx.sections).forEach((id) => excludedIds.add(id));
    }

    const parentSelect = document.createElement("select");
    parentSelect.style.cssText = inputStyle();
    const noneOpt = document.createElement("option");
    noneOpt.value = ""; noneOpt.textContent = "None (Top-level section)";
    noneOpt.selected = !section.parentsectionid;
    parentSelect.appendChild(noneOpt);

    ctx.sections
        .filter((s) => !excludedIds.has(s.sectionid))
        .sort((a, b) => a.sortorder - b.sortorder)
        .forEach((s) => {
            const opt = document.createElement("option");
            opt.value = s.sectionid;
            opt.textContent = getSectionPath(s.sectionid, ctx.sections);
            if (section.parentsectionid === s.sectionid) opt.selected = true;
            parentSelect.appendChild(opt);
        });

    parentSelect.onchange = () => { section.parentsectionid = parentSelect.value || null; };
    modalContent.appendChild(createFormGroup("Parent Section (optional)", () => parentSelect));

    // Buttons
    const buttons = createButtonRow();
    const cancelBtn = makeCancelBtn();
    cancelBtn.onclick = () => document.body.removeChild(modal);
    const saveBtn = makeSaveBtn();
    saveBtn.onclick = async () => {
        if (!section.sectionname) { await showAlert("Please fill in required fields"); return; }
        if (!section.sectionid) section.sectionid = ctx.generateGuid();
        if (!section.templateid) section.templateid = ctx.template.lstemplateid || ctx.generateGuid();
        if (isEditing) {
            const idx = ctx.sections.findIndex((s) => s.sectionid === ctx.editingSectionId);
            const updated = [...ctx.sections];
            updated[idx] = section as unknown as Section;
            ctx.setSections(updated);
        } else {
            ctx.setSections([...ctx.sections, section as unknown as Section]);
        }
        document.body.removeChild(modal);
        ctx.setEditingSectionId(null);
        ctx.render(); ctx.updateOutput();
    };
    buttons.appendChild(cancelBtn); buttons.appendChild(saveBtn);
    modalContent.appendChild(buttons);
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) document.body.removeChild(modal); };
}

// ─── Fieldmap modal ───────────────────────────────────────────────────────────

function showFieldmapModal(ctx: RenderContext, preSelectedSectionId?: string): void {
    const existing = ctx.editingFieldMapId
        ? ctx.getFieldmaps().find((fm) => fm.fieldid === ctx.editingFieldMapId)
        : null;

    /** Snapshot for new-field modal: only restored on Cancel if the user never successfully saved (Save or Save & Add Another). */
    const isNewFieldModal = !ctx.editingFieldMapId;
    const fieldmapsSnapshotAtOpen: FieldMap[] | null = isNewFieldModal
        ? ctx.getFieldmaps().map((fm) => ({ ...fm }))
        : null;
    let committedFieldSaveThisSession = false;

    const defaultSectionId = preSelectedSectionId || (ctx.sections.length > 0 ? ctx.sections[0].sectionid : "");
    let initialSortOrder = 1;
    if (!existing && defaultSectionId) {
        const existing2 = ctx.getFieldmaps().filter((fm) => fm.sectionid === defaultSectionId);
        initialSortOrder = existing2.length > 0 ? Math.max(...existing2.map((fm) => fm.sortorder)) + 1 : 1;
    }

    const fieldmap: Record<string, string | number | boolean | null> = existing
        ? { ...existing }
        : {
            fieldid: ctx.generateGuid(),
            sectionid: defaultSectionId,
            fieldlabel: "",
            fieldtype: "text",
            options: null, hinttexts: null, unit: null, minvalue: null, maxvalue: null,
            isrequired: false,
            sortorder: initialSortOrder,
        };
    if (String(fieldmap.fieldtype) === "choice") {
        fieldmap.fieldtype = "dropdown";
    }

    const modal = createModalOverlay();
    const modalContent = createModalContent();

    const revertNewFieldSessionIfNeeded = (): void => {
        if (fieldmapsSnapshotAtOpen && !committedFieldSaveThisSession) {
            ctx.setFieldmaps(fieldmapsSnapshotAtOpen.map((fm) => ({ ...fm })));
            ctx.updateOutput();
        }
    };

    const dismissFieldmapModal = (revertNewFieldSession: boolean): void => {
        if (revertNewFieldSession) revertNewFieldSessionIfNeeded();
        document.body.removeChild(modal);
        ctx.setEditingFieldMapId(null);
        ctx.render();
    };

    const title = document.createElement("h2");
    title.textContent = ctx.editingFieldMapId ? "Edit Field" : "Add Field";
    title.style.cssText = `margin: 0 0 24px 0; font-size: 20px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif;`;
    modalContent.appendChild(title);

    // Section select
    const sectionSelect = document.createElement("select");
    sectionSelect.id = "fieldmap-section-select";
    sectionSelect.style.cssText = inputStyle();

    const sortedSections = [...ctx.sections].sort((a, b) => {
        if (a.parentsectionid !== b.parentsectionid) {
            if (!a.parentsectionid) return -1;
            if (!b.parentsectionid) return 1;
        }
        return a.sortorder - b.sortorder;
    });
    sortedSections.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.sectionid;
        const parent = s.parentsectionid ? ctx.sections.find((p) => p.sectionid === s.parentsectionid) : null;
        opt.textContent = parent ? `${parent.sectionname} > ${s.sectionname}` : s.sectionname;
        if (String(fieldmap.sectionid) === s.sectionid) opt.selected = true;
        sectionSelect.appendChild(opt);
    });
    sectionSelect.onchange = () => {
        fieldmap.sectionid = sectionSelect.value;
        if (!ctx.editingFieldMapId) {
            const maps = ctx.getFieldmaps().filter((fm) => fm.sectionid === sectionSelect.value);
            fieldmap.sortorder = maps.length > 0 ? Math.max(...maps.map((fm) => fm.sortorder)) + 1 : 1;
        }
    };
    const sectionGroup = createFormGroup("Section *", () => sectionSelect);

    const getUniqueFields = (): FieldMap[] => {
        const unique = new Map<string, FieldMap>();
        ctx.getFieldmaps().forEach((fm) => {
            const key = [
                fm.fieldlabel,
                fm.fieldtype,
                fm.options || "",
                fm.hinttexts || "",
                fm.unit || "",
                fm.minvalue || "",
                fm.maxvalue || "",
                fm.isrequired ? "1" : "0",
            ].join("|");
            if (!unique.has(key)) unique.set(key, { ...fm });
        });
        return Array.from(unique.values());
    };

    const existingFields = getUniqueFields();
    const canUseExisting = !ctx.editingFieldMapId && existingFields.length > 0;
    let isUsingExistingMode = false;
    let selectedExistingField = "";

    let fieldSelectContainer: HTMLDivElement | null = null;
    let fieldSelect: HTMLSelectElement | null = null;
    let createNewTab: HTMLButtonElement | null = null;
    let useExistingTab: HTMLButtonElement | null = null;

    // Field label
    const fieldLabelInput = createTextInput(String(fieldmap.fieldlabel || ""));
    fieldLabelInput.id = "fieldmap-fieldlabel";
    fieldLabelInput.oninput = () => { fieldmap.fieldlabel = fieldLabelInput.value; };
    const fieldLabelGroup = createFormGroup("Field Label *", () => fieldLabelInput);
    modalContent.appendChild(fieldLabelGroup);

    // Field type
    const fieldTypeSelect = document.createElement("select");
    fieldTypeSelect.id = "fieldmap-fieldtype";
    fieldTypeSelect.style.cssText = inputStyle();
    [...FIELD_TYPES].sort((a, b) => a.localeCompare(b)).forEach((type) => {
        const opt = document.createElement("option");
        opt.value = type; opt.textContent = type;
        if (String(fieldmap.fieldtype || "text") === type) opt.selected = true;
        fieldTypeSelect.appendChild(opt);
    });
    fieldTypeSelect.onchange = () => {
        fieldmap.fieldtype = fieldTypeSelect.value;
        updateFieldTypeDependentFields(modalContent, fieldmap, fieldTypeSelect.value, ctx);
    };
    const fieldTypeGroup = createFormGroup("Field Type *", () => fieldTypeSelect);
    modalContent.appendChild(fieldTypeGroup);

    // Additional fields
    const additionalFieldsContainer = document.createElement("div");
    additionalFieldsContainer.id = "additional-fields-container";
    modalContent.appendChild(additionalFieldsContainer);
    updateFieldTypeDependentFields(modalContent, fieldmap, String(fieldmap.fieldtype || "text"), ctx);
    setAdditionalFieldValues(modalContent, fieldmap);

    let addAnotherBtn: HTMLButtonElement | null = null;
    const switchFieldMode = (mode: "create" | "existing"): void => {
        isUsingExistingMode = mode === "existing";
        if (createNewTab && useExistingTab) {
            if (mode === "create") {
                createNewTab.style.borderBottomColor = PRIMARY_COLOR;
                createNewTab.style.color = PRIMARY_COLOR;
                useExistingTab.style.borderBottomColor = "transparent";
                useExistingTab.style.color = "#6B7280";
            } else {
                useExistingTab.style.borderBottomColor = PRIMARY_COLOR;
                useExistingTab.style.color = PRIMARY_COLOR;
                createNewTab.style.borderBottomColor = "transparent";
                createNewTab.style.color = "#6B7280";
            }
        }
        if (fieldSelectContainer) fieldSelectContainer.style.display = mode === "existing" ? "block" : "none";
        fieldLabelGroup.style.display = mode === "existing" ? "none" : "block";
        fieldTypeGroup.style.display = mode === "existing" ? "none" : "block";
        additionalFieldsContainer.style.display = mode === "existing" ? "none" : "block";
        if (addAnotherBtn) addAnotherBtn.style.display = mode === "existing" ? "none" : "inline-block";
    };

    if (!ctx.editingFieldMapId) {
        const modeTabs = document.createElement("div");
        modeTabs.style.cssText = "display: flex; border-bottom: 1px solid #E5E7EB; margin-bottom: 20px;";

        createNewTab = document.createElement("button");
        createNewTab.type = "button";
        createNewTab.textContent = "Create New";
        createNewTab.style.cssText = `
            flex: 1; padding: 10px 14px; background: transparent; border: none;
            border-bottom: 2px solid ${PRIMARY_COLOR}; color: ${PRIMARY_COLOR};
            font-size: 13px; font-weight: 600; cursor: pointer;
        `;

        useExistingTab = document.createElement("button");
        useExistingTab.type = "button";
        useExistingTab.textContent = "Use Existing";
        useExistingTab.style.cssText = `
            flex: 1; padding: 10px 14px; background: transparent; border: none;
            border-bottom: 2px solid transparent; color: ${canUseExisting ? "#6B7280" : "#9CA3AF"};
            font-size: 13px; font-weight: 600; cursor: ${canUseExisting ? "pointer" : "not-allowed"};
        `;
        if (!canUseExisting) useExistingTab.disabled = true;

        modeTabs.appendChild(createNewTab);
        modeTabs.appendChild(useExistingTab);
        modalContent.insertBefore(modeTabs, fieldLabelGroup);

        fieldSelectContainer = document.createElement("div");
        fieldSelectContainer.style.cssText = "margin-bottom: 20px; display: none;";
        const existingLabel = document.createElement("label");
        existingLabel.textContent = "Select Existing Field *";
        existingLabel.style.cssText = "display: block; margin-bottom: 8px; font-weight: 600; color: #1F2937; font-size: 14px;";
        fieldSelectContainer.appendChild(existingLabel);

        fieldSelect = document.createElement("select");
        fieldSelect.style.cssText = inputStyle();
        const emptyOpt = document.createElement("option");
        emptyOpt.value = "";
        emptyOpt.textContent = "-- Select Field --";
        fieldSelect.appendChild(emptyOpt);
        existingFields.forEach((f, index) => {
            const opt = document.createElement("option");
            opt.value = String(index);
            opt.textContent = `${f.fieldlabel} (${f.fieldtype})`;
            fieldSelect!.appendChild(opt);
        });
        fieldSelect.onchange = () => {
            selectedExistingField = fieldSelect!.value;
            const idx = Number(selectedExistingField);
            const selected = Number.isNaN(idx) ? null : existingFields[idx];
            if (!selected) return;
            fieldmap.fieldlabel = selected.fieldlabel;
            fieldmap.fieldtype = selected.fieldtype;
            fieldmap.options = selected.options || null;
            fieldmap.hinttexts = selected.hinttexts || null;
            fieldmap.unit = selected.unit || null;
            fieldmap.minvalue = selected.minvalue || null;
            fieldmap.maxvalue = selected.maxvalue || null;
            fieldmap.isrequired = selected.isrequired === true;
            fieldLabelInput.value = selected.fieldlabel;
            fieldTypeSelect.value = selected.fieldtype;
            updateFieldTypeDependentFields(modalContent, fieldmap, selected.fieldtype, ctx);
            setAdditionalFieldValues(modalContent, fieldmap);
        };
        fieldSelectContainer.appendChild(fieldSelect);
        modalContent.insertBefore(fieldSelectContainer, fieldLabelGroup);

        createNewTab.onclick = () => switchFieldMode("create");
        useExistingTab.onclick = () => {
            if (canUseExisting) switchFieldMode("existing");
        };
    }

    modalContent.insertBefore(sectionGroup, fieldLabelGroup);

    // Buttons
    const buttons = createButtonRow();

    const saveCurrentFieldmap = async (closeModal: boolean): Promise<boolean> => {
        const sc = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
        const fl = modalContent.querySelector("#fieldmap-fieldlabel") as HTMLInputElement;
        const ft = modalContent.querySelector("#fieldmap-fieldtype") as HTMLSelectElement;

        if (!sc?.value) { await showAlert("Please select a section"); return false; }
        if (isUsingExistingMode && !selectedExistingField) {
            await showAlert("Please select an existing field");
            return false;
        }
        if (!fl?.value.trim()) { await showAlert("Please fill in Field Label"); return false; }
        if (!ft?.value) { await showAlert("Please select a Field Type"); return false; }

        const sectionId = sc.value;
        const fieldLabel = fl.value.trim();
        const fieldType = ft.value;

        let options: string | null = null;
        let hinttexts: string | null = null;
        let unit: string | null = null;
        let minvalue: string | null = null;
        let maxvalue: string | null = null;
        let isrequired = false;

        if (fieldType === "choice" || fieldType === "dropdown") {
            const oi = modalContent.querySelector("#fieldmap-options") as HTMLInputElement;
            if (oi?.value.trim()) options = oi.value.trim();
        } else if (fieldType === "master") {
            const ms = modalContent.querySelector("#fieldmap-master-category") as HTMLSelectElement;
            if (ms?.value) options = ms.value;
            else { await showAlert("Please select a master item category"); return false; }
        }

        const hti = modalContent.querySelector("#fieldmap-hinttexts") as HTMLInputElement;
        if (hti?.value.trim()) hinttexts = hti.value.trim();

        if (fieldType === "number") {
            const ui = modalContent.querySelector("#fieldmap-unit") as HTMLInputElement;
            if (ui?.value.trim()) unit = ui.value.trim();
            const mi = modalContent.querySelector("#fieldmap-minvalue") as HTMLInputElement;
            if (mi?.value.trim()) minvalue = mi.value.trim();
            const mxi = modalContent.querySelector("#fieldmap-maxvalue") as HTMLInputElement;
            if (mxi?.value.trim()) maxvalue = mxi.value.trim();
        }

        const rc = modalContent.querySelector("#fieldmap-isrequired") as HTMLInputElement;
        if (rc) isrequired = rc.checked;

        const mapsNow = ctx.getFieldmaps();
        const existing2 = mapsNow.filter((fm) => fm.sectionid === sectionId);
        let sortOrder: number;
        if (ctx.editingFieldMapId) {
            const existingFm = mapsNow.find((fm) => fm.fieldid === ctx.editingFieldMapId);
            sortOrder = existingFm?.sortorder || 1;
        } else {
            sortOrder = existing2.length > 0 ? Math.max(...existing2.map((fm) => fm.sortorder)) + 1 : 1;
        }

        const fieldmapData: FieldMap = {
            fieldid: ctx.editingFieldMapId || ctx.generateGuid(),
            sectionid: sectionId, fieldlabel: fieldLabel, fieldtype: fieldType,
            options, hinttexts, unit, minvalue, maxvalue, isrequired, sortorder: sortOrder,
        };

        if (ctx.editingFieldMapId) {
            const idx = mapsNow.findIndex((fm) => fm.fieldid === ctx.editingFieldMapId);
            const updated = [...mapsNow];
            updated[idx] = fieldmapData;
            ctx.setFieldmaps(updated);
        } else {
            ctx.setFieldmaps([...mapsNow, fieldmapData]);
            committedFieldSaveThisSession = true;
        }
        ctx.updateOutput();
        if (closeModal) {
            document.body.removeChild(modal);
            ctx.setEditingFieldMapId(null);
            ctx.render();
        }
        return true;
    };

    // Save & Add Another (only for new fields)
    if (!ctx.editingFieldMapId) {
        const saveAndAddAnotherBtn = document.createElement("button");
        addAnotherBtn = saveAndAddAnotherBtn;
        saveAndAddAnotherBtn.textContent = "Save & Add Another";
        saveAndAddAnotherBtn.style.cssText = `
            padding: 8px 16px; background: #107c10; color: white; border: none; border-radius: 8px;
            font-size: 13px; font-weight: 600; cursor: pointer; font-family: 'Inter', sans-serif; transition: opacity 0.2s ease;
        `;
        saveAndAddAnotherBtn.onmouseenter = () => { saveAndAddAnotherBtn.style.opacity = "0.9"; };
        saveAndAddAnotherBtn.onmouseleave = () => { saveAndAddAnotherBtn.style.opacity = "1"; };
        saveAndAddAnotherBtn.onclick = async () => {
            if (await saveCurrentFieldmap(false)) {
                const flInput = modalContent.querySelector("#fieldmap-fieldlabel") as HTMLInputElement;
                const ftSel = modalContent.querySelector("#fieldmap-fieldtype") as HTMLSelectElement;
                if (flInput) flInput.value = "";
                fieldmap.fieldid = ctx.generateGuid();
                fieldmap.fieldlabel = ""; fieldmap.fieldtype = "text"; fieldmap.options = null;
                fieldmap.hinttexts = null; fieldmap.unit = null; fieldmap.minvalue = null;
                fieldmap.maxvalue = null; fieldmap.isrequired = false;
                if (ftSel) {
                    ftSel.value = "text";
                    updateFieldTypeDependentFields(modalContent, fieldmap, "text", ctx);
                }
                if (fieldSelect) fieldSelect.value = "";
                selectedExistingField = "";
                switchFieldMode("create");
                if (flInput) flInput.focus();
            }
        };
        buttons.appendChild(saveAndAddAnotherBtn);
    }

    const cancelBtn = makeCancelBtn();
    cancelBtn.onclick = () => dismissFieldmapModal(isNewFieldModal && !committedFieldSaveThisSession);
    const saveBtn = makeSaveBtn();
    saveBtn.onclick = async () => { await saveCurrentFieldmap(true); };

    buttons.appendChild(cancelBtn); buttons.appendChild(saveBtn);
    modalContent.appendChild(buttons);
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    modal.onclick = (e) => {
        if (e.target === modal) dismissFieldmapModal(isNewFieldModal && !committedFieldSaveThisSession);
    };
    const firstInput = modalContent.querySelector("select, input") as HTMLElement;
    if (firstInput) setTimeout(() => firstInput.focus(), 100);
}

// ─── Header & Footer tab ──────────────────────────────────────────────────────

function renderHeaderAndFooter(container: HTMLDivElement, ctx: RenderContext): void {
    container.innerHTML = "";
    const mainContainer = document.createElement("div");
    mainContainer.style.cssText = "display: flex; flex-direction: column; gap: 24px;";

    mainContainer.appendChild(
        createHeaderFooterSection("Header Fields", ctx.headerFields, (fields) => {
            ctx.setHeaderFields(fields); ctx.updateOutput(); ctx.render();
        }, ctx)
    );
    mainContainer.appendChild(
        createHeaderFooterSection("Footer Fields", ctx.footerFields, (fields) => {
            ctx.setFooterFields(fields); ctx.updateOutput(); ctx.render();
        }, ctx)
    );

    container.appendChild(mainContainer);
}

function createHeaderFooterSection(
    title: string,
    fields: HeaderFooterFields,
    onUpdate: (fields: HeaderFooterFields) => void,
    ctx: RenderContext
): HTMLDivElement {
    const section = document.createElement("div");
    section.style.cssText = `
        background: white; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        border: 0.5px solid #E5E7EB; overflow: hidden;
    `;

    const sectionHeader = document.createElement("div");
    sectionHeader.style.cssText = `
        padding: 20px 24px; background: #F5F5F7; border-bottom: 1px solid #E5E7EB;
        display: flex; justify-content: space-between; align-items: center;
    `;

    const sectionTitle = document.createElement("h2");
    sectionTitle.textContent = title;
    sectionTitle.style.cssText = `margin: 0; font-size: 18px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif;`;
    sectionHeader.appendChild(sectionTitle);

    const addFieldBtn = makePrimaryBtn("+ Add Field", ctx);
    addFieldBtn.onclick = () => showHeaderFooterFieldModal(title, null, fields, onUpdate, ctx);
    sectionHeader.appendChild(addFieldBtn);
    section.appendChild(sectionHeader);

    const fieldsContainer = document.createElement("div");
    fieldsContainer.style.cssText = "padding: 24px;";
    const fieldKeys = Object.keys(fields);

    if (fieldKeys.length === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.textContent = `No ${title.toLowerCase()} configured. Click 'Add Field' to add one.`;
        emptyMsg.style.cssText = `
            text-align: left; padding: 40px; color: #9CA3AF; font-size: 14px; font-family: 'Inter', sans-serif;
            background: #F9FAFB; border-radius: 8px; border: 2px dashed #E5E7EB;
        `;
        fieldsContainer.appendChild(emptyMsg);
    } else {
        const fieldsList = document.createElement("div");
        fieldsList.style.cssText = "display: flex; flex-direction: column; gap: 16px;";
        fieldKeys.forEach((fieldName) => {
            fieldsList.appendChild(createHeaderFooterFieldCard(fieldName, fields[fieldName], fields, onUpdate, ctx));
        });
        fieldsContainer.appendChild(fieldsList);
    }

    section.appendChild(fieldsContainer);
    return section;
}

function createHeaderFooterFieldCard(
    fieldName: string,
    field: HeaderFooterField,
    allFields: HeaderFooterFields,
    onUpdate: (fields: HeaderFooterFields) => void,
    ctx: RenderContext
): HTMLDivElement {
    const card = document.createElement("div");
    card.style.cssText = `
        background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px;
        display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease;
    `;
    card.onmouseenter = () => { card.style.boxShadow = "0 2px 4px rgba(0,37,129,0.1)"; };
    card.onmouseleave = () => { card.style.borderColor = "#E5E7EB"; card.style.boxShadow = "none"; };

    const fieldInfo = document.createElement("div");
    fieldInfo.style.cssText = "flex: 1; display: flex; flex-direction: column; gap: 4px; text-align: left;";

    const nameLabel = document.createElement("div");
    nameLabel.textContent = fieldName;
    nameLabel.style.cssText = `font-size: 16px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif; text-align: left;`;
    fieldInfo.appendChild(nameLabel);

    const typeLabel = document.createElement("div");
    typeLabel.textContent = field.type === "Master" && typeof field.data === "string"
        ? `Type: Master (${field.data})`
        : `Type: ${field.type}${field.type === "Dropdown" && Array.isArray(field.data) ? ` (${field.data.length} options)` : ""}`;
    typeLabel.style.cssText = `font-size: 12px; color: #6B7280; font-family: 'Inter', sans-serif; text-align: left;`;
    fieldInfo.appendChild(typeLabel);
    card.appendChild(fieldInfo);

    const actionsDiv = document.createElement("div");
    actionsDiv.style.cssText = "display: flex; gap: 8px; align-items: center;";

    const editBtn = makeIconEditBtn(ctx);
    editBtn.title = "Edit";
    editBtn.onclick = () => showHeaderFooterFieldModal("", fieldName, allFields, onUpdate, ctx);
    actionsDiv.appendChild(editBtn);

    const deleteBtn = makeIconDeleteBtn();
    deleteBtn.title = "Delete";
    deleteBtn.onclick = async () => {
        if (await showConfirm(`Are you sure you want to delete the field "${fieldName}"?`)) {
            const newFields = { ...allFields };
            delete newFields[fieldName];
            onUpdate(newFields);
        }
    };
    actionsDiv.appendChild(deleteBtn);
    card.appendChild(actionsDiv);
    return card;
}

function showHeaderFooterFieldModal(
    sectionTitle: string,
    fieldName: string | null,
    allFields: HeaderFooterFields,
    onUpdate: (fields: HeaderFooterFields) => void,
    _ctx: RenderContext
): void {
    const isEdit = fieldName !== null;
    const existingField = isEdit ? allFields[fieldName!] : null;

    const modal = createModalOverlay();
    const modalContent = createModalContent();

    const title = document.createElement("h2");
    title.textContent = isEdit ? `Edit Field: ${fieldName}` : "Add New Field";
    title.style.cssText = `margin: 0 0 24px 0; font-size: 20px; font-weight: 600; color: #1F2937; font-family: 'Inter', sans-serif;`;
    modalContent.appendChild(title);

    // Field name input
    const nameInput = createTextInput(isEdit ? fieldName! : "");
    nameInput.placeholder = "e.g., Department, Location";
    if (isEdit) nameInput.readOnly = true;
    modalContent.appendChild(createFormGroup("Field Name *", () => nameInput));

    // Field type select
    const typeSelect = document.createElement("select");
    typeSelect.style.cssText = inputStyle();
    const fieldTypes: HeaderFooterField["type"][] = ["Text", "Dropdown", "Date", "Boolean", "Master", "Number", "Time"].sort((a, b) => a.localeCompare(b)) as HeaderFooterField["type"][];
    fieldTypes.forEach((ft) => {
        const opt = document.createElement("option");
        opt.value = ft; opt.textContent = ft;
        if (existingField?.type === ft) opt.selected = true;
        typeSelect.appendChild(opt);
    });

    const dynamicContainer = document.createElement("div");
    dynamicContainer.style.cssText = "margin-top: 16px;";

    const updateDynamic = () => {
        dynamicContainer.innerHTML = "";
        if (typeSelect.value === "Dropdown") {
            const optionsInput = createTextInput(Array.isArray(existingField?.data) ? (existingField!.data as string[]).join(", ") : "");
            optionsInput.id = "hf-options";
            optionsInput.placeholder = "Option1, Option2, Option3";
            dynamicContainer.appendChild(createFormGroup("Options (comma-separated) *", () => optionsInput));
        } else if (typeSelect.value === "Master") {
            const masterSelect = document.createElement("select");
            masterSelect.id = "hf-master-category";
            masterSelect.style.cssText = inputStyle();
            const masterItemsList = (_ctx.masterItems || "")
                .split(",")
                .map((item: string) => item.trim())
                .filter((item: string) => item.length > 0);
            const emptyOpt = document.createElement("option");
            emptyOpt.value = "";
            emptyOpt.textContent = "-- Select master --";
            masterSelect.appendChild(emptyOpt);
            masterItemsList.forEach((item) => {
                const opt = document.createElement("option");
                opt.value = item;
                opt.textContent = item;
                if (existingField && existingField.type === "Master" && existingField.data === item) {
                    opt.selected = true;
                }
                masterSelect.appendChild(opt);
            });
            dynamicContainer.appendChild(createFormGroup("Which Master *", () => masterSelect));
        }
    };

    typeSelect.onchange = updateDynamic;
    modalContent.appendChild(createFormGroup("Field Type *", () => typeSelect));
    updateDynamic();
    modalContent.appendChild(dynamicContainer);

    const buttons = createButtonRow();
    const cancelBtn = makeCancelBtn();
    cancelBtn.onclick = () => document.body.removeChild(modal);
    const saveBtn = makeSaveBtn();
    saveBtn.onclick = async () => {
        const newFieldName = nameInput.value.trim();
        if (!newFieldName) { await showAlert("Please enter a field name"); return; }
        const selectedType = typeSelect.value as HeaderFooterField["type"];

        let data: HeaderFooterField["data"] = null;
        if (selectedType === "Dropdown") {
            const oi = dynamicContainer.querySelector("#hf-options") as HTMLInputElement;
            data = oi?.value.trim() ? oi.value.split(",").map((o) => o.trim()).filter(Boolean) : [];
        } else if (selectedType === "Master") {
            const ci = dynamicContainer.querySelector("#hf-master-category") as HTMLSelectElement;
            data = ci?.value.trim() || "";
        } else if (selectedType === "Boolean") {
            data = false;
        } else if (selectedType === "Date") {
            data = null;
        } else {
            data = "";
        }

        const newFields = { ...allFields };
        if (isEdit && fieldName !== newFieldName) delete newFields[fieldName!];
        newFields[newFieldName] = { type: selectedType, data };
        onUpdate(newFields);
        document.body.removeChild(modal);
    };
    buttons.appendChild(cancelBtn); buttons.appendChild(saveBtn);
    modalContent.appendChild(buttons);
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) document.body.removeChild(modal); };
}

// ─── Field type dependent fields ──────────────────────────────────────────────

function updateFieldTypeDependentFields(
    container: HTMLElement,
    formData: Record<string, string | number | boolean | null>,
    fieldType: string,
    ctx: RenderContext
): void {
    const afc = container.querySelector("#additional-fields-container") as HTMLDivElement;
    if (!afc) return;
    afc.innerHTML = "";

    if (fieldType === "choice" || fieldType === "dropdown") {
        const optionsInput = createTextInput(String(formData.options || ""));
        optionsInput.id = "fieldmap-options";
        optionsInput.placeholder = "Option1, Option2, Option3";
        optionsInput.oninput = () => { formData.options = optionsInput.value || null; };
        afc.appendChild(createFormGroup("Options (comma-separated) *", () => optionsInput));
    } else if (fieldType === "master") {
        const masterSelect = document.createElement("select");
        masterSelect.id = "fieldmap-master-category";
        masterSelect.style.cssText = inputStyle();
        const masterItemsList = ctx.masterItems.split(",").map((i) => i.trim()).filter((i) => i.length > 0);
        if (masterItemsList.length === 0) {
            const noOpt = document.createElement("option");
            noOpt.value = ""; noOpt.textContent = "No master items available. Add master items in Template Details.";
            noOpt.disabled = true;
            masterSelect.appendChild(noOpt);
        } else {
            const emptyOpt = document.createElement("option");
            emptyOpt.value = ""; emptyOpt.textContent = "-- Select Master Item --";
            if (!formData.options) emptyOpt.selected = true;
            masterSelect.appendChild(emptyOpt);
            masterItemsList.forEach((item) => {
                const opt = document.createElement("option");
                opt.value = item; opt.textContent = item;
                if (formData.options === item) opt.selected = true;
                masterSelect.appendChild(opt);
            });
        }
        masterSelect.onchange = () => { formData.options = masterSelect.value || null; };
        afc.appendChild(createFormGroup("Master Item Category *", () => masterSelect));
    }

    if (fieldType === "number") {
        const unitInput = createTextInput(String(formData.unit || ""));
        unitInput.id = "fieldmap-unit"; unitInput.placeholder = "e.g., kg, L, cm";
        unitInput.oninput = () => { formData.unit = unitInput.value || null; };
        afc.appendChild(createFormGroup("Unit (optional)", () => unitInput));

        const minInput = createTextInput(String(formData.minvalue || ""));
        minInput.id = "fieldmap-minvalue"; minInput.placeholder = "Minimum value";
        minInput.oninput = () => { formData.minvalue = minInput.value || null; };
        afc.appendChild(createFormGroup("Min Value (optional)", () => minInput));

        const maxInput = createTextInput(String(formData.maxvalue || ""));
        maxInput.id = "fieldmap-maxvalue"; maxInput.placeholder = "Maximum value";
        maxInput.oninput = () => { formData.maxvalue = maxInput.value || null; };
        afc.appendChild(createFormGroup("Max Value (optional)", () => maxInput));
    }

    // Hint texts (all types)
    const hintInput = createTextInput(String(formData.hinttexts || ""));
    hintInput.id = "fieldmap-hinttexts"; hintInput.placeholder = "Hint text for the field";
    hintInput.oninput = () => { formData.hinttexts = hintInput.value || null; };
    afc.appendChild(createFormGroup("Hint Text (optional)", () => hintInput));

    // Is Required checkbox
    const reqWrapper = document.createElement("div");
    reqWrapper.style.cssText = "display: flex; align-items: center; gap: 8px; margin-bottom: 20px;";
    const reqCb = document.createElement("input");
    reqCb.type = "checkbox"; reqCb.id = "fieldmap-isrequired";
    reqCb.checked = formData.isrequired === true || formData.isrequired === 1 || String(formData.isrequired) === "1";
    reqCb.style.cssText = "width: 16px; height: 16px; cursor: pointer;";
    reqCb.onchange = () => { formData.isrequired = reqCb.checked; };
    const reqLabel = document.createElement("label");
    reqLabel.htmlFor = "fieldmap-isrequired";
    reqLabel.textContent = "Required field";
    reqLabel.style.cssText = `font-size: 14px; color: #1F2937; font-family: 'Inter', sans-serif; cursor: pointer; font-weight: 500;`;
    reqWrapper.appendChild(reqCb); reqWrapper.appendChild(reqLabel);
    afc.appendChild(reqWrapper);
}

function setAdditionalFieldValues(container: HTMLElement, formData: Record<string, string | number | boolean | null>): void {
    const optionsInput = container.querySelector("#fieldmap-options") as HTMLInputElement;
    if (optionsInput && formData.options) optionsInput.value = String(formData.options);
    const masterSelect = container.querySelector("#fieldmap-master-category") as HTMLSelectElement;
    if (masterSelect && formData.options) masterSelect.value = String(formData.options);
    const unitInput = container.querySelector("#fieldmap-unit") as HTMLInputElement;
    if (unitInput && formData.unit) unitInput.value = String(formData.unit);
    const minInput = container.querySelector("#fieldmap-minvalue") as HTMLInputElement;
    if (minInput && formData.minvalue) minInput.value = String(formData.minvalue);
    const maxInput = container.querySelector("#fieldmap-maxvalue") as HTMLInputElement;
    if (maxInput && formData.maxvalue) maxInput.value = String(formData.maxvalue);
    const hintInput = container.querySelector("#fieldmap-hinttexts") as HTMLInputElement;
    if (hintInput && formData.hinttexts) hintInput.value = String(formData.hinttexts);
    const reqCb = container.querySelector("#fieldmap-isrequired") as HTMLInputElement;
    if (reqCb) reqCb.checked = formData.isrequired === true || formData.isrequired === 1 || String(formData.isrequired) === "1";
}

// ─── Dialog helpers ───────────────────────────────────────────────────────────

export function showAlert(message: string): Promise<void> {
    return new Promise((resolve) => {
        const modal = createModalOverlay(10001);
        const mc = createModalContent(400);
        const msgDiv = document.createElement("div");
        msgDiv.textContent = message;
        msgDiv.style.cssText = `margin: 0 0 24px 0; font-size: 14px; color: #1F2937; line-height: 1.5; font-family: 'Inter', sans-serif;`;
        mc.appendChild(msgDiv);
        const buttons = createButtonRow("flex-end");
        const okBtn = document.createElement("button");
        okBtn.textContent = "OK";
        okBtn.style.cssText = `
            padding: 8px 16px; background: ${PRIMARY_COLOR}; color: white; border: none; border-radius: 8px;
            font-size: 13px; font-weight: 600; cursor: pointer; font-family: 'Inter', sans-serif; transition: opacity 0.2s ease;
        `;
        okBtn.onmouseenter = () => { okBtn.style.opacity = "0.9"; };
        okBtn.onmouseleave = () => { okBtn.style.opacity = "1"; };
        okBtn.onclick = () => { document.body.removeChild(modal); resolve(); };
        buttons.appendChild(okBtn);
        mc.appendChild(buttons);
        modal.appendChild(mc);
        document.body.appendChild(modal);
        modal.onclick = (e) => { if (e.target === modal) { document.body.removeChild(modal); resolve(); } };
        setTimeout(() => okBtn.focus(), 100);
    });
}

export function showConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
        const modal = createModalOverlay(10001);
        const mc = createModalContent(400);
        const msgDiv = document.createElement("div");
        msgDiv.textContent = message;
        msgDiv.style.cssText = `margin: 0 0 24px 0; font-size: 14px; color: #1F2937; line-height: 1.5; font-family: 'Inter', sans-serif;`;
        mc.appendChild(msgDiv);
        const buttons = createButtonRow("flex-end");
        const cancelBtn = makeCancelBtn();
        cancelBtn.onclick = () => { document.body.removeChild(modal); resolve(false); };
        const confirmBtn = document.createElement("button");
        confirmBtn.textContent = "Confirm";
        confirmBtn.style.cssText = `
            padding: 8px 16px; background: ${DANGER_COLOR}; color: white; border: none; border-radius: 8px;
            font-size: 13px; font-weight: 600; cursor: pointer; font-family: 'Inter', sans-serif; transition: opacity 0.2s ease;
        `;
        confirmBtn.onmouseenter = () => { confirmBtn.style.opacity = "0.9"; };
        confirmBtn.onmouseleave = () => { confirmBtn.style.opacity = "1"; };
        confirmBtn.onclick = () => { document.body.removeChild(modal); resolve(true); };
        buttons.appendChild(cancelBtn); buttons.appendChild(confirmBtn);
        mc.appendChild(buttons);
        modal.appendChild(mc);
        document.body.appendChild(modal);
        modal.onclick = (e) => { if (e.target === modal) { document.body.removeChild(modal); resolve(false); } };
        setTimeout(() => confirmBtn.focus(), 100);
    });
}

// ─── Small DOM helpers ────────────────────────────────────────────────────────

function getSectionAndChildrenIds(sectionId: string, sections: Section[]): string[] {
    const ids = [sectionId];
    sections.filter((s) => s.parentsectionid === sectionId).forEach((child) => {
        ids.push(...getSectionAndChildrenIds(child.sectionid, sections));
    });
    return ids;
}

function getSectionPath(sectionId: string, sections: Section[], visited: Set<string> = new Set()): string {
    if (visited.has(sectionId)) return "";
    visited.add(sectionId);
    const section = sections.find((s) => s.sectionid === sectionId);
    if (!section) return "";
    if (!section.parentsectionid) return section.sectionname;
    const parentPath = getSectionPath(section.parentsectionid, sections, visited);
    return parentPath ? `${parentPath} > ${section.sectionname}` : section.sectionname;
}

function inputStyle(): string {
    return `width: 100%; height: 38px; padding: 5px 12px; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: 14px; box-sizing: border-box; font-family: 'Inter', sans-serif; background: white; color: #1F2937;`;
}

function createTextInput(value: string): HTMLInputElement {
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    applySingleLineTextMaxLength(input);
    input.style.cssText = inputStyle();
    return input;
}

function createFormGroup(labelText: string, buildInput: () => HTMLElement): HTMLDivElement {
    const div = document.createElement("div");
    div.style.cssText = "margin-bottom: 20px;";
    const label = document.createElement("label");
    label.textContent = labelText;
    label.style.cssText = `display: block; margin-bottom: 8px; font-weight: 600; color: #1F2937; font-size: 14px; text-align: left; font-family: 'Inter', sans-serif;`;
    div.appendChild(label);
    div.appendChild(buildInput());
    return div;
}

function createModalOverlay(zIndex = 10000): HTMLDivElement {
    const modal = document.createElement("div");
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5);
        display: flex; align-items: center; justify-content: center; z-index: ${zIndex}; font-family: 'Inter', sans-serif;
    `;
    return modal;
}

function createModalContent(maxWidth = 600): HTMLDivElement {
    const mc = document.createElement("div");
    mc.style.cssText = `
        background: white; border-radius: 12px; padding: 32px; width: 90%; max-width: ${maxWidth}px;
        max-height: 90vh; overflow-y: auto; box-shadow: 0 10px 40px rgba(0,0,0,0.2); font-family: 'Inter', sans-serif;
    `;
    return mc;
}

function createButtonRow(justify = "flex-end"): HTMLDivElement {
    const div = document.createElement("div");
    div.style.cssText = `display: flex; gap: 12px; justify-content: ${justify}; margin-top: 24px;`;
    return div;
}

function makeCancelBtn(): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = "Cancel";
    btn.style.cssText = `
        padding: 8px 16px; background: white; color: #1F2937; border: 1px solid #E5E7EB; border-radius: 8px;
        font-size: 13px; font-weight: 600; cursor: pointer; font-family: 'Inter', sans-serif; transition: background-color 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.backgroundColor = "#F5F5F7"; };
    btn.onmouseleave = () => { btn.style.backgroundColor = "white"; };
    return btn;
}

function makeSaveBtn(): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = "Save";
    btn.style.cssText = `
        padding: 8px 16px; background: ${PRIMARY_COLOR}; color: white; border: none; border-radius: 8px;
        font-size: 13px; font-weight: 600; cursor: pointer; font-family: 'Inter', sans-serif; transition: opacity 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.opacity = "0.9"; };
    btn.onmouseleave = () => { btn.style.opacity = "1"; };
    return btn;
}

function makePrimaryBtn(label: string, _ctx: RenderContext): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.style.cssText = `
        padding: 8px 16px; background: ${PRIMARY_COLOR}; color: white; border: none; border-radius: 8px;
        font-size: 14px; font-weight: 500; font-family: 'Inter', sans-serif; cursor: pointer; transition: all 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.opacity = "0.9"; };
    btn.onmouseleave = () => { btn.style.opacity = "1"; };
    return btn;
}

function makeArrowBtn(label: string, disabled: boolean): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.style.cssText = `
        padding: 6px 10px; background: white; color: #1F2937; border: 1px solid #E5E7EB; border-radius: 10px;
        font-size: 12px; font-family: 'Inter', sans-serif; cursor: pointer;
        ${disabled ? "opacity: 0.5; cursor: not-allowed;" : ""}
    `;
    return btn;
}

function makeIconEditBtn(_ctx: RenderContext): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${PRIMARY_COLOR}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    btn.style.cssText = `
        padding: 6px 10px; background: white; border: none; border-radius: 10px; cursor: pointer;
        display: flex; align-items: center; justify-content: center; transition: all 0.2s ease;
    `;
    btn.onmouseenter = () => {
        btn.style.backgroundColor = PRIMARY_COLOR;
        const path = btn.querySelector("svg path");
        if (path) path.setAttribute("stroke", "white");
    };
    btn.onmouseleave = () => {
        btn.style.backgroundColor = "white";
        const path = btn.querySelector("svg path");
        if (path) path.setAttribute("stroke", PRIMARY_COLOR);
    };
    return btn;
}

function makeIconDeleteBtn(): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${DANGER_COLOR}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    btn.style.cssText = `
        padding: 6px 10px; background: white; border: 1px solid #E5E7EB; border-radius: 6px;
        cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease;
    `;
    btn.onmouseenter = () => { btn.style.borderColor = DANGER_COLOR; btn.style.backgroundColor = "#FFF5F5"; };
    btn.onmouseleave = () => { btn.style.borderColor = "#E5E7EB"; btn.style.backgroundColor = "white"; };
    return btn;
}
