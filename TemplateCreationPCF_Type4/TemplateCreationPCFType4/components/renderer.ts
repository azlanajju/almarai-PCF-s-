import { RenderContext, Template, Page, Section, FieldMap, HeaderFooterField, HeaderFooterFields } from "./types";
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

    // Render main UI with tabs
function _doRender(): void {
        _rootContainer.innerHTML = "";
        ensureFontInheritStyle();
        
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
            { id: "pages", label: "Add Pages" },
            { id: "sectionsAndFields", label: "Sections & Fields" },
            { id: "headerAndFooter", label: "Header and Footer" }
        ];
        
        tabs.forEach(tab => {
            const tabButton = document.createElement("button");
            tabButton.textContent = tab.label;
            const isActive = ctx.activeTab === tab.id;
            const primaryColor = PRIMARY_COLOR;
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
                ctx.setActiveTab(tab.id as "template" | "pages" | "sectionsAndFields" | "headerAndFooter");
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
            case "pages":
                renderPages(content);
                break;
            case "sectionsAndFields":
                renderSectionsAndFields(content);
                break;
            case "headerAndFooter":
                renderHeaderAndFooter(content);
                break;
        }
        
        _rootContainer.appendChild(content);
    }

    // Render template form (for Template Details tab)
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
            
            const value = ctx.template[field.key as keyof Template];
            input.value = value !== undefined && value !== null ? String(value) : "";
            
            input.oninput = () => {
                ctx.updateTemplateField(field.key as keyof Template, input.value);
                ctx.updateOutput();
            };
            
            fieldDiv.appendChild(input);
            form.appendChild(fieldDiv);
        });
        
        container.appendChild(form);
    }

    // Render pages management (for Add Pages tab)
function renderPages(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const pagesDiv = document.createElement("div");
        pagesDiv.style.cssText = `
            max-width: 1200px;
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
        title.textContent = "Pages";
        title.style.cssText = `
            margin: 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        header.appendChild(title);
        
        const primaryColor = PRIMARY_COLOR;
        const addPageBtn = document.createElement("button");
        addPageBtn.textContent = "+ Add Page";
        addPageBtn.style.cssText = `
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
        addPageBtn.onmouseenter = () => {
            addPageBtn.style.opacity = "0.9";
            addPageBtn.style.transform = "translateY(-1px)";
        };
        addPageBtn.onmouseleave = () => {
            addPageBtn.style.opacity = "1";
            addPageBtn.style.transform = "translateY(0)";
        };
        addPageBtn.onclick = () => {
            ctx.setEditingPageId(null);
            showPageModal();
        };
        header.appendChild(addPageBtn);
        pagesDiv.appendChild(header);
        
        // Pages list
        if (ctx.pages.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No pages yet. Click 'Add Page' to create your first page.";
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
            pagesDiv.appendChild(emptyMsg);
        } else {
            const pagesList = document.createElement("div");
            pagesList.style.cssText = `
                display: flex;
                flex-direction: column;
                gap: 12px;
            `;
            
            ctx.pages.forEach((page, index) => {
                const pageItem = document.createElement("div");
                pageItem.style.cssText = `
                    padding: 16px;
                    background: white;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    transition: all 0.2s ease;
                `;
                pageItem.onmouseenter = () => {
                    pageItem.style.borderColor = primaryColor;
                    pageItem.style.boxShadow = "0 2px 4px rgba(0, 37, 129, 0.1)";
                };
                pageItem.onmouseleave = () => {
                    pageItem.style.borderColor = "#E5E7EB";
                    pageItem.style.boxShadow = "none";
                };
                
                const pageInfo = document.createElement("div");
                pageInfo.style.cssText = "flex: 1; text-align: left;";
                
                const pageName = document.createElement("div");
                pageName.textContent = page.pagename;
                pageName.style.cssText = `
                    font-weight: 600;
                    font-size: 14px;
                    color: #1F2937;
                    font-family: 'Inter', sans-serif;
                    margin-bottom: 4px;
                    text-align: left;
                `;
                pageInfo.appendChild(pageName);
                
                const pageDetails = document.createElement("div");
                pageDetails.textContent = `Sort Order: ${page.sortorder}`;
                pageDetails.style.cssText = `
                    font-size: 12px;
                    color: #6B7280;
                    font-family: 'Inter', sans-serif;
                    text-align: left;
                `;
                pageInfo.appendChild(pageDetails);
                pageItem.appendChild(pageInfo);
                
                // Actions
                const actions = document.createElement("div");
                actions.style.cssText = "display: flex; gap: 6px;";
                
                // Move Up
                const moveUpBtn = document.createElement("button");
                moveUpBtn.textContent = "â†‘";
                moveUpBtn.title = "Move Up";
                moveUpBtn.style.cssText = `
                    padding: 6px 10px;
                    background: white;
                    color: #1F2937;
                    border: 1px solid #E5E7EB;
                    border-radius: 10px;
                    font-size: 12px;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                `;
                moveUpBtn.onmouseenter = () => {
                    if (index > 0) {
                        moveUpBtn.style.background = "#F5F5F7";
                    }
                };
                moveUpBtn.onmouseleave = () => {
                    if (index > 0) {
                        moveUpBtn.style.background = "white";
                    }
                };
                moveUpBtn.onclick = () => {
                    if (index > 0) {
                        const temp = ctx.pages[index].sortorder;
                        ctx.pages[index].sortorder = ctx.pages[index - 1].sortorder;
                        ctx.pages[index - 1].sortorder = temp;
                        ctx.pages.sort((a, b) => a.sortorder - b.sortorder);
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                // Move Down
                const moveDownBtn = document.createElement("button");
                moveDownBtn.textContent = "â†“";
                moveDownBtn.title = "Move Down";
                moveDownBtn.style.cssText = `
                    padding: 6px 10px;
                    background: white;
                    color: #1F2937;
                    border: 1px solid #E5E7EB;
                    border-radius: 10px;
                    font-size: 12px;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    ${index === ctx.pages.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                `;
                moveDownBtn.onmouseenter = () => {
                    if (index < ctx.pages.length - 1) {
                        moveDownBtn.style.background = "#F5F5F7";
                    }
                };
                moveDownBtn.onmouseleave = () => {
                    if (index < ctx.pages.length - 1) {
                        moveDownBtn.style.background = "white";
                    }
                };
                moveDownBtn.onclick = () => {
                    if (index < ctx.pages.length - 1) {
                        const temp = ctx.pages[index].sortorder;
                        ctx.pages[index].sortorder = ctx.pages[index + 1].sortorder;
                        ctx.pages[index + 1].sortorder = temp;
                        ctx.pages.sort((a, b) => a.sortorder - b.sortorder);
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                // Edit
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
                    ctx.setEditingPageId(page.pageid);
                    showPageModal();
                };
                
                // Delete
                const dangerColor = DANGER_COLOR;
                const deleteBtn = document.createElement("button");
                const dangerColorPage = DANGER_COLOR;
                deleteBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorPage}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                deleteBtn.title = "Delete Page";
                deleteBtn.style.cssText = `
                    padding: 6px 10px;
                    background: white;
                    color: white;
                    border: 1px solid #E5E7EB;
                    border-radius: 6px;
                    font-size: 14px;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    opacity: 0.9;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                `;
                deleteBtn.onmouseenter = () => {
                    deleteBtn.style.opacity = "1";
                };
                deleteBtn.onmouseleave = () => {
                    deleteBtn.style.opacity = "0.9";
                };
                deleteBtn.onclick = async () => {
                    if (await showConfirm(`Delete page "${page.pagename}"? This will also delete all sections and fields for this page.`)) {
                        // Delete associated sections and fields
                        const sectionIds = ctx.sections.filter(s => s.pageid === page.pageid).map(s => s.sectionid);
                        ctx.sections = ctx.sections.filter(s => s.pageid !== page.pageid);
                        ctx.fieldmaps = ctx.fieldmaps.filter(fm => !sectionIds.includes(fm.sectionid));
                        ctx.pages = ctx.pages.filter(p => p.pageid !== page.pageid);
                        ctx.render();
                        ctx.updateOutput();
                    }
                };
                
                actions.appendChild(moveUpBtn);
                actions.appendChild(moveDownBtn);
                actions.appendChild(editBtn);
                actions.appendChild(deleteBtn);
                pageItem.appendChild(actions);
                pagesList.appendChild(pageItem);
            });
            
            pagesDiv.appendChild(pagesList);
        }
        
        container.appendChild(pagesDiv);
    }

    // Render sections and fields combined (for Sections & Fields tab)
function renderSectionsAndFields(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        // Sections and Fields (Hierarchical Tree)
        const sectionsContainer = document.createElement("div");
        sectionsContainer.style.cssText = `
            margin-top: 0;
        `;
        
        // Header for sections
        const sectionsHeader = document.createElement("div");
        sectionsHeader.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 16px;
        `;
        
        const sectionsTitle = document.createElement("h2");
        sectionsTitle.textContent = "Form Structure";
        sectionsTitle.style.cssText = `
            margin: 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        sectionsHeader.appendChild(sectionsTitle);
        
        const primaryColor = PRIMARY_COLOR;
        const addTopSectionBtn = document.createElement("button");
        addTopSectionBtn.textContent = "+ Add Section";
        addTopSectionBtn.style.cssText = `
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
        addTopSectionBtn.onmouseenter = () => {
            addTopSectionBtn.style.opacity = "0.9";
            addTopSectionBtn.style.transform = "translateY(-1px)";
        };
        addTopSectionBtn.onmouseleave = () => {
            addTopSectionBtn.style.opacity = "1";
            addTopSectionBtn.style.transform = "translateY(0)";
        };
        addTopSectionBtn.onclick = () => {
            ctx.setEditingSectionId(null);
            showSectionModal();
        };
        sectionsHeader.appendChild(addTopSectionBtn);
        
        sectionsContainer.appendChild(sectionsHeader);
        
        // Check if pages exist
        if (ctx.pages.length === 0) {
            const warningMsg = document.createElement("div");
            warningMsg.textContent = "Please add pages first before creating sections.";
            warningMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            sectionsContainer.appendChild(warningMsg);
            container.appendChild(sectionsContainer);
            return;
        }
        
        // Initialize expanded sections (expand all by default for better UX)
        if (ctx.expandedSections.size === 0 && ctx.sections.length > 0) {
            ctx.sections.forEach(s => ctx.expandedSections.add(s.sectionid));
        }
        
        // Render sections grouped by page
        const sectionsList = document.createElement("div");
        sectionsList.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 24px;
        `;
        
        // Group sections by page
        const sectionsByPage = new Map<string | null, Section[]>();
        ctx.sections.forEach(section => {
            const pageId = section.pageid || "no-page";
            if (!sectionsByPage.has(pageId)) {
                sectionsByPage.set(pageId, []);
            }
            sectionsByPage.get(pageId)!.push(section);
        });
        
        // Render sections for each page
        ctx.pages.forEach(page => {
            const pageSections = sectionsByPage.get(page.pageid) || [];
            if (pageSections.length === 0) return;
            
            const pageGroup = document.createElement("div");
            pageGroup.style.cssText = "margin-bottom: 24px;";
            
            const pageHeader = document.createElement("div");
            pageHeader.textContent = `Page: ${page.pagename}`;
            pageHeader.style.cssText = `
                font-weight: 600;
                font-size: 18px;
                color: #1d1d1f;
                margin-bottom: 16px;
                padding-bottom: 8px;
                border-bottom: 2px solid #e5e5e7;
                text-align: left;
            `;
            pageGroup.appendChild(pageHeader);
            
            // Get top-level sections for this page
            const topLevelSections = pageSections
                .filter(s => !s.parentsectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            if (topLevelSections.length === 0) {
                const emptyMsg = document.createElement("div");
                emptyMsg.textContent = "No sections yet. Click 'Add Section' to create your first section.";
                emptyMsg.style.cssText = `
                    text-align: center;
                    padding: 40px;
                    color: #86868b;
                    font-size: 14px;
                    background: white;
                    border-radius: 8px;
                    border: 2px dashed #e5e5e7;
                `;
                pageGroup.appendChild(emptyMsg);
            } else {
                topLevelSections.forEach(section => {
                    const sectionElement = renderSectionTree(section, pageSections, 0);
                    pageGroup.appendChild(sectionElement);
                });
            }
            
            sectionsList.appendChild(pageGroup);
        });
        
        // Sections without page
        const noPageSections = sectionsByPage.get("no-page") || [];
        if (noPageSections.length > 0) {
            const pageGroup = document.createElement("div");
            pageGroup.style.cssText = "margin-bottom: 24px;";
            
            const pageHeader = document.createElement("div");
            pageHeader.textContent = "Sections without Page";
            pageHeader.style.cssText = `
                font-weight: 600;
                font-size: 18px;
                color: #1d1d1f;
                margin-bottom: 16px;
                padding-bottom: 8px;
                border-bottom: 2px solid #e5e5e7;
            `;
            pageGroup.appendChild(pageHeader);
            
            const topLevelSections = noPageSections
                .filter(s => !s.parentsectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            topLevelSections.forEach(section => {
                const sectionElement = renderSectionTree(section, noPageSections, 0);
                pageGroup.appendChild(sectionElement);
            });
            
            sectionsList.appendChild(pageGroup);
        }
        
        if (ctx.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No sections yet. Click 'Add Section' to create your first section.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
                background: white;
                border-radius: 8px;
                border: 2px dashed #e5e5e7;
            `;
            sectionsList.appendChild(emptyMsg);
        }
        
        sectionsContainer.appendChild(sectionsList);
        container.appendChild(sectionsContainer);
    }

    // Render section tree with fields (recursive for n-level hierarchy)
