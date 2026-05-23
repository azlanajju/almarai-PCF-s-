import { RenderContext, Template, Section, Cell, HeaderFooterField, HeaderFooterFields } from "./types";
import {
    applyMultiLineTextMaxLength,
    applySingleLineTextMaxLength,
    generateGuid,
    PRIMARY_COLOR,
    DANGER_COLOR,
    FIELD_TYPES,
} from "./utils";

// eslint-disable-next-line prefer-const
let ctx: RenderContext = null!;
let _rootContainer: HTMLDivElement = null!;
let contentScrollTop = 0;
let cellsContainerScrollLeft = 0;
let cellsContainerScrollTop = 0;
const sectionTableScrollById: Record<string, { left: number; top: number }> = {};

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
        captureScrollState();
        _rootContainer.innerHTML = "";
        ensureFontInheritStyle();
        
        // Tabs container
        const tabsContainer = document.createElement("div");
        tabsContainer.style.cssText = `
            background: white;
            border-bottom: 1px solid #e5e5e7;
            padding: 20px 24px;
            display: flex;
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
            { id: "cells", label: "Cells (Rows & Columns)" },
            { id: "headerAndFooter", label: "Header and Footer" }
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
                color: ${isActive ? "white" : "#6B7280"};
                font-size: 14px;
                font-weight: ${isActive ? "600" : "500"};
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                border-radius: 6px;
                transition: all 0.2s ease;
                white-space: nowrap;
            `;
            tabButton.onclick = () => {
                ctx.setActiveTab(tab.id as "template" | "sections" | "cells" | "headerAndFooter");
                ctx.render();
            };
            tabButton.onmouseenter = () => {
                if (!isActive) {
                    tabButton.style.background = "rgba(0, 0, 0, 0.05)";
                }
            };
            tabButton.onmouseleave = () => {
                if (!isActive) {
                    tabButton.style.background = "transparent";
                }
            };
            segmentedControl.appendChild(tabButton);
        });
        
        tabsContainer.appendChild(segmentedControl);
        _rootContainer.appendChild(tabsContainer);
        
        // Content area
        const content = document.createElement("div");
        content.setAttribute("data-tc2-content", "1");
        content.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 24px;
            background: #F5F5F7;
        `;
        
        switch (ctx.activeTab) {
            case "template":
                renderTemplateForm(content);
                break;
            case "sections":
                renderSections(content);
                break;
            case "cells":
                renderCells(content);
                break;
            case "headerAndFooter":
                renderHeaderAndFooter(content);
                break;
        }
        
        _rootContainer.appendChild(content);
        restoreScrollState();
    }

function captureScrollState(): void {
        const content = _rootContainer.querySelector('[data-tc2-content="1"]') as HTMLDivElement | null;
        if (content) contentScrollTop = content.scrollTop;

        const cellsContainer = _rootContainer.querySelector('[data-tc2-cells-container="1"]') as HTMLDivElement | null;
        if (cellsContainer) {
            cellsContainerScrollLeft = cellsContainer.scrollLeft;
            cellsContainerScrollTop = cellsContainer.scrollTop;
        }

        const wrappers = _rootContainer.querySelectorAll('[data-tc2-section-table-wrapper]');
        wrappers.forEach((node) => {
            const wrapper = node as HTMLDivElement;
            const sectionId = wrapper.getAttribute("data-tc2-section-table-wrapper");
            if (!sectionId) return;
            sectionTableScrollById[sectionId] = { left: wrapper.scrollLeft, top: wrapper.scrollTop };
        });
    }

function restoreScrollState(): void {
        const apply = () => {
            const content = _rootContainer.querySelector('[data-tc2-content="1"]') as HTMLDivElement | null;
            if (content) content.scrollTop = contentScrollTop;

            const cellsContainer = _rootContainer.querySelector('[data-tc2-cells-container="1"]') as HTMLDivElement | null;
            if (cellsContainer) {
                cellsContainer.scrollLeft = cellsContainerScrollLeft;
                cellsContainer.scrollTop = cellsContainerScrollTop;
            }

            const wrappers = _rootContainer.querySelectorAll('[data-tc2-section-table-wrapper]');
            wrappers.forEach((node) => {
                const wrapper = node as HTMLDivElement;
                const sectionId = wrapper.getAttribute("data-tc2-section-table-wrapper");
                if (!sectionId) return;
                const saved = sectionTableScrollById[sectionId];
                if (!saved) return;
                wrapper.scrollLeft = saved.left;
                wrapper.scrollTop = saved.top;
            });
        };

        apply();
        requestAnimationFrame(apply);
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
        if (!ctx.template.lstemplateid) {
            ctx.template.lstemplateid = generateGuid();
        }
        
        const fields = [
            { key: "lstemplatename", label: "Logsheet Name", type: "text", required: true },
            { key: "instructions", label: "Logsheet Description", type: "textarea", required: false }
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

    // Render sections management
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
            border-radius: 10px;
            font-size: 13px;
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
        };
        addButton.onmouseleave = () => {
            addButton.style.opacity = "1";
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
            
            const primaryColor = PRIMARY_COLOR;
            const dangerColor = DANGER_COLOR;
            
            ctx.sections
                .sort((a, b) => a.sortorder - b.sortorder)
                .forEach((section, index) => {
                    const sectionItem = document.createElement("div");
                    sectionItem.style.cssText = `
                        padding: 16px 20px;
                        border: 1px solid #E5E7EB;
                        border-radius: 12px;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        background: white;
                        transition: all 0.2s ease;
                    `;
                    sectionItem.onmouseenter = () => {
                        sectionItem.style.borderColor = primaryColor;
                        sectionItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
                    };
                    sectionItem.onmouseleave = () => {
                        sectionItem.style.borderColor = "#E5E7EB";
                        sectionItem.style.boxShadow = "none";
                    };
                    
                    const sectionInfo = document.createElement("div");
                    sectionInfo.style.cssText = "flex: 1; text-align: left;";
                    
                    const name = document.createElement("div");
                    name.textContent = section.sectionname;
                    name.style.cssText = `
                        font-weight: 600;
                        font-size: 14px;
                        color: #1F2937;
                        font-family: 'Inter', sans-serif;
                        margin-bottom: 4px;
                        text-align: left;
                    `;
                    sectionInfo.appendChild(name);
                    
                    const details = document.createElement("div");
                    details.textContent = `Sort Order: ${section.sortorder}`;
                    details.style.cssText = `
                        font-size: 12px;
                        color: #6B7280;
                        font-family: 'Inter', sans-serif;
                        text-align: left;
                    `;
                    sectionInfo.appendChild(details);
                    
                    sectionItem.appendChild(sectionInfo);
                    
                    // Buttons
                    const buttons = document.createElement("div");
                    buttons.style.cssText = "display: flex; gap: 6px;";
                    
                    // Move up/down buttons
                    const moveUpBtn = document.createElement("button");
                    moveUpBtn.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M4 10L8 6L12 10" stroke="#111827" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    `;
                    moveUpBtn.title = "Move Up";
                    moveUpBtn.style.cssText = `
                        padding: 6px 10px;
                        background: white;
                        border: 1px solid #E5E7EB;
                        border-radius: 10px;
                        cursor: ${index === 0 ? "not-allowed" : "pointer"};
                        opacity: ${index === 0 ? "0.5" : "1"};
                        transition: all 0.2s ease;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    `;
                    moveUpBtn.onclick = () => {
                        if (index > 0) {
                            const temp = ctx.sections[index].sortorder;
                            ctx.sections[index].sortorder = ctx.sections[index - 1].sortorder;
                            ctx.sections[index - 1].sortorder = temp;
                            ctx.render();
                            ctx.updateOutput();
                        }
                    };
                    moveUpBtn.onmouseenter = () => {
                        if (index > 0) {
                            moveUpBtn.style.opacity = "0.8";
                        }
                    };
                    moveUpBtn.onmouseleave = () => {
                        if (index > 0) {
                            moveUpBtn.style.opacity = "1";
                        }
                    };
                    
                    const moveDownBtn = document.createElement("button");
                    moveDownBtn.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M4 6L8 10L12 6" stroke="#111827" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    `;
                    moveDownBtn.title = "Move Down";
                    moveDownBtn.style.cssText = `
                        padding: 6px 10px;
                        background: white;
                        border: 1px solid #E5E7EB;
                        border-radius: 10px;
                        cursor: ${index === ctx.sections.length - 1 ? "not-allowed" : "pointer"};
                        opacity: ${index === ctx.sections.length - 1 ? "0.5" : "1"};
                        transition: all 0.2s ease;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    `;
                    moveDownBtn.onclick = () => {
                        if (index < ctx.sections.length - 1) {
                            const temp = ctx.sections[index].sortorder;
                            ctx.sections[index].sortorder = ctx.sections[index + 1].sortorder;
                            ctx.sections[index + 1].sortorder = temp;
                            ctx.render();
                            ctx.updateOutput();
                        }
                    };
                    moveDownBtn.onmouseenter = () => {
                        if (index < ctx.sections.length - 1) {
                            moveDownBtn.style.opacity = "0.8";
                        }
                    };
                    moveDownBtn.onmouseleave = () => {
                        if (index < ctx.sections.length - 1) {
                            moveDownBtn.style.opacity = "1";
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
                    editBtn.onclick = () => {
                        ctx.setEditingSectionId(section.sectionid);
                        showSectionModal();
                    };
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
                    
                    const deleteBtn = document.createElement("button");
                    deleteBtn.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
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
                    deleteBtn.onclick = async () => {
                        if (await showConfirm(`Delete section "${section.sectionname}"?`)) {
                            ctx.setSections(ctx.sections.filter(s => s.sectionid !== section.sectionid));
                            // Remove cells associated with this section
                            ctx.setCells(ctx.cells.filter(c => c.sectionid !== section.sectionid));
                            ctx.render();
                            ctx.updateOutput();
                        }
                    };
                    deleteBtn.onmouseenter = () => {
                        deleteBtn.style.borderColor = dangerColor;
                        deleteBtn.style.backgroundColor = "#FFF5F5";
                    };
                    deleteBtn.onmouseleave = () => {
                        deleteBtn.style.borderColor = "#E5E7EB";
                        deleteBtn.style.backgroundColor = "white";
                    };
                    
                    buttons.appendChild(moveUpBtn);
                    buttons.appendChild(moveDownBtn);
                    buttons.appendChild(editBtn);
                    buttons.appendChild(deleteBtn);
                    sectionItem.appendChild(buttons);
                    
                    sectionsList.appendChild(sectionItem);
                });
            
            sectionDiv.appendChild(sectionsList);
        }
        
        container.appendChild(sectionDiv);
    }

    // Show section modal
