import { RenderContext, Template, Section, Field, FieldMap, HeaderFooterField, HeaderFooterFields } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    generateGuid,
    PRIMARY_COLOR,
    DANGER_COLOR,
    FIELD_TYPES,
    loadInterFont,
} from "./utils";

// eslint-disable-next-line prefer-const
let ctx: RenderContext = null!;
let _rootContainer: HTMLDivElement = null!;

function syncFieldsFromFieldMaps(fieldMaps: FieldMap[]): Field[] {
    const fieldsMap = new Map<string, Field>();
    fieldMaps.forEach((fm) => {
        if (!fm.fieldid) return;
        if (!fieldsMap.has(fm.fieldid)) {
            fieldsMap.set(fm.fieldid, {
                fieldid: fm.fieldid,
                fieldlabel: fm.fieldlabel,
                fieldtype: fm.fieldtype,
                options: fm.options || null,
                placeholdertext: fm.placeholders || null,
                unit: fm.unit || null,
                minvalue: fm.minvalue || null,
                maxvalue: fm.maxvalue || null,
                isrequired: fm.isrequired
            });
        }
    });
    return Array.from(fieldsMap.values());
}

export function render(container: HTMLDivElement, renderCtx: RenderContext): void {
    ctx = renderCtx;
    _rootContainer = container;
    _doRender();
}

function ensureFontInheritStyle(): void {
        if (_rootContainer.querySelector('style[data-pcf-font-inherit]')) return;
        const style = document.createElement('style');
        style.setAttribute('data-pcf-font-inherit', '1');
        style.textContent = `.template-creation-root, .template-creation-root * { font-size: var(--pcf-font-size) !important; }`;
        _rootContainer.appendChild(style);
    }

    // Render main UI
function _doRender(): void {
        _rootContainer.innerHTML = "";
        ensureFontInheritStyle();
        
        // Load Inter font
        loadInterFont();
        
        // Segmented Control Tabs
        const tabsContainer = document.createElement("div");
        tabsContainer.style.cssText = `
            background: white;
            border-bottom: 1px solid #E5E7EB;
            display: flex;
            padding: 16px 24px;
            flex-shrink: 0;
            align-items: center;
        `;
        
        // Segmented control container
        const segmentedControl = document.createElement("div");
        segmentedControl.style.cssText = `
            background: #F5F5F7;
            border-radius: 6px;
            display: inline-flex;
            padding: 4px;
            position: relative;
        `;
        
        const tabs = [
            { id: "template", label: "Template Details" },
            { id: "sections", label: "Sections" },
            { id: "fieldMaps", label: "Field Maps" },
            { id: "headerAndFooter", label: "Header & Footer" }
        ];
        
        const primaryColor = PRIMARY_COLOR;
        
        tabs.forEach(tab => {
            const tabButton = document.createElement("button");
            tabButton.textContent = tab.label;
            const isActive = ctx.activeTab === tab.id;
            tabButton.style.cssText = `
                padding: 8px 20px;
                border: none;
                background: ${isActive ? primaryColor : "transparent"};
                color: ${isActive ? "white" : "#605e5c"};
                font-size: 14px;
                font-weight: ${isActive ? "600" : "400"};
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                border-radius: 6px;
                transition: all 0.2s ease;
                white-space: nowrap;
                outline: none;
            `;
            tabButton.onclick = () => {
                ctx.setActiveTab(tab.id as "template" | "sections" | "fieldMaps" | "headerAndFooter");
                ctx.render();
            };
            tabButton.onmouseenter = () => {
                if (!isActive) {
                    tabButton.style.opacity = "0.7";
                }
            };
            tabButton.onmouseleave = () => {
                if (!isActive) {
                    tabButton.style.opacity = "1";
                }
            };
            segmentedControl.appendChild(tabButton);
        });
        
        tabsContainer.appendChild(segmentedControl);
        _rootContainer.appendChild(tabsContainer);
        
        // Content area
        const content = document.createElement("div");
        content.style.cssText = `
            flex: 1 1 0%;
            min-height: 0;
            height: 0;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 24px;
            background: #fff;
            box-sizing: border-box;
        `;
        
        switch (ctx.activeTab) {
            case "template":
                renderTemplateForm(content);
                break;
            case "sections":
                renderSections(content);
                break;
            case "fieldMaps":
                renderFieldMaps(content);
                break;
            case "headerAndFooter":
                renderHeaderAndFooter(content);
                break;
        }
        
        _rootContainer.appendChild(content);
    }

    // Render template form
