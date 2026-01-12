import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces for Type 4 (Templates -> Pages -> Sections -> Fields)
interface Template {
    templateid: string;
    templatename: string;
    instructions?: string; // Template Description
}

interface Page {
    pageid: string;
    pagename: string;
    templateid: string;
    sortorder: number;
}

interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    pageid: string | null;
    parentsectionid: string | null;
    sortorder: number;
}

interface FieldMap {
    fieldid: string;
    sectionid: string;
    fieldlabel: string;
    fieldtype: "text" | "selections"; // Limited to text and selections only
    options?: string | null; // For selections type
    hinttexts?: string | null;
    isrequired?: boolean;
    sortorder: number;
}

const FIELD_TYPES = ["text", "selections"];

interface HeaderFooterField {
    type: "Text" | "Dropdown" | "Date" | "Boolean";
    data: string | string[] | boolean | null;
}

interface HeaderFooterFields {
    [key: string]: HeaderFooterField;
}

export class TemplateCreationPCFType4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    
    // State
    private template: Template = {
        templateid: "",
        templatename: "",
        instructions: ""
    };
    
    private pages: Page[] = [];
    private sections: Section[] = [];
    private fieldmaps: FieldMap[] = [];
    private activeTab: "template" | "pages" | "sectionsAndFields" | "headerAndFooter" = "template";
    private editingPageId: string | null = null;
    private editingSectionId: string | null = null;
    private editingFieldMapId: string | null = null;
    private expandedSections: Set<string> = new Set(); // Track which sections are expanded
    
    // Header and Footer state
    private headerFields: HeaderFooterFields = {};
    private footerFields: HeaderFooterFields = {};
    
    // Track input data to detect changes
    private lastTemplatesJson = "";
    private lastPagesJson = "";
    private lastSectionsJson = "";
    private lastFieldMapsJson = "";
    private lastValuesJson = "";
    private lastHeaderFieldsJson = "";
    private lastFooterFieldsJson = "";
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
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #F5F5F7;
            overflow: hidden;
            box-sizing: border-box;
        `;
        
        this.loadDataFromInputs();
        this.render();
        this.updateOutput();
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        
        // Check if input JSONs have changed
        const templatesJson = this.getParameterString(this.context.parameters.templatesJson);
        const pagesJson = this.getParameterString(this.context.parameters.pagesJson);
        const sectionsJson = this.getParameterString(this.context.parameters.sectionsJson);
        const fieldMapsJson = this.getParameterString(this.context.parameters.fieldMapsJson);
        const valuesJson = this.getParameterString(this.context.parameters.valuesJson);
        const headerFieldsJson = this.getParameterString(this.context.parameters.headerFieldsJson);
        const footerFieldsJson = this.getParameterString(this.context.parameters.footerFieldsJson);
        
        const inputsChanged = 
            templatesJson !== this.lastTemplatesJson ||
            pagesJson !== this.lastPagesJson ||
            sectionsJson !== this.lastSectionsJson ||
            fieldMapsJson !== this.lastFieldMapsJson ||
            valuesJson !== this.lastValuesJson ||
            headerFieldsJson !== this.lastHeaderFieldsJson ||
            footerFieldsJson !== this.lastFooterFieldsJson;
        
        if (inputsChanged) {
            this.loadDataFromInputs();
            this.render();
        }
    }

    public getOutputs(): IOutputs {
        return {
            templatesOutput: JSON.stringify([this.template]),
            pagesOutput: JSON.stringify(this.pages),
            sectionsOutput: JSON.stringify(this.sections),
            fieldMapsOutput: JSON.stringify(this.fieldmaps),
            valuesOutput: this.generateValuesJson(),
            headerFieldsOutput: JSON.stringify(this.headerFields),
            footerFieldsOutput: JSON.stringify(this.footerFields)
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

    // Get primary color (hardcoded)
    private getPrimaryColor(): string {
        return "#002581";
    }

    // Get danger color (hardcoded)
    private getDangerColor(): string {
        return "#FF3B30";
    }

    // Helper function to safely extract string value from PCF parameter
    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        
        // Try to get the raw value
        const raw = (parameter as any).raw;
        
        // If raw is a string, return it
        if (typeof raw === "string") {
            return raw.trim();
        }
        
        // If raw is an object, try to get a value property
        if (raw && typeof raw === "object" && raw !== null) {
            if (typeof (raw as any).value === "string") {
                return (raw as any).value.trim();
            }
            if (typeof (raw as any).val === "string") {
                return (raw as any).val.trim();
            }
            // If it's already a JSON object, stringify it
            try {
                return JSON.stringify(raw);
            } catch (e) {
                return "";
            }
        }
        
        return "";
    }

    // Load data from input properties (for edit mode)
    private loadDataFromInputs(): void {
        const templatesJson = this.getParameterString(this.context.parameters.templatesJson);
        const pagesJson = this.getParameterString(this.context.parameters.pagesJson);
        const sectionsJson = this.getParameterString(this.context.parameters.sectionsJson);
        const fieldMapsJson = this.getParameterString(this.context.parameters.fieldMapsJson);
        
        // Only load if at least one input is provided
        if (!templatesJson && !pagesJson && !sectionsJson && !fieldMapsJson) {
            // No inputs provided - keep default/empty state (create mode)
            this.lastTemplatesJson = "";
            this.lastPagesJson = "";
            this.lastSectionsJson = "";
            this.lastFieldMapsJson = "";
            this.isInitialized = true;
            // Auto-generate template ID if not set
            if (!this.template.templateid) {
                this.template.templateid = this.generateGuid();
            }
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
                    instructions: templateObj.instructions || ""
                };
            } catch (parseError) {
                console.error("Invalid templates JSON:", parseError);
            }
        } else {
            // Auto-generate template ID if not set
            if (!this.template.templateid) {
                this.template.templateid = this.generateGuid();
            }
        }
        
        // Parse pages JSON
        if (pagesJson) {
            try {
                const pagesData = JSON.parse(pagesJson);
                const pagesArray = Array.isArray(pagesData) ? pagesData : [pagesData];
                
                this.pages = pagesArray.map((page: any) => ({
                    pageid: page.pageid || this.generateGuid(),
                    pagename: page.pagename || "",
                    templateid: page.templateid || this.template.templateid,
                    sortorder: Number(page.sortorder || 0)
                })).sort((a, b) => a.sortorder - b.sortorder);
            } catch (parseError) {
                console.error("Invalid pages JSON:", parseError);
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
                    templateid: section.templateid || this.template.templateid,
                    pageid: section.pageid || null,
                    parentsectionid: section.parentsectionid || null,
                    sortorder: Number(section.sortorder || 0)
                }));
            } catch (parseError) {
                console.error("Invalid sections JSON:", parseError);
            }
        }
        
        // Parse fieldmaps JSON
        if (fieldMapsJson) {
            try {
                const fieldmapsData = JSON.parse(fieldMapsJson);
                const fieldmapsArray = Array.isArray(fieldmapsData) ? fieldmapsData : [fieldmapsData];
                
                this.fieldmaps = fieldmapsArray.map((fieldmap: any) => ({
                    fieldid: fieldmap.fieldid || this.generateGuid(),
                    sectionid: fieldmap.sectionid || "",
                    fieldlabel: fieldmap.fieldlabel || "",
                    fieldtype: (fieldmap.fieldtype === "text" || fieldmap.fieldtype === "selections") ? fieldmap.fieldtype : "text",
                    options: fieldmap.options || null,
                    hinttexts: fieldmap.hinttexts || null,
                    isrequired: fieldmap.isrequired === true || fieldmap.isrequired === 1 || String(fieldmap.isrequired) === "1" || false,
                    sortorder: Number(fieldmap.sortorder || 0)
                }));
            } catch (parseError) {
                console.error("Invalid fieldMaps JSON:", parseError);
            }
        }
        
        // Parse values JSON (optional - for loading existing values)
        // Note: Values are typically generated from template structure, but can be loaded for edit mode
        const valuesJson = this.getParameterString(this.context.parameters.valuesJson);
        
        // Parse header fields JSON
        const headerFieldsJson = this.getParameterString(this.context.parameters.headerFieldsJson);
        if (headerFieldsJson) {
            try {
                const headerFieldsData = JSON.parse(headerFieldsJson);
                this.headerFields = headerFieldsData || {};
            } catch (parseError) {
                console.error("Invalid header fields JSON:", parseError);
                this.headerFields = {};
            }
        } else {
            this.headerFields = {};
        }
        
        // Parse footer fields JSON
        const footerFieldsJson = this.getParameterString(this.context.parameters.footerFieldsJson);
        if (footerFieldsJson) {
            try {
                const footerFieldsData = JSON.parse(footerFieldsJson);
                this.footerFields = footerFieldsData || {};
            } catch (parseError) {
                console.error("Invalid footer fields JSON:", parseError);
                this.footerFields = {};
            }
        } else {
            this.footerFields = {};
        }
        
        // Store parsed JSONs for change detection
        this.lastTemplatesJson = templatesJson;
        this.lastPagesJson = pagesJson;
        this.lastSectionsJson = sectionsJson;
        this.lastFieldMapsJson = fieldMapsJson;
        this.lastValuesJson = valuesJson || "";
        this.lastHeaderFieldsJson = headerFieldsJson;
        this.lastFooterFieldsJson = footerFieldsJson;
        this.isInitialized = true;
    }

    // Render main UI with tabs
    private render(): void {
        this.container.innerHTML = "";
        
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
            border-radius: 20px;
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
            const isActive = this.activeTab === tab.id;
            const primaryColor = this.getPrimaryColor();
            tabButton.style.cssText = `
                padding: 8px 20px;
                border: none;
                background: ${isActive ? primaryColor : "transparent"};
                color: ${isActive ? "white" : "#605e5c"};
                font-size: 14px;
                font-weight: ${isActive ? "600" : "400"};
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                border-radius: 20px;
                transition: all 0.2s ease;
                white-space: nowrap;
                outline: none;
            `;
            tabButton.onclick = () => {
                this.activeTab = tab.id as "template" | "pages" | "sectionsAndFields" | "headerAndFooter";
                this.render();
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
        this.container.appendChild(tabsContainer);
        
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
        
        switch (this.activeTab) {
            case "template":
                this.renderTemplateForm(content);
                break;
            case "pages":
                this.renderPages(content);
                break;
            case "sectionsAndFields":
                this.renderSectionsAndFields(content);
                break;
            case "headerAndFooter":
                this.renderHeaderAndFooter(content);
                break;
        }
        
        this.container.appendChild(content);
    }

    // Render template form (for Template Details tab)
    private renderTemplateForm(container: HTMLDivElement): void {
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
        if (!this.template.templateid) {
            this.template.templateid = this.generateGuid();
        }
        
        const fields = [
            { key: "templatename", label: "Template Name", type: "text", required: true },
            { key: "instructions", label: "Template Description", type: "textarea", required: false }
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
            
            const value = this.template[field.key as keyof Template];
            input.value = value !== undefined && value !== null ? String(value) : "";
            
            input.oninput = () => {
                (this.template[field.key as keyof Template] as string) = input.value;
                this.updateOutput();
            };
            
            fieldDiv.appendChild(input);
            form.appendChild(fieldDiv);
        });
        
        container.appendChild(form);
    }

    // Render pages management (for Add Pages tab)
    private renderPages(container: HTMLDivElement): void {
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
        
        const primaryColor = this.getPrimaryColor();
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
            this.editingPageId = null;
            this.showPageModal();
        };
        header.appendChild(addPageBtn);
        pagesDiv.appendChild(header);
        
        // Pages list
        if (this.pages.length === 0) {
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
            
            this.pages.forEach((page, index) => {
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
                moveUpBtn.textContent = "↑";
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
                        const temp = this.pages[index].sortorder;
                        this.pages[index].sortorder = this.pages[index - 1].sortorder;
                        this.pages[index - 1].sortorder = temp;
                        this.pages.sort((a, b) => a.sortorder - b.sortorder);
                        this.render();
                        this.updateOutput();
                    }
                };
                
                // Move Down
                const moveDownBtn = document.createElement("button");
                moveDownBtn.textContent = "↓";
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
                    ${index === this.pages.length - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
                `;
                moveDownBtn.onmouseenter = () => {
                    if (index < this.pages.length - 1) {
                        moveDownBtn.style.background = "#F5F5F7";
                    }
                };
                moveDownBtn.onmouseleave = () => {
                    if (index < this.pages.length - 1) {
                        moveDownBtn.style.background = "white";
                    }
                };
                moveDownBtn.onclick = () => {
                    if (index < this.pages.length - 1) {
                        const temp = this.pages[index].sortorder;
                        this.pages[index].sortorder = this.pages[index + 1].sortorder;
                        this.pages[index + 1].sortorder = temp;
                        this.pages.sort((a, b) => a.sortorder - b.sortorder);
                        this.render();
                        this.updateOutput();
                    }
                };
                
                // Edit
                const editBtn = document.createElement("button");
                editBtn.textContent = "Edit";
                editBtn.style.cssText = `
                    padding: 6px 12px;
                    background: ${primaryColor};
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 500;
                    font-family: 'Inter', sans-serif;
                    cursor: pointer;
                    transition: all 0.2s ease;
                `;
                editBtn.onclick = () => {
                    this.editingPageId = page.pageid;
                    this.showPageModal();
                };
                
                // Delete
                const dangerColor = this.getDangerColor();
                const deleteBtn = document.createElement("button");
                deleteBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 4H14" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M6.66675 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M9.33325 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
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
                    if (await this.showConfirm(`Delete page "${page.pagename}"? This will also delete all sections and fields for this page.`)) {
                        // Delete associated sections and fields
                        const sectionIds = this.sections.filter(s => s.pageid === page.pageid).map(s => s.sectionid);
                        this.sections = this.sections.filter(s => s.pageid !== page.pageid);
                        this.fieldmaps = this.fieldmaps.filter(fm => !sectionIds.includes(fm.sectionid));
                        this.pages = this.pages.filter(p => p.pageid !== page.pageid);
                        this.render();
                        this.updateOutput();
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
    private renderSectionsAndFields(container: HTMLDivElement): void {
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
        
        const primaryColor = this.getPrimaryColor();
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
            this.editingSectionId = null;
            this.showSectionModal();
        };
        sectionsHeader.appendChild(addTopSectionBtn);
        
        sectionsContainer.appendChild(sectionsHeader);
        
        // Check if pages exist
        if (this.pages.length === 0) {
            const warningMsg = document.createElement("div");
            warningMsg.textContent = "Please add pages first before creating sections.";
            warningMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #dc3545;
                font-size: 14px;
                background: #fff3cd;
                border: 2px solid #ffc107;
                border-radius: 8px;
            `;
            sectionsContainer.appendChild(warningMsg);
            container.appendChild(sectionsContainer);
            return;
        }
        
        // Initialize expanded sections (expand all by default for better UX)
        if (this.expandedSections.size === 0 && this.sections.length > 0) {
            this.sections.forEach(s => this.expandedSections.add(s.sectionid));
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
        this.sections.forEach(section => {
            const pageId = section.pageid || "no-page";
            if (!sectionsByPage.has(pageId)) {
                sectionsByPage.set(pageId, []);
            }
            sectionsByPage.get(pageId)!.push(section);
        });
        
        // Render sections for each page
        this.pages.forEach(page => {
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
                    const sectionElement = this.renderSectionTree(section, pageSections, 0);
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
                const sectionElement = this.renderSectionTree(section, noPageSections, 0);
                pageGroup.appendChild(sectionElement);
            });
            
            sectionsList.appendChild(pageGroup);
        }
        
        if (this.sections.length === 0) {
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
    private renderSectionTree(section: Section, allSections: Section[], level: number): HTMLDivElement {
        const primaryColor = this.getPrimaryColor();
        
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
            this.editingFieldMapId = null;
            this.showFieldModal(section.sectionid);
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
            this.editingSectionId = null;
            this.showSectionModal(section.sectionid);
        };
        actions.appendChild(addChildBtn);
        
        // Move Up/Down buttons
        const siblings = allSections
            .filter(s => s.parentsectionid === section.parentsectionid && s.pageid === section.pageid)
            .sort((a, b) => a.sortorder - b.sortorder);
        const currentIndex = siblings.findIndex(s => s.sectionid === section.sectionid);
        
        if (currentIndex > 0) {
            const moveUpBtn = document.createElement("button");
            moveUpBtn.textContent = "↑";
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
                this.render();
                this.updateOutput();
            };
            actions.appendChild(moveUpBtn);
        }
        
        if (currentIndex < siblings.length - 1) {
            const moveDownBtn = document.createElement("button");
            moveDownBtn.textContent = "↓";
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
                this.render();
                this.updateOutput();
            };
            actions.appendChild(moveDownBtn);
        }
        
        // Edit Section button
        const editBtn = document.createElement("button");
        editBtn.textContent = "✎";
        editBtn.title = "Edit Section";
        editBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: #1F2937;
            border: 1px solid #fff;
            border-radius: 10px;
            font-size: 14px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
            transform: rotateY(180deg);
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.background = "#F5F5F7";
        };
        editBtn.onmouseleave = () => {
            editBtn.style.background = "white";
        };
        editBtn.onclick = (e) => {
            e.stopPropagation();
            this.editingSectionId = section.sectionid;
            this.showSectionModal();
        };
        actions.appendChild(editBtn);
        
        // Delete Section button
        const dangerColor = this.getDangerColor();
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M6.66675 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M9.33325 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete Section";
        deleteBtn.style.cssText = `
            padding: 6px 10px;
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
            if (await this.showConfirm(`Delete section "${section.sectionname}" and all its sub-sections and fields?`)) {
                const sectionIdsToDelete = this.getSectionAndChildrenIds(section.sectionid);
                this.sections = this.sections.filter(s => !sectionIdsToDelete.includes(s.sectionid));
                this.fieldmaps = this.fieldmaps.filter(fm => !sectionIdsToDelete.includes(fm.sectionid));
                this.render();
                this.updateOutput();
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
            display: ${this.expandedSections.has(section.sectionid) ? "block" : "none"};
        `;
        
        // Get fields for this section
        const sectionFields = this.fieldmaps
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
                const fieldElement = this.renderFieldItem(field, sectionFields, index);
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
                const childElement = this.renderSectionTree(childSection, allSections, level + 1);
                sectionContent.appendChild(childElement);
            });
        }
        
        // Toggle expand/collapse
        sectionHeader.onclick = () => {
            const isExpanded = this.expandedSections.has(section.sectionid);
            if (isExpanded) {
                this.expandedSections.delete(section.sectionid);
                sectionContent.style.display = "none";
                expandIcon.style.transform = "rotate(-90deg)";
            } else {
                this.expandedSections.add(section.sectionid);
                sectionContent.style.display = "block";
                expandIcon.style.transform = "rotate(0deg)";
            }
        };
        
        // Set initial expand state
        if (this.expandedSections.has(section.sectionid)) {
            expandIcon.style.transform = "rotate(0deg)";
        } else {
            expandIcon.style.transform = "rotate(-90deg)";
        }
        
        sectionDiv.appendChild(sectionContent);
        
        return sectionDiv;
    }

    // Render sections management (for Add Sections tab) - DEPRECATED, use renderSectionsAndFields instead
    private renderSections(container: HTMLDivElement): void {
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
        
        const primaryColor = this.getPrimaryColor();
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
            this.editingSectionId = null;
            this.showSectionModal();
        };
        header.appendChild(addSectionBtn);
        sectionsDiv.appendChild(header);
        
        // Check if pages exist
        if (this.pages.length === 0) {
            const warningMsg = document.createElement("div");
            warningMsg.textContent = "Please add pages first before creating sections.";
            warningMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #dc3545;
                font-size: 14px;
                background: #fff3cd;
                border: 2px solid #ffc107;
                border-radius: 8px;
            `;
            sectionsDiv.appendChild(warningMsg);
            container.appendChild(sectionsDiv);
            return;
        }
        
        // Sections list grouped by page
        if (this.sections.length === 0) {
            const emptyMsg = document.createElement("div");
            emptyMsg.textContent = "No sections yet. Click 'Add Section' to create your first section.";
            emptyMsg.style.cssText = `
                text-align: center;
                padding: 40px;
                color: #86868b;
                font-size: 14px;
                border: 2px dashed #e5e5e7;
                border-radius: 8px;
            `;
            sectionsDiv.appendChild(emptyMsg);
        } else {
            // Group sections by page
            const sectionsByPage = new Map<string | null, Section[]>();
            this.sections.forEach(section => {
                const pageId = section.pageid || "no-page";
                if (!sectionsByPage.has(pageId)) {
                    sectionsByPage.set(pageId, []);
                }
                sectionsByPage.get(pageId)!.push(section);
            });
            
            // Render sections grouped by page
            this.pages.forEach(page => {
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
                    const sectionElement = this.renderSectionItem(section, pageSections, index, topLevelSections.length);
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
                    const sectionElement = this.renderSectionItem(section, noPageSections, index, topLevelSections.length);
                    sectionsList.appendChild(sectionElement);
                });
                
                pageGroup.appendChild(sectionsList);
                sectionsDiv.appendChild(pageGroup);
            }
        }
        
        container.appendChild(sectionsDiv);
    }

    // Render a single section item
    private renderSectionItem(section: Section, allSections: Section[], index: number, totalCount: number): HTMLDivElement {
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
        
        const primaryColor = this.getPrimaryColor();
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
        const pageName = section.pageid ? this.pages.find(p => p.pageid === section.pageid)?.pagename || "Unknown" : "No Page";
        const parentName = section.parentsectionid ? this.sections.find(s => s.sectionid === section.parentsectionid)?.sectionname || "Unknown" : "None";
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
        moveUpBtn.textContent = "↑";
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
                    this.render();
                    this.updateOutput();
                }
            }
        };
        
        // Move Down
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "↓";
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
                    this.render();
                    this.updateOutput();
                }
            }
        };
        
        // Edit
        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: ${primaryColor};
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 12px;
            cursor: pointer;
        `;
        editBtn.onclick = () => {
            this.editingSectionId = section.sectionid;
            this.showSectionModal();
        };
        
        // Delete
        const dangerColor = this.getDangerColor();
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.style.cssText = `
            padding: 6px 12px;
            background: ${dangerColor};
            color: white;
            border: none;
            border-radius: 6px;
            font-size: 12px;
            cursor: pointer;
        `;
        deleteBtn.onclick = () => {
            if (confirm(`Delete section "${section.sectionname}"? This will also delete all fields for this section.`)) {
                // Delete associated fields and child sections
                const sectionIds = this.getSectionAndChildrenIds(section.sectionid);
                this.sections = this.sections.filter(s => !sectionIds.includes(s.sectionid));
                this.fieldmaps = this.fieldmaps.filter(fm => !sectionIds.includes(fm.sectionid));
                this.render();
                this.updateOutput();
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
    private renderFields(container: HTMLDivElement): void {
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
        
        const primaryColor = this.getPrimaryColor();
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
            this.editingFieldMapId = null;
            this.showFieldModal();
        };
        header.appendChild(addFieldBtn);
        fieldsDiv.appendChild(header);
        
        // Check if sections exist
        if (this.sections.length === 0) {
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
        if (this.fieldmaps.length === 0) {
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
            this.fieldmaps.forEach(field => {
                if (!fieldsBySection.has(field.sectionid)) {
                    fieldsBySection.set(field.sectionid, []);
                }
                fieldsBySection.get(field.sectionid)!.push(field);
            });
            
            // Render fields grouped by section
            this.sections.forEach(section => {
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
                    const fieldElement = this.renderFieldItem(field, sectionFields, index);
                    fieldsList.appendChild(fieldElement);
                });
                
                sectionGroup.appendChild(fieldsList);
                fieldsDiv.appendChild(sectionGroup);
            });
        }
        
        container.appendChild(fieldsDiv);
    }

    // Render a single field item
    private renderFieldItem(field: FieldMap, allFields: FieldMap[], index: number): HTMLDivElement {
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
        
        const primaryColor = this.getPrimaryColor();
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
        const optionsText = field.fieldtype === "selections" && field.options ? ` | Options: ${field.options}` : "";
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
        moveUpBtn.textContent = "↑";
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
                this.render();
                this.updateOutput();
            }
        };
        
        // Move Down
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "↓";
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
                this.render();
                this.updateOutput();
            }
        };
        
        // Edit
        const editBtn = document.createElement("button");
        editBtn.textContent = "✎";
        editBtn.title = "Edit Field";
        editBtn.style.cssText = `
            padding: 6px 10px;
            background: #fff;
            color: black;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            border: 1px solid #E5E7EB;
            transform: rotateY(180deg);
        `;
        editBtn.onclick = (e) => {
            e.stopPropagation();
            this.editingFieldMapId = field.fieldid;
            this.showFieldModal();
        };
        
        // Delete
        const dangerColor = this.getDangerColor();
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M12.6666 4V13.3333C12.6666 14 11.9999 14.6667 11.3333 14.6667H4.66659C3.99992 14.6667 3.33325 14 3.33325 13.3333V4" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M5.33325 4.00001V2.66668C5.33325 2.00001 5.99992 1.33334 6.66659 1.33334H9.33325C9.99992 1.33334 10.6666 2.00001 10.6666 2.66668V4.00001" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M6.66675 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M9.33325 7.33334V11.3333" stroke="#FF3B30" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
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
            if (await this.showConfirm(`Delete field "${field.fieldlabel}"?`)) {
                this.fieldmaps = this.fieldmaps.filter(fm => fm.fieldid !== field.fieldid);
                this.render();
                this.updateOutput();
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
    private showPageModal(): void {
        const page = this.editingPageId
            ? this.pages.find(p => p.pageid === this.editingPageId)!
            : {
                pageid: this.generateGuid(),
                pagename: "",
                templateid: this.template.templateid || this.generateGuid(),
                sortorder: this.pages.length > 0 ? Math.max(...this.pages.map(p => p.sortorder)) + 1 : 1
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
        title.textContent = this.editingPageId ? "Edit Page" : "Add Page";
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
        const primaryColor = this.getPrimaryColor();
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
        saveBtn.onclick = () => {
            if (!formData.pagename) {
                alert("Please fill in required fields");
                return;
            }
            
            if (!formData.templateid) {
                formData.templateid = this.template.templateid || this.generateGuid();
            }
            
            if (this.editingPageId) {
                const index = this.pages.findIndex(p => p.pageid === this.editingPageId);
                this.pages[index] = {
                    pageid: String(formData.pageid),
                    pagename: String(formData.pagename),
                    templateid: String(formData.templateid),
                    sortorder: Number(formData.sortorder)
                };
            } else {
                this.pages.push({
                    pageid: String(formData.pageid),
                    pagename: String(formData.pagename),
                    templateid: String(formData.templateid),
                    sortorder: Number(formData.sortorder)
                });
            }
            
            this.pages.sort((a, b) => a.sortorder - b.sortorder);
            document.body.removeChild(modal);
            this.editingPageId = null;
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

    // Show section modal
    private showSectionModal(preSelectedParentId?: string): void {
        const section = this.editingSectionId
            ? this.sections.find(s => s.sectionid === this.editingSectionId)!
            : {
                sectionid: this.generateGuid(),
                sectionname: "",
                templateid: this.template.templateid || this.generateGuid(),
                pageid: null,
                parentsectionid: preSelectedParentId || null,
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
        pageLabel.textContent = "Page *";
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
        
        this.pages.forEach(page => {
            const option = document.createElement("option");
            option.value = page.pageid;
            option.textContent = page.pagename;
            if (formData.pageid === page.pageid) {
                option.selected = true;
            }
            pageSelect.appendChild(option);
        });
        
        pageSelect.onchange = () => {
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
        if (this.editingSectionId) {
            excludedSectionIds.add(this.editingSectionId);
            const descendants = this.getSectionAndChildrenIds(this.editingSectionId);
            descendants.forEach(id => excludedSectionIds.add(id));
        }
        
        // Filter sections by selected page (if page is selected)
        const availableSections = this.sections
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
            background: ${this.getPrimaryColor()};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        saveBtn.onclick = () => {
            if (!formData.sectionname || !formData.pageid) {
                alert("Please fill in required fields");
                return;
            }
            
            if (!formData.templateid) {
                formData.templateid = this.template.templateid || this.generateGuid();
            }
            
            if (this.editingSectionId) {
                const index = this.sections.findIndex(s => s.sectionid === this.editingSectionId);
                this.sections[index] = {
                    sectionid: String(formData.sectionid),
                    sectionname: String(formData.sectionname),
                    templateid: String(formData.templateid),
                    pageid: formData.pageid ? String(formData.pageid) : null,
                    parentsectionid: formData.parentsectionid ? String(formData.parentsectionid) : null,
                    sortorder: Number(formData.sortorder)
                };
            } else {
                this.sections.push({
                    sectionid: String(formData.sectionid),
                    sectionname: String(formData.sectionname),
                    templateid: String(formData.templateid),
                    pageid: formData.pageid ? String(formData.pageid) : null,
                    parentsectionid: formData.parentsectionid ? String(formData.parentsectionid) : null,
                    sortorder: Number(formData.sortorder)
                });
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

    // Show field modal
    private showFieldModal(preSelectedSectionId?: string): void {
        const field = this.editingFieldMapId
            ? this.fieldmaps.find(f => f.fieldid === this.editingFieldMapId)!
            : {
                fieldid: this.generateGuid(),
                sectionid: preSelectedSectionId || "",
                fieldlabel: "",
                fieldtype: "text" as "text" | "selections",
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
        title.textContent = this.editingFieldMapId ? "Edit Field" : "Add Field";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1d1d1f;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, any> = { ...field };
        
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
        
        this.sections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            const pageName = section.pageid ? this.pages.find(p => p.pageid === section.pageid)?.pagename || "" : "";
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
        modalContent.appendChild(fieldLabelDiv);
        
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
        
        FIELD_TYPES.forEach(type => {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type.charAt(0).toUpperCase() + type.slice(1);
            if (formData.fieldtype === type) {
                option.selected = true;
            }
            fieldTypeSelect.appendChild(option);
        });
        
        // Options field (only for selections type)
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
            formData.fieldtype = fieldTypeSelect.value as "text" | "selections";
            if (formData.fieldtype === "selections") {
                optionsDiv.style.display = "block";
            } else {
                optionsDiv.style.display = "none";
                formData.options = null;
            }
        };
        
        // Show options field if type is selections
        if (formData.fieldtype === "selections") {
            optionsDiv.style.display = "block";
        }
        
        fieldTypeDiv.appendChild(fieldTypeSelect);
        modalContent.appendChild(fieldTypeDiv);
        modalContent.appendChild(optionsDiv);
        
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
        modalContent.appendChild(hintTextsDiv);
        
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
        isRequiredCheckbox.checked = formData.isrequired || false;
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
        modalContent.appendChild(isRequiredDiv);
        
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
            background: ${this.getPrimaryColor()};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        `;
        saveBtn.onclick = () => {
            if (!formData.sectionid || !formData.fieldlabel || !formData.fieldtype) {
                alert("Please fill in required fields");
                return;
            }
            
            if (formData.fieldtype === "selections" && !formData.options) {
                alert("Please provide options for selections field type");
                return;
            }
            
            // Set sort order if new field
            if (!this.editingFieldMapId) {
                const sectionFields = this.fieldmaps.filter(f => f.sectionid === formData.sectionid);
                formData.sortorder = sectionFields.length > 0 ? Math.max(...sectionFields.map(f => f.sortorder)) + 1 : 1;
            }
            
            if (this.editingFieldMapId) {
                const index = this.fieldmaps.findIndex(f => f.fieldid === this.editingFieldMapId);
                this.fieldmaps[index] = {
                    fieldid: String(formData.fieldid),
                    sectionid: String(formData.sectionid),
                    fieldlabel: String(formData.fieldlabel),
                    fieldtype: formData.fieldtype as "text" | "selections",
                    options: formData.options ? String(formData.options) : null,
                    hinttexts: formData.hinttexts ? String(formData.hinttexts) : null,
                    isrequired: Boolean(formData.isrequired),
                    sortorder: Number(formData.sortorder)
                };
            } else {
                this.fieldmaps.push({
                    fieldid: String(formData.fieldid),
                    sectionid: String(formData.sectionid),
                    fieldlabel: String(formData.fieldlabel),
                    fieldtype: formData.fieldtype as "text" | "selections",
                    options: formData.options ? String(formData.options) : null,
                    hinttexts: formData.hinttexts ? String(formData.hinttexts) : null,
                    isrequired: Boolean(formData.isrequired),
                    sortorder: Number(formData.sortorder)
                });
            }
            
            document.body.removeChild(modal);
            this.editingFieldMapId = null;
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

    // Get all section IDs including children (recursive)
    private getSectionAndChildrenIds(sectionId: string): string[] {
        const ids = [sectionId];
        const children = this.sections.filter(s => s.parentsectionid === sectionId);
        children.forEach(child => {
            ids.push(...this.getSectionAndChildrenIds(child.sectionid));
        });
        return ids;
    }

    // Generate values JSON based on template structure
    private generateValuesJson(): string {
        const valuesArray: Array<{sectionname: string; fieldlabel: string; value: string | null}> = [];
        
        // Iterate through all sections and their fields
        this.sections.forEach(section => {
            // Get fields for this section
            const sectionFields = this.fieldmaps.filter(f => f.sectionid === section.sectionid);
            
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
            templatename: this.template.templatename || "",
            submittedat: "",
            submittedby: "",
            remarks: "",
            values: valuesArray
        };
        
        return JSON.stringify(valuesObject);
    }

    // Render header and footer configuration (for Header and Footer tab)
    private renderHeaderAndFooter(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const mainContainer = document.createElement("div");
        mainContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 24px;
        `;
        
        // Header Fields Section
        const headerSection = this.createHeaderFooterSection("Header Fields", this.headerFields, (fields) => {
            this.headerFields = fields;
            this.updateOutput();
            this.render();
        });
        mainContainer.appendChild(headerSection);
        
        // Footer Fields Section
        const footerSection = this.createHeaderFooterSection("Footer Fields", this.footerFields, (fields) => {
            this.footerFields = fields;
            this.updateOutput();
            this.render();
        });
        mainContainer.appendChild(footerSection);
        
        container.appendChild(mainContainer);
    }

    // Create a section for header or footer fields configuration
    private createHeaderFooterSection(title: string, fields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): HTMLDivElement {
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
        const primaryColor = this.getPrimaryColor();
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
            this.showHeaderFooterFieldModal(title, null, fields, onUpdate);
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
                const fieldCard = this.createHeaderFooterFieldCard(fieldName, fields[fieldName], fields, onUpdate);
                fieldsList.appendChild(fieldCard);
            });
            
            fieldsContainer.appendChild(fieldsList);
        }
        
        section.appendChild(fieldsContainer);
        return section;
    }

    // Create a field card for header/footer field
    private createHeaderFooterFieldCard(fieldName: string, field: HeaderFooterField, allFields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): HTMLDivElement {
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
        
        const primaryColor = this.getPrimaryColor();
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
        fieldTypeLabel.textContent = `Type: ${field.type}${field.type === "Dropdown" && Array.isArray(field.data) ? ` (${field.data.length} options)` : ""}`;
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
        
        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${primaryColor};
            border: 1px solid ${primaryColor};
            border-radius: 6px;
            font-size: 12px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColor;
            editBtn.style.color = "white";
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColor;
        };
        editBtn.onclick = () => {
            this.showHeaderFooterFieldModal("", fieldName, allFields, onUpdate);
        };
        actions.appendChild(editBtn);
        
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        const dangerColor = this.getDangerColor();
        deleteBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${dangerColor};
            border: 1px solid ${dangerColor};
            border-radius: 6px;
            font-size: 12px;
            font-weight: 500;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            transition: all 0.2s ease;
        `;
        deleteBtn.onmouseenter = () => {
            deleteBtn.style.backgroundColor = dangerColor;
            deleteBtn.style.color = "white";
        };
        deleteBtn.onmouseleave = () => {
            deleteBtn.style.backgroundColor = "white";
            deleteBtn.style.color = dangerColor;
        };
        deleteBtn.onclick = async () => {
            if (await this.showConfirm(`Are you sure you want to delete the field "${fieldName}"?`)) {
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
    private showHeaderFooterFieldModal(sectionTitle: string, fieldName: string | null, allFields: HeaderFooterFields, onUpdate: (fields: HeaderFooterFields) => void): void {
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
        fieldNameInput.disabled = isEdit;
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
            background: ${isEdit ? "#F5F5F7" : "white"};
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
        
        const fieldTypes = ["Text", "Dropdown", "Date", "Boolean"];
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
        
        // Data Input Container (for Dropdown options)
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
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = isEdit ? "Update" : "Add";
        const primaryColor = this.getPrimaryColor();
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
            const fieldType = fieldTypeSelect.value as "Text" | "Dropdown" | "Date" | "Boolean";
            
            if (!newFieldName) {
                await this.showAlert("Field name is required");
                return;
            }
            
            if (!isEdit && allFields[newFieldName]) {
                await this.showAlert("A field with this name already exists");
                return;
            }
            
            let fieldData: string | string[] | boolean | null = null;
            
            if (fieldType === "Dropdown") {
                const dataInput = document.getElementById("data-input") as HTMLTextAreaElement;
                if (!dataInput || !dataInput.value.trim()) {
                    await this.showAlert("At least one dropdown option is required");
                    return;
                }
                fieldData = dataInput.value.split("\n").map(s => s.trim()).filter(s => s.length > 0);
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
    private showAlert(message: string): Promise<void> {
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
            const primaryColor = this.getPrimaryColor();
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
    private showConfirm(message: string): Promise<boolean> {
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
            const dangerColor = this.getDangerColor();
            confirmBtn.style.cssText = `
                padding: 8px 16px;
                background: ${dangerColor};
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
    private updateOutput(): void {
        this.notifyOutputChanged();
    }
}