function showSectionModal(): void {
        const section = ctx.editingSectionId
            ? ctx.sections.find(s => s.sectionid === ctx.editingSectionId)!
            : {
                sectionid: generateGuid(),
                sectionname: "",
                templateid: ctx.template.lstemplateid || generateGuid(),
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
        `;
        
        const modalContent = document.createElement("div");
        modalContent.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 32px;
            width: 90%;
            max-width: 600px;
            max-height: 90vh;
            overflow-y: auto;
            font-family: 'Inter', sans-serif;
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
            formData.templateid = ctx.template.lstemplateid || generateGuid();
        }
        
        const fields = [
            { key: "sectionname", label: "Section Name", type: "text", required: true }
        ];
        
        fields.forEach(field => {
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
                text-align: left;
            `;
            fieldDiv.appendChild(label);
            
            const input = document.createElement("input");
            input.type = field.type;
            input.value = String(formData[field.key] || "");
            input.style.cssText = `
                width: 100%;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                color: #1F2937;
                box-sizing: border-box;
            `;
            input.oninput = () => {
                if (field.type === "number") {
                    formData[field.key] = Number(input.value);
                } else {
                    formData[field.key] = input.value || null;
                }
            };
            
            fieldDiv.appendChild(input);
            modalContent.appendChild(fieldDiv);
        });
        
        const buttons = document.createElement("div");
        buttons.style.cssText = `
            display: flex;
            gap: 12px;
            justify-content: flex-end;
            margin-top: 24px;
        `;
        
        const primaryColor = PRIMARY_COLOR;
        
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
                formData.templateid = ctx.template.lstemplateid || generateGuid();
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

    // Render cells management (Excel-like interface)