function renderSectionTree(section: Section, allSections: Section[], level: number): HTMLDivElement {
        const primaryColor = PRIMARY_COLOR;
        
        const sectionDiv = document.createElement("div");
        const indent = level * 32;
        sectionDiv.style.cssText = `
            margin-left: ${indent}px;
            background: white;
            border-radius: 12px;
            border: 0.5px solid #E5E7EB;
            overflow: hidden;
            transition: all 0.2s ease;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        sectionDiv.onmouseenter = () => {
            sectionDiv.style.boxShadow = `0 2px 8px ${primaryColor}20`;
        };
        sectionDiv.onmouseleave = () => {
            sectionDiv.style.borderColor = "#E5E7EB";
            sectionDiv.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.06)";
        };
        
        // Section Header
        const sectionHeader = document.createElement("div");
        sectionHeader.style.cssText = `
            padding: 16px 20px;
            background: #F5F5F7;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: pointer;
            border-radius: 12px 12px 0 0;
        `;
        
        const headerLeft = document.createElement("div");
        headerLeft.style.cssText = "display: flex; align-items: center; gap: 12px; flex: 1;";
        
        // Expand/collapse icon
        const expandIcon = document.createElement("span");
        expandIcon.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 7.5L10 12.5L15 7.5" stroke="#6B7280" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        expandIcon.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.3s ease;
            flex-shrink: 0;
            width: 20px;
            height: 20px;
        `;
        expandIcon.id = `expand-${section.sectionid}`;
        
        const sectionName = document.createElement("div");
        sectionName.textContent = section.sectionname || "Untitled Section";
        sectionName.style.cssText = `
            font-weight: 400;
            font-size: 14px;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
            flex: 1;
            text-align: left;
        `;
        
        headerLeft.appendChild(expandIcon);
        headerLeft.appendChild(sectionName);
        sectionHeader.appendChild(headerLeft);
        
        // Section Actions
        const actions = document.createElement("div");
        actions.style.cssText = "display: flex; gap: 8px; align-items: center;";
        
        // Add Field button
        const addFieldBtn = document.createElement("button");
        addFieldBtn.textContent = "+ Field";
        addFieldBtn.style.cssText = `
            padding: 6px 12px;
            background: #fff;
            color: black;
            border: none;
            border-radius: 10px;
            font-size: 13px;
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
        addFieldBtn.onclick = (e) => {
            e.stopPropagation();
            ctx.setEditingFieldMapId(null);
            showFieldModal(section.sectionid);
        };
        actions.appendChild(addFieldBtn);
        
        // Add Child Section button
        const addChildBtn = document.createElement("button");
        addChildBtn.textContent = "+ Sub-Section";
        addChildBtn.style.cssText = `
            padding: 6px 12px;
            background: #fff;
            color: black;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addChildBtn.onmouseenter = () => {
            addChildBtn.style.opacity = "0.9";
        };
        addChildBtn.onmouseleave = () => {
            addChildBtn.style.opacity = "1";
        };
        addChildBtn.onclick = (e) => {
            e.stopPropagation();
            ctx.setEditingSectionId(null);
            showSectionModal(section.sectionid);
        };
        actions.appendChild(addChildBtn);
        
        // Move Up/Down buttons
        const siblings = allSections
            .filter(s => s.parentsectionid === section.parentsectionid && s.pageid === section.pageid)
            .sort((a, b) => a.sortorder - b.sortorder);
        const currentIndex = siblings.findIndex(s => s.sectionid === section.sectionid);
        
        if (currentIndex > 0) {
            const moveUpBtn = document.createElement("button");
            moveUpBtn.textContent = "â†‘";
            moveUpBtn.title = "Move Up";
            moveUpBtn.style.cssText = `
                padding: 6px 10px;
                background: white;
                border: 1px solid #fff;
                color: #1F2937;
                border-radius: 10px;
                font-size: 12px;
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                transition: all 0.2s ease;
            `;
            moveUpBtn.onmouseenter = () => {
                moveUpBtn.style.background = "#F5F5F7";
            };
            moveUpBtn.onmouseleave = () => {
                moveUpBtn.style.background = "white";
            };
            moveUpBtn.onclick = (e) => {
                e.stopPropagation();
                const temp = siblings[currentIndex].sortorder;
                siblings[currentIndex].sortorder = siblings[currentIndex - 1].sortorder;
                siblings[currentIndex - 1].sortorder = temp;
                ctx.render();
                ctx.updateOutput();
            };
            actions.appendChild(moveUpBtn);
        }
        
        if (currentIndex < siblings.length - 1) {
            const moveDownBtn = document.createElement("button");
            moveDownBtn.textContent = "â†“";
            moveDownBtn.title = "Move Down";
            moveDownBtn.style.cssText = `
                padding: 6px 10px;
                background: white;
                border: 1px solid #fff;
                color: #1F2937;
                border-radius: 10px;
                font-size: 12px;
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                transition: all 0.2s ease;
            `;
            moveDownBtn.onmouseenter = () => {
                moveDownBtn.style.background = "#F5F5F7";
            };
            moveDownBtn.onmouseleave = () => {
                moveDownBtn.style.background = "white";
            };
            moveDownBtn.onclick = (e) => {
                e.stopPropagation();
                const temp = siblings[currentIndex].sortorder;
                siblings[currentIndex].sortorder = siblings[currentIndex + 1].sortorder;
                siblings[currentIndex + 1].sortorder = temp;
                ctx.render();
                ctx.updateOutput();
            };
            actions.appendChild(moveDownBtn);
        }
        
        // Edit Section button
        const primaryColorSection = PRIMARY_COLOR;
        const editBtn = document.createElement("button");
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorSection}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit Section";
        editBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: ${primaryColorSection};
            border: none;
            border-radius: 10px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColorSection;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorSection;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorSection);
        };
        editBtn.onclick = (e) => {
            e.stopPropagation();
            ctx.setEditingSectionId(section.sectionid);
            showSectionModal();
        };
        actions.appendChild(editBtn);
        
        // Delete Section button
        const dangerColor = DANGER_COLOR;
        const deleteBtn = document.createElement("button");
        const dangerColorSection = DANGER_COLOR;
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorSection}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete Section";
        deleteBtn.style.cssText = `
            padding: 6px;
            background: #fff;
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            opacity: 0.9;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        deleteBtn.onmouseenter = () => {
            deleteBtn.style.opacity = "1";
        };
        deleteBtn.onmouseleave = () => {
            deleteBtn.style.opacity = "0.9";
        };
        deleteBtn.onclick = async (e) => {
            e.stopPropagation();
            if (await showConfirm(`Delete section "${section.sectionname}" and all its sub-sections and fields?`)) {
                const sectionIdsToDelete = getSectionAndChildrenIds(section.sectionid);
                ctx.sections = ctx.sections.filter(s => !sectionIdsToDelete.includes(s.sectionid));
                ctx.fieldmaps = ctx.fieldmaps.filter(fm => !sectionIdsToDelete.includes(fm.sectionid));
                ctx.render();
                ctx.updateOutput();
            }
        };
        actions.appendChild(deleteBtn);
        
        sectionHeader.appendChild(actions);
        sectionDiv.appendChild(sectionHeader);
        
        // Section Content (collapsible)
        const sectionContent = document.createElement("div");
        sectionContent.id = `section-content-${section.sectionid}`;
        sectionContent.style.cssText = `
            padding: 20px;
            display: ${ctx.expandedSections.has(section.sectionid) ? "block" : "none"};
        `;
        
        // Get fields for this section
        const sectionFields = ctx.fieldmaps
            .filter(f => f.sectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        // Render fields
        if (sectionFields.length > 0) {
            const fieldsHeader = document.createElement("div");
            fieldsHeader.textContent = "Fields";
            fieldsHeader.style.cssText = `
                font-weight: 600;
                font-size: 14px;
                color: #1d1d1f;
                margin-bottom: 12px;
            `;
            sectionContent.appendChild(fieldsHeader);
            
            const fieldsList = document.createElement("div");
            fieldsList.style.cssText = `
                display: flex;
                flex-direction: column;
                gap: 8px;
                margin-bottom: 16px;
            `;
            
            sectionFields.forEach((field, index) => {
                const fieldElement = renderFieldItem(field, sectionFields, index);
                fieldsList.appendChild(fieldElement);
            });
            
            sectionContent.appendChild(fieldsList);
        }
        
        // Get child sections
        const childSections = allSections
            .filter(s => s.parentsectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        if (childSections.length > 0) {
            const childrenHeader = document.createElement("div");
            childrenHeader.textContent = "Sub-Sections";
            childrenHeader.style.cssText = `
                font-weight: 600;
                font-size: 14px;
                color: #1d1d1f;
                margin-bottom: 12px;
                margin-top: 16px;
            `;
            sectionContent.appendChild(childrenHeader);
            
            childSections.forEach(childSection => {
                const childElement = renderSectionTree(childSection, allSections, level + 1);
                sectionContent.appendChild(childElement);
            });
        }
        
        // Toggle expand/collapse
        sectionHeader.onclick = () => {
            const isExpanded = ctx.expandedSections.has(section.sectionid);
            if (isExpanded) {
                ctx.expandedSections.delete(section.sectionid);
                sectionContent.style.display = "none";
                expandIcon.style.transform = "rotate(-90deg)";
            } else {
                ctx.expandedSections.add(section.sectionid);
                sectionContent.style.display = "block";
                expandIcon.style.transform = "rotate(0deg)";
            }
        };
        
        // Set initial expand state
        if (ctx.expandedSections.has(section.sectionid)) {
            expandIcon.style.transform = "rotate(0deg)";
        } else {
            expandIcon.style.transform = "rotate(-90deg)";
        }
        
        sectionDiv.appendChild(sectionContent);
        
        return sectionDiv;
    }

    // Render sections management (for Add Sections tab) - DEPRECATED, use renderSectionsAndFields instead
function renderSections(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const sectionsDiv = document.createElement("div");
        sectionsDiv.style.cssText = `
            max-width: 1200px;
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
            color: #1d1d1f;
        `;
        header.appendChild(title);
        
        const primaryColor = PRIMARY_COLOR;
        const addSectionBtn = document.createElement("button");
        addSectionBtn.textContent = "+ Add Section";
        addSectionBtn.style.cssText = `
            padding: 10px 20px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addSectionBtn.onmouseenter = () => {
            addSectionBtn.style.opacity = "0.9";
            addSectionBtn.style.transform = "translateY(-1px)";
        };
        addSectionBtn.onmouseleave = () => {
            addSectionBtn.style.opacity = "1";
            addSectionBtn.style.transform = "translateY(0)";
        };
        addSectionBtn.onclick = () => {
            ctx.setEditingSectionId(null);
            showSectionModal();
        };
        header.appendChild(addSectionBtn);
        sectionsDiv.appendChild(header);
        
        // Check if pages exist
        if (ctx.pages.length === 0) {
            const warningMsg = document.createElement("div");
            warningMsg.textContent = "Please add pages first before creating sections.";
            warningMsg.style.cssText = `
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
                font-family: 'Inter', sans-serif;
                background: white;
                border-radius: 8px;
                border: 2px dashed #E5E7EB;
            `;
            sectionsDiv.appendChild(warningMsg);
            container.appendChild(sectionsDiv);
            return;
        }
        
        // Sections list grouped by page
        if (ctx.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No sections yet. Click 'Add Section' to create your first section.";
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
            sectionsDiv.appendChild(emptyMsg);
        } else {
            // Group sections by page
            const sectionsByPage = new Map<string | null, Section[]>();
            ctx.sections.forEach(section => {
                const pageId = section.pageid || "no-page";
                if (!sectionsByPage.has(pageId)) {
                    sectionsByPage.set(pageId, []);
                }
                sectionsByPage.get(pageId)!.push(section);
            });
            
            // Render sections grouped by page
            ctx.pages.forEach(page => {
                const pageSections = sectionsByPage.get(page.pageid) || [];
                if (pageSections.length === 0) return;
                
                const pageGroup = document.createElement("div");
                pageGroup.style.cssText = "margin-bottom: 24px;";
                
                const pageHeader = document.createElement("div");
                pageHeader.textContent = `Page: ${page.pagename}`;
                pageHeader.style.cssText = `
                    font-weight: 600;
                    font-size: 16px;
                    color: #1d1d1f;
                    margin-bottom: 12px;
                    padding-bottom: 8px;
                    border-bottom: 2px solid #e5e5e7;
                    text-align: left;
                `;
                pageGroup.appendChild(pageHeader);
                
                const sectionsList = document.createElement("div");
                sectionsList.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                `;
                
                // Get top-level sections for this page
                const topLevelSections = pageSections
                    .filter(s => !s.parentsectionid)
                    .sort((a, b) => a.sortorder - b.sortorder);
                
                topLevelSections.forEach((section, index) => {
                    const sectionElement = renderSectionItem(section, pageSections, index, topLevelSections.length);
                    sectionsList.appendChild(sectionElement);
                });
                
                pageGroup.appendChild(sectionsList);
                sectionsDiv.appendChild(pageGroup);
            });
            
            // Sections without page
            const noPageSections = sectionsByPage.get("no-page") || [];
            if (noPageSections.length > 0) {
                const pageGroup = document.createElement("div");
                pageGroup.style.cssText = "margin-bottom: 24px;";
                
                const pageHeader = document.createElement("div");
                pageHeader.textContent = "Sections without Page";
                pageHeader.style.cssText = `
                    font-weight: 600;
                    font-size: 16px;
                    color: #1d1d1f;
                    margin-bottom: 12px;
                    padding-bottom: 8px;
                    border-bottom: 2px solid #e5e5e7;
                `;
                pageGroup.appendChild(pageHeader);
                
                const sectionsList = document.createElement("div");
                sectionsList.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                `;
                
                const topLevelSections = noPageSections
                    .filter(s => !s.parentsectionid)
                    .sort((a, b) => a.sortorder - b.sortorder);
                
                topLevelSections.forEach((section, index) => {
                    const sectionElement = renderSectionItem(section, noPageSections, index, topLevelSections.length);
                    sectionsList.appendChild(sectionElement);
                });
                
                pageGroup.appendChild(sectionsList);
                sectionsDiv.appendChild(pageGroup);
            }
        }
        
        container.appendChild(sectionsDiv);
    }

    // Render a single section item
