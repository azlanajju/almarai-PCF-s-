import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces
interface Template {
    lstemplateid: string;
    lstemplatename: string;
    revisionnumber: string;
    instructions?: string;
    headercontent?: string;
    footercontent?: string;
    templatetype: string;
}

interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
}

interface Cell {
    cellid: string;
    celltype: "row" | "column";
    cellname: string;
    sectionid: string;
    sortorder: number;
    cellfieldtype: string;
    options?: string | null;
    hinttexts?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired: boolean;
}

const FIELD_TYPES = [
    "text",
    "textinput",
    "multilinetext",
    "textarea",
    "number",
    "continuous",
    "date",
    "time",
    "yesno",
    "choice",
    "dropdown",
    "checkbox",
    "attachment",
    "file",
    "master"
];

export class TemplateCreationPCFType2V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    
    // State
    private template: Template = {
        lstemplateid: "",
        lstemplatename: "",
        revisionnumber: "1.0",
        instructions: "",
        headercontent: "",
        footercontent: "",
        templatetype: "Type2"
    };
    
    private sections: Section[] = [];
    private cells: Cell[] = [];
    private activeTab: "template" | "sections" | "cells" = "template";
    private editingSectionId: string | null = null;
    private editingCellId: string | null = null;
    
    // Track input data to detect changes
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastCellsJson = "";
    private isInitialized = false;

    constructor() {
        // Empty
    }

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background: #f5f5f7;
            overflow: auto;
        `;
        
        this.loadDataFromInputs();
        this.render();
        this.updateOutput();
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        
        // Check if input JSONs have changed
        const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
        const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const cellsJson = this.context.parameters.cellsJson?.raw?.trim() || "";
        
        const inputsChanged = 
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            cellsJson !== this.lastCellsJson;
        
        if (inputsChanged) {
            this.loadDataFromInputs();
            this.render();
            this.updateOutput();
        }
    }

    public getOutputs(): IOutputs {
        return {
            templatesOutput: JSON.stringify([this.template]),
            sectionsOutput: JSON.stringify(this.sections),
            cellsOutput: JSON.stringify(this.cells)
        };
    }

    public destroy(): void {
        // Cleanup if needed
    }

    // Generate unique GUID
    private generateGuid(): string {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Load data from input properties (for edit mode)
    private loadDataFromInputs(): void {
        const templatesJson = this.context.parameters.templatesJson?.raw?.trim() || "";
        const sectionsJson = this.context.parameters.sectionsJson?.raw?.trim() || "";
        const cellsJson = this.context.parameters.cellsJson?.raw?.trim() || "";
        
        // Only load if at least one input is provided
        if (!templatesJson && !sectionsJson && !cellsJson) {
            // No inputs provided - keep default/empty state (create mode)
            this.lastTemplatesJson = "";
            this.lastSectionsJson = "";
            this.lastCellsJson = "";
            this.isInitialized = true;
            return;
        }
        
        // Parse templates JSON
        if (templatesJson) {
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                
                this.template = {
                    lstemplateid: templateObj.lstemplateid || templateObj.templateid || this.generateGuid(),
                    lstemplatename: templateObj.lstemplatename || templateObj.templatename || "",
                    revisionnumber: templateObj.revisionnumber || "1.0",
                    instructions: templateObj.instructions || templateObj.description || "",
                    headercontent: templateObj.headercontent || "",
                    footercontent: templateObj.footercontent || "",
                    templatetype: templateObj.templatetype || "Type2"
                };
            } catch (parseError) {
                console.error("Invalid templates JSON:", parseError);
                // Keep default template on error
            }
        }
        
        // Parse sections JSON
        if (sectionsJson) {
            try {
                const sectionsData = JSON.parse(sectionsJson);
                const sectionsArray = Array.isArray(sectionsData) ? sectionsData : [sectionsData];
                
                this.sections = sectionsArray.map((section: any) => ({
                    sectionid: section.sectionid || this.generateGuid(),
                    sectionname: section.sectionname || "",
                    templateid: section.templateid || this.template.lstemplateid || this.generateGuid(),
                    parentsectionid: section.parentsectionid || null,
                    sortorder: Number(section.sortorder || 0)
                }));
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
                // Keep empty sections on error
            }
        }
        
        // Parse cells JSON
        if (cellsJson) {
            try {
                const cellsData = JSON.parse(cellsJson);
                const cellsArray = Array.isArray(cellsData) ? cellsData : [cellsData];
                
                this.cells = cellsArray.map((cell: any) => ({
                    cellid: cell.cellid || this.generateGuid(),
                    celltype: (cell.celltype || "column").toLowerCase() as "row" | "column",
                    cellname: cell.cellname || "",
                    sectionid: cell.sectionid || "",
                    sortorder: Number(cell.sortorder || 0),
                    cellfieldtype: cell.cellfieldtype || (cell.celltype?.toLowerCase() === "row" ? "text" : "text"),
                    options: cell.options || null,
                    hinttexts: cell.hinttexts || null,
                    unit: cell.unit || null,
                    minvalue: cell.minvalue || null,
                    maxvalue: cell.maxvalue || null,
                    isrequired: cell.isrequired === true || cell.isrequired === 1 || String(cell.isrequired) === "1" || false
                }));
            } catch (parseError) {
                console.error("Invalid cells JSON:", parseError);
                // Keep empty cells on error
            }
        }
        
        // Store parsed JSONs for change detection
        this.lastTemplatesJson = templatesJson;
        this.lastSectionsJson = sectionsJson;
        this.lastCellsJson = cellsJson;
        this.isInitialized = true;
    }

    // Render main UI
    private render(): void {
        this.container.innerHTML = "";
        
        // Tabs
        const tabsContainer = document.createElement("div");
        tabsContainer.style.cssText = `
            background: white;
            border-bottom: 1px solid #e5e5e7;
            display: flex;
            padding: 0 24px;
        `;
        
        const tabs = [
            { id: "template", label: "Template Details" },
            { id: "sections", label: "Sections" },
            { id: "cells", label: "Cells (Rows & Columns)" }
        ];
        
        tabs.forEach(tab => {
            const tabButton = document.createElement("button");
            tabButton.textContent = tab.label;
            const isActive = this.activeTab === tab.id;
            tabButton.style.cssText = `
                padding: 12px 24px;
                border: none;
                background: ${isActive ? "#0078d4" : "transparent"};
                color: ${isActive ? "white" : "#605e5c"};
                font-size: 14px;
                font-weight: ${isActive ? "600" : "400"};
                cursor: pointer;
                border-bottom: 3px solid ${isActive ? "#0078d4" : "transparent"};
                transition: all 0.2s ease;
            `;
            tabButton.onclick = () => {
                this.activeTab = tab.id as "template" | "sections" | "cells";
                this.render();
            };
            tabButton.onmouseenter = () => {
                if (!isActive) {
                    tabButton.style.background = "#f5f5f7";
                }
            };
            tabButton.onmouseleave = () => {
                if (!isActive) {
                    tabButton.style.background = "transparent";
                }
            };
            tabsContainer.appendChild(tabButton);
        });
        
        this.container.appendChild(tabsContainer);
        
        // Content area
        const content = document.createElement("div");
        content.style.cssText = `
            flex: 1;
            overflow-y: auto;
            overflow-x: auto;
            padding: 24px;
        `;
        
        switch (this.activeTab) {
            case "template":
                this.renderTemplateForm(content);
                break;
            case "sections":
                this.renderSections(content);
                break;
            case "cells":
                this.renderCells(content);
                break;
        }
        
        this.container.appendChild(content);
    }

    // Render template form
    private renderTemplateForm(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const form = document.createElement("div");
        form.style.cssText = `
            max-width: 800px;
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        
        // Auto-generate template ID if not set
        if (!this.template.lstemplateid) {
            this.template.lstemplateid = this.generateGuid();
        }
        
        const fields = [
            { key: "lstemplatename", label: "Template Name", type: "text", required: true },
            { key: "revisionnumber", label: "Revision Number", type: "text", required: true },
            { key: "instructions", label: "Instructions/Description", type: "textarea", required: false }
        ];
        
        fields.forEach(field => {
            const fieldDiv = document.createElement("div");
            fieldDiv.style.cssText = "margin-bottom: 24px;";
            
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
            
            let input: HTMLInputElement | HTMLTextAreaElement;
            if (field.type === "textarea") {
                input = document.createElement("textarea");
                (input as HTMLTextAreaElement).rows = 4;
                (input as HTMLTextAreaElement).style.cssText = `
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    font-family: inherit;
                    resize: vertical;
                    box-sizing: border-box;
                `;
            } else {
                input = document.createElement("input");
                (input as HTMLInputElement).type = field.type;
                input.style.cssText = `
                    width: 100%;
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    box-sizing: border-box;
                `;
            }
            
            input.value = (this.template[field.key as keyof Template] as string) || "";
            input.oninput = () => {
                (this.template[field.key as keyof Template] as string) = input.value;
                this.updateOutput();
            };
            
            fieldDiv.appendChild(input);
            form.appendChild(fieldDiv);
        });
        
        container.appendChild(form);
    }

    // Render sections management
    private renderSections(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = `
            max-width: 1000px;
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        
        // Add section button
        const addButton = document.createElement("button");
        addButton.textContent = "+ Add Section";
        addButton.style.cssText = `
            padding: 12px 24px;
            background: #0078d4;
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            margin-bottom: 24px;
            transition: all 0.2s ease;
        `;
        addButton.onclick = () => {
            this.editingSectionId = null;
            this.showSectionModal();
        };
        addButton.onmouseenter = () => {
            addButton.style.opacity = "0.9";
            addButton.style.transform = "translateY(-1px)";
        };
        addButton.onmouseleave = () => {
            addButton.style.opacity = "1";
            addButton.style.transform = "translateY(0)";
        };
        sectionDiv.appendChild(addButton);
        
        // Sections list
        if (this.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No sections added yet. Click 'Add Section' to get started.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
            `;
            sectionDiv.appendChild(emptyMsg);
        } else {
            const sectionsList = document.createElement("div");
            sectionsList.style.cssText = "display: flex; flex-direction: column; gap: 12px;";
            
            this.sections
                .sort((a, b) => a.sortorder - b.sortorder)
                .forEach((section, index) => {
                    const sectionItem = document.createElement("div");
                    sectionItem.style.cssText = `
                        padding: 16px;
                        border: 2px solid #e5e5e7;
                        border-radius: 8px;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        background: #f9f9f9;
                    `;
                    
                    const sectionInfo = document.createElement("div");
                    sectionInfo.style.cssText = "flex: 1;";
                    
                    const name = document.createElement("div");
                    name.textContent = section.sectionname;
                    name.style.cssText = `
                        font-weight: 600;
                        font-size: 16px;
                        color: #1d1d1f;
                        margin-bottom: 4px;
                    `;
                    sectionInfo.appendChild(name);
                    
                    const details = document.createElement("div");
                    details.textContent = `Sort Order: ${section.sortorder}`;
                    details.style.cssText = `
                        font-size: 12px;
                        color: #86868b;
                    `;
                    sectionInfo.appendChild(details);
                    
                    sectionItem.appendChild(sectionInfo);
                    
                    // Buttons
                    const buttons = document.createElement("div");
                    buttons.style.cssText = "display: flex; gap: 8px;";
                    
                    const editBtn = document.createElement("button");
                    editBtn.textContent = "Edit";
                    editBtn.style.cssText = `
                        padding: 8px 16px;
                        background: #0078d4;
                        color: white;
                        border: none;
                        border-radius: 6px;
                        font-size: 13px;
                        cursor: pointer;
                    `;
                    editBtn.onclick = () => {
                        this.editingSectionId = section.sectionid;
                        this.showSectionModal();
                    };
                    
                    const deleteBtn = document.createElement("button");
                    deleteBtn.textContent = "Delete";
                    deleteBtn.style.cssText = `
                        padding: 8px 16px;
                        background: #d13438;
                        color: white;
                        border: none;
                        border-radius: 6px;
                        font-size: 13px;
                        cursor: pointer;
                    `;
                    deleteBtn.onclick = () => {
                        if (confirm(`Delete section "${section.sectionname}"?`)) {
                            this.sections = this.sections.filter(s => s.sectionid !== section.sectionid);
                            // Remove cells associated with this section
                            this.cells = this.cells.filter(c => c.sectionid !== section.sectionid);
                            this.render();
                            this.updateOutput();
                        }
                    };
                    
                    // Move up/down buttons
                    const moveUpBtn = document.createElement("button");
                    moveUpBtn.textContent = "↑";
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
                            const temp = this.sections[index].sortorder;
                            this.sections[index].sortorder = this.sections[index - 1].sortorder;
                            this.sections[index - 1].sortorder = temp;
                            this.render();
                            this.updateOutput();
                        }
                    };
                    
                    const moveDownBtn = document.createElement("button");
                    moveDownBtn.textContent = "↓";
                    moveDownBtn.style.cssText = `
                        padding: 8px 12px;
                        background: #f3f2f1;
                        color: #1d1d1f;
                        border: none;
                        border-radius: 6px;
                        font-size: 13px;
                        cursor: pointer;
                        ${index === this.sections.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                    `;
                    moveDownBtn.onclick = () => {
                        if (index < this.sections.length - 1) {
                            const temp = this.sections[index].sortorder;
                            this.sections[index].sortorder = this.sections[index + 1].sortorder;
                            this.sections[index + 1].sortorder = temp;
                            this.render();
                            this.updateOutput();
                        }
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
    private showSectionModal(): void {
        const section = this.editingSectionId
            ? this.sections.find(s => s.sectionid === this.editingSectionId)!
            : {
                sectionid: this.generateGuid(),
                sectionname: "",
                templateid: this.template.lstemplateid || this.generateGuid(),
                parentsectionid: null,
                sortorder: this.sections.length > 0 ? Math.max(...this.sections.map(s => s.sortorder)) + 1 : 1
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
        title.textContent = this.editingSectionId ? "Edit Section" : "Add Section";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | null> = { ...section };
        
        // Auto-set template ID if not set
        if (!formData.templateid) {
            formData.templateid = this.template.lstemplateid || this.generateGuid();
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
        
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = "Cancel";
        cancelBtn.style.cssText = `
            padding: 12px 24px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        cancelBtn.onclick = () => {
            document.body.removeChild(modal);
        };
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 12px 24px;
            background: #0078d4;
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        saveBtn.onclick = () => {
            if (!formData.sectionname) {
                alert("Please fill in required fields");
                return;
            }
            
            // Ensure sectionid is set (auto-generated)
            if (!formData.sectionid) {
                formData.sectionid = this.generateGuid();
            }
            
            // Ensure templateid is set
            if (!formData.templateid) {
                formData.templateid = this.template.lstemplateid || this.generateGuid();
            }
            
            if (this.editingSectionId) {
                const index = this.sections.findIndex(s => s.sectionid === this.editingSectionId);
                this.sections[index] = formData as unknown as Section;
            } else {
                this.sections.push(formData as unknown as Section);
            }
            
            document.body.removeChild(modal);
            this.editingSectionId = null;
            this.render();
            this.updateOutput();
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
    private renderCells(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const cellsDiv = document.createElement("div");
        cellsDiv.style.cssText = `
            max-width: 100%;
            background: white;
            border-radius: 12px;
            padding: 24px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            overflow-x: auto;
            overflow-y: auto;
        `;
        
        // Toolbar (only section selector, no add buttons)
        const toolbar = document.createElement("div");
        toolbar.style.cssText = `
            display: flex;
            gap: 12px;
            margin-bottom: 20px;
            padding-bottom: 16px;
            border-bottom: 2px solid #e5e5e7;
            flex-wrap: wrap;
            align-items: center;
        `;
        
        // Section selector
        const sectionSelectDiv = document.createElement("div");
        sectionSelectDiv.style.cssText = "display: flex; align-items: center; gap: 8px;";
        
        const sectionLabel = document.createElement("label");
        sectionLabel.textContent = "Section:";
        sectionLabel.style.cssText = "font-weight: 600; font-size: 14px; color: #1d1d1f;";
        
        const sectionSelect = document.createElement("select");
        sectionSelect.style.cssText = `
            padding: 8px 12px;
            border: 2px solid #e5e5e7;
            border-radius: 6px;
            font-size: 14px;
            min-width: 200px;
        `;
        
        const allOption = document.createElement("option");
        allOption.value = "all";
        allOption.textContent = "All Sections";
        sectionSelect.appendChild(allOption);
        
        this.sections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            option.textContent = section.sectionname;
            sectionSelect.appendChild(option);
        });
        
        sectionSelectDiv.appendChild(sectionLabel);
        sectionSelectDiv.appendChild(sectionSelect);
        toolbar.appendChild(sectionSelectDiv);
        
        cellsDiv.appendChild(toolbar);
        
        // Excel-like grid
        if (this.sections.length === 0) {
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
            this.sections.forEach(s => sectionsMap.set(s.sectionid, s));
            
            const selectedSectionId = sectionSelect.value === "all" ? null : sectionSelect.value;
            const sectionsToShow = selectedSectionId 
                ? [this.sections.find(s => s.sectionid === selectedSectionId)!].filter(Boolean)
                : this.sections.sort((a, b) => a.sortorder - b.sortorder);
            
            sectionsToShow.forEach(section => {
                const sectionDiv = this.createSectionGrid(section, sectionsMap);
                cellsDiv.appendChild(sectionDiv);
            });
            
            // Update grid when section changes
            sectionSelect.onchange = () => {
                this.render();
            };
        }
        
        container.appendChild(cellsDiv);
    }
    
    // Create Excel-like grid for a section
    private createSectionGrid(section: Section, sectionsMap: Map<string, Section>): HTMLDivElement {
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
        `;
        sectionHeader.textContent = section.sectionname;
        sectionDiv.appendChild(sectionHeader);
        
        // Get rows and columns for this section
        const rows = this.cells
            .filter(c => c.celltype === "row" && c.sectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        const columns = this.cells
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
                padding: 6px 8px;
                border: 2px solid #e5e5e7;
                border-radius: 4px;
                font-size: 13px;
                font-weight: 600;
                margin-bottom: 6px;
                box-sizing: border-box;
                background: white;
            `;
            colNameInput.onblur = () => {
                column.cellname = colNameInput.value || "New Column";
                this.updateOutput();
            };
            colNameInput.onkeydown = (e) => {
                if (e.key === "Enter") {
                    colNameInput.blur();
                }
            };
            colHeaderContent.appendChild(colNameInput);
            
            // Column type display
            const colType = document.createElement("div");
            colType.textContent = `[${column.cellfieldtype}]`;
            colType.style.cssText = "font-size: 11px; color: #86868b; font-weight: normal; margin-bottom: 8px;";
            colHeaderContent.appendChild(colType);
            
            // Action buttons container
            const actionButtons = document.createElement("div");
            actionButtons.style.cssText = `
                display: flex;
                gap: 6px;
                justify-content: flex-start;
                flex-wrap: wrap;
            `;
            
            // Edit button (always visible)
            const editBtn = document.createElement("button");
            editBtn.textContent = "✎ Edit";
            editBtn.title = "Edit Column Properties";
            editBtn.style.cssText = `
                padding: 6px 10px;
                background: #0078d4;
                color: white;
                border: none;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.2s;
                white-space: nowrap;
                flex: 1;
                min-width: 60px;
            `;
            editBtn.onmouseenter = () => {
                editBtn.style.opacity = "0.9";
                editBtn.style.transform = "translateY(-1px)";
            };
            editBtn.onmouseleave = () => {
                editBtn.style.opacity = "1";
                editBtn.style.transform = "translateY(0)";
            };
            editBtn.onclick = (e) => {
                e.stopPropagation();
                this.editingCellId = column.cellid;
                this.showCellModal("column");
            };
            actionButtons.appendChild(editBtn);
            
            // Delete button (always visible)
            const deleteBtn = document.createElement("button");
            deleteBtn.textContent = "×";
            deleteBtn.title = "Delete Column";
            deleteBtn.style.cssText = `
                padding: 6px 10px;
                background: #d13438;
                color: white;
                border: none;
                border-radius: 4px;
                font-size: 14px;
                font-weight: bold;
                cursor: pointer;
                transition: all 0.2s;
                min-width: 32px;
            `;
            deleteBtn.onmouseenter = () => {
                deleteBtn.style.opacity = "0.9";
            };
            deleteBtn.onmouseleave = () => {
                deleteBtn.style.opacity = "1";
            };
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                if (confirm(`Delete column "${column.cellname}"?`)) {
                    this.cells = this.cells.filter(c => c.cellid !== column.cellid);
                    this.render();
                    this.updateOutput();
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
            background: #0078d4;
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
        `;
        addColBtn.onmouseenter = () => {
            addColBtn.style.opacity = "0.9";
            addColBtn.style.transform = "translateY(-1px)";
        };
        addColBtn.onmouseleave = () => {
            addColBtn.style.opacity = "1";
            addColBtn.style.transform = "translateY(0)";
        };
        addColBtn.onclick = () => {
            this.addQuickColumn(section.sectionid);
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
                padding: 8px;
                border: 2px solid #e5e5e7;
                border-radius: 4px;
                font-size: 14px;
                font-weight: 500;
                margin-bottom: 6px;
                box-sizing: border-box;
                background: white;
            `;
            rowNameInput.onblur = () => {
                row.cellname = rowNameInput.value || "New Row";
                this.updateOutput();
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
            
            // Required checkbox
            const requiredDiv = document.createElement("div");
            requiredDiv.style.cssText = "display: flex; align-items: center; gap: 6px;";
            
            const requiredCheckbox = document.createElement("input");
            requiredCheckbox.type = "checkbox";
            requiredCheckbox.checked = row.isrequired || false;
            requiredCheckbox.style.cssText = "cursor: pointer;";
            requiredCheckbox.onchange = () => {
                row.isrequired = requiredCheckbox.checked;
                this.updateOutput();
            };
            
            const requiredLabel = document.createElement("label");
            requiredLabel.textContent = "Required";
            requiredLabel.style.cssText = "font-size: 12px; color: #1d1d1f; cursor: pointer;";
            
            requiredDiv.appendChild(requiredCheckbox);
            requiredDiv.appendChild(requiredLabel);
            actionRow.appendChild(requiredDiv);
            
            // Delete button (icon only)
            const deleteRowBtn = document.createElement("button");
            deleteRowBtn.textContent = "×";
            deleteRowBtn.title = "Delete Row";
            deleteRowBtn.style.cssText = `
                padding: 6px 10px;
                background: #d13438;
                color: white;
                border: none;
                border-radius: 4px;
                font-size: 16px;
                font-weight: bold;
                cursor: pointer;
                transition: all 0.2s;
                flex-shrink: 0;
            `;
            deleteRowBtn.onmouseenter = () => {
                deleteRowBtn.style.opacity = "0.9";
            };
            deleteRowBtn.onmouseleave = () => {
                deleteRowBtn.style.opacity = "1";
            };
            deleteRowBtn.onclick = () => {
                if (confirm(`Delete row "${row.cellname}"?`)) {
                    this.cells = this.cells.filter(c => c.cellid !== row.cellid);
                    this.render();
                    this.updateOutput();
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
                
                // Show field type info (row is always text, column is configurable)
                const info = document.createElement("div");
                info.textContent = `text × ${column.cellfieldtype}`;
                info.style.cssText = "font-size: 11px; color: #86868b;";
                dataCell.appendChild(info);
                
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
        addRowCell.colSpan = columns.length + 2;
        addRowCell.style.cssText = `
            padding: 12px;
            border: 1px solid #e5e5e7;
            text-align: center;
        `;
        
        const addRowBtn = document.createElement("button");
        addRowBtn.textContent = "+ Add Row";
        addRowBtn.style.cssText = `
            padding: 10px 24px;
            background: #107c10;
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        addRowBtn.onclick = () => {
            this.addQuickRow(section.sectionid);
        };
        addRowCell.appendChild(addRowBtn);
        addRowTr.appendChild(addRowCell);
        tbody.appendChild(addRowTr);
        
        table.appendChild(tbody);
        
        // Wrap table in scrollable container
        const tableWrapper = document.createElement("div");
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
    private addQuickRow(sectionId: string): void {
        if (!sectionId) {
            if (this.sections.length === 0) {
                alert("Please add sections first");
                return;
            }
            sectionId = this.sections[0].sectionid;
        }
        
        const existingRows = this.cells.filter(c => c.celltype === "row" && c.sectionid === sectionId);
        const sortOrder = existingRows.length > 0 ? Math.max(...existingRows.map(r => r.sortorder)) + 1 : 1;
        const rowNumber = existingRows.length + 1;
        
        const newRow: Cell = {
            cellid: this.generateGuid(),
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
        
        this.cells.push(newRow);
        this.render();
        this.updateOutput();
    }
    
    // Quick add column (no prompt - direct creation)
    private addQuickColumn(sectionId: string): void {
        if (!sectionId) {
            if (this.sections.length === 0) {
                alert("Please add sections first");
                return;
            }
            sectionId = this.sections[0].sectionid;
        }
        
        const existingCols = this.cells.filter(c => c.celltype === "column" && c.sectionid === sectionId);
        const sortOrder = existingCols.length > 0 ? Math.max(...existingCols.map(c => c.sortorder)) + 1 : 1;
        const colNumber = existingCols.length + 1;
        
        const newColumn: Cell = {
            cellid: this.generateGuid(),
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
        
        this.cells.push(newColumn);
        this.render();
        this.updateOutput();
    }

    // Create cell item
    private createCellItem(cell: Cell, sectionsMap: Map<string, Section>, index: number, total: number): HTMLDivElement {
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
                Field Type: <strong>${cell.cellfieldtype}</strong> | 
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
        moveUpBtn.textContent = "↑";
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
                const sameTypeCells = this.cells.filter(c => 
                    c.celltype === cell.celltype && c.sectionid === cell.sectionid
                ).sort((a, b) => a.sortorder - b.sortorder);
                const currentIndex = sameTypeCells.findIndex(c => c.cellid === cell.cellid);
                if (currentIndex > 0) {
                    const temp = sameTypeCells[currentIndex].sortorder;
                    sameTypeCells[currentIndex].sortorder = sameTypeCells[currentIndex - 1].sortorder;
                    sameTypeCells[currentIndex - 1].sortorder = temp;
                    this.render();
                    this.updateOutput();
                }
            }
        };
        
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "↓";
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
            const sameTypeCells = this.cells.filter(c => 
                c.celltype === cell.celltype && c.sectionid === cell.sectionid
            ).sort((a, b) => a.sortorder - b.sortorder);
            const currentIndex = sameTypeCells.findIndex(c => c.cellid === cell.cellid);
            if (currentIndex < sameTypeCells.length - 1) {
                const temp = sameTypeCells[currentIndex].sortorder;
                sameTypeCells[currentIndex].sortorder = sameTypeCells[currentIndex + 1].sortorder;
                sameTypeCells[currentIndex + 1].sortorder = temp;
                this.render();
                this.updateOutput();
            }
        };
        
        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.style.cssText = `
            padding: 8px 16px;
            background: #0078d4;
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
        `;
        editBtn.onclick = () => {
            this.editingCellId = cell.cellid;
            this.showCellModal(cell.celltype);
        };
        
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.style.cssText = `
            padding: 8px 16px;
            background: #d13438;
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 13px;
            cursor: pointer;
        `;
        deleteBtn.onclick = () => {
            if (confirm(`Delete ${cell.celltype} "${cell.cellname}"?`)) {
                this.cells = this.cells.filter(c => c.cellid !== cell.cellid);
                this.render();
                this.updateOutput();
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
    private showCellModal(cellType: "row" | "column"): void {
        const cell = this.editingCellId
            ? this.cells.find(c => c.cellid === this.editingCellId)!
            : {
                cellid: this.generateGuid(),
                celltype: cellType,
                cellname: "",
                sectionid: this.sections.length > 0 ? this.sections[0].sectionid : "",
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
        title.textContent = this.editingCellId ? `Edit ${cellType}` : `Add ${cellType}`;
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
                this.sections.forEach(section => {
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
            FIELD_TYPES.forEach(type => {
                const option = document.createElement("option");
                option.value = type;
                option.textContent = type;
                if (formData.cellfieldtype === type) {
                    option.selected = true;
                }
                fieldTypeSelect.appendChild(option);
            });
            fieldTypeSelect.onchange = () => {
                formData.cellfieldtype = fieldTypeSelect.value as string;
            };
            fieldTypeDiv.appendChild(fieldTypeSelect);
            modalContent.appendChild(fieldTypeDiv);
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
        
        // Additional fields (conditional)
        const additionalFields = [
            { key: "options", label: "Options (comma-separated for dropdown/choice)", type: "text", showFor: ["dropdown", "choice"] },
            { key: "hinttexts", label: "Hint Text", type: "text", showFor: ["all"] },
            { key: "unit", label: "Unit", type: "text", showFor: ["number", "continuous"] },
            { key: "minvalue", label: "Min Value", type: "text", showFor: ["number", "continuous"] },
            { key: "maxvalue", label: "Max Value", type: "text", showFor: ["number", "continuous"] }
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
        
        // Required checkbox
        const requiredDiv = document.createElement("div");
        requiredDiv.style.cssText = "margin-bottom: 20px;";
        
        const requiredLabel = document.createElement("label");
        requiredLabel.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
            cursor: pointer;
        `;
        
        const requiredCheckbox = document.createElement("input");
        requiredCheckbox.type = "checkbox";
        requiredCheckbox.checked = Boolean(formData.isrequired) || false;
        requiredCheckbox.onchange = () => {
            formData.isrequired = requiredCheckbox.checked;
        };
        
        requiredLabel.appendChild(requiredCheckbox);
        requiredLabel.appendChild(document.createTextNode("Required"));
        requiredDiv.appendChild(requiredLabel);
        modalContent.appendChild(requiredDiv);
        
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
            padding: 12px 24px;
            background: #f3f2f1;
            color: #1d1d1f;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        cancelBtn.onclick = () => {
            document.body.removeChild(modal);
        };
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 12px 24px;
            background: #0078d4;
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        saveBtn.onclick = () => {
            if (!formData.cellname || !formData.sectionid) {
                alert("Please fill in required fields");
                return;
            }
            
            // Ensure cellid is set (auto-generated)
            if (!formData.cellid) {
                formData.cellid = this.generateGuid();
            }
            
            formData.celltype = cellType;
            
            // Ensure row field type is always "text"
            if (cellType === "row") {
                formData.cellfieldtype = "text";
            }
            
            if (this.editingCellId) {
                const index = this.cells.findIndex(c => c.cellid === this.editingCellId);
                const updatedCell = formData as unknown as Cell;
                // Force row field type to text
                if (updatedCell.celltype === "row") {
                    updatedCell.cellfieldtype = "text";
                }
                this.cells[index] = updatedCell;
            } else {
                // Set sort order if not provided
                if (!formData.sortorder) {
                    const sameTypeCells = this.cells.filter(c => 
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
                }
                this.cells.push(newCell);
            }
            
            document.body.removeChild(modal);
            this.editingCellId = null;
            this.render();
            this.updateOutput();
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

    // Update output
    private updateOutput(): void {
        this.notifyOutputChanged();
    }
}