function renderTemplateForm(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const form = document.createElement("div");
        form.style.cssText = `
            max-width: 800px;
            background: #f5f5f7;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
        `;
        
        // Auto-generate template ID if not set
        if (!ctx.template.templateid) {
            ctx.template.templateid = generateGuid();
        }
        
        const fields = [
            { key: "templatename", label: "Logsheet Name", type: "text", required: true },
            { key: "description", label: "Logsheet Description", type: "textarea", required: false }
        ];
        
        fields.forEach(field => {
            const fieldDiv = document.createElement("div");
            fieldDiv.style.cssText = "margin-bottom: 24px;";
            
            const label = document.createElement("label");
            label.textContent = field.label + (field.required ? " *" : "");
            label.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 500;
                color: #6B7280;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                text-align: left;
            `;
            fieldDiv.appendChild(label);
            
            let input: HTMLInputElement | HTMLTextAreaElement;
            if (field.type === "textarea") {
                input = document.createElement("textarea");
                (input as HTMLTextAreaElement).rows = 4;
                applyMultiLineTextMaxLength(input as HTMLTextAreaElement);
                (input as HTMLTextAreaElement).style.cssText = `
                    width: 100%;
                    padding: 5px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    background: white;
                    color: #1F2937;
                    resize: vertical;
                    box-sizing: border-box;
                `;
            } else {
                input = document.createElement("input");
                (input as HTMLInputElement).type = field.type;
                if (field.type === "text") applySingleLineTextMaxLength(input as HTMLInputElement);
                input.style.cssText = `
                    width: 100%;
                    height: 38px;
                    padding: 5px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    background: white;
                    color: #1F2937;
                    box-sizing: border-box;
                `;
            }
            
            input.value = (ctx.template[field.key as keyof Template] as string) || "";
            input.oninput = () => {
                ctx.updateTemplateField(field.key as keyof Template, input.value);
                ctx.updateOutput();
            };
            
            fieldDiv.appendChild(input);
            form.appendChild(fieldDiv);
        });
        
        container.appendChild(form);
    }

    // Render sections management (same as Type2)
function renderSections(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = `
            max-width: 1000px;
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        
        // Header
        const header = document.createElement("div");
        header.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 24px;
        `;
        
        const title = document.createElement("h2");
        title.textContent = "Sections";
        title.style.cssText = `
            margin: 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        header.appendChild(title);
        
        // Add section button
        const addButton = document.createElement("button");
        addButton.textContent = "+ Add Section";
        const primaryColor = PRIMARY_COLOR;
        addButton.style.cssText = `
            padding: 10px 20px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 12px;
            font-size: 14px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addButton.onclick = () => {
            ctx.setEditingSectionId(null);
            showSectionModal();
        };
        addButton.onmouseenter = () => {
            addButton.style.opacity = "0.9";
            addButton.style.transform = "translateY(-1px)";
        };
        addButton.onmouseleave = () => {
            addButton.style.opacity = "1";
            addButton.style.transform = "translateY(0)";
        };
        header.appendChild(addButton);
        sectionDiv.appendChild(header);
        
        // Sections list
        if (ctx.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No sections added yet. Click 'Add Section' to get started.";
            emptyMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            sectionDiv.appendChild(emptyMsg);
        } else {
            const sectionsList = document.createElement("div");
            sectionsList.style.cssText = "display: flex; flex-direction: column; gap: 12px;";
            
            // Separate top-level sections and sub-sections
            const topLevelSections = ctx.sections
                .filter(s => !s.parentsectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            topLevelSections.forEach((parentSection, parentIndex) => {
                // Get child sections for this parent
                const childSections = ctx.sections
                    .filter(s => s.parentsectionid === parentSection.sectionid)
                    .sort((a, b) => a.sortorder - b.sortorder);
                
                // Create parent section item
                const parentItem = document.createElement("div");
                parentItem.style.cssText = `
                    border: 1px solid #E5E7EB;
                    border-radius: 12px;
                    background: white;
                    overflow: hidden;
                    transition: all 0.2s ease;
                `;
                parentItem.onmouseenter = () => {
                    parentItem.style.borderColor = primaryColor;
                    parentItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
                };
                parentItem.onmouseleave = () => {
                    parentItem.style.borderColor = "#E5E7EB";
                    parentItem.style.boxShadow = "none";
                };
                
                // Parent header (clickable to expand/collapse)
                const parentHeader = document.createElement("div");
                parentHeader.style.cssText = `
                    padding: 16px 20px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    cursor: pointer;
                    background: #F5F5F7;
                    transition: background 0.2s ease;
                `;
                parentHeader.onmouseenter = () => {
                    parentHeader.style.background = "#E5E7EB";
                };
                parentHeader.onmouseleave = () => {
                    parentHeader.style.background = "#F5F5F7";
                };
                
                const parentLeft = document.createElement("div");
                parentLeft.style.cssText = "display: flex; align-items: center; gap: 12px; flex: 1;";
                
                // Expand/collapse icon
                const expandIcon = document.createElement("span");
                expandIcon.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M7.5 5L12.5 10L7.5 15" stroke="#605e5c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                expandIcon.style.cssText = `
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s ease;
                `;
                expandIcon.id = `expand-icon-${parentSection.sectionid}`;
                parentLeft.appendChild(expandIcon);
                
                const parentInfo = document.createElement("div");
                parentInfo.style.cssText = "flex: 1;";
                
                const parentName = document.createElement("div");
                parentName.textContent = parentSection.sectionname;
                parentName.style.cssText = `
                    font-weight: 600;
                    font-size: 16px;
                    color: #1F2937;
                    margin-bottom: 4px;
                    font-family: 'Inter', sans-serif;
                `;
                parentInfo.appendChild(parentName);
                parentLeft.appendChild(parentInfo);
                parentHeader.appendChild(parentLeft);
                
                // Parent section buttons (with move up/down)
                const parentButtons = document.createElement("div");
                parentButtons.style.cssText = "display: flex; gap: 8px;";
                
                const parentMoveUpBtn = document.createElement("button");
                parentMoveUpBtn.textContent = "â†‘";
                parentMoveUpBtn.style.cssText = `
                    padding: 6px 10px;
                    background: white;
                    color: #1F2937;
                    border: 1px solid #E5E7EB;
                    border-radius: 10px;
                    font-size: 13px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: ${parentIndex === 0 ? "not-allowed" : "pointer"};
                    opacity: ${parentIndex === 0 ? "0.5" : "1"};
                    transition: all 0.2s ease;
                `;
                parentMoveUpBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (parentIndex > 0) {
                        const temp = topLevelSections[parentIndex].sortorder;
                        topLevelSections[parentIndex].sortorder = topLevelSections[parentIndex - 1].sortorder;
                        topLevelSections[parentIndex - 1].sortorder = temp;
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                const parentMoveDownBtn = document.createElement("button");
                parentMoveDownBtn.textContent = "â†“";
                parentMoveDownBtn.style.cssText = `
                    padding: 6px 10px;
                    background: white;
                    color: #1F2937;
                    border: 1px solid #E5E7EB;
                    border-radius: 10px;
                    font-size: 13px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: ${parentIndex === topLevelSections.length - 1 ? "not-allowed" : "pointer"};
                    opacity: ${parentIndex === topLevelSections.length - 1 ? "0.5" : "1"};
                    transition: all 0.2s ease;
                `;
                parentMoveDownBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (parentIndex < topLevelSections.length - 1) {
                        const temp = topLevelSections[parentIndex].sortorder;
                        topLevelSections[parentIndex].sortorder = topLevelSections[parentIndex + 1].sortorder;
                        topLevelSections[parentIndex + 1].sortorder = temp;
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                const parentEditBtn = document.createElement("button");
                parentEditBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                parentEditBtn.title = "Edit";
                parentEditBtn.style.cssText = `
                    padding: 6px 12px;
                    background: white;
                    color: ${primaryColor};
                    border: none;
                    border-radius: 10px;
                    font-size: 13px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                `;
                parentEditBtn.onmouseenter = () => {
                    parentEditBtn.style.backgroundColor = primaryColor;
                    parentEditBtn.style.color = "white";
                    const svg = parentEditBtn.querySelector("svg path");
                    if (svg) svg.setAttribute("stroke", "white");
                };
                parentEditBtn.onmouseleave = () => {
                    parentEditBtn.style.backgroundColor = "white";
                    parentEditBtn.style.color = primaryColor;
                    const svg = parentEditBtn.querySelector("svg path");
                    if (svg) svg.setAttribute("stroke", primaryColor);
                };
                parentEditBtn.onclick = (e) => {
                    e.stopPropagation();
                    ctx.setEditingSectionId(parentSection.sectionid);
                    showSectionModal();
                };
                
                const parentDeleteBtn = document.createElement("button");
                const dangerColor = DANGER_COLOR;
                parentDeleteBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                parentDeleteBtn.title = "Delete";
                parentDeleteBtn.style.cssText = `
                    padding: 6px;
                    background: white;
                    border: 1px solid #E5E7EB;
                    border-radius: 10px;
                    font-size: 13px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                `;
                parentDeleteBtn.onmouseenter = () => {
                    parentDeleteBtn.style.borderColor = dangerColor;
                    parentDeleteBtn.style.backgroundColor = "#FFF5F5";
                };
                parentDeleteBtn.onmouseleave = () => {
                    parentDeleteBtn.style.borderColor = "#E5E7EB";
                    parentDeleteBtn.style.backgroundColor = "white";
                };
                parentDeleteBtn.onclick = async (e) => {
                    e.stopPropagation();
                    if (await showConfirm(`Delete section "${parentSection.sectionname}" and all its sub-sections? This will also delete all field maps for these sections.`)) {
                        // Delete parent and all its children
                        const sectionIdsToDelete = [parentSection.sectionid, ...childSections.map(c => c.sectionid)];
                        const updatedSections = ctx.sections.filter(s => !sectionIdsToDelete.includes(s.sectionid));
                        const updatedFieldMaps = ctx.fieldMaps.filter(fm => !sectionIdsToDelete.includes(fm.sectionid));
                        ctx.setSections(updatedSections);
                        ctx.setFieldMaps(updatedFieldMaps);
                        ctx.setFields(syncFieldsFromFieldMaps(updatedFieldMaps));
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                parentButtons.appendChild(parentMoveUpBtn);
                parentButtons.appendChild(parentMoveDownBtn);
                parentButtons.appendChild(parentEditBtn);
                parentButtons.appendChild(parentDeleteBtn);
                parentHeader.appendChild(parentButtons);
                parentItem.appendChild(parentHeader);
                
                // Child sections container (collapsible)
                const childrenContainer = document.createElement("div");
                childrenContainer.id = `children-${parentSection.sectionid}`;
                childrenContainer.style.cssText = `
                    display: block;
                    padding: 8px 16px 16px 16px;
                    background: white;
                `;
                
                // Toggle expand/collapse
                parentHeader.onclick = () => {
                    const isExpanded = childrenContainer.style.display !== "none";
                    childrenContainer.style.display = isExpanded ? "none" : "block";
                    expandIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(90deg)";
                };
                
                // Default to expanded
                childrenContainer.style.display = "block";
                expandIcon.style.transform = "rotate(90deg)";
                
                // Update move button hover effects
                parentMoveUpBtn.onmouseenter = () => {
                    if (parentIndex > 0) {
                        parentMoveUpBtn.style.opacity = "0.8";
                    }
                };
                parentMoveUpBtn.onmouseleave = () => {
                    if (parentIndex > 0) {
                        parentMoveUpBtn.style.opacity = "1";
                    }
                };
                
                parentMoveDownBtn.onmouseenter = () => {
                    if (parentIndex < topLevelSections.length - 1) {
                        parentMoveDownBtn.style.opacity = "0.8";
                    }
                };
                parentMoveDownBtn.onmouseleave = () => {
                    if (parentIndex < topLevelSections.length - 1) {
                        parentMoveDownBtn.style.opacity = "1";
                    }
                };
                
                // Add child sections
                if (childSections.length === 0) {
                    const noChildrenMsg = document.createElement("div");
                    noChildrenMsg.textContent = "No sub-sections";
                    noChildrenMsg.style.cssText = `
                        padding: 12px;
                        text-align: center;
                        color: #9CA3AF;
                        font-size: 12px;
                        font-style: italic;
                        font-family: 'Inter', sans-serif;
                    `;
                    childrenContainer.appendChild(noChildrenMsg);
                } else {
                    childSections.forEach((childSection, childIndex) => {
                        const childItem = document.createElement("div");
                        childItem.style.cssText = `
                            padding: 12px 16px;
                            margin-bottom: 8px;
                            border: 1px solid #E5E7EB;
                            border-radius: 8px;
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            background: white;
                            margin-left: 24px;
                            transition: all 0.2s ease;
                        `;
                        childItem.onmouseenter = () => {
                            childItem.style.borderColor = primaryColor;
                            childItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
                        };
                        childItem.onmouseleave = () => {
                            childItem.style.borderColor = "#E5E7EB";
                            childItem.style.boxShadow = "none";
                        };
                        
                        const childInfo = document.createElement("div");
                        childInfo.style.cssText = "flex: 1;";
                        
                        const childName = document.createElement("div");
                        childName.textContent = childSection.sectionname;
                        childName.style.cssText = `
                            font-weight: 600;
                            font-size: 14px;
                            color: #1F2937;
                            margin-bottom: 4px;
                            font-family: 'Inter', sans-serif;
                        `;
                        childInfo.appendChild(childName);
                        childItem.appendChild(childInfo);
                        
                        // Child section buttons (with move up/down)
                        const childButtons = document.createElement("div");
                        childButtons.style.cssText = "display: flex; gap: 8px;";
                        
                        const childMoveUpBtn = document.createElement("button");
                        childMoveUpBtn.textContent = "â†‘";
                        childMoveUpBtn.title = "Move Up";
                        childMoveUpBtn.style.cssText = `
                            padding: 6px 10px;
                            background: white;
                            color: #1F2937;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: ${childIndex === 0 ? "not-allowed" : "pointer"};
                            opacity: ${childIndex === 0 ? "0.5" : "1"};
                            transition: all 0.2s ease;
                        `;
                        childMoveUpBtn.onclick = (e) => {
                            e.stopPropagation();
                            if (childIndex > 0) {
                                const temp = childSections[childIndex].sortorder;
                                childSections[childIndex].sortorder = childSections[childIndex - 1].sortorder;
                                childSections[childIndex - 1].sortorder = temp;
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        const childMoveDownBtn = document.createElement("button");
                        childMoveDownBtn.textContent = "â†“";
                        childMoveDownBtn.title = "Move Down";
                        childMoveDownBtn.style.cssText = `
                            padding: 6px 10px;
                            background: white;
                            color: #1F2937;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: ${childIndex === childSections.length - 1 ? "not-allowed" : "pointer"};
                            opacity: ${childIndex === childSections.length - 1 ? "0.5" : "1"};
                            transition: all 0.2s ease;
                        `;
                        childMoveDownBtn.onclick = (e) => {
                            e.stopPropagation();
                            if (childIndex < childSections.length - 1) {
                                const temp = childSections[childIndex].sortorder;
                                childSections[childIndex].sortorder = childSections[childIndex + 1].sortorder;
                                childSections[childIndex + 1].sortorder = temp;
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        const childEditBtn = document.createElement("button");
                        childEditBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        childEditBtn.title = "Edit";
                        childEditBtn.style.cssText = `
                            padding: 6px 12px;
                            background: white;
                            color: ${primaryColor};
                            border: none;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                        `;
                        childEditBtn.onmouseenter = () => {
                            childEditBtn.style.backgroundColor = primaryColor;
                            childEditBtn.style.color = "white";
                            const svg = childEditBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", "white");
                        };
                        childEditBtn.onmouseleave = () => {
                            childEditBtn.style.backgroundColor = "white";
                            childEditBtn.style.color = primaryColor;
                            const svg = childEditBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", primaryColor);
                        };
                        childEditBtn.onclick = (e) => {
                            e.stopPropagation();
                            ctx.setEditingSectionId(childSection.sectionid);
                            showSectionModal();
                        };
                        
                        const childDeleteBtn = document.createElement("button");
                        childDeleteBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        childDeleteBtn.title = "Delete";
                        childDeleteBtn.style.cssText = `
                            padding: 6px;
                            background: white;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                        `;
                        childDeleteBtn.onmouseenter = () => {
                            childDeleteBtn.style.borderColor = dangerColor;
                            childDeleteBtn.style.backgroundColor = "#FFF5F5";
                        };
                        childDeleteBtn.onmouseleave = () => {
                            childDeleteBtn.style.borderColor = "#E5E7EB";
                            childDeleteBtn.style.backgroundColor = "white";
                        };
                        childDeleteBtn.onclick = async (e) => {
                            e.stopPropagation();
                            if (await showConfirm(`Delete sub-section "${childSection.sectionname}"? This will also delete all field maps for this section.`)) {
                                const updatedSections = ctx.sections.filter(s => s.sectionid !== childSection.sectionid);
                                const updatedFieldMaps = ctx.fieldMaps.filter(fm => fm.sectionid !== childSection.sectionid);
                                ctx.setSections(updatedSections);
                                ctx.setFieldMaps(updatedFieldMaps);
                                ctx.setFields(syncFieldsFromFieldMaps(updatedFieldMaps));
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        childButtons.appendChild(childMoveUpBtn);
                        childButtons.appendChild(childMoveDownBtn);
                        childButtons.appendChild(childEditBtn);
                        childButtons.appendChild(childDeleteBtn);
                        childItem.appendChild(childButtons);
                        
                        childrenContainer.appendChild(childItem);
                    });
                }
                
                parentItem.appendChild(childrenContainer);
                sectionsList.appendChild(parentItem);
            });
            
            sectionDiv.appendChild(sectionsList);
        }
        
        container.appendChild(sectionDiv);
    }

    // Show section modal (same as Type2)
function showSectionModal(): void {
        const section = ctx.editingSectionId
            ? ctx.sections.find(s => s.sectionid === ctx.editingSectionId)!
            : {
                sectionid: generateGuid(),
                sectionname: "",
                templateid: ctx.template.templateid || generateGuid(),
                parentsectionid: null,
                sortorder: ctx.sections.length > 0 ? Math.max(...ctx.sections.map(s => s.sortorder)) + 1 : 1
            };
        
        const modal = document.createElement("div");
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            font-family: 'Inter', sans-serif;
        `;
        
        const modalContent = document.createElement("div");
        modalContent.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            width: 90%;
            max-width: 600px;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingSectionId ? "Edit Section" : "Add Section";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | null> = { ...section };
        
        // Auto-set template ID if not set
        if (!formData.templateid) {
            formData.templateid = ctx.template.templateid || generateGuid();
        }
        
        // Section Name field
        const sectionNameDiv = document.createElement("div");
        sectionNameDiv.style.cssText = "margin-bottom: 20px;";
        
        const sectionNameLabel = document.createElement("label");
        sectionNameLabel.textContent = "Section Name *";
        sectionNameLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        sectionNameDiv.appendChild(sectionNameLabel);
        
        const sectionNameInput = document.createElement("input");
        sectionNameInput.type = "text";
        sectionNameInput.value = String(formData.sectionname || "");
        sectionNameInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
        `;
        sectionNameInput.oninput = () => {
            formData.sectionname = sectionNameInput.value || null;
        };
        sectionNameDiv.appendChild(sectionNameInput);
        modalContent.appendChild(sectionNameDiv);
        
        // Parent Section selector (only top-level sections can be parents)
        const parentSectionDiv = document.createElement("div");
        parentSectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const parentSectionLabel = document.createElement("label");
        parentSectionLabel.textContent = "Parent Section (optional)";
        parentSectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        parentSectionDiv.appendChild(parentSectionLabel);
        
        const parentSectionSelect = document.createElement("select");
        parentSectionSelect.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
        `;
        
        // Add "None" option for top-level section
        const noneOption = document.createElement("option");
        noneOption.value = "";
        noneOption.textContent = "None (Top-level section)";
        noneOption.selected = !formData.parentsectionid;
        parentSectionSelect.appendChild(noneOption);
        
        // Get only top-level sections (sections without a parent) and exclude current section if editing
        const topLevelSections = ctx.sections.filter(s => 
            !s.parentsectionid && 
            (!ctx.editingSectionId || s.sectionid !== ctx.editingSectionId)
        );
        
        topLevelSections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            option.textContent = section.sectionname;
            if (formData.parentsectionid === section.sectionid) {
                option.selected = true;
            }
            parentSectionSelect.appendChild(option);
        });
        
        parentSectionSelect.onchange = () => {
            formData.parentsectionid = parentSectionSelect.value || null;
        };
        parentSectionDiv.appendChild(parentSectionSelect);
        modalContent.appendChild(parentSectionDiv);
        
        const buttons = document.createElement("div");
        buttons.style.cssText = `
            display: flex;
            gap: 12px;
            justify-content: flex-end;
            margin-top: 24px;
        `;
        
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = `
            padding: 8px 16px;
            background: white;
            color: #1F2937;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            transition: background-color 0.2s ease;
        `;
        cancelBtn.onmouseenter = () => {
            cancelBtn.style.backgroundColor = "#F5F5F7";
        };
        cancelBtn.onmouseleave = () => {
            cancelBtn.style.backgroundColor = "white";
        };
        cancelBtn.onclick = () => {
            document.body.removeChild(modal);
        };
        
        const primaryColor = PRIMARY_COLOR;
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 8px 16px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            transition: opacity 0.2s ease;
        `;
        saveBtn.onmouseenter = () => {
            saveBtn.style.opacity = "0.9";
        };
        saveBtn.onmouseleave = () => {
            saveBtn.style.opacity = "1";
        };
        saveBtn.onclick = async () => {
            if (!formData.sectionname) {
                await showAlert("Please fill in required fields");
                return;
            }
            
            // Ensure sectionid is set (auto-generated)
            if (!formData.sectionid) {
                formData.sectionid = generateGuid();
            }
            
            // Ensure templateid is set
            if (!formData.templateid) {
                formData.templateid = ctx.template.templateid || generateGuid();
            }
            
            if (ctx.editingSectionId) {
                const index = ctx.sections.findIndex(s => s.sectionid === ctx.editingSectionId);
                ctx.sections[index] = formData as unknown as Section;
            } else {
                ctx.sections.push(formData as unknown as Section);
            }
            
            document.body.removeChild(modal);
            ctx.setEditingSectionId(null);
            ctx.render();
            ctx.updateOutput();
        };
        
        buttons.appendChild(cancelBtn);
        buttons.appendChild(saveBtn);
        modalContent.appendChild(buttons);
        
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
        
        modal.onclick = (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        };
    }



    // Render field maps management
function renderFieldMaps(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const fieldMapsDiv = document.createElement("div");
        fieldMapsDiv.style.cssText = `
            max-width: 1200px;
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        
        if (ctx.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "Please add sections first before mapping fields.";
            emptyMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            fieldMapsDiv.appendChild(emptyMsg);
            container.appendChild(fieldMapsDiv);
            return;
        }
        
        // Get only sub-sections (sections with a parent)
        const subSections = ctx.sections.filter(s => s.parentsectionid);
        if (subSections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "Please add sub-sections first. Field maps can only be created for sub-sections.";
            emptyMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            fieldMapsDiv.appendChild(emptyMsg);
            container.appendChild(fieldMapsDiv);
            return;
        }
        
        // Create hierarchical display with parent sections and sub-sections
        const sectionsMap = new Map<string, Section>();
        ctx.sections.forEach(s => sectionsMap.set(s.sectionid, s));
        
        const fieldsMap = new Map<string, Field>();
        ctx.fields.forEach(f => fieldsMap.set(f.fieldid, f));
        
        // Group field maps by section
        const fieldMapsBySection = new Map<string, FieldMap[]>();
        ctx.fieldMaps.forEach(fm => {
            if (!fieldMapsBySection.has(fm.sectionid)) {
                fieldMapsBySection.set(fm.sectionid, []);
            }
            fieldMapsBySection.get(fm.sectionid)!.push(fm);
        });
        
        // Get top-level sections
        const topLevelSections = ctx.sections
            .filter(s => !s.parentsectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        topLevelSections.forEach(parentSection => {
            // Get sub-sections for this parent
            const childSections = ctx.sections
                .filter(s => s.parentsectionid === parentSection.sectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            if (childSections.length === 0) return; // Skip if no sub-sections
            
            // Parent section header
            const parentItem = document.createElement("div");
            parentItem.style.cssText = `
                border: 1px solid #E5E7EB;
                border-radius: 12px;
                background: white;
                margin-bottom: 24px;
                overflow: hidden;
                transition: all 0.2s ease;
            `;
            const primaryColor = PRIMARY_COLOR;
            parentItem.onmouseenter = () => {
                parentItem.style.borderColor = primaryColor;
                parentItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
            };
            parentItem.onmouseleave = () => {
                parentItem.style.borderColor = "#E5E7EB";
                parentItem.style.boxShadow = "none";
            };
            
            const parentHeader = document.createElement("div");
            parentHeader.style.cssText = `
                padding: 16px;
                background: #F5F5F7;
                font-weight: 600;
                font-size: 16px;
                color: #1F2937;
                border-bottom: 1px solid #E5E7EB;
                font-family: 'Inter', sans-serif;
            `;
            parentHeader.textContent = parentSection.sectionname;
            parentItem.appendChild(parentHeader);
            
            // Sub-sections container
            childSections.forEach(childSection => {
                const sectionFieldMaps = (fieldMapsBySection.get(childSection.sectionid) || []).sort((a, b) => a.sortorder - b.sortorder);
                
                const childSectionDiv = document.createElement("div");
                childSectionDiv.style.cssText = `
                    padding: 16px;
                    border-bottom: 1px solid #e5e5e7;
                    background: white;
                `;
                
                // Sub-section header with Add Field button
                const childHeader = document.createElement("div");
                childHeader.style.cssText = `
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 12px;
                    padding-bottom: 8px;
                    border-bottom: 1px dashed #e5e5e7;
                `;
                
                const childTitle = document.createElement("div");
                childTitle.textContent = childSection.sectionname;
                childTitle.style.cssText = `
                    font-weight: 600;
                    font-size: 14px;
                    color: #1F2937;
                    font-family: 'Inter', sans-serif;
                `;
                childHeader.appendChild(childTitle);
                
                const addFieldBtn = document.createElement("button");
                addFieldBtn.textContent = "+ Add Field";
                addFieldBtn.style.cssText = `
                    padding: 6px 12px;
                    background: ${primaryColor};
                    color: white;
                    border: none;
                    border-radius: 8px;
                    font-size: 12px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                `;
                addFieldBtn.onmouseenter = () => {
                    addFieldBtn.style.opacity = "0.9";
                };
                addFieldBtn.onmouseleave = () => {
                    addFieldBtn.style.opacity = "1";
                };
                addFieldBtn.onclick = () => {
                    ctx.setEditingFieldMapId(null);
                    showFieldMapModal(childSection.sectionid);
                };
                childHeader.appendChild(addFieldBtn);
                childSectionDiv.appendChild(childHeader);
                
                // Field maps for this sub-section
                if (sectionFieldMaps.length === 0) {
                    const emptyMsg = document.createElement("div");
                    emptyMsg.textContent = "No fields mapped. Click 'Add Field' to map a field.";
                    emptyMsg.style.cssText = `
                        padding: 12px;
                        text-align: center;
                        color: #9CA3AF;
                        font-size: 12px;
                        font-style: italic;
                        font-family: 'Inter', sans-serif;
                        background: #F9FAFB;
                        border-radius: 4px;
                    `;
                    childSectionDiv.appendChild(emptyMsg);
                } else {
                    sectionFieldMaps.forEach((fieldMap, index) => {
                        const field = fieldsMap.get(fieldMap.fieldid);
                        if (!field) return;
                        
                        const fieldMapItem = document.createElement("div");
                        fieldMapItem.style.cssText = `
                            padding: 12px 16px;
                            margin-bottom: 8px;
                            border: 1px solid #E5E7EB;
                            border-radius: 8px;
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            background: #F9FAFB;
                            transition: all 0.2s ease;
                        `;
                        fieldMapItem.onmouseenter = () => {
                            fieldMapItem.style.borderColor = primaryColor;
                            fieldMapItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
                        };
                        fieldMapItem.onmouseleave = () => {
                            fieldMapItem.style.borderColor = "#E5E7EB";
                            fieldMapItem.style.boxShadow = "none";
                        };
                        
                        const fieldMapInfo = document.createElement("div");
                        fieldMapInfo.style.cssText = `
                            flex: 1;
                            text-align: left;
                        `;
                        
                        const fieldName = document.createElement("div");
                        fieldName.textContent = field.fieldlabel;
                        fieldName.style.cssText = `
                            font-weight: 600;
                            font-size: 14px;
                            color: #1F2937;
                            margin-bottom: 4px;
                            font-family: 'Inter', sans-serif;
                            text-align: left;
                        `;
                        fieldMapInfo.appendChild(fieldName);
                        
                        const details = document.createElement("div");
                        // Check if fieldtype is "master" and show options value
                        const isMasterItem = field.fieldtype === "master";
                        const displayType = isMasterItem ? `master (${field.options || ""})` : field.fieldtype;
                        details.textContent = `Type: ${displayType}`;
                        details.style.cssText = `
                            font-size: 12px;
                            color: #6B7280;
                            font-family: 'Inter', sans-serif;
                            text-align: left;
                        `;
                        fieldMapInfo.appendChild(details);
                        fieldMapItem.appendChild(fieldMapInfo);
                        
                        // Buttons
                        const buttons = document.createElement("div");
                        buttons.style.cssText = "display: flex; gap: 6px;";
                        
                        const moveUpBtn = document.createElement("button");
                        moveUpBtn.textContent = "â†‘";
                        moveUpBtn.title = "Move Up";
                        moveUpBtn.style.cssText = `
                            padding: 6px 10px;
                            background: white;
                            color: #1F2937;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: ${index === 0 ? "not-allowed" : "pointer"};
                            opacity: ${index === 0 ? "0.5" : "1"};
                            transition: all 0.2s ease;
                        `;
                        moveUpBtn.onclick = () => {
                            if (index > 0) {
                                const temp = sectionFieldMaps[index].sortorder;
                                sectionFieldMaps[index].sortorder = sectionFieldMaps[index - 1].sortorder;
                                sectionFieldMaps[index - 1].sortorder = temp;
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        const moveDownBtn = document.createElement("button");
                        moveDownBtn.textContent = "â†“";
                        moveDownBtn.title = "Move Down";
                        moveDownBtn.style.cssText = `
                            padding: 6px 10px;
                            background: white;
                            color: #1F2937;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: ${index === sectionFieldMaps.length - 1 ? "not-allowed" : "pointer"};
                            opacity: ${index === sectionFieldMaps.length - 1 ? "0.5" : "1"};
                            transition: all 0.2s ease;
                        `;
                        moveDownBtn.onclick = () => {
                            if (index < sectionFieldMaps.length - 1) {
                                const temp = sectionFieldMaps[index].sortorder;
                                sectionFieldMaps[index].sortorder = sectionFieldMaps[index + 1].sortorder;
                                sectionFieldMaps[index + 1].sortorder = temp;
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        const editBtn = document.createElement("button");
                        editBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        editBtn.title = "Edit";
                        editBtn.style.cssText = `
                            padding: 6px 12px;
                            background: white;
                            color: ${primaryColor};
                            border: none;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                        `;
                        editBtn.onmouseenter = () => {
                            editBtn.style.backgroundColor = primaryColor;
                            editBtn.style.color = "white";
                            const svg = editBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", "white");
                        };
                        editBtn.onmouseleave = () => {
                            editBtn.style.backgroundColor = "white";
                            editBtn.style.color = primaryColor;
                            const svg = editBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", primaryColor);
                        };
                        editBtn.onclick = () => {
                            ctx.setEditingFieldMapId(fieldMap.sectionfieldmapid);
                            showFieldMapModal(childSection.sectionid);
                        };
                        
                        const deleteBtn = document.createElement("button");
                        const dangerColor = DANGER_COLOR;
                        deleteBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        deleteBtn.title = "Delete";
                        deleteBtn.style.cssText = `
                            padding: 6px;
                            background: white;
                            border: 1px solid #E5E7EB;
                            border-radius: 10px;
                            font-size: 13px;
                            font-weight: 500;
                            font-family: 'Inter', sans-serif;
                            cursor: pointer;
                            transition: all 0.2s ease;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                        `;
                        deleteBtn.onmouseenter = () => {
                            deleteBtn.style.borderColor = dangerColor;
                            deleteBtn.style.backgroundColor = "#FFF5F5";
                        };
                        deleteBtn.onmouseleave = () => {
                            deleteBtn.style.borderColor = "#E5E7EB";
                            deleteBtn.style.backgroundColor = "white";
                        };
                        deleteBtn.onclick = async () => {
                            if (await showConfirm(`Delete field map for "${field.fieldlabel}"?`)) {
                                const updatedFieldMaps = ctx.fieldMaps.filter(fm => fm.sectionfieldmapid !== fieldMap.sectionfieldmapid);
                                ctx.setFieldMaps(updatedFieldMaps);
                                ctx.setFields(syncFieldsFromFieldMaps(updatedFieldMaps));
                                ctx.render();
                                ctx.updateOutput();
                            }
                        };
                        
                        buttons.appendChild(moveUpBtn);
                        buttons.appendChild(moveDownBtn);
                        buttons.appendChild(editBtn);
                        buttons.appendChild(deleteBtn);
                        fieldMapItem.appendChild(buttons);
                        
                        childSectionDiv.appendChild(fieldMapItem);
                    });
                }
                
                parentItem.appendChild(childSectionDiv);
            });
            
            fieldMapsDiv.appendChild(parentItem);
        });
        
        container.appendChild(fieldMapsDiv);
    }

    // Show field map modal
function showFieldMapModal(preSelectedSectionId?: string): void {
        const existingFieldMap = ctx.editingFieldMapId
            ? ctx.fieldMaps.find(fm => fm.sectionfieldmapid === ctx.editingFieldMapId)
            : null;
        
        // Get only sub-sections (sections with a parent)
        const subSections = ctx.sections.filter(s => s.parentsectionid);
        const defaultSubSectionId = preSelectedSectionId || (subSections.length > 0 ? subSections[0].sectionid : "");
        
        // Calculate initial sort order for new field maps
        let initialSortOrder = 1;
        if (!existingFieldMap && defaultSubSectionId) {
            const existingMapsForSection = ctx.fieldMaps.filter(fm => fm.sectionid === defaultSubSectionId);
            initialSortOrder = existingMapsForSection.length > 0 ? Math.max(...existingMapsForSection.map(fm => fm.sortorder)) + 1 : 1;
        }
        
        const fieldMap = existingFieldMap || {
            sectionfieldmapid: generateGuid(),
            sectionid: defaultSubSectionId,
            fieldid: "",
            sortorder: initialSortOrder,
            fieldlabel: "",
            fieldtype: "text",
            options: null,
            placeholders: null,
            unit: null,
            minvalue: null,
            maxvalue: null,
            isrequired: false
        };

        const isNewFieldMapModal = !ctx.editingFieldMapId;
        const fieldMapsSnapshotAtOpen: FieldMap[] | null = isNewFieldMapModal
            ? ctx.fieldMaps.map((fm) => ({ ...fm }))
            : null;
        
        const modal = document.createElement("div");
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            font-family: 'Inter', sans-serif;
        `;
        
        const modalContent = document.createElement("div");
        modalContent.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            width: 90%;
            max-width: 600px;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingFieldMapId ? "Edit Field Map" : "Add Field Map";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        modalContent.appendChild(title);
        
        const formData: Partial<FieldMap> & { [key: string]: any } = { ...fieldMap };
        // Modal binds placeholdertext; persisted field maps use placeholders
        formData.placeholdertext = formData.placeholdertext ?? formData.placeholders ?? null;

        // If creating a new field map (not editing) and no fields exist, reset field properties for new field creation
        if (!existingFieldMap && ctx.fields.length === 0) {
            formData.fieldlabel = "";
            formData.fieldtype = "text";
            formData.options = null;
            formData.placeholdertext = null;
            formData.placeholders = null;
            formData.unit = null;
            formData.minvalue = null;
            formData.maxvalue = null;
            formData.isrequired = false;
        }
        
        // Section selector
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const sectionLabel = document.createElement("label");
        sectionLabel.textContent = "Section *";
        sectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        sectionDiv.appendChild(sectionLabel);
        
        const sectionSelect = document.createElement("select");
        sectionSelect.id = "fieldmap-section-select";
        sectionSelect.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
            text-align: left;
        `;
        
        // Only show sub-sections (sections with a parent)
        subSections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            // Show parent section name for context
            const parentSection = ctx.sections.find(s => s.sectionid === section.parentsectionid);
            const displayName = parentSection ? `${parentSection.sectionname} > ${section.sectionname}` : section.sectionname;
            option.textContent = displayName;
            if (String(formData.sectionid) === section.sectionid) {
                option.selected = true;
            }
            sectionSelect.appendChild(option);
        });
        
        sectionSelect.onchange = () => {
            formData.sectionid = sectionSelect.value;
            // Auto-calculate sort order when section changes (only for new field maps, not when editing)
            if (!ctx.editingFieldMapId) {
                const existingMaps = ctx.fieldMaps.filter(fm => fm.sectionid === sectionSelect.value);
                formData.sortorder = existingMaps.length > 0 ? Math.max(...existingMaps.map(fm => fm.sortorder)) + 1 : 1;
            }
        };
        sectionDiv.appendChild(sectionSelect);
        modalContent.appendChild(sectionDiv);
        
        // Field selection mode (existing or new)
        const fieldModeDiv = document.createElement("div");
        fieldModeDiv.style.cssText = "margin-bottom: 20px;";
        
        const fieldModeLabel = document.createElement("label");
        fieldModeLabel.textContent = "Field *";
        fieldModeLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        fieldModeDiv.appendChild(fieldModeLabel);
        
        // Tab Container
        const tabsContainer = document.createElement("div");
        tabsContainer.style.cssText = `
            display: flex;
            border-bottom: 2px solid #e5e5e7;
            margin-bottom: 20px;
            gap: 0;
        `;
        
        const hasExistingFields = ctx.fields.length > 0;
        const tabPrimaryColor = PRIMARY_COLOR;
        
        // Create New Tab (Default Active)
        const createNewTab = document.createElement("button");
        createNewTab.type = "button";
        createNewTab.id = "tab-create-new";
        createNewTab.textContent = "Create New";
        createNewTab.style.cssText = `
            flex: 1;
            padding: 12px 20px;
            background: transparent;
            border: none;
            border-bottom: 3px solid ${tabPrimaryColor};
            color: ${tabPrimaryColor};
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        // Use Existing Tab
        const useExistingTab = document.createElement("button");
        useExistingTab.type = "button";
        useExistingTab.id = "tab-use-existing";
        useExistingTab.textContent = "Use Existing";
        useExistingTab.style.cssText = `
            flex: 1;
            padding: 12px 20px;
            background: transparent;
            border: none;
            border-bottom: 3px solid transparent;
            color: ${hasExistingFields ? "#86868b" : "#c0c0c0"};
            font-size: 14px;
            font-weight: 600;
            cursor: ${hasExistingFields ? "pointer" : "not-allowed"};
            transition: all 0.2s ease;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            opacity: ${hasExistingFields ? "1" : "0.6"};
        `;
        if (!hasExistingFields) {
            useExistingTab.disabled = true;
        }
        
        tabsContainer.appendChild(createNewTab);
        tabsContainer.appendChild(useExistingTab);
        
        // Hide tabs when editing (no need to show "Use Existing" option)
        if (existingFieldMap) {
            tabsContainer.style.display = "none";
        }
        
        fieldModeDiv.appendChild(tabsContainer);
        
        // Field selector (for existing fields)
        const fieldSelectDiv = document.createElement("div");
        fieldSelectDiv.id = "field-select-container";
        fieldSelectDiv.style.cssText = `margin-bottom: 20px; display: none;`;
        
        const fieldSelect = document.createElement("select");
        fieldSelect.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
            text-align: left;
        `;
        
        // Add empty option
        const emptyOption = document.createElement("option");
        emptyOption.value = "";
        emptyOption.textContent = "-- Select Field --";
        fieldSelect.appendChild(emptyOption);
        
        ctx.fields.forEach(field => {
            const option = document.createElement("option");
            option.value = field.fieldid;
            // Check if fieldtype is "master" and show options value
            const isMasterItem = field.fieldtype === "master";
            const displayType = isMasterItem ? `master (${field.options || ""})` : field.fieldtype;
            option.textContent = `${field.fieldlabel} (${displayType})`;
            if (String(formData.fieldid) === field.fieldid) {
                option.selected = true;
            }
            fieldSelect.appendChild(option);
        });
        
        fieldSelect.onchange = () => {
            formData.fieldid = fieldSelect.value;
            // Update field properties from selected field
            const selectedField = ctx.fields.find(f => f.fieldid === fieldSelect.value);
            if (selectedField) {
                formData.fieldlabel = selectedField.fieldlabel;
                formData.fieldtype = selectedField.fieldtype;
                formData.options = selectedField.options || null;
                formData.placeholders = selectedField.placeholdertext || null;
                formData.unit = selectedField.unit || null;
                formData.minvalue = selectedField.minvalue || null;
                formData.maxvalue = selectedField.maxvalue || null;
                formData.isrequired = selectedField.isrequired;
                
                // Show/hide master items dropdown based on field type
                const existingMasterDiv = fieldModeDiv.querySelector("#master-items-dropdown-container");
                if (selectedField.fieldtype === "master") {
                    // Show master items dropdown
                    if (!existingMasterDiv) {
                        const masterItemsDiv = createMasterItemsDropdown(fieldModeDiv, formData);
                        fieldSelectDiv.insertAdjacentElement("afterend", masterItemsDiv);
                    } else {
                        (existingMasterDiv as HTMLElement).style.display = "block";
                    }
                    // Set the selected value from options
                    if (formData.options) {
                        setTimeout(() => {
                            const masterSelect = fieldModeDiv.querySelector("#master-items-select") as HTMLSelectElement;
                            if (masterSelect) {
                                masterSelect.value = String(formData.options);
                            }
                        }, 0);
                    }
                } else {
                    // Hide master items dropdown when other field types are selected
                    if (existingMasterDiv) {
                        (existingMasterDiv as HTMLElement).style.display = "none";
                    }
                }
            }
        };
        
        fieldSelectDiv.appendChild(fieldSelect);
        fieldModeDiv.appendChild(fieldSelectDiv);
        
        // Field creation form (for new fields)
        const fieldCreateDiv = document.createElement("div");
        fieldCreateDiv.id = "field-create-container";
        fieldCreateDiv.style.cssText = `display: block;`;
        
        // Field creation fields will be added here dynamically
        const fieldCreateFields = [
            { key: "fieldlabel", label: "Field Label", type: "text", required: true },
            { key: "fieldtype", label: "Field Type", type: "select", required: true }
        ];
        
        fieldCreateFields.forEach(field => {
            const fieldDiv = document.createElement("div");
            fieldDiv.style.cssText = "margin-bottom: 20px;";
            
            const label = document.createElement("label");
            label.textContent = field.label + (field.required ? " *" : "");
            label.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 500;
                color: #6B7280;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
            `;
            fieldDiv.appendChild(label);
            
            if (field.type === "select" && field.key === "fieldtype") {
                const select = document.createElement("select");
                select.id = "new-field-type-select";
                select.style.cssText = `
                    width: 100%;
                    height: 38px;
                    padding: 5px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    background: white;
                    color: #1F2937;
                    box-sizing: border-box;
                    text-align: left;
                `;
                [...FIELD_TYPES].sort((a, b) => a.localeCompare(b)).forEach(type => {
                    const option = document.createElement("option");
                    option.value = type;
                    option.textContent = type;
                    if (String(formData.fieldtype || "text") === type) {
                        option.selected = true;
                    }
                    select.appendChild(option);
                });
                select.onchange = () => {
                    const previousFieldType = formData.fieldtype;
                    formData.fieldtype = select.value;
                    // Show/hide master items dropdown
                    const existingMasterDiv = fieldCreateDiv.querySelector("#master-items-dropdown-container");
                    if (select.value === "master") {
                        // Show master items dropdown
                        if (!existingMasterDiv) {
                            const masterItemsDiv = createMasterItemsDropdown(fieldCreateDiv, formData);
                            fieldDiv.insertAdjacentElement("afterend", masterItemsDiv);
                        } else {
                            (existingMasterDiv as HTMLElement).style.display = "block";
                        }
                        // Hide options field when master is selected (master items dropdown replaces it)
                        const optionsContainer = fieldCreateDiv.querySelector("#new-field-options-container");
                        if (optionsContainer) {
                            (optionsContainer as HTMLElement).style.display = "none";
                        }
                    } else {
                        // Hide master items dropdown when other field types are selected
                        if (existingMasterDiv) {
                            (existingMasterDiv as HTMLElement).style.display = "none";
                        }
                        if (previousFieldType === "master") {
                            formData.options = null;
                        }
                    }
                    
                    // Show/hide additional fields based on field type
                    additionalFields.forEach(af => {
                        const afContainer = fieldCreateDiv.querySelector(`#new-field-${af.key}-container`) as HTMLElement;
                        if (afContainer) {
                            // Don't show options field for master type (master items dropdown is used instead)
                            if (af.key === "options" && select.value === "master") {
                                afContainer.style.display = "none";
                            } else if (af.showFor.includes("all") || af.showFor.includes(select.value)) {
                                afContainer.style.display = "block";
                            } else {
                                afContainer.style.display = "none";
                            }
                        }
                    });
                };
                fieldDiv.appendChild(select);
            } else {
                const input = document.createElement("input");
                input.type = field.type;
                input.id = `new-field-${field.key}`;
                input.value = String(formData[field.key] || "");
                input.style.cssText = `
                    width: 100%;
                    height: 38px;
                    padding: 5px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    background: white;
                    color: #1F2937;
                    box-sizing: border-box;
                    text-align: left;
                `;
                input.oninput = () => {
                    formData[field.key] = input.value;
                };
                fieldDiv.appendChild(input);
            }
            
            fieldCreateDiv.appendChild(fieldDiv);
        });
        
        // Additional fields for new field creation
        const additionalFields = [
            { key: "options", label: "Options (comma-separated for dropdown)", type: "text", showFor: ["dropdown"] },
            { key: "placeholdertext", label: "Placeholder Text", type: "text", showFor: ["all"] },
            { key: "unit", label: "Unit", type: "text", showFor: ["number"] },
            { key: "minvalue", label: "Min Value", type: "text", showFor: ["number"] },
            { key: "maxvalue", label: "Max Value", type: "text", showFor: ["number"] }
        ];
        
        additionalFields.forEach(field => {
            const fieldDiv = document.createElement("div");
            fieldDiv.id = `new-field-${field.key}-container`;
            fieldDiv.style.cssText = `margin-bottom: 20px; display: none;`;
            
            const label = document.createElement("label");
            label.textContent = field.label;
            label.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 500;
                color: #6B7280;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
            `;
            fieldDiv.appendChild(label);
            
            const input = document.createElement("input");
            input.type = field.type;
            input.id = `new-field-${field.key}`;
            input.value = String(formData[field.key] || "");
            input.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                color: #1F2937;
                box-sizing: border-box;
                text-align: left;
            `;
            input.oninput = () => {
                formData[field.key] = input.value || null;
            };
            fieldDiv.appendChild(input);
            fieldCreateDiv.appendChild(fieldDiv);
        });
        
        // Required checkbox for new field
        const requiredDiv = document.createElement("div");
        requiredDiv.id = "new-field-required-container";
        requiredDiv.style.cssText = `
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            justify-content: flex-start;
        `;
        
        const requiredLabel = document.createElement("label");
        requiredLabel.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            margin: 0;
            width: auto;
        `;
        
        const requiredCheckbox = document.createElement("input");
        requiredCheckbox.type = "checkbox";
        requiredCheckbox.id = "new-field-required";
        requiredCheckbox.checked = Boolean(formData.isrequired) || false;
        const checkboxPrimaryColor = PRIMARY_COLOR;
        requiredCheckbox.style.cssText = `
            margin: 0;
            cursor: pointer;
            width: 18px;
            height: 18px;
            accent-color: ${checkboxPrimaryColor};
        `;
        requiredCheckbox.onchange = () => {
            formData.isrequired = requiredCheckbox.checked;
        };
        
        requiredLabel.appendChild(requiredCheckbox);
        requiredLabel.appendChild(document.createTextNode("Required"));
        requiredDiv.appendChild(requiredLabel);
        fieldCreateDiv.appendChild(requiredDiv);
        
        fieldModeDiv.appendChild(fieldCreateDiv);
        modalContent.appendChild(fieldModeDiv);
        
        // Declare addAnotherBtn variable early so it can be referenced in tab handlers
        let addAnotherBtn: HTMLButtonElement | null = null;
        
        // Function to switch tabs
        const switchTab = (activeTab: "create" | "existing") => {
            const switchTabPrimaryColor = PRIMARY_COLOR;
            
            if (activeTab === "create") {
                // Activate Create New tab
                createNewTab.style.borderBottomColor = switchTabPrimaryColor;
                createNewTab.style.color = switchTabPrimaryColor;
                useExistingTab.style.borderBottomColor = "transparent";
                useExistingTab.style.color = hasExistingFields ? "#86868b" : "#c0c0c0";
                
                // Show create form, hide existing selector
                fieldSelectDiv.style.display = "none";
                fieldCreateDiv.style.display = "block";
                formData._fieldMode = "new";
                formData.fieldid = ""; // Clear fieldid for new field
                
                // Show "Add Another" button when creating new field (if not editing)
                if (addAnotherBtn && !ctx.editingFieldMapId) {
                    addAnotherBtn.style.display = "block";
                }
                
                // Reset all field properties for new field creation
                formData.fieldlabel = "";
                formData.fieldtype = "text";
                formData.options = null;
                formData.placeholdertext = null;
                formData.placeholders = null;
                formData.unit = null;
                formData.minvalue = null;
                formData.maxvalue = null;
                formData.isrequired = false;
                
                // Reset input fields in the UI
                const fieldLabelInput = fieldCreateDiv.querySelector("#new-field-fieldlabel") as HTMLInputElement;
                if (fieldLabelInput) fieldLabelInput.value = "";
                
                const fieldTypeSelect = fieldCreateDiv.querySelector("#new-field-type-select") as HTMLSelectElement;
                if (fieldTypeSelect) {
                    fieldTypeSelect.value = "text";
                    // Trigger change to update visibility of additional fields
                    fieldTypeSelect.dispatchEvent(new Event("change"));
                }
                
                const optionsInput = fieldCreateDiv.querySelector("#new-field-options") as HTMLInputElement;
                if (optionsInput) optionsInput.value = "";
                
                const placeholderInput = fieldCreateDiv.querySelector("#new-field-placeholdertext") as HTMLInputElement;
                if (placeholderInput) placeholderInput.value = "";
                
                const unitInput = fieldCreateDiv.querySelector("#new-field-unit") as HTMLInputElement;
                if (unitInput) unitInput.value = "";
                
                const minValueInput = fieldCreateDiv.querySelector("#new-field-minvalue") as HTMLInputElement;
                if (minValueInput) minValueInput.value = "";
                
                const maxValueInput = fieldCreateDiv.querySelector("#new-field-maxvalue") as HTMLInputElement;
                if (maxValueInput) maxValueInput.value = "";
                
                const requiredCheckbox = fieldCreateDiv.querySelector("#new-field-required") as HTMLInputElement;
                if (requiredCheckbox) requiredCheckbox.checked = false;
                
                // Remove master items dropdown if it exists
                const masterItemsDiv = fieldCreateDiv.querySelector("#master-items-dropdown-container");
                if (masterItemsDiv) masterItemsDiv.remove();
            } else {
                // Activate Use Existing tab
                useExistingTab.style.borderBottomColor = switchTabPrimaryColor;
                useExistingTab.style.color = switchTabPrimaryColor;
                createNewTab.style.borderBottomColor = "transparent";
                createNewTab.style.color = "#86868b";
                
                // Show existing selector, hide create form
                fieldSelectDiv.style.display = "block";
                fieldCreateDiv.style.display = "none";
                formData._fieldMode = "existing";
                
                // Hide "Add Another" button when using existing field
                if (addAnotherBtn) {
                    addAnotherBtn.style.display = "none";
                }
            }
        };
        
        // Tab click handlers
        createNewTab.onclick = () => {
            if (!createNewTab.disabled) {
                switchTab("create");
            }
        };
        
        useExistingTab.onclick = () => {
            if (!useExistingTab.disabled && hasExistingFields) {
                switchTab("existing");
            }
        };
        
        // Hover effects
        createNewTab.onmouseenter = () => {
            if (createNewTab.style.color !== tabPrimaryColor) {
                createNewTab.style.color = "#1d1d1f";
            }
        };
        createNewTab.onmouseleave = () => {
            if (createNewTab.style.color !== tabPrimaryColor) {
                createNewTab.style.color = "#86868b";
            }
        };
        
        useExistingTab.onmouseenter = () => {
            if (hasExistingFields && useExistingTab.style.color !== tabPrimaryColor) {
                useExistingTab.style.color = "#1d1d1f";
            }
        };
        useExistingTab.onmouseleave = () => {
            if (hasExistingFields && useExistingTab.style.color !== tabPrimaryColor) {
                useExistingTab.style.color = "#86868b";
            }
        };
        
        // Initialize field mode
        // When editing, always show the form with data pre-populated (like Type4)
        if (existingFieldMap) {
            // Always show the field creation form when editing (not the selector)
            formData._fieldMode = "new";
            fieldSelectDiv.style.display = "none";
            fieldCreateDiv.style.display = "block";
            
            // Populate the form fields with existing field map data
            const fieldLabelInput = fieldCreateDiv.querySelector("#new-field-fieldlabel") as HTMLInputElement;
            if (fieldLabelInput) fieldLabelInput.value = formData.fieldlabel || "";
            
            const fieldTypeSelect = fieldCreateDiv.querySelector("#new-field-type-select") as HTMLSelectElement;
            if (fieldTypeSelect) {
                fieldTypeSelect.value = formData.fieldtype || "text";
                fieldTypeSelect.dispatchEvent(new Event("change"));
            }
            
            const optionsInput = fieldCreateDiv.querySelector("#new-field-options") as HTMLInputElement;
            if (optionsInput) optionsInput.value = formData.options || "";
            
            const placeholderInput = fieldCreateDiv.querySelector("#new-field-placeholdertext") as HTMLInputElement;
            if (placeholderInput) placeholderInput.value = formData.placeholdertext || "";
            
            const unitInput = fieldCreateDiv.querySelector("#new-field-unit") as HTMLInputElement;
            if (unitInput) unitInput.value = formData.unit || "";
            
            const minValueInput = fieldCreateDiv.querySelector("#new-field-minvalue") as HTMLInputElement;
            if (minValueInput) minValueInput.value = formData.minvalue || "";
            
            const maxValueInput = fieldCreateDiv.querySelector("#new-field-maxvalue") as HTMLInputElement;
            if (maxValueInput) maxValueInput.value = formData.maxvalue || "";
            
            const requiredCheckbox = fieldCreateDiv.querySelector("#new-field-required") as HTMLInputElement;
            if (requiredCheckbox) requiredCheckbox.checked = Boolean(formData.isrequired);
            
            // Handle master items dropdown for editing fields with type "master"
            // The field type change event will create it, but we need to set the value after
            if (String(formData.fieldtype) === "master" && formData.options) {
                setTimeout(() => {
                    const masterSelect = fieldCreateDiv.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect) {
                        masterSelect.value = String(formData.options);
                    }
                }, 200);
            }
        } else {
            formData._fieldMode = "new";
        }
        
        // Add master items dropdown if field type is "master" and using new field (create or edit)
        if (formData._fieldMode === "new" && String(formData.fieldtype) === "master" && !existingFieldMap) {
            // Only for new field maps (not editing), create master items dropdown
            const existingMasterDiv = fieldCreateDiv.querySelector("#master-items-dropdown-container");
            if (!existingMasterDiv) {
                const masterItemsDiv = createMasterItemsDropdown(fieldCreateDiv, formData);
                fieldCreateDiv.appendChild(masterItemsDiv);
            }
            // Set the selected value from options
            if (formData.options) {
                setTimeout(() => {
                    const masterSelect = fieldCreateDiv.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect) {
                        masterSelect.value = String(formData.options);
                    }
                }, 0);
            }
        }
        
        // Master items dropdown for existing fields will be handled by fieldSelect.onchange handler
        // This ensures it's shown correctly when editing
        
        // Show/hide additional fields based on initial field type
        if (formData._fieldMode === "new") {
            const initialFieldType = String(formData.fieldtype || "text");
            additionalFields.forEach(af => {
                const afContainer = fieldCreateDiv.querySelector(`#new-field-${af.key}-container`) as HTMLElement;
                if (afContainer) {
                    if (af.showFor.includes("all") || af.showFor.includes(initialFieldType)) {
                        afContainer.style.display = "block";
                    }
                }
            });
        }
        
        const revertNewFieldMapSessionIfNeeded = (): void => {
            if (fieldMapsSnapshotAtOpen) {
                const restored = fieldMapsSnapshotAtOpen.map((fm) => ({ ...fm }));
                ctx.setFieldMaps(restored);
                ctx.setFields(syncFieldsFromFieldMaps(restored));
                ctx.updateOutput();
            }
        };

        const dismissFieldMapModal = (revertNewFieldSession: boolean): void => {
            if (revertNewFieldSession) revertNewFieldMapSessionIfNeeded();
            document.body.removeChild(modal);
            ctx.setEditingFieldMapId(null);
            ctx.render();
        };

        // Buttons
        const buttons = document.createElement("div");
        buttons.style.cssText = `
            display: flex;
            gap: 12px;
            justify-content: flex-end;
            margin-top: 24px;
        `;
        
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = `
            padding: 8px 16px;
            background: white;
            color: #1F2937;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            transition: background-color 0.2s ease;
        `;
        cancelBtn.onmouseenter = () => {
            cancelBtn.style.backgroundColor = "#F5F5F7";
        };
        cancelBtn.onmouseleave = () => {
            cancelBtn.style.backgroundColor = "white";
        };
        cancelBtn.onclick = () => dismissFieldMapModal(isNewFieldMapModal);
        
        // Helper function to save the current field
        const saveCurrentField = async (closeModal: boolean = true) => {
            // Read section ID from the UI
            const sectionSelect = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
            if (!sectionSelect || !sectionSelect.value) {
                await showAlert("Please select a section");
                return false;
            }
            const sectionId = sectionSelect.value;
            
            // Determine field mode from tab state
            const isNewField = formData._fieldMode === "new";
            
            let fieldId: string;
            let fieldLabel: string;
            let fieldType: string;
            let options: string | null = null;
            let placeholdertext: string | null = null;
            let unit: string | null = null;
            let minvalue: string | null = null;
            let maxvalue: string | null = null;
            let isrequired: boolean = false;
            
            // If creating new field, read values from UI inputs
            if (isNewField) {
                const fieldLabelInput = modalContent.querySelector("#new-field-fieldlabel") as HTMLInputElement;
                const fieldTypeSelect = modalContent.querySelector("#new-field-type-select") as HTMLSelectElement;
                
                if (!fieldLabelInput || !fieldLabelInput.value.trim()) {
                    await showAlert("Please fill in required fields (Field Label)");
                    return false;
                }
                
                if (!fieldTypeSelect || !fieldTypeSelect.value) {
                    await showAlert("Please select a Field Type");
                    return false;
                }
                
                fieldLabel = fieldLabelInput.value.trim();
                fieldType = fieldTypeSelect.value;
                
                // Read additional field properties from UI
                const optionsInput = modalContent.querySelector("#new-field-options") as HTMLInputElement;
                const placeholderInput = modalContent.querySelector("#new-field-placeholdertext") as HTMLInputElement;
                const unitInput = modalContent.querySelector("#new-field-unit") as HTMLInputElement;
                const minValueInput = modalContent.querySelector("#new-field-minvalue") as HTMLInputElement;
                const maxValueInput = modalContent.querySelector("#new-field-maxvalue") as HTMLInputElement;
                const requiredCheckbox = modalContent.querySelector("#new-field-required") as HTMLInputElement;
                
                // If fieldtype is "master", get the master item from dropdown
                if (fieldType === "master") {
                    const masterSelect = modalContent.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect && masterSelect.value) {
                        options = masterSelect.value;
                    } else {
                        await showAlert("Please select a master item");
                        return false;
                    }
                } else if (optionsInput && optionsInput.value.trim()) {
                    options = optionsInput.value.trim();
                }
                
                placeholdertext = placeholderInput && placeholderInput.value.trim() ? placeholderInput.value.trim() : null;
                unit = unitInput && unitInput.value.trim() ? unitInput.value.trim() : null;
                minvalue = minValueInput && minValueInput.value.trim() ? minValueInput.value.trim() : null;
                maxvalue = maxValueInput && maxValueInput.value.trim() ? maxValueInput.value.trim() : null;
                isrequired = requiredCheckbox ? requiredCheckbox.checked : false;
                
                // Create new field
                const newFieldId = generateGuid();
                const newField: Field = {
                    fieldid: newFieldId,
                    fieldlabel: fieldLabel,
                    fieldtype: fieldType,
                    options: options,
                    placeholdertext: placeholdertext,
                    unit: unit,
                    minvalue: minvalue,
                    maxvalue: maxvalue,
                    isrequired: isrequired
                };
                
                // Add field to fields array
                ctx.fields.push(newField);
                fieldId = newFieldId;
            } else {
                // Using existing field - read from select
                const fieldSelect = modalContent.querySelector("#field-select-container select") as HTMLSelectElement;
                if (!fieldSelect || !fieldSelect.value) {
                    await showAlert("Please select a field");
                    return false;
                }
                
                fieldId = fieldSelect.value;
                
                // Copy field properties from the selected field
                const selectedField = ctx.fields.find(f => f.fieldid === fieldId);
                if (!selectedField) {
                    await showAlert("Selected field not found");
                    return false;
                }
                
                fieldLabel = selectedField.fieldlabel;
                fieldType = selectedField.fieldtype;
                options = selectedField.options || null;
                placeholdertext = selectedField.placeholdertext || null;
                unit = selectedField.unit || null;
                minvalue = selectedField.minvalue || null;
                maxvalue = selectedField.maxvalue || null;
                isrequired = selectedField.isrequired;
                
                // If fieldtype is "master", get the selected master item from the dropdown (if changed)
                if (selectedField.fieldtype === "master") {
                    const masterSelect = modalContent.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect && masterSelect.value) {
                        options = masterSelect.value;
                    }
                }
            }
            
            // Create the field map
            const sectionfieldmapid = ctx.editingFieldMapId || generateGuid();
            
            // Automatically calculate sort order based on existing maps in the selected section
            const existingMaps = ctx.fieldMaps.filter(fm => fm.sectionid === sectionId);
            let sortOrder: number;
            if (ctx.editingFieldMapId) {
                // When editing, keep the existing sort order
                const existingMap = ctx.fieldMaps.find(fm => fm.sectionfieldmapid === ctx.editingFieldMapId);
                sortOrder = existingMap?.sortorder || 1;
            } else {
                // When creating new, set to the next available sort order
                sortOrder = existingMaps.length > 0 ? Math.max(...existingMaps.map(fm => fm.sortorder)) + 1 : 1;
            }
            
            const fieldMap: FieldMap = {
                sectionfieldmapid: sectionfieldmapid,
                sectionid: sectionId,
                fieldid: fieldId,
                sortorder: sortOrder,
                fieldlabel: fieldLabel,
                fieldtype: fieldType,
                options: options,
                placeholders: placeholdertext,
                unit: unit,
                minvalue: minvalue,
                maxvalue: maxvalue,
                isrequired: isrequired
            };
            
            let updatedFieldMaps: FieldMap[];
            if (ctx.editingFieldMapId) {
                const index = ctx.fieldMaps.findIndex(fm => fm.sectionfieldmapid === ctx.editingFieldMapId);
                updatedFieldMaps = [...ctx.fieldMaps];
                updatedFieldMaps[index] = fieldMap;
            } else {
                updatedFieldMaps = [...ctx.fieldMaps, fieldMap];
            }
            ctx.setFieldMaps(updatedFieldMaps);
            ctx.setFields(syncFieldsFromFieldMaps(updatedFieldMaps));
            
            // Update output immediately
            ctx.updateOutput();
            return true;
        };
        
        // Helper function to reset form for another field
        const resetFormForAnotherField = () => {
            const currentSectionId = formData.sectionid;
            
            // Reset form data
            formData.sectionfieldmapid = generateGuid();
            formData.fieldid = "";
            formData._fieldMode = "new";
            formData.fieldlabel = "";
            formData.fieldtype = "text";
            formData.options = null;
            formData.placeholdertext = null;
            formData.placeholders = null;
            formData.unit = null;
            formData.minvalue = null;
            formData.maxvalue = null;
            formData.isrequired = false;
            
            // Reset section select
            const sectionSelect = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
            if (sectionSelect && currentSectionId) {
                sectionSelect.value = currentSectionId;
            }
            
            // Reset field mode to "Create New Field"
            const createNewTab = modalContent.querySelector("#tab-create-new") as HTMLButtonElement;
            if (createNewTab) {
                // Switch to create new tab
                switchTab("create");
            }
            
            // Clear all input fields
            const fieldLabelInput = modalContent.querySelector("#new-field-fieldlabel") as HTMLInputElement;
            if (fieldLabelInput) fieldLabelInput.value = "";
            
            const fieldTypeSelect = modalContent.querySelector("#new-field-type-select") as HTMLSelectElement;
            if (fieldTypeSelect) {
                fieldTypeSelect.value = "text";
                fieldTypeSelect.dispatchEvent(new Event("change"));
            }
            
            const optionsInput = modalContent.querySelector("#new-field-options") as HTMLInputElement;
            if (optionsInput) optionsInput.value = "";
            
            const placeholderInput = modalContent.querySelector("#new-field-placeholdertext") as HTMLInputElement;
            if (placeholderInput) placeholderInput.value = "";
            
            const unitInput = modalContent.querySelector("#new-field-unit") as HTMLInputElement;
            if (unitInput) unitInput.value = "";
            
            const minValueInput = modalContent.querySelector("#new-field-minvalue") as HTMLInputElement;
            if (minValueInput) minValueInput.value = "";
            
            const maxValueInput = modalContent.querySelector("#new-field-maxvalue") as HTMLInputElement;
            if (maxValueInput) maxValueInput.value = "";
            
            const requiredCheckbox = modalContent.querySelector("#new-field-required") as HTMLInputElement;
            if (requiredCheckbox) requiredCheckbox.checked = false;
            
            // Remove master items dropdown if it exists
            const masterItemsDiv = modalContent.querySelector("#master-items-dropdown-container");
            if (masterItemsDiv) masterItemsDiv.remove();
            
            // Hide additional field containers
            const additionalFieldKeys = ["options", "unit", "minvalue", "maxvalue"];
            additionalFieldKeys.forEach(key => {
                const container = modalContent.querySelector(`#new-field-${key}-container`) as HTMLElement;
                if (container) container.style.display = "none";
            });
            
            // Scroll to top of modal
            modalContent.scrollTop = 0;
        };
        
        const saveBtnPrimaryColor = PRIMARY_COLOR;
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 8px 16px;
            background: ${saveBtnPrimaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            transition: opacity 0.2s ease;
        `;
        saveBtn.onmouseenter = () => {
            saveBtn.style.opacity = "0.9";
        };
        saveBtn.onmouseleave = () => {
            saveBtn.style.opacity = "1";
        };
        saveBtn.onclick = async () => {
            // Check if form is empty (after "Save & Add Another" reset)
            // This allows users to close the modal without errors if they don't want to add another field
            const isNewFieldMode = formData._fieldMode === "new";
            
            let isEmpty = false;
            if (isNewFieldMode) {
                // For new field mode, check if field label is empty (the main required field)
                const fieldLabelInput = modalContent.querySelector("#new-field-fieldlabel") as HTMLInputElement;
                isEmpty = !fieldLabelInput || !fieldLabelInput.value.trim();
            } else {
                // For existing field mode, check if a field is selected
                const fieldSelect = modalContent.querySelector("#field-select-container select") as HTMLSelectElement;
                isEmpty = !fieldSelect || !fieldSelect.value;
            }
            
            // If form is empty, just close the modal without saving new field
            // But ensure output is updated to preserve any items added via "Save & Add Another"
            if (isEmpty) {
                ctx.updateOutput(); // Ensure previously saved items are preserved
                dismissFieldMapModal(false);
                return;
            }
            
            // Otherwise, save the field normally
            if (await saveCurrentField(true)) {
                dismissFieldMapModal(false);
            }
        };
        
        // Add "Add Another Field" button (only show when creating new fields, not editing)
        addAnotherBtn = document.createElement("button");
        addAnotherBtn.textContent = "Save & Add Another";
        addAnotherBtn.style.cssText = `
            padding: 10px 20px;
            background: ${tabPrimaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            opacity: 0.9;
        `;
        addAnotherBtn.onmouseenter = () => {
            addAnotherBtn.style.opacity = "1";
        };
        addAnotherBtn.onmouseleave = () => {
            addAnotherBtn.style.opacity = "0.9";
        };
        // Only show when creating new field (not editing) and in "Create New Field" mode
        const shouldShowAddAnother = !ctx.editingFieldMapId && formData._fieldMode === "new";
        addAnotherBtn.style.display = shouldShowAddAnother ? "block" : "none";
        addAnotherBtn.onclick = async () => {
            // Save the current field (reads values directly from UI inputs)
            if (await saveCurrentField(false)) {
                // Reset form for another field
                // Note: saveCurrentField already calls updateOutput() to persist the data
                resetFormForAnotherField();
            }
        };
        
        buttons.appendChild(cancelBtn);
        buttons.appendChild(addAnotherBtn);
        buttons.appendChild(saveBtn);
        modalContent.appendChild(buttons);
        
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
        
        modal.onclick = (e) => {
            if (e.target === modal) {
                dismissFieldMapModal(isNewFieldMapModal);
            }
        };
    }

    // Create master items dropdown
function createMasterItemsDropdown(container: HTMLElement, formData: Record<string, any>): HTMLDivElement {
        const masterItemsDiv = document.createElement("div");
        masterItemsDiv.id = "master-items-dropdown-container";
        masterItemsDiv.style.cssText = "margin-bottom: 20px;";
        
        const label = document.createElement("label");
        label.textContent = "Master Item *";
        label.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        masterItemsDiv.appendChild(label);
        
        const select = document.createElement("select");
        select.id = "master-items-select";
        select.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
        `;
        
        // Parse comma-separated master items
        const masterItemsList = ctx.masterItems
            .split(",")
            .map(item => item.trim())
            .filter(item => item.length > 0);
        
        // Get the master item value from options field (for fieldtype "master")
        const currentMasterItem = formData._originalMasterItem || 
            (String(formData.fieldtype) === "master" ? String(formData.options || "") : "");
        
        if (masterItemsList.length === 0) {
            const option = document.createElement("option");
            option.value = "";
            option.textContent = "No master items defined. Please add master items in Template Details.";
            option.disabled = true;
            select.appendChild(option);
        } else {
            // Add empty option
            const emptyOption = document.createElement("option");
            emptyOption.value = "";
            emptyOption.textContent = "-- Select Master Item --";
            if (!currentMasterItem) {
                emptyOption.selected = true;
            }
            select.appendChild(emptyOption);
            
            // Add master items as options
            masterItemsList.forEach(item => {
                const option = document.createElement("option");
                option.value = item;
                option.textContent = item;
                // If editing and currentMasterItem matches this item, select it
                if (currentMasterItem === item) {
                    option.selected = true;
                }
                select.appendChild(option);
            });
        }
        
        masterItemsDiv.appendChild(select);
        return masterItemsDiv;
    }

    // Render header and footer section
function renderHeaderAndFooter(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const mainContainer = document.createElement("div");
        mainContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 24px;
        `;
        
        // Header Fields Section
        const headerSection = createHeaderFooterSection("Header Fields", ctx.headerFields, (fields) => {
            ctx.setHeaderFields(fields);
            ctx.updateOutput();
            ctx.render();
        });
        mainContainer.appendChild(headerSection);
        
        // Footer Fields Section
        const footerSection = createHeaderFooterSection("Footer Fields", ctx.footerFields, (fields) => {
            ctx.setFooterFields(fields);
            ctx.updateOutput();
            ctx.render();
        });
        mainContainer.appendChild(footerSection);
        
        container.appendChild(mainContainer);
    }

    // Create a section for header or footer fields configuration
function createHeaderFooterSection(title: string, fields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): HTMLDivElement {
        const section = document.createElement("div");
        section.style.cssText = `
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 0.5px solid #E5E7EB;
            overflow: hidden;
        `;
        
        // Section Header
        const sectionHeader = document.createElement("div");
        sectionHeader.style.cssText = `
            padding: 20px 24px;
            background: #F5F5F7;
            border-bottom: 1px solid #E5E7EB;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;
        
        const sectionTitle = document.createElement("h2");
        sectionTitle.textContent = title;
        sectionTitle.style.cssText = `
            margin: 0;
            font-size: 18px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        sectionHeader.appendChild(sectionTitle);
        
        const primaryColor = PRIMARY_COLOR;
        const addFieldBtn = document.createElement("button");
        addFieldBtn.textContent = "+ Add Field";
        addFieldBtn.style.cssText = `
            padding: 8px 16px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addFieldBtn.onmouseenter = () => {
            addFieldBtn.style.opacity = "0.9";
        };
        addFieldBtn.onmouseleave = () => {
            addFieldBtn.style.opacity = "1";
        };
        addFieldBtn.onclick = () => {
            showHeaderFooterFieldModal(title, null, fields, onUpdate);
        };
        sectionHeader.appendChild(addFieldBtn);
        
        section.appendChild(sectionHeader);
        
        // Fields List
        const fieldsContainer = document.createElement("div");
        fieldsContainer.style.cssText = `
            padding: 24px;
        `;
        
        const fieldKeys = Object.keys(fields);
        
        if (fieldKeys.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = `No ${title.toLowerCase()} configured. Click 'Add Field' to add one.`;
            emptyMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: #F9FAFB;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            fieldsContainer.appendChild(emptyMsg);
        } else {
            const fieldsList = document.createElement("div");
            fieldsList.style.cssText = `
                display: flex;
                flex-direction: column;
                gap: 16px;
            `;
            
            fieldKeys.forEach((fieldName) => {
                const fieldCard = createHeaderFooterFieldCard(fieldName, fields[fieldName], fields, onUpdate);
                fieldsList.appendChild(fieldCard);
            });
            
            fieldsContainer.appendChild(fieldsList);
        }
        
        section.appendChild(fieldsContainer);
        return section;
    }

    // Create a field card for header/footer field
function createHeaderFooterFieldCard(fieldName: string, field: HeaderFooterField, allFields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): HTMLDivElement {
        const card = document.createElement("div");
        card.style.cssText = `
            background: #F9FAFB;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            padding: 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: all 0.2s ease;
        `;
        
        card.onmouseenter = () => {
            card.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
        };
        card.onmouseleave = () => {
            card.style.boxShadow = "none";
        };
        
        const fieldInfo = document.createElement("div");
        fieldInfo.style.cssText = `
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 4px;
            text-align: left;
        `;
        
        const fieldNameLabel = document.createElement("div");
        fieldNameLabel.textContent = fieldName;
        fieldNameLabel.style.cssText = `
            font-size: 16px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
            text-align: left;
        `;
        fieldInfo.appendChild(fieldNameLabel);
        
        const fieldTypeLabel = document.createElement("div");
        fieldTypeLabel.textContent = field.type === "Master" && typeof field.data === "string"
            ? `Type: Master (${field.data})`
            : `Type: ${field.type}${field.type === "Dropdown" && Array.isArray(field.data) ? ` (${field.data.length} options)` : ""}`;
        fieldTypeLabel.style.cssText = `
            font-size: 12px;
            color: #6B7280;
            font-family: 'Inter', sans-serif;
            text-align: left;
        `;
        fieldInfo.appendChild(fieldTypeLabel);
        
        card.appendChild(fieldInfo);
        
        const actions = document.createElement("div");
        actions.style.cssText = `
            display: flex;
            gap: 8px;
            align-items: center;
        `;
        
        const primaryColor = PRIMARY_COLOR;
        const editBtn = document.createElement("button");
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${primaryColor};
            border: none;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColor;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColor;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColor);
        };
        editBtn.onclick = () => {
            showHeaderFooterFieldModal("", fieldName, allFields, onUpdate);
        };
        actions.appendChild(editBtn);
        
        const dangerColor = DANGER_COLOR;
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete";
        deleteBtn.style.cssText = `
            padding: 6px;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        deleteBtn.onmouseenter = () => {
            deleteBtn.style.borderColor = dangerColor;
            deleteBtn.style.backgroundColor = "#FFF5F5";
        };
        deleteBtn.onmouseleave = () => {
            deleteBtn.style.borderColor = "#E5E7EB";
            deleteBtn.style.backgroundColor = "white";
        };
        deleteBtn.onclick = async () => {
            if (await showConfirm(`Delete field "${fieldName}"?`)) {
                const newFields = { ...allFields };
                delete newFields[fieldName];
                onUpdate(newFields);
            }
        };
        actions.appendChild(deleteBtn);
        
        card.appendChild(actions);
        return card;
    }

    // Show header/footer field modal
function showHeaderFooterFieldModal(sectionTitle: string, fieldName: string | null, allFields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): void {
        const isEdit = fieldName !== null;
        const existingField = isEdit ? allFields[fieldName] : null;
        
        // Create modal overlay
        const overlay = document.createElement("div");
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            font-family: 'Inter', sans-serif;
        `;
        
        // Create modal
        const modal = document.createElement("div");
        modal.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            width: 90%;
            max-width: 600px;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        `;
        
        const modalTitle = document.createElement("h2");
        modalTitle.textContent = isEdit ? `Edit Field: ${fieldName}` : "Add New Field";
        modalTitle.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        modal.appendChild(modalTitle);
        
        // Field Name Input
        const fieldNameContainer = document.createElement("div");
        fieldNameContainer.style.cssText = `margin-bottom: 20px;`;
        
        const fieldNameLabel = document.createElement("label");
        fieldNameLabel.textContent = "Field Name *";
        fieldNameLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        fieldNameContainer.appendChild(fieldNameLabel);
        
        const fieldNameInput = document.createElement("input");
        fieldNameInput.type = "text";
        fieldNameInput.value = fieldName || "";
        fieldNameInput.placeholder = "e.g., department, location, date";
        fieldNameInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: white;
            color: #1F2937;
            text-align: left;
        `;
        fieldNameContainer.appendChild(fieldNameInput);
        modal.appendChild(fieldNameContainer);
        
        // Field Type Select
        const fieldTypeContainer = document.createElement("div");
        fieldTypeContainer.style.cssText = `margin-bottom: 20px;`;
        
        const fieldTypeLabel = document.createElement("label");
        fieldTypeLabel.textContent = "Field Type *";
        fieldTypeLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #6B7280;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
        `;
        fieldTypeContainer.appendChild(fieldTypeLabel);
        
        const fieldTypeSelect = document.createElement("select");
        fieldTypeSelect.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: white;
            color: #1F2937;
            cursor: pointer;
            text-align: left;
        `;
        
        const fieldTypes = ["Text", "Dropdown", "Date", "Boolean", "Master", "Number", "Time"].sort((a, b) => a.localeCompare(b));
        fieldTypes.forEach(type => {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type;
            if (existingField && existingField.type === type) {
                option.selected = true;
            }
            fieldTypeSelect.appendChild(option);
        });
        fieldTypeContainer.appendChild(fieldTypeSelect);
        modal.appendChild(fieldTypeContainer);
        
        // Data Input Container (for Dropdown options or Master)
        const dataContainer = document.createElement("div");
        dataContainer.style.cssText = `margin-bottom: 20px;`;
        dataContainer.id = "data-container";
        modal.appendChild(dataContainer);
        
        const updateDataContainer = () => {
            dataContainer.innerHTML = "";
            const selectedType = fieldTypeSelect.value;
            
            if (selectedType === "Dropdown") {
                const dataLabel = document.createElement("label");
                dataLabel.textContent = "Dropdown Options (one per line) *";
                dataLabel.style.cssText = `
                    display: block;
                    margin-bottom: 8px;
                    font-weight: 500;
                    color: #6B7280;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                `;
                dataContainer.appendChild(dataLabel);
                
                const dataTextarea = document.createElement("textarea");
                const existingOptions = existingField && Array.isArray(existingField.data) ? existingField.data : [];
                dataTextarea.value = existingOptions.join("\n");
                dataTextarea.placeholder = "Option 1\nOption 2\nOption 3";
                dataTextarea.rows = 5;
                dataTextarea.style.cssText = `
                    width: 100%;
                    padding: 8px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    box-sizing: border-box;
                    background: white;
                    color: #1F2937;
                    resize: vertical;
                    text-align: left;
                `;
                dataTextarea.id = "data-input";
                dataContainer.appendChild(dataTextarea);
            } else if (selectedType === "Master") {
                const masterLabel = document.createElement("label");
                masterLabel.textContent = "Which Master *";
                masterLabel.style.cssText = `
                    display: block;
                    margin-bottom: 8px;
                    font-weight: 500;
                    color: #6B7280;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                `;
                dataContainer.appendChild(masterLabel);
                const masterSelect = document.createElement("select");
                masterSelect.id = "headerfooter-master-category";
                masterSelect.style.cssText = `
                    width: 100%;
                    height: 38px;
                    padding: 8px 12px;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    box-sizing: border-box;
                    background: white;
                    color: #1F2937;
                    cursor: pointer;
                `;
                const masterItemsList = (ctx.masterItems || "").split(",").map((item: string) => item.trim()).filter((item: string) => item.length > 0);
                const emptyOpt = document.createElement("option");
                emptyOpt.value = "";
                emptyOpt.textContent = "-- Select master --";
                masterSelect.appendChild(emptyOpt);
                masterItemsList.forEach((item: string) => {
                    const opt = document.createElement("option");
                    opt.value = item;
                    opt.textContent = item;
                    if (existingField && existingField.type === "Master" && existingField.data === item) {
                        opt.selected = true;
                    }
                    masterSelect.appendChild(opt);
                });
                dataContainer.appendChild(masterSelect);
            }
        };
        
        fieldTypeSelect.onchange = updateDataContainer;
        updateDataContainer();
        
        // Buttons
        const buttonsContainer = document.createElement("div");
        buttonsContainer.style.cssText = `
            display: flex;
            justify-content: flex-start;
            gap: 12px;
            margin-top: 24px;
        `;
        
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = `
            padding: 10px 20px;
            background: #F3F4F6;
            color: #1F2937;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        cancelBtn.onclick = () => {
            document.body.removeChild(overlay);
        };
        buttonsContainer.appendChild(cancelBtn);
        
        const primaryColor = PRIMARY_COLOR;
        const saveBtn = document.createElement("button");
        saveBtn.textContent = isEdit ? "Update" : "Add";
        saveBtn.style.cssText = `
            padding: 10px 20px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        saveBtn.onclick = async () => {
            const newFieldName = fieldNameInput.value.trim();
            const fieldType = fieldTypeSelect.value as "Text" | "Dropdown" | "Date" | "Boolean" | "Master";
            
            if (!newFieldName) {
                await showAlert("Field name is required");
                return;
            }
            
            if (!isEdit && allFields[newFieldName]) {
                await showAlert("A field with this name already exists");
                return;
            }
            
            let fieldData: string | string[] | boolean | null = null;
            
            if (fieldType === "Dropdown") {
                const dataInput = document.getElementById("data-input") as HTMLTextAreaElement;
                if (!dataInput || !dataInput.value.trim()) {
                    await showAlert("At least one dropdown option is required");
                    return;
                }
                fieldData = dataInput.value.split("\n").map(s => s.trim()).filter(s => s.length > 0);
            } else if (fieldType === "Master") {
                const masterSelect = document.getElementById("headerfooter-master-category") as HTMLSelectElement;
                if (!masterSelect || !masterSelect.value.trim()) {
                    await showAlert("Please select a master item");
                    return;
                }
                fieldData = masterSelect.value.trim();
            } else if (fieldType === "Boolean") {
                fieldData = false;
            } else if (fieldType === "Date") {
                fieldData = null;
            } else {
                fieldData = "";
            }
            
            const newFields = { ...allFields };
            
            if (isEdit && fieldName !== newFieldName) {
                // Field name changed, delete old and create new
                delete newFields[fieldName];
            }
            
            newFields[newFieldName] = {
                type: fieldType,
                data: fieldData
            };
            
            onUpdate(newFields);
            document.body.removeChild(overlay);
        };
        buttonsContainer.appendChild(saveBtn);
        
        modal.appendChild(buttonsContainer);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        };
    }

    // Custom styled alert dialog
