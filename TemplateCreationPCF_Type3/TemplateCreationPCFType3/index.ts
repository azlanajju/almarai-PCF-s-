import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces for Type 3 (Fields and FieldMaps)
interface Template {
    templateid: string;
    templatename: string;
    description?: string;
    templatetype: string;
}

interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
}

interface Field {
    fieldid: string;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    placeholdertext?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired: boolean;
}

interface FieldMap {
    sectionfieldmapid: string;
    sectionid: string;
    fieldid: string;
    sortorder: number;
    // Field properties embedded in fieldMap (matching LogSheetFormPCF_Type3 format)
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    placeholders?: string | null;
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

export class TemplateCreationPCFType3V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    
    // State
    private template: Template = {
        templateid: "",
        templatename: "",
        description: "",
        templatetype: "Type3"
    };
    
    private sections: Section[] = [];
    private fields: Field[] = [];
    private fieldMaps: FieldMap[] = [];
    private activeTab: "template" | "sections" | "fieldMaps" = "template";
    private editingSectionId: string | null = null;
    private editingFieldMapId: string | null = null;
    private masterItems: string = ""; // Comma-separated master items
    
    // Track input data to detect changes
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastFieldMapsJson = "";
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
        const fieldMapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
        const masterItemsJson = this.context.parameters.masterItemsJson?.raw?.trim() || "";
        
        const inputsChanged = 
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            fieldMapsJson !== this.lastFieldMapsJson ||
            masterItemsJson !== this.masterItems;
        