function renderCells(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const cellsDiv = document.createElement("div");
        cellsDiv.setAttribute("data-tc2-cells-container", "1");
        cellsDiv.style.cssText = `
            max-width: 100%;
            background: white;
            border-radius: 12px;
            padding: 24px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            overflow-x: auto;
            overflow-y: auto;
        `;
        
        // Excel-like grid
        if (ctx.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "Please add sections first before adding cells.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 60px;
                color: #86868b;
                font-size: 16px;
            `;
            cellsDiv.appendChild(emptyMsg);
        } else {
            // Group by section
            const sectionsMap = new Map<string, Section>();
            ctx.sections.forEach(s => sectionsMap.set(s.sectionid, s));
            
            const sectionsToShow = [...ctx.sections].sort((a, b) => a.sortorder - b.sortorder);
            
            sectionsToShow.forEach(section => {
                const sectionDiv = createSectionGrid(section, sectionsMap);
                cellsDiv.appendChild(sectionDiv);
            });
        }
        
        container.appendChild(cellsDiv);
    }
    
    // Create Excel-like grid for a section
function createSectionGrid(section: Section, sectionsMap: Map<string, Section>): HTMLDivElement {
        const primaryColor = PRIMARY_COLOR;
        const dangerColor = DANGER_COLOR;
        
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = `
            margin-bottom: 32px;
            border: 1px solid #e5e5e7;
            border-radius: 8px;
            overflow: visible;
            display: flex;
            flex-direction: column;
        `;
        
        // Section header
        const sectionHeader = document.createElement("div");
        sectionHeader.style.cssText = `
            background: #f3f2f1;
            padding: 12px 16px;
            font-weight: 600;
            font-size: 16px;
            color: #1d1d1f;
            border-bottom: 2px solid #e5e5e7;
            text-align: left;
        `;
        sectionHeader.textContent = section.sectionname;
        sectionDiv.appendChild(sectionHeader);
        
        // Get rows and columns for this section
        const rows = ctx.cells
            .filter(c => c.celltype === "row" && c.sectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        const columns = ctx.cells
            .filter(c => c.celltype === "column" && c.sectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        // Create table
        const table = document.createElement("table");
        table.style.cssText = `
            width: 100%;
            border-collapse: collapse;
            background: white;
            min-width: 600px;
        `;
        
        // Header row with columns
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headerRow.style.cssText = "background: #fafafa;";
        
        // First cell (row label header)
        const rowHeaderCell = document.createElement("th");
        rowHeaderCell.style.cssText = `
            padding: 12px;
            border: 1px solid #e5e5e7;
            font-weight: 600;
            text-align: left;
            background: #f3f2f1;
            min-width: 200px;
            position: sticky;
            left: 0;
            z-index: 10;
        `;
        rowHeaderCell.textContent = "Rows";
        headerRow.appendChild(rowHeaderCell);
        
        // Column headers
        columns.forEach((column, colIndex) => {
            const colHeader = document.createElement("th");
            colHeader.style.cssText = `
                padding: 12px;
                border: 1px solid #e5e5e7;
                font-weight: 600;
                text-align: left;
                background: #f3f2f1;
                min-width: 200px;
                position: relative;
                vertical-align: top;
            `;
            
            // Wrapper div for flex layout
            const colHeaderContent = document.createElement("div");
            colHeaderContent.style.cssText = `
                display: flex;
                flex-direction: column;
                width: 100%;
            `;
            
            // Column name (editable inline)
            const colNameInput = document.createElement("input");
            colNameInput.type = "text";
            colNameInput.value = column.cellname;
            colNameInput.style.cssText = `
                width: 100%;
                padding: 8px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                font-family: 'Inter', sans-serif;
                margin-bottom: 6px;
                box-sizing: border-box;
                background: white;
                color: #1F2937;
                transition: all 0.2s ease;
            `;
            colNameInput.onfocus = () => {
                colNameInput.style.borderColor = primaryColor;
                colNameInput.style.boxShadow = `0 0 0 3px rgba(0, 37, 129, 0.1)`;
            };
            colNameInput.onblur = () => {
                colNameInput.style.borderColor = "#E5E7EB";
                colNameInput.style.boxShadow = "none";
                column.cellname = colNameInput.value || "New Column";
                ctx.updateOutput();
            };
            colNameInput.onkeydown = (e) => {
                if (e.key === "Enter") {
                    colNameInput.blur();
                }
            };
            colHeaderContent.appendChild(colNameInput);
            
            // Action buttons container
            const actionButtons = document.createElement("div");
            actionButtons.style.cssText = `
                display: flex;
                gap: 6px;
                justify-content: flex-end;
                flex-wrap: wrap;
            `;
            
            // Edit button (always visible) - using SVG icon to match delete button
            const editBtn = document.createElement("button");
            editBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;
            editBtn.title = "Edit Column Properties";
            editBtn.style.cssText = `
                padding: 6px 12px;
                background: white;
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
                min-width: 40px;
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
            editBtn.onclick = (e) => {
                e.stopPropagation();
                ctx.setEditingCellId(column.cellid);
                showCellModal("column");
            };
            actionButtons.appendChild(editBtn);
            
            // Delete button (always visible)
            const deleteBtn = document.createElement("button");
            deleteBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;
            deleteBtn.title = "Delete Column";
            deleteBtn.style.cssText = `
                padding: 6px 12px;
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
                min-width: 40px;
            `;
            deleteBtn.onmouseenter = () => {
                deleteBtn.style.borderColor = dangerColor;
                deleteBtn.style.backgroundColor = "#FFF5F5";
            };
            deleteBtn.onmouseleave = () => {
                deleteBtn.style.borderColor = "#E5E7EB";
                deleteBtn.style.backgroundColor = "white";
            };
            deleteBtn.onclick = async (e) => {
                e.stopPropagation();
                if (await showConfirm(`Delete column "${column.cellname}"?`)) {
                    ctx.setCells(ctx.cells.filter(c => c.cellid !== column.cellid));
                    ctx.render();
                    ctx.updateOutput();
                }
            };
            actionButtons.appendChild(deleteBtn);
            
            colHeaderContent.appendChild(actionButtons);
            colHeader.appendChild(colHeaderContent);
            
            headerRow.appendChild(colHeader);
        });
        
        // Add column button in header
        const addColHeader = document.createElement("th");
        addColHeader.style.cssText = `
            padding: 12px;
            border: 1px solid #e5e5e7;
            background: #f3f2f1;
            min-width: 150px;
            vertical-align: top;
        `;
        const addColBtn = document.createElement("button");
        addColBtn.textContent = "+ Add Column";
        addColBtn.style.cssText = `
            width: 100%;
            padding: 10px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addColBtn.onmouseenter = () => {
            addColBtn.style.opacity = "0.9";
        };
        addColBtn.onmouseleave = () => {
            addColBtn.style.opacity = "1";
        };
        addColBtn.onclick = async () => {
            await addQuickColumn(section.sectionid);
        };
        addColHeader.appendChild(addColBtn);
        headerRow.appendChild(addColHeader);
        
        thead.appendChild(headerRow);
        table.appendChild(thead);
        
        // Body rows
        const tbody = document.createElement("tbody");
        
        rows.forEach((row, rowIndex) => {
            const tr = document.createElement("tr");
            tr.style.cssText = "border-bottom: 1px solid #e5e5e7;";
            
            // Row label cell with inline editing
            const rowLabelCell = document.createElement("td");
            rowLabelCell.style.cssText = `
                padding: 12px;
                border: 1px solid #e5e5e7;
                background: #fafafa;
                font-weight: 500;
                position: sticky;
                left: 0;
                z-index: 5;
                min-width: 250px;
            `;
            
            // Editable row name input
            const rowNameInput = document.createElement("input");
            rowNameInput.type = "text";
            rowNameInput.value = row.cellname;
            rowNameInput.style.cssText = `
                width: 100%;
                padding: 8px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                font-family: 'Inter', sans-serif;
                margin-bottom: 6px;
                box-sizing: border-box;
                background: white;
                color: #1F2937;
                transition: all 0.2s ease;
            `;
            rowNameInput.onfocus = () => {
                rowNameInput.style.borderColor = primaryColor;
                rowNameInput.style.boxShadow = `0 0 0 3px rgba(0, 37, 129, 0.1)`;
            };
            rowNameInput.onblur = () => {
                rowNameInput.style.borderColor = "#E5E7EB";
                rowNameInput.style.boxShadow = "none";
                row.cellname = rowNameInput.value || "New Row";
                ctx.updateOutput();
            };
            rowNameInput.onkeydown = (e) => {
                if (e.key === "Enter") {
                    rowNameInput.blur();
                }
            };
            rowLabelCell.appendChild(rowNameInput);
            
            // Required checkbox and Delete button in one row
            const actionRow = document.createElement("div");
            actionRow.style.cssText = "display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px;";
            
            // Required checkbox and label together
            const requiredDiv = document.createElement("div");
            requiredDiv.style.cssText = "display: inline-flex; align-items: center; gap: 6px; margin: 0;";
            
            const requiredCheckbox = document.createElement("input");
            requiredCheckbox.type = "checkbox";
            requiredCheckbox.checked = row.isrequired || false;
            requiredCheckbox.style.cssText = "cursor: pointer; margin: 0;";
            requiredCheckbox.onchange = () => {
                row.isrequired = requiredCheckbox.checked;
                ctx.updateOutput();
            };
            
            const requiredLabel = document.createElement("label");
            requiredLabel.textContent = "Required";
            requiredLabel.style.cssText = "font-size: 12px; color: #1d1d1f; cursor: pointer; margin: 0;";
            
            requiredDiv.appendChild(requiredCheckbox);
            requiredDiv.appendChild(requiredLabel);
            actionRow.appendChild(requiredDiv);
            
            // Delete button (icon only)
            const deleteRowBtn = document.createElement("button");
            deleteRowBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;
            deleteRowBtn.title = "Delete Row";
            deleteRowBtn.style.cssText = `
                padding: 6px 12px;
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
                flex-shrink: 0;
            `;
            deleteRowBtn.onmouseenter = () => {
                deleteRowBtn.style.borderColor = dangerColor;
                deleteRowBtn.style.backgroundColor = "#FFF5F5";
            };
            deleteRowBtn.onmouseleave = () => {
                deleteRowBtn.style.borderColor = "#E5E7EB";
                deleteRowBtn.style.backgroundColor = "white";
            };
            deleteRowBtn.onclick = async () => {
                if (await showConfirm(`Delete row "${row.cellname}"?`)) {
                    ctx.setCells(ctx.cells.filter(c => c.cellid !== row.cellid));
                    ctx.render();
                    ctx.updateOutput();
                }
            };
            actionRow.appendChild(deleteRowBtn);
            
            rowLabelCell.appendChild(actionRow);
            
            tr.appendChild(rowLabelCell);
            
            // Data cells (intersection of row and column)
            columns.forEach(column => {
                const dataCell = document.createElement("td");
                dataCell.style.cssText = `
                    padding: 8px;
                    border: 1px solid #e5e5e7;
                    text-align: center;
                    background: white;
                    min-width: 150px;
                `;
                
                tr.appendChild(dataCell);
            });
            
            // Empty cell for add column button alignment
            const emptyCell = document.createElement("td");
            emptyCell.style.cssText = `
                padding: 8px;
                border: 1px solid #e5e5e7;
                background: #fafafa;
            `;
            tr.appendChild(emptyCell);
            
            tbody.appendChild(tr);
        });
        
        // Add row button row
        const addRowTr = document.createElement("tr");
        addRowTr.style.cssText = "background: #fafafa;";
        
        const addRowCell = document.createElement("td");
        addRowCell.style.cssText = `
            padding: 12px;
            border: 1px solid #e5e5e7;
            text-align: left;
            background: #fafafa;
            position: sticky;
            left: 0;
            z-index: 6;
            min-width: 250px;
        `;
        
        const addRowBtn = document.createElement("button");
        addRowBtn.textContent = "+ Add Row";
        addRowBtn.style.cssText = `
            padding: 10px 24px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addRowBtn.onmouseenter = () => {
            addRowBtn.style.opacity = "0.9";
        };
        addRowBtn.onmouseleave = () => {
            addRowBtn.style.opacity = "1";
        };
        addRowBtn.onclick = async () => {
            await addQuickRow(section.sectionid);
        };
        addRowCell.appendChild(addRowBtn);
        addRowTr.appendChild(addRowCell);

        // Filler cell keeps full table width while add-row action stays fixed on the left
        const addRowFillerCell = document.createElement("td");
        addRowFillerCell.colSpan = columns.length + 1;
        addRowFillerCell.style.cssText = `
            border: 1px solid #e5e5e7;
            background: #fafafa;
        `;
        addRowTr.appendChild(addRowFillerCell);

        tbody.appendChild(addRowTr);
        
        table.appendChild(tbody);
        
        // Wrap table in scrollable container
        const tableWrapper = document.createElement("div");
        tableWrapper.setAttribute("data-tc2-section-table-wrapper", section.sectionid);
        tableWrapper.style.cssText = `
            overflow-x: auto;
            overflow-y: auto;
            max-height: 600px;
            width: 100%;
        `;
        tableWrapper.appendChild(table);
        sectionDiv.appendChild(tableWrapper);
        
        return sectionDiv;
    }
    
    // Quick add row (no prompt - direct creation)