function showAlert(message: string): Promise<void> {
        return new Promise((resolve) => {
            const modal = document.createElement("div");
            modal.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10001;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            
            const modalContent = document.createElement("div");
            modalContent.style.cssText = `
                background: white;
                border-radius: 12px;
                padding: 32px;
                width: 90%;
                max-width: 400px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            
            const messageDiv = document.createElement("div");
            messageDiv.textContent = message;
            messageDiv.style.cssText = `
                margin: 0 0 24px 0;
                font-size: 14px;
                font-weight: 400;
                color: #1F2937;
                line-height: 1.5;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            modalContent.appendChild(messageDiv);
            
            const buttons = document.createElement("div");
            buttons.style.cssText = `
                display: flex;
                gap: 12px;
                justify-content: flex-end;
            `;
            
            const okBtn = document.createElement("button");
            okBtn.textContent = "OK";
            okBtn.style.cssText = `
                padding: 8px 16px;
                background: ${PRIMARY_COLOR};
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                transition: opacity 0.2s ease;
            `;
            okBtn.onmouseenter = () => {
                okBtn.style.opacity = "0.9";
            };
            okBtn.onmouseleave = () => {
                okBtn.style.opacity = "1";
            };
            okBtn.onclick = () => {
                document.body.removeChild(modal);
                resolve();
            };
            
            buttons.appendChild(okBtn);
            modalContent.appendChild(buttons);
            modal.appendChild(modalContent);
            document.body.appendChild(modal);
            
            // Close on background click
            modal.onclick = (e) => {
                if (e.target === modal) {
                    document.body.removeChild(modal);
                    resolve();
                }
            };
            
            // Focus on OK button
            setTimeout(() => okBtn.focus(), 100);
        });
    }

    // Custom styled confirm dialog