function renderSectionItem(section: Section, allSections: Section[], index: number, totalCount: number): HTMLDivElement {
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = `
            padding: 16px;
            background: #f9f9f9;
            border: 1px solid #e5e5e7;
            border-radius: 8px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: all 0.2s ease;
        `;
        
        const primaryColor = PRIMARY_COLOR;
        sectionDiv.onmouseenter = () => {
            sectionDiv.style.background = "#f0f0f0";
            sectionDiv.style.borderColor = primaryColor;
        };
        sectionDiv.onmouseleave = () => {
            sectionDiv.style.background = "#f9f9f9";
            sectionDiv.style.borderColor = "#e5e5e7";
        };
        
        const sectionInfo = document.createElement("div");
        sectionInfo.style.cssText = "flex: 1;";
        
        const sectionName = document.createElement("div");
        sectionName.textContent = section.sectionname;
        sectionName.style.cssText = `
            font-weight: 500;
            font-size: 14px;
            color: #1d1d1f;
            margin-bottom: 4px;
            text-align: left;
        `;
        sectionInfo.appendChild(sectionName);
        
        const sectionDetails = document.createElement("div");
        const pageName = section.pageid ? ctx.pages.find(p => p.pageid === section.pageid)?.pagename || "Unknown" : "No Page";
        const parentName = section.parentsectionid ? ctx.sections.find(s => s.sectionid === section.parentsectionid)?.sectionname || "Unknown" : "None";
        sectionDetails.textContent = `Page: ${pageName} | Parent: ${parentName} | Sort: ${section.sortorder}`;
        sectionDetails.style.cssText = `
            font-size: 11px;
            color: #86868b;
            text-align: left;
        `;
        sectionInfo.appendChild(sectionDetails);
        sectionDiv.appendChild(sectionInfo);
        
        // Actions
        const actions = document.createElement("div");
        actions.style.cssText = "display: flex; gap: 6px;";
        
        // Move Up
        const moveUpBtn = document.createElement("button");
        moveUpBtn.textContent = "â†‘";
        moveUpBtn.title = "Move Up";
        moveUpBtn.style.cssText = `
            padding: 6px 10px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 4px;
            font-size: 12px;
            cursor: pointer;
            ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveUpBtn.onclick = () => {
            if (index > 0) {
                const siblings = allSections.filter(s => 
                    s.parentsectionid === section.parentsectionid && 
                    s.pageid === section.pageid
                ).sort((a, b) => a.sortorder - b.sortorder);
                const currentIndex = siblings.findIndex(s => s.sectionid === section.sectionid);
                if (currentIndex > 0) {
                    const temp = siblings[currentIndex].sortorder;
                    siblings[currentIndex].sortorder = siblings[currentIndex - 1].sortorder;
                    siblings[currentIndex - 1].sortorder = temp;
                    ctx.render();
                    ctx.updateOutput();
                }
            }
        };
        
        // Move Down
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "â†“";
        moveDownBtn.title = "Move Down";
        moveDownBtn.style.cssText = `
            padding: 6px 10px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 4px;
            font-size: 12px;
            cursor: pointer;
            ${index === totalCount - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveDownBtn.onclick = () => {
            if (index < totalCount - 1) {
                const siblings = allSections.filter(s => 
                    s.parentsectionid === section.parentsectionid && 
                    s.pageid === section.pageid
                ).sort((a, b) => a.sortorder - b.sortorder);
                const currentIndex = siblings.findIndex(s => s.sectionid === section.sectionid);
                if (currentIndex < siblings.length - 1) {
                    const temp = siblings[currentIndex].sortorder;
                    siblings[currentIndex].sortorder = siblings[currentIndex + 1].sortorder;
                    siblings[currentIndex + 1].sortorder = temp;
                    ctx.render();
                    ctx.updateOutput();
                }
            }
        };
        
        // Edit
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
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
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
            ctx.setEditingSectionId(section.sectionid);
            showSectionModal();
        };
        
        // Delete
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
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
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
            if (await showConfirm(`Delete section "${section.sectionname}"? This will also delete all fields for this section.`)) {
                // Delete associated fields and child sections
                const sectionIds = getSectionAndChildrenIds(section.sectionid);
                ctx.sections = ctx.sections.filter(s => !sectionIds.includes(s.sectionid));
                ctx.fieldmaps = ctx.fieldmaps.filter(fm => !sectionIds.includes(fm.sectionid));
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        actions.appendChild(moveUpBtn);
        actions.appendChild(moveDownBtn);
        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        sectionDiv.appendChild(actions);
        
        return sectionDiv;
    }

    // Render fields management (for Fields tab)
function renderFields(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const fieldsDiv = document.createElement("div");
        fieldsDiv.style.cssText = `
            max-width: 1200px;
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
        title.textContent = "Fields";
        title.style.cssText = `
            margin: 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        header.appendChild(title);
        
        const primaryColor = PRIMARY_COLOR;
        const addFieldBtn = document.createElement("button");
        addFieldBtn.textContent = "+ Add Field";
        addFieldBtn.style.cssText = `
            padding: 10px 20px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        addFieldBtn.onmouseenter = () => {
            addFieldBtn.style.opacity = "0.9";
            addFieldBtn.style.transform = "translateY(-1px)";
        };
        addFieldBtn.onmouseleave = () => {
            addFieldBtn.style.opacity = "1";
            addFieldBtn.style.transform = "translateY(0)";
        };
        addFieldBtn.onclick = () => {
            ctx.setEditingFieldMapId(null);
            showFieldModal();
        };
        header.appendChild(addFieldBtn);
        fieldsDiv.appendChild(header);
        
        // Check if sections exist
        if (ctx.sections.length === 0) {
            const warningMsg = document.createElement("div");
            warningMsg.textContent = "Please add sections first before creating fields.";
            warningMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #dc3545;
                font-size: 14px;
                background: #fff3cd;
                border: 2px solid #ffc107;
                border-radius: 8px;
            `;
            fieldsDiv.appendChild(warningMsg);
            container.appendChild(fieldsDiv);
            return;
        }
        
        // Fields list grouped by section
        if (ctx.fieldmaps.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No fields yet. Click 'Add Field' to create your first field.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
                border: 2px dashed #e5e5e7;
                border-radius: 8px;
            `;
            fieldsDiv.appendChild(emptyMsg);
        } else {
            // Group fields by section
            const fieldsBySection = new Map<string, FieldMap[]>();
            ctx.fieldmaps.forEach(field => {
                if (!fieldsBySection.has(field.sectionid)) {
                    fieldsBySection.set(field.sectionid, []);
                }
                fieldsBySection.get(field.sectionid)!.push(field);
            });
            
            // Render fields grouped by section
            ctx.sections.forEach(section => {
                const sectionFields = fieldsBySection.get(section.sectionid) || [];
                if (sectionFields.length === 0) return;
                
                const sectionGroup = document.createElement("div");
                sectionGroup.style.cssText = "margin-bottom: 24px;";
                
                const sectionHeader = document.createElement("div");
                sectionHeader.textContent = `Section: ${section.sectionname}`;
                sectionHeader.style.cssText = `
                    font-weight: 600;
                    font-size: 16px;
                    color: #1d1d1f;
                    margin-bottom: 12px;
                    padding-bottom: 8px;
                    border-bottom: 2px solid #e5e5e7;
                `;
                sectionGroup.appendChild(sectionHeader);
                
                const fieldsList = document.createElement("div");
                fieldsList.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                `;
                
                sectionFields.sort((a, b) => a.sortorder - b.sortorder).forEach((field, index) => {
                    const fieldElement = renderFieldItem(field, sectionFields, index);
                    fieldsList.appendChild(fieldElement);
                });
                
                sectionGroup.appendChild(fieldsList);
                fieldsDiv.appendChild(sectionGroup);
            });
        }
        
        container.appendChild(fieldsDiv);
    }

    // Render a single field item