async function addQuickRow(sectionId: string): Promise<void> {
        if (!sectionId) {
            if (ctx.sections.length === 0) {
                await showAlert("Please add sections first");
                return;
            }
            sectionId = ctx.sections[0].sectionid;
        }
        
        const existingRows = ctx.cells.filter(c => c.celltype === "row" && c.sectionid === sectionId);
        const sortOrder = existingRows.length > 0 ? Math.max(...existingRows.map(r => r.sortorder)) + 1 : 1;
        const rowNumber = existingRows.length + 1;
        
        const newRow: Cell = {
            cellid: generateGuid(),
            celltype: "row",
            cellname: `New Row ${rowNumber}`,
            sectionid: sectionId,
            sortorder: sortOrder,
            cellfieldtype: "text", // Always text for rows
            options: null,
            hinttexts: null,
            unit: null,
            minvalue: null,
            maxvalue: null,
            isrequired: false
        };
        
        ctx.cells.push(newRow);
        ctx.render();
        ctx.updateOutput();
    }
    
    // Quick add column (no prompt - direct creation)
async function addQuickColumn(sectionId: string): Promise<void> {
        if (!sectionId) {
            if (ctx.sections.length === 0) {
                await showAlert("Please add sections first");
                return;
            }
            sectionId = ctx.sections[0].sectionid;
        }
        
        const existingCols = ctx.cells.filter(c => c.celltype === "column" && c.sectionid === sectionId);
        const sortOrder = existingCols.length > 0 ? Math.max(...existingCols.map(c => c.sortorder)) + 1 : 1;
        const colNumber = existingCols.length + 1;
        
        const newColumn: Cell = {
            cellid: generateGuid(),
            celltype: "column",
            cellname: `New Column ${colNumber}`,
            sectionid: sectionId,
            sortorder: sortOrder,
            cellfieldtype: "text", // Default, can be changed via edit
            options: null,
            hinttexts: null,
            unit: null,
            minvalue: null,
            maxvalue: null,
            isrequired: false
        };
        
        ctx.cells.push(newColumn);
        ctx.render();
        ctx.updateOutput();
    }

    // Create cell item