function showConfirm(message: string): Promise<boolean> {
        return new Promise((resolve) => {
            const modal = document.createElement("div");
            modal.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10001;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            
            const modalContent = document.createElement("div");
            modalContent.style.cssText = `
                background: white;
                border-radius: 12px;
                padding: 32px;
                width: 90%;
                max-width: 400px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            
            const messageDiv = document.createElement("div");
            messageDiv.textContent = message;
            messageDiv.style.cssText = `
                margin: 0 0 24px 0;
                font-size: 14px;
                font-weight: 400;
                color: #1F2937;
                line-height: 1.5;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            modalContent.appendChild(messageDiv);
            
            const buttons = document.createElement("div");
            buttons.style.cssText = `
                display: flex;
                gap: 12px;
                justify-content: flex-end;
            `;
            
            const cancelBtn = document.createElement("button");
            cancelBtn.textContent = "Cancel";
            cancelBtn.style.cssText = `
                padding: 8px 16px;
                background: white;
                color: #1F2937;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                transition: background-color 0.2s ease;
            `;
            cancelBtn.onmouseenter = () => {
                cancelBtn.style.backgroundColor = "#F5F5F7";
            };
            cancelBtn.onmouseleave = () => {
                cancelBtn.style.backgroundColor = "white";
            };
            cancelBtn.onclick = () => {
                document.body.removeChild(modal);
                resolve(false);
            };
            
            const confirmBtn = document.createElement("button");
            confirmBtn.textContent = "Confirm";
            confirmBtn.style.cssText = `
                padding: 8px 16px;
                background: ${PRIMARY_COLOR};
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                transition: opacity 0.2s ease;
            `;
            confirmBtn.onmouseenter = () => {
                confirmBtn.style.opacity = "0.9";
            };
            confirmBtn.onmouseleave = () => {
                confirmBtn.style.opacity = "1";
            };
            confirmBtn.onclick = () => {
                document.body.removeChild(modal);
                resolve(true);
            };
            
            buttons.appendChild(cancelBtn);
            buttons.appendChild(confirmBtn);
            modalContent.appendChild(buttons);
            modal.appendChild(modalContent);
            document.body.appendChild(modal);
            
            // Close on background click
            modal.onclick = (e) => {
                if (e.target === modal) {
                    document.body.removeChild(modal);
                    resolve(false);
                }
            };
            
            // Focus on Cancel button
            setTimeout(() => cancelBtn.focus(), 100);
        });
    }