        if (inputsChanged) {
            this.loadDataFromInputs();
            this.render();
            this.updateOutput();
        }
    }

    public getOutputs(): IOutputs {
        // Embed field properties in fieldMaps (matching LogSheetFormPCF_Type3 format)
        const fieldMapsWithFields = this.fieldMaps.map(fm => {
            // Find the field definition to get its properties
            const field = this.fields.find(f => f.fieldid === fm.fieldid);
            return {
                sectionfieldmapid: fm.sectionfieldmapid,
                sectionid: fm.sectionid,
                fieldid: fm.fieldid,
                sortorder: fm.sortorder,
                fieldlabel: field?.fieldlabel || fm.fieldlabel || "",
                fieldtype: field?.fieldtype || fm.fieldtype || "text",
                options: field?.options || fm.options || null,
                placeholders: field?.placeholdertext || fm.placeholders || null,
                unit: field?.unit || fm.unit || null,
                minvalue: field?.minvalue || fm.minvalue || null,
                maxvalue: field?.maxvalue || fm.maxvalue || null,
                isrequired: field?.isrequired !== undefined ? field.isrequired : (fm.isrequired || false)
            };
        });
        
        return {
            templatesOutput: JSON.stringify([this.template]),
            sectionsOutput: JSON.stringify(this.sections),
            fieldMapsOutput: JSON.stringify(fieldMapsWithFields)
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
        const fieldMapsJson = this.context.parameters.fieldMapsJson?.raw?.trim() || "";
        const masterItemsJson = this.context.parameters.masterItemsJson?.raw?.trim() || "";
        
        // Load master items from input property (always load, even if other inputs are empty)
        this.masterItems = masterItemsJson || "";
        
        // Only load if at least one input is provided
        if (!templatesJson && !sectionsJson && !fieldMapsJson) {
            // No inputs provided - keep default/empty state (create mode)
            // But master items are already loaded above
            this.lastTemplatesJson = "";
            this.lastSectionsJson = "";
            this.lastFieldMapsJson = "";
            this.isInitialized = true;
            return;
        }
        
        // Parse templates JSON
        if (templatesJson) {
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                
                this.template = {
                    templateid: templateObj.templateid || templateObj.lstemplateid || this.generateGuid(),
                    templatename: templateObj.templatename || templateObj.lstemplatename || "",
                    description: templateObj.description || templateObj.instructions || "",
                    templatetype: templateObj.templatetype || "Type3"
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
                    templateid: section.templateid || this.template.templateid || this.generateGuid(),
                    parentsectionid: section.parentsectionid || null,
                    sortorder: Number(section.sortorder || 0)
                }));
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
                // Keep empty sections on error
            }
        }
        
        // Parse fieldMaps JSON (fields are embedded in fieldMaps)
        if (fieldMapsJson) {
            try {
                const fieldMapsData = JSON.parse(fieldMapsJson);
                const fieldMapsArray = Array.isArray(fieldMapsData) ? fieldMapsData : [fieldMapsData];
                
                this.fieldMaps = fieldMapsArray.map((fieldMap: any) => ({
                    sectionfieldmapid: fieldMap.sectionfieldmapid || this.generateGuid(),
                    sectionid: fieldMap.sectionid || "",
                    fieldid: fieldMap.fieldid || "",
                    sortorder: Number(fieldMap.sortorder || 0),
                    // Field properties embedded in fieldMap
                    fieldlabel: fieldMap.fieldlabel || "",
                    fieldtype: fieldMap.fieldtype || "text",
                    options: fieldMap.options || null,
                    placeholders: fieldMap.placeholders || fieldMap.placeholdertext || null,
                    unit: fieldMap.unit || null,
                    minvalue: fieldMap.minvalue || null,
                    maxvalue: fieldMap.maxvalue || null,
                    isrequired: fieldMap.isrequired === true || fieldMap.isrequired === 1 || String(fieldMap.isrequired) === "1" || false
                }));
                
                // Extract unique fields from fieldMaps for internal UI management
                const fieldsMap = new Map<string, Field>();
                this.fieldMaps.forEach(fm => {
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
                this.fields = Array.from(fieldsMap.values());
            } catch (parseError) {
                console.error("Invalid fieldMaps JSON:", parseError);
                // Keep empty fieldMaps on error
            }
        }
        
        // Store parsed JSONs for change detection
        this.lastTemplatesJson = templatesJson;
        this.lastSectionsJson = sectionsJson;
        this.lastFieldMapsJson = fieldMapsJson;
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
            { id: "fieldMaps", label: "Field Maps" }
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
                this.activeTab = tab.id as "template" | "sections" | "fieldMaps";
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
            case "fieldMaps":
                this.renderFieldMaps(content);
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
        if (!this.template.templateid) {
            this.template.templateid = this.generateGuid();
        }
        
        const fields = [
            { key: "templatename", label: "Template Name", type: "text", required: true },
            { key: "description", label: "Description/Instructions", type: "textarea", required: false }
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

    // Render sections management (same as Type2)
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
            
            // Separate top-level sections and sub-sections
            const topLevelSections = this.sections
                .filter(s => !s.parentsectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            topLevelSections.forEach((parentSection, parentIndex) => {
                // Get child sections for this parent
                const childSections = this.sections
                    .filter(s => s.parentsectionid === parentSection.sectionid)
                    .sort((a, b) => a.sortorder - b.sortorder);
                
                // Create parent section item
                const parentItem = document.createElement("div");
                parentItem.style.cssText = `
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    background: #f9f9f9;
                    overflow: hidden;
                `;
                
                // Parent header (clickable to expand/collapse)
                const parentHeader = document.createElement("div");
                parentHeader.style.cssText = `
                    padding: 16px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    cursor: pointer;
                    background: #f0f0f0;
                    transition: background 0.2s ease;
                `;
                parentHeader.onmouseenter = () => {
                    parentHeader.style.background = "#e8e8e8";
                };
                parentHeader.onmouseleave = () => {
                    parentHeader.style.background = "#f0f0f0";
                };
                
                const parentLeft = document.createElement("div");
                parentLeft.style.cssText = "display: flex; align-items: center; gap: 12px; flex: 1;";
                
                // Expand/collapse icon
                const expandIcon = document.createElement("span");
                expandIcon.textContent = "▶";
                expandIcon.style.cssText = `
                    font-size: 12px;
                    color: #86868b;
                    transition: transform 0.2s ease;
                    display: inline-block;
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
                    color: #1d1d1f;
                    margin-bottom: 4px;
                `;
                parentInfo.appendChild(parentName);
                
                const parentDetails = document.createElement("div");
                parentDetails.textContent = `Sort Order: ${parentSection.sortorder}`;
                parentDetails.style.cssText = `
                    font-size: 12px;
                    color: #86868b;
                `;
                parentInfo.appendChild(parentDetails);
                parentLeft.appendChild(parentInfo);
                parentHeader.appendChild(parentLeft);
                
                // Parent section buttons (with move up/down)
                const parentButtons = document.createElement("div");
                parentButtons.style.cssText = "display: flex; gap: 8px;";
                
                const parentMoveUpBtn = document.createElement("button");
                parentMoveUpBtn.textContent = "↑";
                parentMoveUpBtn.style.cssText = `
                    padding: 8px 12px;
                    background: #f3f2f1;
                    color: #1d1d1f;
                    border: none;
                    border-radius: 6px;
                    font-size: 13px;
                    cursor: pointer;
                    ${parentIndex === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                `;
                parentMoveUpBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (parentIndex > 0) {
                        const temp = topLevelSections[parentIndex].sortorder;
                        topLevelSections[parentIndex].sortorder = topLevelSections[parentIndex - 1].sortorder;
                        topLevelSections[parentIndex - 1].sortorder = temp;
                        this.render();
                        this.updateOutput();
                    }
                };
                
                const parentMoveDownBtn = document.createElement("button");
                parentMoveDownBtn.textContent = "↓";
                parentMoveDownBtn.style.cssText = `
                    padding: 8px 12px;
                    background: #f3f2f1;
                    color: #1d1d1f;
                    border: none;
                    border-radius: 6px;
                    font-size: 13px;
                    cursor: pointer;
                    ${parentIndex === topLevelSections.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                `;
                parentMoveDownBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (parentIndex < topLevelSections.length - 1) {
                        const temp = topLevelSections[parentIndex].sortorder;
                        topLevelSections[parentIndex].sortorder = topLevelSections[parentIndex + 1].sortorder;
                        topLevelSections[parentIndex + 1].sortorder = temp;
                        this.render();
                        this.updateOutput();
                    }
                };
                
                const parentEditBtn = document.createElement("button");
                parentEditBtn.textContent = "Edit";
                parentEditBtn.style.cssText = `
                    padding: 8px 16px;
                    background: #0078d4;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 13px;
                    cursor: pointer;
                `;
                parentEditBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.editingSectionId = parentSection.sectionid;
                    this.showSectionModal();
                };
                
                const parentDeleteBtn = document.createElement("button");
                parentDeleteBtn.textContent = "Delete";
                parentDeleteBtn.style.cssText = `
                    padding: 8px 16px;
                    background: #d13438;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 13px;
                    cursor: pointer;
                `;
                parentDeleteBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (confirm(`Delete section "${parentSection.sectionname}" and all its sub-sections? This will also delete all field maps for these sections.`)) {
                        // Delete parent and all its children
                        const sectionIdsToDelete = [parentSection.sectionid, ...childSections.map(c => c.sectionid)];
                        this.sections = this.sections.filter(s => !sectionIdsToDelete.includes(s.sectionid));
                        this.fieldMaps = this.fieldMaps.filter(fm => !sectionIdsToDelete.includes(fm.sectionid));
                        this.render();
                        this.updateOutput();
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
                
                // Add child sections
                if (childSections.length === 0) {
                    const noChildrenMsg = document.createElement("div");
                    noChildrenMsg.textContent = "No sub-sections";
                    noChildrenMsg.style.cssText = `
                        padding: 12px;
                        text-align: center;
                        color: #86868b;
                        font-size: 12px;
                        font-style: italic;
                    `;
                    childrenContainer.appendChild(noChildrenMsg);
                } else {
                    childSections.forEach((childSection, childIndex) => {
                        const childItem = document.createElement("div");
                        childItem.style.cssText = `
                            padding: 12px;
                            margin-bottom: 8px;
                            border: 1px solid #e5e5e7;
                            border-radius: 6px;
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            background: #fafafa;
                            margin-left: 24px;
                        `;
                        
                        const childInfo = document.createElement("div");
                        childInfo.style.cssText = "flex: 1;";
                        
                        const childName = document.createElement("div");
                        childName.textContent = childSection.sectionname;
                        childName.style.cssText = `
                            font-weight: 500;
                            font-size: 14px;
                            color: #1d1d1f;
                            margin-bottom: 4px;
                        `;
                        childInfo.appendChild(childName);
                        
                        const childDetails = document.createElement("div");
                        childDetails.textContent = `Sort Order: ${childSection.sortorder}`;
                        childDetails.style.cssText = `
                            font-size: 11px;
                            color: #86868b;
                        `;
                        childInfo.appendChild(childDetails);
                        childItem.appendChild(childInfo);
                        
                        // Child section buttons (with move up/down)
                        const childButtons = document.createElement("div");
                        childButtons.style.cssText = "display: flex; gap: 8px;";
                        
                        const childMoveUpBtn = document.createElement("button");
                        childMoveUpBtn.textContent = "↑";
                        childMoveUpBtn.style.cssText = `
                            padding: 6px 10px;
                            background: #f3f2f1;
                            color: #1d1d1f;
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            cursor: pointer;
                            ${childIndex === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                        `;
                        childMoveUpBtn.onclick = (e) => {
                            e.stopPropagation();
                            if (childIndex > 0) {
                                const temp = childSections[childIndex].sortorder;
                                childSections[childIndex].sortorder = childSections[childIndex - 1].sortorder;
                                childSections[childIndex - 1].sortorder = temp;
                                this.render();
                                this.updateOutput();
                            }
                        };
                        
                        const childMoveDownBtn = document.createElement("button");
                        childMoveDownBtn.textContent = "↓";
                        childMoveDownBtn.style.cssText = `
                            padding: 6px 10px;
                            background: #f3f2f1;
                            color: #1d1d1f;
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            cursor: pointer;
                            ${childIndex === childSections.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                        `;
                        childMoveDownBtn.onclick = (e) => {
                            e.stopPropagation();
                            if (childIndex < childSections.length - 1) {
                                const temp = childSections[childIndex].sortorder;
                                childSections[childIndex].sortorder = childSections[childIndex + 1].sortorder;
                                childSections[childIndex + 1].sortorder = temp;
                                this.render();
                                this.updateOutput();
                            }
                        };
                        
                        const childEditBtn = document.createElement("button");
                        childEditBtn.textContent = "Edit";
                        childEditBtn.style.cssText = `
                            padding: 6px 12px;
                            background: #0078d4;
                            color: white;
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            cursor: pointer;
                        `;
                        childEditBtn.onclick = (e) => {
                            e.stopPropagation();
                            this.editingSectionId = childSection.sectionid;
                            this.showSectionModal();
                        };
                        
                        const childDeleteBtn = document.createElement("button");
                        childDeleteBtn.textContent = "Delete";
                        childDeleteBtn.style.cssText = `
                            padding: 6px 12px;
                            background: #d13438;
                            color: white;
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            cursor: pointer;
                        `;
                        childDeleteBtn.onclick = (e) => {
                            e.stopPropagation();
                            if (confirm(`Delete sub-section "${childSection.sectionname}"? This will also delete all field maps for this section.`)) {
                                this.sections = this.sections.filter(s => s.sectionid !== childSection.sectionid);
                                this.fieldMaps = this.fieldMaps.filter(fm => fm.sectionid !== childSection.sectionid);
                                this.render();
                                this.updateOutput();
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
    private showSectionModal(): void {
        const section = this.editingSectionId
            ? this.sections.find(s => s.sectionid === this.editingSectionId)!
            : {
                sectionid: this.generateGuid(),
                sectionname: "",
                templateid: this.template.templateid || this.generateGuid(),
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
            formData.templateid = this.template.templateid || this.generateGuid();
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
        
        // Parent Section selector (only top-level sections can be parents)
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
        
        // Add "None" option for top-level section
        const noneOption = document.createElement("option");
        noneOption.value = "";
        noneOption.textContent = "None (Top-level section)";
        noneOption.selected = !formData.parentsectionid;
        parentSectionSelect.appendChild(noneOption);
        
        // Get only top-level sections (sections without a parent) and exclude current section if editing
        const topLevelSections = this.sections.filter(s => 
            !s.parentsectionid && 
            (!this.editingSectionId || s.sectionid !== this.editingSectionId)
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
                formData.templateid = this.template.templateid || this.generateGuid();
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



    // Render field maps management
    private renderFieldMaps(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const fieldMapsDiv = document.createElement("div");
        fieldMapsDiv.style.cssText = `
            max-width: 1200px;
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        `;
        
        if (this.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "Please add sections first before mapping fields.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
            `;
            fieldMapsDiv.appendChild(emptyMsg);
            container.appendChild(fieldMapsDiv);
            return;
        }
        
        // Get only sub-sections (sections with a parent)
        const subSections = this.sections.filter(s => s.parentsectionid);
        if (subSections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "Please add sub-sections first. Field maps can only be created for sub-sections.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
            `;
            fieldMapsDiv.appendChild(emptyMsg);
            container.appendChild(fieldMapsDiv);
            return;
        }
        
        // Create hierarchical display with parent sections and sub-sections
        const sectionsMap = new Map<string, Section>();
        this.sections.forEach(s => sectionsMap.set(s.sectionid, s));
        
        const fieldsMap = new Map<string, Field>();
        this.fields.forEach(f => fieldsMap.set(f.fieldid, f));
        
        // Group field maps by section
        const fieldMapsBySection = new Map<string, FieldMap[]>();
        this.fieldMaps.forEach(fm => {
            if (!fieldMapsBySection.has(fm.sectionid)) {
                fieldMapsBySection.set(fm.sectionid, []);
            }
            fieldMapsBySection.get(fm.sectionid)!.push(fm);
        });
        
        // Get top-level sections
        const topLevelSections = this.sections
            .filter(s => !s.parentsectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        topLevelSections.forEach(parentSection => {
            // Get sub-sections for this parent
            const childSections = this.sections
                .filter(s => s.parentsectionid === parentSection.sectionid)
                .sort((a, b) => a.sortorder - b.sortorder);
            
            if (childSections.length === 0) return; // Skip if no sub-sections
            
            // Parent section header
            const parentItem = document.createElement("div");
            parentItem.style.cssText = `
                border: 2px solid #e5e5e7;
                border-radius: 8px;
                background: #f9f9f9;
                margin-bottom: 24px;
                overflow: hidden;
            `;
            
            const parentHeader = document.createElement("div");
            parentHeader.style.cssText = `
                padding: 16px;
                background: #f0f0f0;
                font-weight: 600;
                font-size: 16px;
                color: #1d1d1f;
                border-bottom: 2px solid #e5e5e7;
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
                    color: #1d1d1f;
                `;
                childHeader.appendChild(childTitle);
                
                const addFieldBtn = document.createElement("button");
                addFieldBtn.textContent = "+ Add Field";
                addFieldBtn.style.cssText = `
                    padding: 6px 12px;
                    background: #0078d4;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                `;
                addFieldBtn.onclick = () => {
                    this.editingFieldMapId = null;
                    this.showFieldMapModal(childSection.sectionid);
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
                        color: #86868b;
                        font-size: 12px;
                        font-style: italic;
                        background: #fafafa;
                        border-radius: 4px;
                    `;
                    childSectionDiv.appendChild(emptyMsg);
                } else {
                    sectionFieldMaps.forEach((fieldMap, index) => {
                        const field = fieldsMap.get(fieldMap.fieldid);
                        if (!field) return;
                        
                        const fieldMapItem = document.createElement("div");
                        fieldMapItem.style.cssText = `
                            padding: 12px;
                            margin-bottom: 8px;
                            border: 1px solid #e5e5e7;
                            border-radius: 6px;
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            background: #fafafa;
                        `;
                        
                        const fieldMapInfo = document.createElement("div");
                        fieldMapInfo.style.cssText = "flex: 1;";
                        
                        const fieldName = document.createElement("div");
                        fieldName.textContent = field.fieldlabel;
                        fieldName.style.cssText = `
                            font-weight: 500;
                            font-size: 14px;
                            color: #1d1d1f;
                            margin-bottom: 4px;
                        `;
                        fieldMapInfo.appendChild(fieldName);
                        
                        const details = document.createElement("div");
                        // Check if fieldtype is "master" and show options value
                        const isMasterItem = field.fieldtype === "master";
                        const displayType = isMasterItem ? `master (${field.options || ""})` : field.fieldtype;
                        details.textContent = `Type: ${displayType} | Sort Order: ${fieldMap.sortorder}`;
                        details.style.cssText = `
                            font-size: 11px;
                            color: #86868b;
                        `;
                        fieldMapInfo.appendChild(details);
                        fieldMapItem.appendChild(fieldMapInfo);
                        
                        // Buttons
                        const buttons = document.createElement("div");
                        buttons.style.cssText = "display: flex; gap: 6px;";
                        
                        const moveUpBtn = document.createElement("button");
                        moveUpBtn.textContent = "↑";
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
                                const temp = sectionFieldMaps[index].sortorder;
                                sectionFieldMaps[index].sortorder = sectionFieldMaps[index - 1].sortorder;
                                sectionFieldMaps[index - 1].sortorder = temp;
                                this.render();
                                this.updateOutput();
                            }
                        };
                        
                        const moveDownBtn = document.createElement("button");
                        moveDownBtn.textContent = "↓";
                        moveDownBtn.style.cssText = `
                            padding: 6px 10px;
                            background: #f3f2f1;
                            color: #1d1d1f;
                            border: none;
                            border-radius: 4px;
                            font-size: 12px;
                            cursor: pointer;
                            ${index === sectionFieldMaps.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                        `;
                        moveDownBtn.onclick = () => {
                            if (index < sectionFieldMaps.length - 1) {
                                const temp = sectionFieldMaps[index].sortorder;
                                sectionFieldMaps[index].sortorder = sectionFieldMaps[index + 1].sortorder;
                                sectionFieldMaps[index + 1].sortorder = temp;
                                this.render();
                                this.updateOutput();
                            }
                        };
                        
                        const editBtn = document.createElement("button");
                        editBtn.textContent = "Edit";
                        editBtn.style.cssText = `
                            padding: 6px 12px;
                            background: #0078d4;
                            color: white;
                            border: none;
                            border-radius: 4px;
                            font-size: 12px;
                            cursor: pointer;
                        `;
                        editBtn.onclick = () => {
                            this.editingFieldMapId = fieldMap.sectionfieldmapid;
                            this.showFieldMapModal(childSection.sectionid);
                        };
                        
                        const deleteBtn = document.createElement("button");
                        deleteBtn.textContent = "Delete";
                        deleteBtn.style.cssText = `
                            padding: 6px 12px;
                            background: #d13438;
                            color: white;
                            border: none;
                            border-radius: 4px;
                            font-size: 12px;
                            cursor: pointer;
                        `;
                        deleteBtn.onclick = () => {
                            if (confirm(`Delete field map for "${field.fieldlabel}"?`)) {
                                this.fieldMaps = this.fieldMaps.filter(fm => fm.sectionfieldmapid !== fieldMap.sectionfieldmapid);
                                this.render();
                                this.updateOutput();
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
    private showFieldMapModal(preSelectedSectionId?: string): void {
        const existingFieldMap = this.editingFieldMapId
            ? this.fieldMaps.find(fm => fm.sectionfieldmapid === this.editingFieldMapId)
            : null;
        
        // Get only sub-sections (sections with a parent)
        const subSections = this.sections.filter(s => s.parentsectionid);
        const defaultSubSectionId = preSelectedSectionId || (subSections.length > 0 ? subSections[0].sectionid : "");
        
        const defaultFieldId = this.fields.length > 0 ? this.fields[0].fieldid : "";
        const defaultField = this.fields.find(f => f.fieldid === defaultFieldId);
        
        // Calculate initial sort order for new field maps
        let initialSortOrder = 1;
        if (!existingFieldMap && defaultSubSectionId) {
            const existingMapsForSection = this.fieldMaps.filter(fm => fm.sectionid === defaultSubSectionId);
            initialSortOrder = existingMapsForSection.length > 0 ? Math.max(...existingMapsForSection.map(fm => fm.sortorder)) + 1 : 1;
        }
        
        const fieldMap = existingFieldMap || {
            sectionfieldmapid: this.generateGuid(),
            sectionid: defaultSubSectionId,
            fieldid: defaultFieldId,
            sortorder: initialSortOrder,
            fieldlabel: defaultField?.fieldlabel || "",
            fieldtype: defaultField?.fieldtype || "text",
            options: defaultField?.options || null,
            placeholders: defaultField?.placeholdertext || null,
            unit: defaultField?.unit || null,
            minvalue: defaultField?.minvalue || null,
            maxvalue: defaultField?.maxvalue || null,
            isrequired: defaultField?.isrequired || false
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
        title.textContent = this.editingFieldMapId ? "Edit Field Map" : "Add Field Map";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Partial<FieldMap> & { [key: string]: any } = { ...fieldMap };
        
        // If creating a new field map (not editing) and no fields exist, reset field properties for new field creation
        if (!existingFieldMap && this.fields.length === 0) {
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
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        sectionDiv.appendChild(sectionLabel);
        
        const sectionSelect = document.createElement("select");
        sectionSelect.id = "fieldmap-section-select";
        sectionSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        // Only show sub-sections (sections with a parent)
        subSections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            // Show parent section name for context
            const parentSection = this.sections.find(s => s.sectionid === section.parentsectionid);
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
            if (!this.editingFieldMapId) {
                const existingMaps = this.fieldMaps.filter(fm => fm.sectionid === sectionSelect.value);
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
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        fieldModeDiv.appendChild(fieldModeLabel);
        
        const fieldModeContainer = document.createElement("div");
        fieldModeContainer.style.cssText = "display: flex; gap: 16px; margin-bottom: 12px;";
        
        const useExistingRadio = document.createElement("input");
        useExistingRadio.type = "radio";
        useExistingRadio.name = "fieldMode";
        useExistingRadio.id = "fieldModeExisting";
        useExistingRadio.value = "existing";
        useExistingRadio.checked = existingFieldMap ? true : (this.fields.length > 0);
        useExistingRadio.style.cssText = "cursor: pointer;";
        
        const useExistingLabel = document.createElement("label");
        useExistingLabel.htmlFor = "fieldModeExisting";
        useExistingLabel.textContent = "Use Existing Field";
        useExistingLabel.style.cssText = "cursor: pointer; font-size: 14px;";
        useExistingLabel.appendChild(useExistingRadio);
        useExistingLabel.insertBefore(useExistingRadio, useExistingLabel.firstChild);
        
        const createNewRadio = document.createElement("input");
        createNewRadio.type = "radio";
        createNewRadio.name = "fieldMode";
        createNewRadio.id = "fieldModeNew";
        createNewRadio.value = "new";
        createNewRadio.checked = existingFieldMap ? false : (this.fields.length === 0);
        createNewRadio.style.cssText = "cursor: pointer;";
        
        const createNewLabel = document.createElement("label");
        createNewLabel.htmlFor = "fieldModeNew";
        createNewLabel.textContent = "Create New Field";
        createNewLabel.style.cssText = "cursor: pointer; font-size: 14px;";
        createNewLabel.appendChild(createNewRadio);
        createNewLabel.insertBefore(createNewRadio, createNewLabel.firstChild);
        
        fieldModeContainer.appendChild(useExistingLabel);
        fieldModeContainer.appendChild(createNewLabel);
        fieldModeDiv.appendChild(fieldModeContainer);
        
        // Field selector (for existing fields)
        const fieldSelectDiv = document.createElement("div");
        fieldSelectDiv.id = "field-select-container";
        fieldSelectDiv.style.cssText = `margin-bottom: 20px; display: ${useExistingRadio.checked ? "block" : "none"};`;
        
        const fieldSelect = document.createElement("select");
        fieldSelect.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        // Add empty option
        const emptyOption = document.createElement("option");
        emptyOption.value = "";
        emptyOption.textContent = "-- Select Field --";
        fieldSelect.appendChild(emptyOption);
        
        this.fields.forEach(field => {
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
            const selectedField = this.fields.find(f => f.fieldid === fieldSelect.value);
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
                        const masterItemsDiv = this.createMasterItemsDropdown(fieldModeDiv, formData);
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
        fieldCreateDiv.style.cssText = `display: ${createNewRadio.checked ? "block" : "none"};`;
        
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
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
            `;
            fieldDiv.appendChild(label);
            
            if (field.type === "select" && field.key === "fieldtype") {
                const select = document.createElement("select");
                select.id = "new-field-type-select";
                select.style.cssText = `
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
                    if (String(formData.fieldtype || "text") === type) {
                        option.selected = true;
                    }
                    select.appendChild(option);
                });
                select.onchange = () => {
                    formData.fieldtype = select.value;
                    // Show/hide master items dropdown
                    const existingMasterDiv = fieldCreateDiv.querySelector("#master-items-dropdown-container");
                    if (select.value === "master") {
                        // Show master items dropdown
                        if (!existingMasterDiv) {
                            const masterItemsDiv = this.createMasterItemsDropdown(fieldCreateDiv, formData);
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
                        // Clear master item selection
                        formData.options = null;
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
                    padding: 12px;
                    border: 2px solid #e5e5e7;
                    border-radius: 8px;
                    font-size: 14px;
                    box-sizing: border-box;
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
            { key: "options", label: "Options (comma-separated for dropdown/choice)", type: "text", showFor: ["dropdown", "choice"] },
            { key: "placeholdertext", label: "Placeholder Text", type: "text", showFor: ["all"] },
            { key: "unit", label: "Unit", type: "text", showFor: ["number", "continuous"] },
            { key: "minvalue", label: "Min Value", type: "text", showFor: ["number", "continuous"] },
            { key: "maxvalue", label: "Max Value", type: "text", showFor: ["number", "continuous"] }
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
                font-weight: 600;
                color: #1d1d1f;
                font-size: 14px;
            `;
            fieldDiv.appendChild(label);
            
            const input = document.createElement("input");
            input.type = field.type;
            input.id = `new-field-${field.key}`;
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
            fieldCreateDiv.appendChild(fieldDiv);
        });
        
        // Required checkbox for new field
        const requiredDiv = document.createElement("div");
        requiredDiv.id = "new-field-required-container";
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
        requiredCheckbox.id = "new-field-required";
        requiredCheckbox.checked = Boolean(formData.isrequired) || false;
        requiredCheckbox.onchange = () => {
            formData.isrequired = requiredCheckbox.checked;
        };
        
        requiredLabel.appendChild(requiredCheckbox);
        requiredLabel.appendChild(document.createTextNode("Required"));
        requiredDiv.appendChild(requiredLabel);
        fieldCreateDiv.appendChild(requiredDiv);
        
        fieldModeDiv.appendChild(fieldCreateDiv);
        modalContent.appendChild(fieldModeDiv);
        
        // Declare addAnotherBtn variable early so it can be referenced in radio handlers
        let addAnotherBtn: HTMLButtonElement | null = null;
        
        // Toggle between existing and new field modes
        useExistingRadio.onchange = () => {
            if (useExistingRadio.checked) {
                fieldSelectDiv.style.display = "block";
                fieldCreateDiv.style.display = "none";
                formData._fieldMode = "existing";
                // Hide "Add Another" button when using existing field
                if (addAnotherBtn) {
                    addAnotherBtn.style.display = "none";
                }
            }
        };
        
        createNewRadio.onchange = () => {
            if (createNewRadio.checked) {
                fieldSelectDiv.style.display = "none";
                fieldCreateDiv.style.display = "block";
                formData._fieldMode = "new";
                formData.fieldid = ""; // Clear fieldid for new field
                // Show "Add Another" button when creating new field (if not editing)
                if (addAnotherBtn && !this.editingFieldMapId) {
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
            }
        };
        
        // Initialize field mode
        formData._fieldMode = useExistingRadio.checked ? "existing" : "new";
        
        // Add master items dropdown if field type is "master" and creating new field
        if (createNewRadio.checked && String(formData.fieldtype) === "master") {
            const masterItemsDiv = this.createMasterItemsDropdown(fieldCreateDiv, formData);
            fieldCreateDiv.appendChild(masterItemsDiv);
            // If editing and options has a value, set it in the dropdown
            if (formData.options) {
                setTimeout(() => {
                    const masterSelect = fieldCreateDiv.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect) {
                        masterSelect.value = String(formData.options);
                    }
                }, 0);
            }
        }
        
        // Also show master items dropdown when using existing field with type "master"
        if (useExistingRadio.checked && String(formData.fieldtype) === "master") {
            // Add master items dropdown to show/edit the selected master item
            const masterItemsDiv = this.createMasterItemsDropdown(fieldModeDiv, formData);
            fieldSelectDiv.insertAdjacentElement("afterend", masterItemsDiv);
            // Set the selected value from options
            if (formData.options) {
                setTimeout(() => {
                    const masterSelect = fieldModeDiv.querySelector("#master-items-select") as HTMLSelectElement;
                    if (masterSelect) {
                        masterSelect.value = String(formData.options);
                    }
                }, 0);
            }
        }
        
        // Show/hide additional fields based on initial field type
        if (createNewRadio.checked) {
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
        
        // Helper function to save the current field
        const saveCurrentField = (closeModal: boolean = true) => {
            // Read section ID from the UI
            const sectionSelect = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
            if (!sectionSelect || !sectionSelect.value) {
                alert("Please select a section");
                return false;
            }
            const sectionId = sectionSelect.value;
            
            // Determine field mode from radio buttons
            const useExistingRadio = modalContent.querySelector("#fieldModeExisting") as HTMLInputElement;
            const isNewField = !useExistingRadio || !useExistingRadio.checked;
            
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
                    alert("Please fill in required fields (Field Label)");
                    return false;
                }
                
                if (!fieldTypeSelect || !fieldTypeSelect.value) {
                    alert("Please select a Field Type");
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
                        alert("Please select a master item");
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
                const newFieldId = this.generateGuid();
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
                this.fields.push(newField);
                fieldId = newFieldId;
            } else {
                // Using existing field - read from select
                const fieldSelect = modalContent.querySelector("#field-select-container select") as HTMLSelectElement;
                if (!fieldSelect || !fieldSelect.value) {
                    alert("Please select a field");
                    return false;
                }
                
                fieldId = fieldSelect.value;
                
                // Copy field properties from the selected field
                const selectedField = this.fields.find(f => f.fieldid === fieldId);
                if (!selectedField) {
                    alert("Selected field not found");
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
            const sectionfieldmapid = this.editingFieldMapId || this.generateGuid();
            
            // Automatically calculate sort order based on existing maps in the selected section
            const existingMaps = this.fieldMaps.filter(fm => fm.sectionid === sectionId);
            let sortOrder: number;
            if (this.editingFieldMapId) {
                // When editing, keep the existing sort order
                const existingMap = this.fieldMaps.find(fm => fm.sectionfieldmapid === this.editingFieldMapId);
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
            
            if (this.editingFieldMapId) {
                const index = this.fieldMaps.findIndex(fm => fm.sectionfieldmapid === this.editingFieldMapId);
                this.fieldMaps[index] = fieldMap;
            } else {
                this.fieldMaps.push(fieldMap);
            }
            
            // Update output immediately
            this.updateOutput();
            return true;
        };
        
        // Helper function to reset form for another field
        const resetFormForAnotherField = () => {
            const currentSectionId = formData.sectionid;
            
            // Reset form data
            formData.sectionfieldmapid = this.generateGuid();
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
            const createNewRadio = modalContent.querySelector("#fieldModeNew") as HTMLInputElement;
            const useExistingRadio = modalContent.querySelector("#fieldModeExisting") as HTMLInputElement;
            if (createNewRadio && useExistingRadio) {
                createNewRadio.checked = true;
                useExistingRadio.checked = false;
                
                // Show/hide containers
                const fieldSelectDiv = modalContent.querySelector("#field-select-container") as HTMLElement;
                const fieldCreateDiv = modalContent.querySelector("#field-create-container") as HTMLElement;
                if (fieldSelectDiv && fieldCreateDiv) {
                    fieldSelectDiv.style.display = "none";
                    fieldCreateDiv.style.display = "block";
                }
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
            const additionalFieldKeys = ["options", "placeholdertext", "unit", "minvalue", "maxvalue"];
            additionalFieldKeys.forEach(key => {
                const container = modalContent.querySelector(`#new-field-${key}-container`) as HTMLElement;
                if (container) container.style.display = "none";
            });
            
            // Scroll to top of modal
            modalContent.scrollTop = 0;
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
            // Check if form is empty (after "Save & Add Another" reset)
            // This allows users to close the modal without errors if they don't want to add another field
            const useExistingRadio = modalContent.querySelector("#fieldModeExisting") as HTMLInputElement;
            const isNewFieldMode = !useExistingRadio || !useExistingRadio.checked;
            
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
                this.updateOutput(); // Ensure previously saved items are preserved
                document.body.removeChild(modal);
                this.editingFieldMapId = null;
                this.render();
                return;
            }
            
            // Otherwise, save the field normally
            if (saveCurrentField(true)) {
                document.body.removeChild(modal);
                this.editingFieldMapId = null;
                this.render();
            }
        };
        
        // Add "Add Another Field" button (only show when creating new fields, not editing)
        addAnotherBtn = document.createElement("button");
        addAnotherBtn.textContent = "Save & Add Another";
        addAnotherBtn.style.cssText = `
            padding: 12px 24px;
            background: #107c10;
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        // Only show when creating new field (not editing) and in "Create New Field" mode
        const shouldShowAddAnother = !this.editingFieldMapId && createNewRadio.checked;
        addAnotherBtn.style.display = shouldShowAddAnother ? "block" : "none";
        addAnotherBtn.onclick = () => {
            // Save the current field (reads values directly from UI inputs)
            if (saveCurrentField(false)) {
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
                document.body.removeChild(modal);
            }
        };
    }

    // Create master items dropdown
    private createMasterItemsDropdown(container: HTMLElement, formData: Record<string, any>): HTMLDivElement {
        const masterItemsDiv = document.createElement("div");
        masterItemsDiv.id = "master-items-dropdown-container";
        masterItemsDiv.style.cssText = "margin-bottom: 20px;";
        
        const label = document.createElement("label");
        label.textContent = "Master Item *";
        label.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1d1d1f;
            font-size: 14px;
        `;
        masterItemsDiv.appendChild(label);
        
        const select = document.createElement("select");
        select.id = "master-items-select";
        select.style.cssText = `
            width: 100%;
            padding: 12px;
            border: 2px solid #e5e5e7;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
        `;
        
        // Parse comma-separated master items
        const masterItemsList = this.masterItems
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

    // Update output
    private updateOutput(): void {
        this.notifyOutputChanged();
    }
}