function createCellItem(cell: Cell, sectionsMap: Map<string, Section>, index: number, total: number): HTMLDivElement {
        const cellItem = document.createElement("div");
        cellItem.style.cssText = `
            padding: 16px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            background: #f9f9f9;
        `;
        
        const cellInfo = document.createElement("div");
        cellInfo.style.cssText = "margin-bottom: 12px;";
        
        const name = document.createElement("div");
        name.textContent = cell.cellname;
        name.style.cssText = `
            font-weight: 600;
            font-size: 16px;
            color: #1d1d1f;
            margin-bottom: 8px;
        `;
        cellInfo.appendChild(name);
        
        const details = document.createElement("div");
        const section = sectionsMap.get(cell.sectionid);
        details.innerHTML = `
            <div style="font-size: 12px; color: #86868b; margin-bottom: 4px;">
                Type: <strong>${cell.celltype}</strong> | 
                Section: <strong>${section?.sectionname || "Unknown"}</strong> | 
                Field Type: <strong>${cell.cellfieldtype === "master" && cell.options ? `Master (${cell.options})` : cell.cellfieldtype}</strong> | 
                Sort Order: <strong>${cell.sortorder}</strong>
                ${cell.isrequired ? ' | <span style="color: #d13438;">Required</span>' : ''}
            </div>
        `;
        cellInfo.appendChild(details);
        
        cellItem.appendChild(cellInfo);
        
        // Buttons
        const buttons = document.createElement("div");
        buttons.style.cssText = "display: flex; gap: 8px; justify-content: flex-end;";
        
        const moveUpBtn = document.createElement("button");
        moveUpBtn.textContent = "â†‘";
        moveUpBtn.style.cssText = `
            padding: 8px 12px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
            ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveUpBtn.onclick = () => {
            if (index > 0) {
                const sameTypeCells = ctx.cells.filter(c => 
                    c.celltype === cell.celltype && c.sectionid === cell.sectionid
                ).sort((a, b) => a.sortorder - b.sortorder);
                const currentIndex = sameTypeCells.findIndex(c => c.cellid === cell.cellid);
                if (currentIndex > 0) {
                    const temp = sameTypeCells[currentIndex].sortorder;
                    sameTypeCells[currentIndex].sortorder = sameTypeCells[currentIndex - 1].sortorder;
                    sameTypeCells[currentIndex - 1].sortorder = temp;
                    ctx.render();
                    ctx.updateOutput();
                }
            }
        };
        
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "â†“";
        moveDownBtn.style.cssText = `
            padding: 8px 12px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
            ${index === total - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveDownBtn.onclick = () => {
            const sameTypeCells = ctx.cells.filter(c => 
                c.celltype === cell.celltype && c.sectionid === cell.sectionid
            ).sort((a, b) => a.sortorder - b.sortorder);
            const currentIndex = sameTypeCells.findIndex(c => c.cellid === cell.cellid);
            if (currentIndex < sameTypeCells.length - 1) {
                const temp = sameTypeCells[currentIndex].sortorder;
                sameTypeCells[currentIndex].sortorder = sameTypeCells[currentIndex + 1].sortorder;
                sameTypeCells[currentIndex + 1].sortorder = temp;
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        const editBtn = document.createElement("button");
        const primaryColorCell = "#0078d4";
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorCell}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit";
        editBtn.style.cssText = `
            padding: 8px 16px;
            background: white;
            color: ${primaryColorCell};
            border: none;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColorCell;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorCell;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorCell);
        };
        editBtn.onclick = () => {
            ctx.setEditingCellId(cell.cellid);
            showCellModal(cell.celltype);
        };
        
        const deleteBtn = document.createElement("button");
        const dangerColorCell = "#d13438";
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorCell}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete";
        deleteBtn.style.cssText = `
            padding: 8px 16px;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        deleteBtn.onmouseenter = () => {
            deleteBtn.style.borderColor = dangerColorCell;
            deleteBtn.style.backgroundColor = "#FFF5F5";
        };
        deleteBtn.onmouseleave = () => {
            deleteBtn.style.borderColor = "#E5E7EB";
            deleteBtn.style.backgroundColor = "white";
        };
        deleteBtn.onclick = async () => {
            if (await showConfirm(`Delete ${cell.celltype} "${cell.cellname}"?`)) {
                ctx.setCells(ctx.cells.filter(c => c.cellid !== cell.cellid));
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        buttons.appendChild(moveUpBtn);
        buttons.appendChild(moveDownBtn);
        buttons.appendChild(editBtn);
        buttons.appendChild(deleteBtn);
        cellItem.appendChild(buttons);
        
        return cellItem;
    }

    // Show cell modal
function showCellModal(cellType: "row" | "column"): void {
        const cell = ctx.editingCellId
            ? ctx.cells.find(c => c.cellid === ctx.editingCellId)!
            : {
                cellid: generateGuid(),
                celltype: cellType,
                cellname: "",
                sectionid: ctx.sections.length > 0 ? ctx.sections[0].sectionid : "",
                sortorder: 1,
                cellfieldtype: "text",
                options: null,
                hinttexts: null,
                unit: null,
                minvalue: null,
                maxvalue: null,
                isrequired: false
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
        `;
        
        const modalContent = document.createElement("div");
        modalContent.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 32px;
            width: 90%;
            max-width: 700px;
            max-height: 90vh;
            overflow-y: auto;
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingCellId ? `Edit ${cellType}` : `Add ${cellType}`;
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | boolean | null> = { ...cell };
        
        // Basic fields (cellid and sortorder are auto-generated, not shown in UI)
        const basicFields = [
            { key: "cellname", label: "Cell Name", type: "text", required: true },
            { key: "sectionid", label: "Section", type: "select", required: true }
        ];
        
        basicFields.forEach(field => {
            const fieldDiv = document.createElement("div");
            fieldDiv.style.cssText = "margin-bottom: 20px;";
            
            const label = document.createElement("label");
            label.textContent = field.label + (field.required ? " *" : "");
            label.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
            `;
            fieldDiv.appendChild(label);
            
            if (field.type === "select" && field.key === "sectionid") {
                const select = document.createElement("select");
                select.style.cssText = `
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    box-sizing: border-box;
                `;
                ctx.sections.forEach(section => {
                    const option = document.createElement("option");
                    option.value = section.sectionid;
                    option.textContent = section.sectionname;
                    if (String(formData.sectionid) === section.sectionid) {
                        option.selected = true;
                    }
                    select.appendChild(option);
                });
                select.onchange = () => {
                    formData.sectionid = select.value;
                };
                fieldDiv.appendChild(select);
            } else {
                const input = document.createElement("input");
                input.type = field.type;
                input.value = String(formData[field.key] || "");
                input.style.cssText = `
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    box-sizing: border-box;
                `;
                input.oninput = () => {
                    if (field.type === "number") {
                        formData[field.key] = Number(input.value);
                    } else {
                        formData[field.key] = input.value;
                    }
                };
                fieldDiv.appendChild(input);
            }
            
            modalContent.appendChild(fieldDiv);
        });
        
        // Field type (only for columns, rows are always text)
        if (cellType === "column") {
            const fieldTypeDiv = document.createElement("div");
            fieldTypeDiv.style.cssText = "margin-bottom: 20px;";
            
            const fieldTypeLabel = document.createElement("label");
            fieldTypeLabel.textContent = "Field Type *";
            fieldTypeLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
            `;
            fieldTypeDiv.appendChild(fieldTypeLabel);
            
            const fieldTypeSelect = document.createElement("select");
            fieldTypeSelect.style.cssText = `
                width: 100%;
                padding: 12px;
                border: 2px solid #e5e5e7;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
            `;
            const currentType = String(formData.cellfieldtype || "text").toLowerCase();
            if (currentType && !FIELD_TYPES.includes(currentType)) {
                const legacyVal = String(formData.cellfieldtype || currentType);
                const legacyOpt = document.createElement("option");
                legacyOpt.value = legacyVal;
                legacyOpt.textContent = legacyVal;
                legacyOpt.selected = true;
                fieldTypeSelect.appendChild(legacyOpt);
            }
            [...FIELD_TYPES].sort((a, b) => a.localeCompare(b)).forEach(type => {
                const option = document.createElement("option");
                option.value = type;
                option.textContent = type;
                if (formData.cellfieldtype === type) {
                    option.selected = true;
                }
                fieldTypeSelect.appendChild(option);
            });
            const cellDataContainer = document.createElement("div");
            cellDataContainer.style.cssText = "margin-bottom: 20px;";
            cellDataContainer.id = "cell-data-container";
            modalContent.appendChild(fieldTypeDiv);
            modalContent.appendChild(cellDataContainer);

            const updateCellDataContainer = () => {
                cellDataContainer.innerHTML = "";
                const t = String(formData.cellfieldtype || "").toLowerCase();
                if (t === "dropdown") {
                    const dataLabel = document.createElement("label");
                    dataLabel.textContent = "Options (comma-separated) *";
                    dataLabel.style.cssText = "display: block; margin-bottom: 8px; font-weight: 600; color: #1d1d1f; font-size: 14px;";
                    cellDataContainer.appendChild(dataLabel);
                    const dataTextarea = document.createElement("textarea");
                    dataTextarea.value = String(formData.options || "");
                    dataTextarea.placeholder = "Option1, Option2, Option3";
                    dataTextarea.rows = 3;
                    dataTextarea.style.cssText = "width: 100%; padding: 12px; border: 2px solid #e5e5e7; border-radius: 8px; font-size: 14px; box-sizing: border-box;";
                    dataTextarea.oninput = () => { formData.options = dataTextarea.value.trim() || null; };
                    cellDataContainer.appendChild(dataTextarea);
                } else if (t === "master") {
                    const masterLabel = document.createElement("label");
                    masterLabel.textContent = "Which Master *";
                    masterLabel.style.cssText = "display: block; margin-bottom: 8px; font-weight: 600; color: #1d1d1f; font-size: 14px;";
                    cellDataContainer.appendChild(masterLabel);
                    const masterSelect = document.createElement("select");
                    masterSelect.style.cssText = "width: 100%; padding: 12px; border: 2px solid #e5e5e7; border-radius: 8px; font-size: 14px; box-sizing: border-box;";
                    const masterItemsStr = ctx.masterItems;
                    const masterItemsList = (masterItemsStr || "").split(",").map((s: string) => s.trim()).filter((s: string) => s.length > 0);
                    const emptyOpt = document.createElement("option");
                    emptyOpt.value = "";
                    emptyOpt.textContent = "-- Select master --";
                    masterSelect.appendChild(emptyOpt);
                    masterItemsList.forEach((item: string) => {
                        const opt = document.createElement("option");
                        opt.value = item;
                        opt.textContent = item;
                        if (String(formData.options || "").trim() === item) opt.selected = true;
                        masterSelect.appendChild(opt);
                    });
                    masterSelect.onchange = () => { formData.options = masterSelect.value.trim() || null; };
                    cellDataContainer.appendChild(masterSelect);
                }
            };

            fieldTypeSelect.onchange = () => {
                formData.cellfieldtype = fieldTypeSelect.value as string;
                updateCellDataContainer();
            };
            fieldTypeDiv.appendChild(fieldTypeSelect);
            updateCellDataContainer();
        } else {
            // For rows, field type is always "text" - show as read-only
            const fieldTypeDiv = document.createElement("div");
            fieldTypeDiv.style.cssText = "margin-bottom: 20px;";
            
            const fieldTypeLabel = document.createElement("label");
            fieldTypeLabel.textContent = "Field Type";
            fieldTypeLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
            `;
            fieldTypeDiv.appendChild(fieldTypeLabel);
            
            const fieldTypeDisplay = document.createElement("div");
            fieldTypeDisplay.textContent = "text (Rows are always text type)";
            fieldTypeDisplay.style.cssText = `
                width: 100%;
                padding: 12px;
                border: 2px solid #e5e5e7;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                background: #f5f5f7;
                color: #86868b;
            `;
            fieldTypeDiv.appendChild(fieldTypeDisplay);
            modalContent.appendChild(fieldTypeDiv);
            
            // Ensure row field type is always "text"
            formData.cellfieldtype = "text";
        }
        
        // Additional fields (conditional; options for dropdown/master are in cell-data-container above)
        const additionalFields = [
            { key: "hinttexts", label: "Hint Text", type: "text", showFor: ["all"] },
            { key: "unit", label: "Unit", type: "text", showFor: ["number"] },
            { key: "minvalue", label: "Min Value", type: "text", showFor: ["number"] },
            { key: "maxvalue", label: "Max Value", type: "text", showFor: ["number"] }
        ];
        
        additionalFields.forEach(field => {
            const cellFieldType = String(formData.cellfieldtype || "");
            if (field.showFor.includes("all") || field.showFor.includes(cellFieldType)) {
                const fieldDiv = document.createElement("div");
                fieldDiv.style.cssText = "margin-bottom: 20px;";
                
                const label = document.createElement("label");
                label.textContent = field.label;
                label.style.cssText = `
                    display: block;
                    margin-bottom: 8px;
                    font-weight: 600;
                    color: #1d1d1f;
                    font-size: 14px;
                `;
                fieldDiv.appendChild(label);
                
                const input = document.createElement("input");
                input.type = field.type;
                input.value = String(formData[field.key] || "");
                input.style.cssText = `
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    box-sizing: border-box;
                `;
                input.oninput = () => {
                    formData[field.key] = input.value || null;
                };
                
                fieldDiv.appendChild(input);
                modalContent.appendChild(fieldDiv);
            }
        });
        
        // Required is only applicable for rows
        if (cellType === "row") {
            const requiredDiv = document.createElement("div");
            requiredDiv.style.cssText = "margin-bottom: 20px;";
            
            const requiredLabel = document.createElement("label");
            requiredLabel.style.cssText = `
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
                cursor: pointer;
                margin: 0;
            `;
            
            const requiredCheckbox = document.createElement("input");
            requiredCheckbox.type = "checkbox";
            requiredCheckbox.checked = Boolean(formData.isrequired) || false;
            requiredCheckbox.onchange = () => {
                formData.isrequired = requiredCheckbox.checked;
            };
            requiredCheckbox.style.margin = "0";
            requiredLabel.appendChild(requiredCheckbox);
            requiredLabel.appendChild(document.createTextNode("Required"));
            requiredDiv.appendChild(requiredLabel);
            modalContent.appendChild(requiredDiv);
        } else {
            formData.isrequired = false;
        }
        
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
        cancelBtn.onclick = () => {
            document.body.removeChild(modal);
        };
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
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
        saveBtn.onmouseenter = () => {
            saveBtn.style.opacity = "0.9";
        };
        saveBtn.onmouseleave = () => {
            saveBtn.style.opacity = "1";
        };
        saveBtn.onclick = async () => {
            if (!formData.cellname || !formData.sectionid) {
                await showAlert("Please fill in required fields");
                return;
            }
            const ft = String(formData.cellfieldtype || "").toLowerCase();
            if (ft === "master" && !formData.options?.toString().trim()) {
                await showAlert("Please select a master item");
                return;
            }
            if (ft === "dropdown" && !formData.options?.toString().trim()) {
                await showAlert("Please provide at least one dropdown option");
                return;
            }
            
            // Ensure cellid is set (auto-generated)
            if (!formData.cellid) {
                formData.cellid = generateGuid();
            }
            
            formData.celltype = cellType;
            
            // Ensure row field type is always "text"
            if (cellType === "row") {
                formData.cellfieldtype = "text";
            } else {
                // Column-level items are never required
                formData.isrequired = false;
            }
            
            if (ctx.editingCellId) {
                const index = ctx.cells.findIndex(c => c.cellid === ctx.editingCellId);
                const updatedCell = formData as unknown as Cell;
                // Force row field type to text
                if (updatedCell.celltype === "row") {
                    updatedCell.cellfieldtype = "text";
                } else {
                    updatedCell.isrequired = false;
                }
                ctx.cells[index] = updatedCell;
            } else {
                // Set sort order if not provided
                if (!formData.sortorder) {
                    const sameTypeCells = ctx.cells.filter(c => 
                        c.celltype === cellType && String(c.sectionid) === String(formData.sectionid)
                    );
                    formData.sortorder = sameTypeCells.length > 0 
                        ? Math.max(...sameTypeCells.map(c => c.sortorder)) + 1 
                        : 1;
                }
                const newCell = formData as unknown as Cell;
                // Force row field type to text
                if (newCell.celltype === "row") {
                    newCell.cellfieldtype = "text";
                } else {
                    newCell.isrequired = false;
                }
                ctx.cells.push(newCell);
            }
            
            document.body.removeChild(modal);
            ctx.setEditingCellId(null);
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

    // Render header and footer configuration (for Header and Footer tab)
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
            emptyMsg.textContent = "No fields added yet. Click 'Add Field' to get started.";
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
                const fieldCard = createHeaderFooterFieldCard(title, fieldName, fields[fieldName], fields, onUpdate);
                fieldsList.appendChild(fieldCard);
            });
            
            fieldsContainer.appendChild(fieldsList);
        }
        
        section.appendChild(fieldsContainer);
        return section;
    }

    // Create a field card for header/footer field (sectionTitle needed so Edit modal knows header vs footer for Master dropdown)
function createHeaderFooterFieldCard(sectionTitle: string, fieldName: string, field: HeaderFooterField, allFields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): HTMLDivElement {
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
            card.style.borderColor = "#E5E7EB";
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
        const dangerColor = DANGER_COLOR;
        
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
            showHeaderFooterFieldModal(sectionTitle, fieldName, allFields, onUpdate);
        };
        actions.appendChild(editBtn);
        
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
            if (await showConfirm(`Are you sure you want to delete the field "${fieldName}"?`)) {
                const newFields = { ...allFields };
                delete newFields[fieldName];
                onUpdate(newFields);
            }
        };
        actions.appendChild(deleteBtn);
        
        card.appendChild(actions);
        return card;
    }

    // Show modal for adding/editing header/footer field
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
        
        const masterItemsStr = ctx.masterItems;
        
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
                const masterItemsList = (masterItemsStr || "").split(",").map((s: string) => s.trim()).filter((s: string) => s.length > 0);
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
        
        const primaryColor = PRIMARY_COLOR;
        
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
            document.body.removeChild(overlay);
        };
        buttonsContainer.appendChild(cancelBtn);
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = isEdit ? "Update" : "Add";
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
        
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        };
        
        document.body.appendChild(overlay);
    }