function renderFieldItem(field: FieldMap, allFields: FieldMap[], index: number): HTMLDivElement {
        const fieldDiv = document.createElement("div");
        fieldDiv.style.cssText = `
            padding: 16px;
            background: #f9f9f9;
            border: 1px solid #e5e5e7;
            border-radius: 8px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: all 0.2s ease;
        `;
        
        const primaryColor = PRIMARY_COLOR;
        fieldDiv.onmouseenter = () => {
            fieldDiv.style.background = "#f0f0f0";
            fieldDiv.style.borderColor = primaryColor;
        };
        fieldDiv.onmouseleave = () => {
            fieldDiv.style.background = "#f9f9f9";
            fieldDiv.style.borderColor = "#e5e5e7";
        };
        
        const fieldInfo = document.createElement("div");
        fieldInfo.style.cssText = "flex: 1;";
        
        const fieldName = document.createElement("div");
        fieldName.textContent = field.fieldlabel;
        fieldName.style.cssText = `
            font-weight: 500;
            font-size: 14px;
            color: #1d1d1f;
            margin-bottom: 4px;
            text-align: left;
        `;
        fieldInfo.appendChild(fieldName);
        
        const fieldDetails = document.createElement("div");
        const optionsSupportedTypes = ["dropdown", "selections"];
        const optionsText = optionsSupportedTypes.includes(field.fieldtype) && field.options ? ` | Options: ${field.options}` : "";
        fieldDetails.textContent = `Type: ${field.fieldtype}${field.isrequired ? " | Required" : ""} | Sort: ${field.sortorder}${optionsText}`;
        fieldDetails.style.cssText = `
            font-size: 11px;
            color: #86868b;
            text-align: left;
        `;
        fieldInfo.appendChild(fieldDetails);
        fieldDiv.appendChild(fieldInfo);
        
        // Actions
        const actions = document.createElement("div");
        actions.style.cssText = "display: flex; gap: 6px;";
        
        // Move Up
        const moveUpBtn = document.createElement("button");
        moveUpBtn.textContent = "â†‘";
        moveUpBtn.title = "Move Up";
        moveUpBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            border: 1px solid #fff;
            color: #1F2937;
            border-radius: 10px;
            font-size: 12px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveUpBtn.onmouseenter = () => {
            if (index > 0) {
                moveUpBtn.style.background = "#F5F5F7";
            }
        };
        moveUpBtn.onmouseleave = () => {
            moveUpBtn.style.background = "white";
        };
        moveUpBtn.onclick = (e) => {
            e.stopPropagation();
            if (index > 0) {
                const temp = allFields[index].sortorder;
                allFields[index].sortorder = allFields[index - 1].sortorder;
                allFields[index - 1].sortorder = temp;
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        // Move Down
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "â†“";
        moveDownBtn.title = "Move Down";
        moveDownBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            border: 1px solid #fff;
            color: #1F2937;
            border-radius: 10px;
            font-size: 12px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            ${index === allFields.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveDownBtn.onmouseenter = () => {
            if (index < allFields.length - 1) {
                moveDownBtn.style.background = "#F5F5F7";
            }
        };
        moveDownBtn.onmouseleave = () => {
            moveDownBtn.style.background = "white";
        };
        moveDownBtn.onclick = (e) => {
            e.stopPropagation();
            if (index < allFields.length - 1) {
                const temp = allFields[index].sortorder;
                allFields[index].sortorder = allFields[index + 1].sortorder;
                allFields[index + 1].sortorder = temp;
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        // Edit
        const primaryColorField = PRIMARY_COLOR;
        const editBtn = document.createElement("button");
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorField}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit Field";
        editBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: ${primaryColorField};
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColorField;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorField;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorField);
        };
        editBtn.onclick = (e) => {
            e.stopPropagation();
            ctx.setEditingFieldMapId(field.fieldid);
            showFieldModal();
        };
        
        // Delete
        const dangerColor = DANGER_COLOR;
        const deleteBtn = document.createElement("button");
        const dangerColorField = DANGER_COLOR;
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorField}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete Field";
        deleteBtn.style.cssText = `
            padding: 6px 10px;
            background: #fff;
            color: white;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid #E5E7EB;
        `;
        deleteBtn.onclick = async (e) => {
            e.stopPropagation();
            if (await showConfirm(`Delete field "${field.fieldlabel}"?`)) {
                ctx.fieldmaps = ctx.fieldmaps.filter(fm => fm.fieldid !== field.fieldid);
                ctx.render();
                ctx.updateOutput();
            }
        };
        
        actions.appendChild(moveUpBtn);
        actions.appendChild(moveDownBtn);
        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        fieldDiv.appendChild(actions);
        
        return fieldDiv;
    }

    // Show page modal
function showPageModal(): void {
        const page = ctx.editingPageId
            ? ctx.pages.find(p => p.pageid === ctx.editingPageId)!
            : {
                pageid: generateGuid(),
                pagename: "",
                templateid: ctx.template.templateid || generateGuid(),
                sortorder: ctx.pages.length > 0 ? Math.max(...ctx.pages.map(p => p.sortorder)) + 1 : 1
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
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingPageId ? "Edit Page" : "Add Page";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number> = { ...page };
        
        // Page Name field
        const pageNameDiv = document.createElement("div");
        pageNameDiv.style.cssText = "margin-bottom: 20px;";
        
        const pageNameLabel = document.createElement("label");
        pageNameLabel.textContent = "Page Name *";
        pageNameLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1F2937;
            font-size: 14px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            text-align: left;
        `;
        pageNameDiv.appendChild(pageNameLabel);
        
        const pageNameInput = document.createElement("input");
        pageNameInput.type = "text";
        pageNameInput.value = String(formData.pagename || "");
        pageNameInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: white;
            color: #1F2937;
            box-sizing: border-box;
        `;
        pageNameInput.oninput = () => {
            formData.pagename = pageNameInput.value || "";
        };
        pageNameDiv.appendChild(pageNameInput);
        modalContent.appendChild(pageNameDiv);
        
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
        const primaryColor = PRIMARY_COLOR;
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
            if (!formData.pagename) {
                await showAlert("Please fill in required fields");
                return;
            }
            
            if (!formData.templateid) {
                formData.templateid = ctx.template.templateid || generateGuid();
            }
            
            if (ctx.editingPageId) {
                const index = ctx.pages.findIndex(p => p.pageid === ctx.editingPageId);
                ctx.pages[index] = {
                    pageid: String(formData.pageid),
                    pagename: String(formData.pagename),
                    templateid: String(formData.templateid),
                    sortorder: Number(formData.sortorder)
                };
            } else {
                ctx.pages.push({
                    pageid: String(formData.pageid),
                    pagename: String(formData.pagename),
                    templateid: String(formData.templateid),
                    sortorder: Number(formData.sortorder)
                });
            }
            
            ctx.pages.sort((a, b) => a.sortorder - b.sortorder);
            document.body.removeChild(modal);
            ctx.setEditingPageId(null);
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

    // Show section modal
function showSectionModal(preSelectedParentId?: string): void {
        const section = ctx.editingSectionId
            ? ctx.sections.find(s => s.sectionid === ctx.editingSectionId)!
            : {
                sectionid: generateGuid(),
                sectionname: "",
                templateid: ctx.template.templateid || generateGuid(),
                pageid: null,
                parentsectionid: preSelectedParentId || null,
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
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingSectionId ? "Edit Section" : "Add Section";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | null> = { ...section };

        // Subsections must use the same page as their parent — never allow a different page
        if (formData.parentsectionid) {
            const par = ctx.sections.find((s) => s.sectionid === String(formData.parentsectionid));
            if (par?.pageid) formData.pageid = par.pageid;
        }
        
        // Section Name field
        const sectionNameDiv = document.createElement("div");
        sectionNameDiv.style.cssText = "margin-bottom: 20px;";
        
        const sectionNameLabel = document.createElement("label");
        sectionNameLabel.textContent = "Section Name *";
        sectionNameLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        sectionNameDiv.appendChild(sectionNameLabel);
        
        const sectionNameInput = document.createElement("input");
        sectionNameInput.type = "text";
        sectionNameInput.value = String(formData.sectionname || "");
        sectionNameInput.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        sectionNameInput.oninput = () => {
            formData.sectionname = sectionNameInput.value || null;
        };
        sectionNameDiv.appendChild(sectionNameInput);
        modalContent.appendChild(sectionNameDiv);
        
        // Page selector
        const pageDiv = document.createElement("div");
        pageDiv.style.cssText = "margin-bottom: 20px;";
        
        const pageLabel = document.createElement("label");
        pageLabel.textContent = formData.parentsectionid
            ? "Page (inherited from parent section) *"
            : "Page *";
        pageLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        pageDiv.appendChild(pageLabel);
        
        const pageSelect = document.createElement("select");
        pageSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        const nonePageOption = document.createElement("option");
        nonePageOption.value = "";
        nonePageOption.textContent = "Select a page";
        pageSelect.appendChild(nonePageOption);
        
        ctx.pages.forEach(page => {
            const option = document.createElement("option");
            option.value = page.pageid;
            option.textContent = page.pagename;
            if (formData.pageid === page.pageid) {
                option.selected = true;
            }
            pageSelect.appendChild(option);
        });

        const applyPageLockFromParent = (): void => {
            const hasParent = !!(formData.parentsectionid && String(formData.parentsectionid));
            pageSelect.disabled = hasParent;
            pageSelect.style.cursor = hasParent ? "not-allowed" : "";
            pageSelect.style.backgroundColor = hasParent ? "#f5f5f7" : "white";
            pageSelect.style.color = hasParent ? "#605e5c" : "#1d1d1f";
            pageLabel.textContent = hasParent
                ? "Page (inherited from parent section) *"
                : "Page *";
            if (hasParent) {
                const par = ctx.sections.find((s) => s.sectionid === String(formData.parentsectionid));
                if (par?.pageid) {
                    formData.pageid = par.pageid;
                    pageSelect.value = par.pageid;
                }
            }
        };
        applyPageLockFromParent();
        
        pageSelect.onchange = () => {
            if (pageSelect.disabled) return;
            formData.pageid = pageSelect.value || null;
        };
        pageDiv.appendChild(pageSelect);
        modalContent.appendChild(pageDiv);
        
        // Parent Section selector
        const parentSectionDiv = document.createElement("div");
        parentSectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const parentSectionLabel = document.createElement("label");
        parentSectionLabel.textContent = "Parent Section (optional)";
        parentSectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        parentSectionDiv.appendChild(parentSectionLabel);
        
        const parentSectionSelect = document.createElement("select");
        parentSectionSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        const noneOption = document.createElement("option");
        noneOption.value = "";
        noneOption.textContent = "None (Top-level section)";
        noneOption.selected = !formData.parentsectionid;
        parentSectionSelect.appendChild(noneOption);
        
        // Get sections to exclude (current section and all its descendants)
        const excludedSectionIds = new Set<string>();
        if (ctx.editingSectionId) {
            excludedSectionIds.add(ctx.editingSectionId);
            const descendants = getSectionAndChildrenIds(ctx.editingSectionId);
            descendants.forEach(id => excludedSectionIds.add(id));
        }
        
        // Filter sections by selected page (if page is selected)
        const availableSections = ctx.sections
            .filter(s => !excludedSectionIds.has(s.sectionid))
            .filter(s => !formData.pageid || s.pageid === formData.pageid);
        
        availableSections.forEach(s => {
            const option = document.createElement("option");
            option.value = s.sectionid;
            option.textContent = s.sectionname;
            if (formData.parentsectionid === s.sectionid) {
                option.selected = true;
            }
            parentSectionSelect.appendChild(option);
        });
        
        parentSectionSelect.onchange = () => {
            formData.parentsectionid = parentSectionSelect.value || null;
            applyPageLockFromParent();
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
            if (!formData.sectionname || !formData.pageid) {
                await showAlert("Please fill in required fields");
                return;
            }
            
            if (!formData.templateid) {
                formData.templateid = ctx.template.templateid || generateGuid();
            }
            
            if (ctx.editingSectionId) {
                const index = ctx.sections.findIndex(s => s.sectionid === ctx.editingSectionId);
                ctx.sections[index] = {
                    sectionid: String(formData.sectionid),
                    sectionname: String(formData.sectionname),
                    templateid: String(formData.templateid),
                    pageid: formData.pageid ? String(formData.pageid) : null,
                    parentsectionid: formData.parentsectionid ? String(formData.parentsectionid) : null,
                    sortorder: Number(formData.sortorder)
                };
            } else {
                ctx.sections.push({
                    sectionid: String(formData.sectionid),
                    sectionname: String(formData.sectionname),
                    templateid: String(formData.templateid),
                    pageid: formData.pageid ? String(formData.pageid) : null,
                    parentsectionid: formData.parentsectionid ? String(formData.parentsectionid) : null,
                    sortorder: Number(formData.sortorder)
                });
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

    // Show field modal
function showFieldModal(preSelectedSectionId?: string): void {
        const field = ctx.editingFieldMapId
            ? ctx.fieldmaps.find(f => f.fieldid === ctx.editingFieldMapId)!
            : {
                fieldid: generateGuid(),
                sectionid: preSelectedSectionId || "",
                fieldlabel: "",
                fieldtype: "text" as FieldMap["fieldtype"],
                options: null,
                hinttexts: null,
                isrequired: false,
                sortorder: 0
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
        `;
        
        const title = document.createElement("h2");
        title.textContent = ctx.editingFieldMapId ? "Edit Field" : "Add Field";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | boolean | null | undefined> = { ...field, _fieldMode: "new" };
        
        // Section selector
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const sectionLabel = document.createElement("label");
        sectionLabel.textContent = "Section *";
        sectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        sectionDiv.appendChild(sectionLabel);
        
        const sectionSelect = document.createElement("select");
        sectionSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        const noneSectionOption = document.createElement("option");
        noneSectionOption.value = "";
        noneSectionOption.textContent = "Select a section";
        sectionSelect.appendChild(noneSectionOption);
        
        ctx.sections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            const pageName = section.pageid ? ctx.pages.find(p => p.pageid === section.pageid)?.pagename || "" : "";
            option.textContent = `${section.sectionname}${pageName ? ` (${pageName})` : ""}`;
            if (formData.sectionid === section.sectionid) {
                option.selected = true;
            }
            sectionSelect.appendChild(option);
        });
        
        sectionSelect.onchange = () => {
            formData.sectionid = sectionSelect.value || "";
        };
        sectionDiv.appendChild(sectionSelect);
        modalContent.appendChild(sectionDiv);
        
        // Extract unique fields from existing fieldmaps for reuse
        const getUniqueFields = (): FieldMap[] => {
            const fieldsMap = new Map<string, FieldMap>();
            ctx.fieldmaps.forEach(fm => {
                // Use fieldlabel + fieldtype as unique key
                const key = `${fm.fieldlabel}|${fm.fieldtype}|${fm.options || ""}`;
                if (!fieldsMap.has(key)) {
                    fieldsMap.set(key, {
                        fieldid: fm.fieldid,
                        sectionid: fm.sectionid,
                        fieldlabel: fm.fieldlabel,
                        fieldtype: fm.fieldtype,
                        options: fm.options,
                        hinttexts: fm.hinttexts,
                        isrequired: fm.isrequired,
                        sortorder: fm.sortorder
                    });
                }
            });
            return Array.from(fieldsMap.values());
        };
        
        const existingFields = getUniqueFields();
        const hasExistingFields = existingFields.length > 0;
        
        // Field Mode Selection (Use Existing vs Create New) - Tab Interface
        const fieldModeDiv = document.createElement("div");
        fieldModeDiv.style.cssText = "margin-bottom: 24px;";
        
        // Tab Container
        const tabsContainer = document.createElement("div");
        tabsContainer.style.cssText = `
            display: flex;
            border-bottom: 2px solid #e5e5e7;
            margin-bottom: 20px;
            gap: 0;
        `;
        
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
            border-bottom: 3px solid ${PRIMARY_COLOR};
            color: ${PRIMARY_COLOR};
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
        fieldModeDiv.appendChild(tabsContainer);
        
        // Field selector (for existing fields)
        const fieldSelectDiv = document.createElement("div");
        fieldSelectDiv.id = "field-select-container";
        fieldSelectDiv.style.cssText = `margin-bottom: 20px; display: none;`;
        
        const fieldSelectLabel = document.createElement("label");
        fieldSelectLabel.textContent = "Select Existing Field *";
        fieldSelectLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        fieldSelectDiv.appendChild(fieldSelectLabel);
        
        const fieldSelect = document.createElement("select");
        fieldSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        const emptyOption = document.createElement("option");
        emptyOption.value = "";
        emptyOption.textContent = "-- Select Field --";
        fieldSelect.appendChild(emptyOption);
        
        existingFields.forEach(field => {
            const option = document.createElement("option");
            option.value = field.fieldid;
            option.textContent = `${field.fieldlabel} (${field.fieldtype})`;
            fieldSelect.appendChild(option);
        });
        
        fieldSelect.onchange = () => {
            const selectedField = existingFields.find(f => f.fieldid === fieldSelect.value);
            if (selectedField) {
                // Auto-populate form with selected field's properties
                formData.fieldlabel = selectedField.fieldlabel;
                formData.fieldtype = selectedField.fieldtype;
                formData.options = selectedField.options || null;
                formData.hinttexts = selectedField.hinttexts || null;
                formData.isrequired = selectedField.isrequired || false;
                
                // Update UI fields
                if (fieldLabelInput) fieldLabelInput.value = String(selectedField.fieldlabel);
                if (fieldTypeSelect) {
                    fieldTypeSelect.value = String(selectedField.fieldtype);
                    fieldTypeSelect.dispatchEvent(new Event("change"));
                }
                if (optionsInput) optionsInput.value = String(selectedField.options || "");
                if (hintTextsInput) hintTextsInput.value = String(selectedField.hinttexts || "");
                if (isRequiredCheckbox) isRequiredCheckbox.checked = selectedField.isrequired || false;
            }
        };
        
        fieldSelectDiv.appendChild(fieldSelect);
        fieldModeDiv.appendChild(fieldSelectDiv);
        modalContent.appendChild(fieldModeDiv);
        
        // Field creation form container (for new fields)
        const fieldCreateDiv = document.createElement("div");
        fieldCreateDiv.id = "field-create-container";
        fieldCreateDiv.style.cssText = "display: block;";
        
        // Function to switch tabs
        const switchTab = (activeTab: "create" | "existing") => {
            const primaryColor = PRIMARY_COLOR;
            
            if (activeTab === "create") {
                // Activate Create New tab
                createNewTab.style.borderBottomColor = primaryColor;
                createNewTab.style.color = primaryColor;
                useExistingTab.style.borderBottomColor = "transparent";
                useExistingTab.style.color = hasExistingFields ? "#86868b" : "#c0c0c0";
                
                // Show create form, hide existing selector
                fieldSelectDiv.style.display = "none";
                fieldCreateDiv.style.display = "block";
                formData._fieldMode = "new";
                
                // Reset form data for new field
                formData.fieldlabel = "";
                formData.fieldtype = "text";
                formData.options = null;
                formData.hinttexts = null;
                formData.isrequired = false;
                
                // Reset UI fields
                if (fieldLabelInput) fieldLabelInput.value = "";
                if (fieldTypeSelect) {
                    fieldTypeSelect.value = "text";
                    fieldTypeSelect.dispatchEvent(new Event("change"));
                }
                if (optionsInput) optionsInput.value = "";
                if (hintTextsInput) hintTextsInput.value = "";
                if (isRequiredCheckbox) isRequiredCheckbox.checked = false;
                if (fieldSelect) fieldSelect.value = "";
            } else {
                // Activate Use Existing tab
                useExistingTab.style.borderBottomColor = primaryColor;
                useExistingTab.style.color = primaryColor;
                createNewTab.style.borderBottomColor = "transparent";
                createNewTab.style.color = "#86868b";
                
                // Show existing selector, hide create form
                fieldSelectDiv.style.display = "block";
                fieldCreateDiv.style.display = "none";
                formData._fieldMode = "existing";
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
            if (createNewTab.style.color !== PRIMARY_COLOR) {
                createNewTab.style.color = "#1d1d1f";
            }
        };
        createNewTab.onmouseleave = () => {
            if (createNewTab.style.color !== PRIMARY_COLOR) {
                createNewTab.style.color = "#86868b";
            }
        };
        
        useExistingTab.onmouseenter = () => {
            if (hasExistingFields && useExistingTab.style.color !== PRIMARY_COLOR) {
                useExistingTab.style.color = "#1d1d1f";
            }
        };
        useExistingTab.onmouseleave = () => {
            if (hasExistingFields && useExistingTab.style.color !== PRIMARY_COLOR) {
                useExistingTab.style.color = "#86868b";
            }
        };
        
        // Field Label
        const fieldLabelDiv = document.createElement("div");
        fieldLabelDiv.style.cssText = "margin-bottom: 20px;";
        
        const fieldLabelLabel = document.createElement("label");
        fieldLabelLabel.textContent = "Field Label *";
        fieldLabelLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        fieldLabelDiv.appendChild(fieldLabelLabel);
        
        const fieldLabelInput = document.createElement("input");
        fieldLabelInput.type = "text";
        fieldLabelInput.value = String(formData.fieldlabel || "");
        fieldLabelInput.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        fieldLabelInput.oninput = () => {
            formData.fieldlabel = fieldLabelInput.value || "";
        };
        fieldLabelDiv.appendChild(fieldLabelInput);
        fieldCreateDiv.appendChild(fieldLabelDiv);
        
        // Field Type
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
        
        [...FIELD_TYPES].sort((a, b) => a.localeCompare(b)).forEach(type => {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type.charAt(0).toUpperCase() + type.slice(1);
            if (formData.fieldtype === type) {
                option.selected = true;
            }
            fieldTypeSelect.appendChild(option);
        });
        
        // Options field (for selections, checkbox, and radio types)
        const optionsDiv = document.createElement("div");
        optionsDiv.style.cssText = "margin-bottom: 20px; display: none;";
        
        const optionsLabel = document.createElement("label");
        optionsLabel.textContent = "Options (comma-separated) *";
        optionsLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        optionsDiv.appendChild(optionsLabel);
        
        const optionsInput = document.createElement("input");
        optionsInput.type = "text";
        optionsInput.value = String(formData.options || "");
        optionsInput.placeholder = "e.g., Option 1,Option 2,Option 3";
        optionsInput.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        optionsInput.oninput = () => {
            formData.options = optionsInput.value || null;
        };
        optionsDiv.appendChild(optionsInput);
        
        fieldTypeSelect.onchange = () => {
            formData.fieldtype = fieldTypeSelect.value as FieldMap["fieldtype"];
            const optionsRequiredTypes = ["dropdown", "selections"];
            if (optionsRequiredTypes.includes(String(formData.fieldtype))) {
                optionsDiv.style.display = "block";
            } else {
                optionsDiv.style.display = "none";
                formData.options = null;
            }
        };
        
        // Show options field if type requires options
        const optionsRequiredTypes = ["dropdown", "selections"];
        if (optionsRequiredTypes.includes(String(formData.fieldtype))) {
            optionsDiv.style.display = "block";
        }
        
        fieldTypeDiv.appendChild(fieldTypeSelect);
        fieldCreateDiv.appendChild(fieldTypeDiv);
        fieldCreateDiv.appendChild(optionsDiv);
        
        // Hint Texts
        const hintTextsDiv = document.createElement("div");
        hintTextsDiv.style.cssText = "margin-bottom: 20px;";
        
        const hintTextsLabel = document.createElement("label");
        hintTextsLabel.textContent = "Hint Text (optional)";
        hintTextsLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        hintTextsDiv.appendChild(hintTextsLabel);
        
        const hintTextsInput = document.createElement("input");
        hintTextsInput.type = "text";
        hintTextsInput.value = String(formData.hinttexts || "");
        hintTextsInput.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        hintTextsInput.oninput = () => {
            formData.hinttexts = hintTextsInput.value || null;
        };
        hintTextsDiv.appendChild(hintTextsInput);
        fieldCreateDiv.appendChild(hintTextsDiv);
        
        // Is Required checkbox
        const isRequiredDiv = document.createElement("div");
        isRequiredDiv.style.cssText = "margin-bottom: 20px;";
        
        const isRequiredLabel = document.createElement("label");
        isRequiredLabel.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
            cursor: pointer;
        `;
        
        const isRequiredCheckbox = document.createElement("input");
        isRequiredCheckbox.type = "checkbox";
        isRequiredCheckbox.checked = (formData.isrequired === true || formData.isrequired === "true" || formData.isrequired === 1);
        isRequiredCheckbox.style.cssText = `
            width: 18px;
            height: 18px;
            cursor: pointer;
        `;
        isRequiredCheckbox.onchange = () => {
            formData.isrequired = isRequiredCheckbox.checked;
        };
        
        isRequiredLabel.appendChild(isRequiredCheckbox);
        isRequiredLabel.appendChild(document.createTextNode("Required Field"));
        isRequiredDiv.appendChild(isRequiredLabel);
        fieldCreateDiv.appendChild(isRequiredDiv);
        
        // Append fieldCreateDiv to modalContent
        modalContent.appendChild(fieldCreateDiv);
        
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
            // Check if using existing field mode
            const isUsingExisting = formData._fieldMode === "existing";
            
            if (!formData.sectionid) {
                await showAlert("Please select a section");
                return;
            }
            
            if (isUsingExisting) {
                // Using existing field - validate that a field is selected
                const fieldSelect = fieldSelectDiv.querySelector("select") as HTMLSelectElement;
                if (!fieldSelect || !fieldSelect.value) {
                    await showAlert("Please select an existing field");
                    return;
                }
            } else {
                // Creating new field - validate required fields
                if (!formData.fieldlabel || !formData.fieldtype) {
                    await showAlert("Please fill in required fields");
                    return;
                }
                
                const optionsRequiredTypes = ["dropdown", "selections"];
                if (optionsRequiredTypes.includes(String(formData.fieldtype)) && !formData.options) {
                    await showAlert(`Please provide options for ${String(formData.fieldtype)} field type`);
                    return;
                }
            }
            
            // Set sort order if new field
            if (!ctx.editingFieldMapId) {
                const sectionFields = ctx.fieldmaps.filter(f => f.sectionid === formData.sectionid);
                formData.sortorder = sectionFields.length > 0 ? Math.max(...sectionFields.map(f => f.sortorder)) + 1 : 1;
            }
            
            if (ctx.editingFieldMapId) {
                const index = ctx.fieldmaps.findIndex(f => f.fieldid === ctx.editingFieldMapId);
                ctx.fieldmaps[index] = {
                    fieldid: String(formData.fieldid),
                    sectionid: String(formData.sectionid),
                    fieldlabel: String(formData.fieldlabel),
                    fieldtype: formData.fieldtype as FieldMap["fieldtype"],
                    options: formData.options ? String(formData.options) : null,
                    hinttexts: formData.hinttexts ? String(formData.hinttexts) : null,
                    isrequired: Boolean(formData.isrequired),
                    sortorder: Number(formData.sortorder)
                };
            } else {
                // Always generate new fieldid for new fieldmap entry (even when reusing existing field properties)
                ctx.fieldmaps.push({
                    fieldid: generateGuid(),
                    sectionid: String(formData.sectionid),
                    fieldlabel: String(formData.fieldlabel),
                    fieldtype: formData.fieldtype as FieldMap["fieldtype"],
                    options: formData.options ? String(formData.options) : null,
                    hinttexts: formData.hinttexts ? String(formData.hinttexts) : null,
                    isrequired: Boolean(formData.isrequired),
                    sortorder: Number(formData.sortorder)
                });
            }
            
            document.body.removeChild(modal);
            ctx.setEditingFieldMapId(null);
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

    // Get all section IDs including children (recursive)
function getSectionAndChildrenIds(sectionId: string): string[] {
        const ids = [sectionId];
        const children = ctx.sections.filter(s => s.parentsectionid === sectionId);
        children.forEach(child => {
            ids.push(...getSectionAndChildrenIds(child.sectionid));
        });
        return ids;
    }

    // Generate values JSON based on template structure
function generateValuesJson(): string {
        const valuesArray: {sectionname: string; fieldlabel: string; value: string | null}[] = [];
        
        // Iterate through all sections and their fields
        ctx.sections.forEach(section => {
            // Get fields for this section
            const sectionFields = ctx.fieldmaps.filter(f => f.sectionid === section.sectionid);
            
            sectionFields.forEach(field => {
                // Add main field value
                valuesArray.push({
                    sectionname: section.sectionname,
                    fieldlabel: field.fieldlabel,
                    value: null
                });
                
                // Add note field (if applicable - Type4 fields can have notes)
                valuesArray.push({
                    sectionname: section.sectionname,
                    fieldlabel: `${field.fieldlabel} - Note`,
                    value: null
                });
                
                // Add attachment field (if applicable - Type4 fields can have attachments)
                valuesArray.push({
                    sectionname: section.sectionname,
                    fieldlabel: `${field.fieldlabel} - Attachment`,
                    value: null
                });
            });
        });
        
        // Create the values object structure
        const valuesObject = {
            entryid: "",
            templatename: ctx.template.templatename || "",
            submittedat: "",
            submittedby: "",
            remarks: "",
            values: valuesArray
        };
        
        return JSON.stringify(valuesObject);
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
        
        const addFieldBtn = document.createElement("button");
        addFieldBtn.textContent = "+ Add Field";
        const primaryColor = PRIMARY_COLOR;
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
        
        const primaryColor = PRIMARY_COLOR;
        card.onmouseenter = () => {
            card.style.boxShadow = `0 2px 4px ${primaryColor}20`;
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
        
        const primaryColorHeaderFooter = PRIMARY_COLOR;
        const editBtn = document.createElement("button");
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorHeaderFooter}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${primaryColorHeaderFooter};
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
            editBtn.style.backgroundColor = primaryColorHeaderFooter;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorHeaderFooter;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorHeaderFooter);
        };
        editBtn.onclick = () => {
            showHeaderFooterFieldModal("", fieldName, allFields, onUpdate);
        };
        actions.appendChild(editBtn);
        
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
        
        const masterItemsStr = ctx.masterItems ?? "";
        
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
        const primaryColor = PRIMARY_COLOR;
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
            const primaryColor = PRIMARY_COLOR;
            okBtn.style.cssText = `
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

    // Update output
function updateOutput(): void {
        ctx.updateOutput();
    }