// ─── Modal helpers ────────────────────────────────────────────────────────────

export function showAlert(message: string): Promise<void> {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");
        overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:10001;`;
        const modal = document.createElement("div");
        modal.style.cssText = `background:white;border-radius:12px;padding:24px;width:400px;max-width:90vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);font-family:'Inter',sans-serif;`;
        const msgDiv = document.createElement("div");
        msgDiv.textContent = message;
        msgDiv.style.cssText = `margin:0 0 24px 0;font-size:14px;color:#1F2937;line-height:1.5;`;
        modal.appendChild(msgDiv);
        const btnRow = document.createElement("div");
        btnRow.style.cssText = `display:flex;justify-content:flex-end;`;
        const okBtn = document.createElement("button");
        okBtn.textContent = "OK";
        okBtn.style.cssText = `padding:8px 16px;background:${PRIMARY_COLOR};color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:'Inter',sans-serif;`;
        okBtn.onclick = () => { document.body.removeChild(overlay); resolve(); };
        btnRow.appendChild(okBtn);
        modal.appendChild(btnRow);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        overlay.onclick = (e) => { if (e.target === overlay) { document.body.removeChild(overlay); resolve(); } };
        setTimeout(() => okBtn.focus(), 100);
    });
}

export function showConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");
        overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:10001;`;
        const modal = document.createElement("div");
        modal.style.cssText = `background:white;border-radius:12px;padding:24px;width:400px;max-width:90vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);font-family:'Inter',sans-serif;`;
        const msgDiv = document.createElement("div");
        msgDiv.textContent = message;
        msgDiv.style.cssText = `margin:0 0 24px 0;font-size:14px;color:#1F2937;line-height:1.5;`;
        modal.appendChild(msgDiv);
        const btnRow = document.createElement("div");
        btnRow.style.cssText = `display:flex;justify-content:flex-end;gap:8px;`;
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = `padding:8px 16px;background:white;color:#374151;border:1px solid #D1D5DB;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:'Inter',sans-serif;`;
        cancelBtn.onclick = () => { document.body.removeChild(overlay); resolve(false); };
        const confirmBtn = document.createElement("button");
        confirmBtn.textContent = "Confirm";
        confirmBtn.style.cssText = `padding:8px 16px;background:${DANGER_COLOR};color:white;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:'Inter',sans-serif;`;
        confirmBtn.onclick = () => { document.body.removeChild(overlay); resolve(true); };
        btnRow.appendChild(cancelBtn);
        btnRow.appendChild(confirmBtn);
        modal.appendChild(btnRow);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        overlay.onclick = (e) => { if (e.target === overlay) { document.body.removeChild(overlay); resolve(false); } };
        setTimeout(() => confirmBtn.focus(), 100);
    });
}
