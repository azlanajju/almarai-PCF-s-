import { IInputs, IOutputs } from "./generated/ManifestTypes";

// Interfaces for Type 1 (Fieldmaps contain all field properties directly)
interface Template {
    lstemplateid: string;
    lstemplatename: string;
    instructions?: string; // Template Description
}

interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
}

interface FieldMap {
    fieldid: string;
    sectionid: string;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    hinttexts?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired?: boolean;
    sortorder: number;
}

interface HeaderFooterField {
    type: "Text" | "Dropdown" | "Date" | "Boolean" | "Master";
    data: string | string[] | boolean | null;
}

interface HeaderFooterFields {
    [key: string]: HeaderFooterField;
}

const FIELD_TYPES = [
    "text",
    "multilinetext",
    "number",
    "date",
    "time",
    "yesno",
    "choice",
    "dropdown",
    "checkbox",
    "attachment",
    "master"
];

export class ALM_TemplateCreationPCFType1V1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    
    // State
    private template: Template = {
        lstemplateid: "",
        lstemplatename: "",
        instructions: "" // Template Description
    };
    
    private sections: Section[] = [];
    private fieldmaps: FieldMap[] = [];
    private activeTab: "template" | "sectionsAndFields" | "headerAndFooter" = "template";
    private editingSectionId: string | null = null;
    private editingFieldMapId: string | null = null;
    private masterItems: string = ""; // Comma-separated master items
    private expandedSections: Set<string> = new Set(); // Track which sections are expanded
    
    // Header and Footer state
    private headerFields: HeaderFooterFields = {};
    private footerFields: HeaderFooterFields = {};
    
    // Track input data to detect changes
    private lastTemplatesJson = "";
    private lastSectionsJson = "";
    private lastFieldmapsJson = "";
    private lastHeaderFieldsJson = "";
    private lastFooterFieldsJson = "";
    private lastFontSizePx = 0;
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
        
        this.container.className = 'template-creation-root';
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            font-size: 10px;
            background: #F5F5F7;
            overflow: hidden;
            box-sizing: border-box;
        `;
        this.container.style.setProperty('--pcf-font-size', '10px');
        this.loadDataFromInputs();
        this.render();
        this.updateOutput();
    }

    private getFontSizePx(context: ComponentFramework.Context<IInputs>): number {
        const param = (context.parameters as unknown as { fontSize?: { raw?: number | null } }).fontSize;
        if (!param || param.raw === undefined || param.raw === null) return 10;
        const n = typeof param.raw === "number" ? param.raw : parseInt(String(param.raw).trim(), 10);
        return Number.isNaN(n) || n < 1 ? 10 : n;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const fontSizePx = this.getFontSizePx(context);
        this.container.style.setProperty('--pcf-font-size', `${fontSizePx}px`);
        this.container.style.fontSize = `${fontSizePx}px`;

        const fontSizeChanged = fontSizePx !== this.lastFontSizePx;
        if (fontSizeChanged) this.lastFontSizePx = fontSizePx;

        // Check if input JSONs have changed
        const templatesJson = this.getParameterString(this.context.parameters.templatesJson);
        const sectionsJson = this.getParameterString(this.context.parameters.sectionsJson);
        const fieldmapsJson = this.getParameterString(this.context.parameters.fieldmapsJson);
        const masterItemsJson = this.getParameterString(this.context.parameters.masterItemsJson);
        const headerFieldsJson = this.getParameterString(this.context.parameters.headerFieldsJson);
        const footerFieldsJson = this.getParameterString(this.context.parameters.footerFieldsJson);

        const inputsChanged =
            templatesJson !== this.lastTemplatesJson ||
            sectionsJson !== this.lastSectionsJson ||
            fieldmapsJson !== this.lastFieldmapsJson ||
            masterItemsJson !== this.getMasterItemsJson() ||
            headerFieldsJson !== this.lastHeaderFieldsJson ||
            footerFieldsJson !== this.lastFooterFieldsJson;

        if (inputsChanged || fontSizeChanged) {
            if (inputsChanged) this.loadDataFromInputs();
            this.render();
        }
    }

    public getOutputs(): IOutputs {
        return {
            templatesOutput: JSON.stringify([this.template]),
            sectionsOutput: JSON.stringify(this.sections),
            fieldmapsOutput: JSON.stringify(this.fieldmaps),
            headerFieldsOutput: JSON.stringify(this.headerFields),
            footerFieldsOutput: JSON.stringify(this.footerFields)
        };
    }

    public destroy(): void {
        // Cleanup if needed
    }

    // Load Inter font from assets
    private loadInterFont(): void {
        // Add Inter font from local assets if not already loaded
        if (!document.head.querySelector('style[data-inter-font]')) {
            const fontStyle = document.createElement("style");
            fontStyle.setAttribute("data-inter-font", "true");
            
            // Construct font paths - PCF assets are accessible via the component's asset folder
            let fontBasePath = "./assets/Inter/static/";
            try {
                // In PCF, try to construct path from current script location
                const scripts = document.getElementsByTagName('script');
                if (scripts.length > 0) {
                    const scriptSrc = scripts[scripts.length - 1].src;
                    if (scriptSrc) {
                        const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));
                        fontBasePath = baseUrl + "/assets/Inter/static/";
                    }
                }
            } catch (e) {
                // Fallback to relative path
                fontBasePath = "./assets/Inter/static/";
            }
            
            fontStyle.textContent = `
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 400;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-Regular.ttf') format('truetype');
                }
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 500;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-Medium.ttf') format('truetype');
                }
                @font-face {
                    font-family: 'Inter';
                    font-style: normal;
                    font-weight: 600;
                    font-display: swap;
                    src: url('${fontBasePath}Inter_24pt-SemiBold.ttf') format('truetype');
                }
            `;
            document.head.appendChild(fontStyle);
        }
    }

    // Generate unique GUID
    private generateGuid(): string {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Get master items as string (comma-separated)
    private getMasterItemsJson(): string {
        return this.masterItems || "";
    }

    // Get primary color (hardcoded)
    private getPrimaryColor(): string {
        return "#002581";
    }

    // Get section header gradient start color (hardcoded)
    private getSectionHeaderGradientStart(): string {
        return "#002581";
    }

    // Get section header gradient end color (hardcoded)
    private getSectionHeaderGradientEnd(): string {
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
        
        // If parameter itself is a string (type assertion needed for TypeScript)
        const paramStr = parameter as any;
        if (typeof paramStr === "string") {
            return paramStr.trim();
        }
        
        return "";
    }

    // Load data from input properties (for edit mode)
    private loadDataFromInputs(): void {
        const templatesJson = this.getParameterString(this.context.parameters.templatesJson);
        const sectionsJson = this.getParameterString(this.context.parameters.sectionsJson);
        const fieldmapsJson = this.getParameterString(this.context.parameters.fieldmapsJson);
        const masterItemsJson = this.getParameterString(this.context.parameters.masterItemsJson);
        
        // Load master items from input property (comma-separated string)
        this.masterItems = masterItemsJson || "";
        
        // Only load if at least one input is provided
        if (!templatesJson && !sectionsJson && !fieldmapsJson) {
            // No inputs provided - keep default/empty state (create mode)
            this.lastTemplatesJson = "";
            this.lastSectionsJson = "";
            this.lastFieldmapsJson = "";
            this.isInitialized = true;
            return;
        }
        
        // Parse templates JSON
        if (templatesJson) {
            try {
                const templatesData = JSON.parse(templatesJson);
                const templateObj = Array.isArray(templatesData) ? templatesData[0] : templatesData;
                
                this.template = {
                    lstemplateid: templateObj.lstemplateid || this.generateGuid(),
                    lstemplatename: templateObj.lstemplatename || "",
                    instructions: templateObj.instructions || "" // Template Description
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
        
        // Parse fieldmaps JSON (all field properties are embedded in fieldmaps)
        if (fieldmapsJson) {
            try {
                const fieldmapsData = JSON.parse(fieldmapsJson);
                const fieldmapsArray = Array.isArray(fieldmapsData) ? fieldmapsData : [fieldmapsData];
                
                this.fieldmaps = fieldmapsArray.map((fieldmap: any) => ({
                    fieldid: fieldmap.fieldid || this.generateGuid(),
                    sectionid: fieldmap.sectionid || "",
                    fieldlabel: fieldmap.fieldlabel || "",
                    fieldtype: fieldmap.fieldtype || "text",
                    options: fieldmap.options || null,
                    hinttexts: fieldmap.hinttexts || null,
                    unit: fieldmap.unit || null,
                    minvalue: fieldmap.minvalue || null,
                    maxvalue: fieldmap.maxvalue || null,
                    isrequired: fieldmap.isrequired === true || fieldmap.isrequired === 1 || String(fieldmap.isrequired) === "1" || false,
                    sortorder: Number(fieldmap.sortorder || 0)
                }));
            } catch (parseError) {
                console.error("Invalid fieldmaps JSON:", parseError);
                // Keep empty fieldmaps on error
            }
        }
        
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
        this.lastSectionsJson = sectionsJson;
        this.lastFieldmapsJson = fieldmapsJson;
        this.lastHeaderFieldsJson = headerFieldsJson;
        this.lastFooterFieldsJson = footerFieldsJson;
        this.isInitialized = true;
    }

    // Ensures font-inherit style is present (render clears container)
    private ensureFontInheritStyle(): void {
        if (this.container.querySelector('style[data-pcf-font-inherit]')) return;
        const style = document.createElement('style');
        style.setAttribute('data-pcf-font-inherit', '1');
        style.textContent = `.template-creation-root, .template-creation-root * { font-size: var(--pcf-font-size) !important; }`;
        this.container.appendChild(style);
    }

    // Render main UI with tabs
    private render(): void {
        this.container.innerHTML = "";
        this.ensureFontInheritStyle();
        
        // Load Inter font
        this.loadInterFont();
        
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
            { id: "sectionsAndFields", label: "Section and Fields" },
            { id: "headerAndFooter", label: "Header and Footer" }
        ];
        
        tabs.forEach(tab => {
            const tabButton = document.createElement("button");
            tabButton.textContent = tab.label;
            const isActive = this.activeTab === tab.id;
            tabButton.style.cssText = `
                padding: 8px 20px;
                border: none;
                background: ${isActive ? "#002581" : "transparent"};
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
                this.activeTab = tab.id as "template" | "sectionsAndFields" | "headerAndFooter";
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
            case "sectionsAndFields":
                this.renderSectionsAndFields(content);
                break;
            case "headerAndFooter":
                this.renderHeaderAndFooter(content);
                break;
        }
        
        this.container.appendChild(content);
    }

    // Render template form (for Template tab)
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
        if (!this.template.lstemplateid) {
            this.template.lstemplateid = this.generateGuid();
        }
        
        const fields = [
            { key: "lstemplatename", label: "Template Name", type: "text", required: true },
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

    // Render sections and fields (for Sections & Fields tab)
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
            background: #002581;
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
            this.showSectionModal(null);
        };
        sectionsHeader.appendChild(addTopSectionBtn);
        
        sectionsContainer.appendChild(sectionsHeader);
        
        // Initialize expanded sections (expand all by default for better UX)
        if (this.expandedSections.size === 0 && this.sections.length > 0) {
            this.sections.forEach(s => this.expandedSections.add(s.sectionid));
        }
        
        // Render hierarchical sections
        const sectionsList = document.createElement("div");
        sectionsList.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 12px;
        `;
        
        // Get top-level sections (no parent)
        const topLevelSections = this.sections
            .filter(s => !s.parentsectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        if (topLevelSections.length === 0) {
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
            sectionsList.appendChild(emptyMsg);
        } else {
            topLevelSections.forEach(section => {
                const sectionElement = this.renderSectionTree(section, 0);
                sectionsList.appendChild(sectionElement);
            });
        }
        
        sectionsContainer.appendChild(sectionsList);
        container.appendChild(sectionsContainer);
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
        addFieldBtn.style.cssText = `
            padding: 8px 16px;
            background: #002581;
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
        
        card.onmouseenter = () => {
           // card.style.borderColor = "#002581";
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
        
        const editBtn = document.createElement("button");
        const primaryColorHeader = "#002581";
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorHeader}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${primaryColorHeader};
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
            editBtn.style.backgroundColor = primaryColorHeader;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorHeader;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorHeader);
        };
        editBtn.onclick = () => {
            this.showHeaderFooterFieldModal("", fieldName, allFields, onUpdate);
        };
        actions.appendChild(editBtn);
        
        const deleteBtn = document.createElement("button");
        const dangerColor = this.getDangerColor();
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete";
        deleteBtn.style.cssText = `
            padding: 6px 12px;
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
        
        const fieldTypes = ["Text", "Dropdown", "Date", "Boolean", "Master"];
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
                const masterItemsList = (this.masterItems || "")
                    .split(",")
                    .map((item: string) => item.trim())
                    .filter((item: string) => item.length > 0);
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
        saveBtn.style.cssText = `
            padding: 8px 16px;
            background: ${this.getPrimaryColor()};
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
            } else if (fieldType === "Master") {
                const masterSelect = document.getElementById("headerfooter-master-category") as HTMLSelectElement;
                if (!masterSelect || !masterSelect.value.trim()) {
                    await this.showAlert("Please select a master item");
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

    // Render template section (collapsible) - kept for backward compatibility
    private renderTemplateSection(): HTMLDivElement {
        const section = document.createElement("div");
        section.style.cssText = `
            background: white;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            overflow: hidden;
        `;
        
        // Auto-generate template ID if not set
        if (!this.template.lstemplateid) {
            this.template.lstemplateid = this.generateGuid();
        }
        
        // Header (collapsible)
        const header = document.createElement("div");
        header.style.cssText = `
            padding: 16px 20px;
            background: #F5F5F7;
            border-bottom: 1px solid #E5E7EB;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: pointer;
            transition: background 0.2s ease;
            border-radius: 12px 12px 0 0;
        `;
        header.onmouseenter = () => {
            header.style.opacity = "0.95";
        };
        header.onmouseleave = () => {
            header.style.opacity = "1";
        };
        
        const headerLeft = document.createElement("div");
        headerLeft.style.cssText = "display: flex; align-items: center; gap: 12px;";
        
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
        expandIcon.id = "template-expand-icon";
        
        const title = document.createElement("h3");
        title.textContent = "Template Details";
        title.style.cssText = `
            margin: 0;
            font-size: 14px;
            font-weight: 400;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
        `;
        
        headerLeft.appendChild(expandIcon);
        headerLeft.appendChild(title);
        header.appendChild(headerLeft);
        
        // Content (collapsible)
        const content = document.createElement("div");
        content.id = "template-content";
        content.style.cssText = `
            padding: 24px;
            display: block;
        `;
        
        const fields = [
            { key: "lstemplatename", label: "Template Name", type: "text", required: true },
            { key: "instructions", label: "Template Description", type: "textarea", required: false }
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
            content.appendChild(fieldDiv);
        });
        
        // Toggle expand/collapse
        let isExpanded = true;
        header.onclick = () => {
            isExpanded = !isExpanded;
            content.style.display = isExpanded ? "block" : "none";
            expandIcon.style.transform = isExpanded ? "rotate(0deg)" : "rotate(-90deg)";
        };
        
        section.appendChild(header);
        section.appendChild(content);
        
        return section;
    }

    // Render section tree (recursive for n-level hierarchy)
    private renderSectionTree(section: Section, level: number): HTMLDivElement {
        const primaryColor = this.getPrimaryColor();
        const gradientStart = this.getSectionHeaderGradientStart();
        const gradientEnd = this.getSectionHeaderGradientEnd();
        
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
            // sectionDiv.style.borderColor = primaryColor;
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
            this.showFieldmapModal(section.sectionid);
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
        
        // Move Up button (only if not first)
        const siblings = this.sections
            .filter(s => s.parentsectionid === section.parentsectionid)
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
        
        // Move Down button (only if not last)
        if (currentIndex < siblings.length - 1) {
            const moveDownBtn = document.createElement("button");
            moveDownBtn.textContent = "↓";
            moveDownBtn.title = "Move Down";
            moveDownBtn.style.cssText = `
                padding: 6px 10px;
                background: white;
                color: #1F2937;
                border-radius: 10px;
                font-size: 12px;
                font-family: 'Inter', sans-serif;
                cursor: pointer;
                transition: all 0.2s ease;
            border: 1px solid #fff;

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
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit Section";
        editBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: ${primaryColor};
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
            this.editingSectionId = section.sectionid;
            this.showSectionModal(section.parentsectionid);
        };
        actions.appendChild(editBtn);
        
        // Delete Section button
        const dangerColor = this.getDangerColor();
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColor}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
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
        
        // Section Content (Fields and Child Sections)
        const sectionContent = document.createElement("div");
        sectionContent.id = `content-${section.sectionid}`;
        sectionContent.style.cssText = `
            padding: 20px;
            display: ${this.expandedSections.has(section.sectionid) ? "block" : "none"};
        `;
        
        // Get fields for this section
        const sectionFields = this.fieldmaps
            .filter(fm => fm.sectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        // Fields container
        if (sectionFields.length > 0) {
            const fieldsContainer = document.createElement("div");
            fieldsContainer.style.cssText = "margin-bottom: 16px;";
            
            sectionFields.forEach((fieldmap, index) => {
                const fieldElement = this.renderFieldItem(fieldmap, index, sectionFields.length, section.sectionid);
                fieldsContainer.appendChild(fieldElement);
            });
            
            sectionContent.appendChild(fieldsContainer);
        }
        
        // Get child sections
        const childSections = this.sections
            .filter(s => s.parentsectionid === section.sectionid)
            .sort((a, b) => a.sortorder - b.sortorder);
        
        // Child sections container
        if (childSections.length > 0) {
            const childrenContainer = document.createElement("div");
            childrenContainer.style.cssText = "display: flex; flex-direction: column; gap: 12px;";
            
            childSections.forEach(childSection => {
                const childElement = this.renderSectionTree(childSection, level + 1);
                childrenContainer.appendChild(childElement);
            });
            
            sectionContent.appendChild(childrenContainer);
        }
        
        // Toggle expand/collapse
        sectionHeader.onclick = () => {
            const isExpanded = this.expandedSections.has(section.sectionid);
            if (isExpanded) {
                this.expandedSections.delete(section.sectionid);
                sectionContent.style.display = "none";
                expandIcon.style.transform = "rotate(0deg)";
            } else {
                this.expandedSections.add(section.sectionid);
                sectionContent.style.display = "block";
                expandIcon.style.transform = "rotate(90deg)";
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

    // Get all section IDs including children (recursive)
    private getSectionAndChildrenIds(sectionId: string): string[] {
        const ids = [sectionId];
        const children = this.sections.filter(s => s.parentsectionid === sectionId);
        children.forEach(child => {
            ids.push(...this.getSectionAndChildrenIds(child.sectionid));
        });
        return ids;
    }

    // Render field item
    private renderFieldItem(fieldmap: FieldMap, index: number, totalCount: number, sectionId: string): HTMLDivElement {
        const fieldDiv = document.createElement("div");
        fieldDiv.style.cssText = `
            padding: 12px;
            margin-bottom: 8px;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            transition: all 0.2s ease;
        `;
        const primaryColorFieldDiv = this.getPrimaryColor();
        fieldDiv.onmouseenter = () => {
            fieldDiv.style.background = "#F5F5F7";
            // fieldDiv.style.borderColor = primaryColorFieldDiv;
        };
        fieldDiv.onmouseleave = () => {
            fieldDiv.style.background = "white";
            fieldDiv.style.borderColor = "#E5E7EB";
        };
        
        const fieldInfo = document.createElement("div");
        fieldInfo.style.cssText = "flex: 1;";
        
        const fieldName = document.createElement("div");
        fieldName.textContent = fieldmap.fieldlabel;
        fieldName.style.cssText = `
            font-weight: 500;
            font-size: 14px;
            color: #1F2937;
            font-family: 'Inter', sans-serif;
            margin-bottom: 4px;
            text-align: left;
        `;
        fieldInfo.appendChild(fieldName);
        
        const details = document.createElement("div");
        const isMasterItem = fieldmap.fieldtype === "master";
        const displayType = isMasterItem ? `master` : fieldmap.fieldtype;
        details.textContent = `Type: ${displayType}${fieldmap.isrequired ? " | Required" : ""} | Sort: ${fieldmap.sortorder}`;
        details.style.cssText = `
            font-size: 12px;
            color: #9CA3AF;
            font-family: 'Inter', sans-serif;
            text-align: left;
        `;
        fieldInfo.appendChild(details);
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
            color: #1F2937;
            border: 1px solid #E5E7EB;
            border-radius: 10px;
            font-size: 12px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveUpBtn.onclick = (e) => {
            e.stopPropagation();
            if (index > 0) {
                const sectionFieldmaps = this.fieldmaps.filter(fm => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
                const temp = sectionFieldmaps[index].sortorder;
                sectionFieldmaps[index].sortorder = sectionFieldmaps[index - 1].sortorder;
                sectionFieldmaps[index - 1].sortorder = temp;
                this.render();
                this.updateOutput();
            }
        };
        actions.appendChild(moveUpBtn);
        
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
            ${index === totalCount - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveDownBtn.onclick = (e) => {
            e.stopPropagation();
            if (index < totalCount - 1) {
                const sectionFieldmaps = this.fieldmaps.filter(fm => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
                const temp = sectionFieldmaps[index].sortorder;
                sectionFieldmaps[index].sortorder = sectionFieldmaps[index + 1].sortorder;
                sectionFieldmaps[index + 1].sortorder = temp;
                this.render();
                this.updateOutput();
            }
        };
        actions.appendChild(moveDownBtn);
        
        // Edit
        const primaryColorField = this.getPrimaryColor();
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
            this.editingFieldMapId = fieldmap.fieldid;
            this.showFieldmapModal(sectionId);
        };
        actions.appendChild(editBtn);
        
        // Delete
        const dangerColorField = this.getDangerColor();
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
            if (await this.showConfirm(`Delete field "${fieldmap.fieldlabel}"?`)) {
                this.fieldmaps = this.fieldmaps.filter(fm => fm.fieldid !== fieldmap.fieldid);
                this.render();
                this.updateOutput();
            }
        };
        actions.appendChild(deleteBtn);
        
        fieldDiv.appendChild(actions);
        
        return fieldDiv;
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
            padding: 8px 16px;
            background: ${this.getPrimaryColor()};
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 13px;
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
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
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
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    background: white;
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
                    background: #F5F5F7;
                    transition: background 0.2s ease;
                `;
                parentHeader.onmouseenter = () => {
                    parentHeader.style.opacity = "0.95";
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
                        <path d="M5 7.5L10 12.5L15 7.5" stroke="#9CA3AF" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/>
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
                    transform: rotate(-90deg);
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
                    text-align: left;
                `;
                parentInfo.appendChild(parentName);
                
                const parentDetails = document.createElement("div");
                parentDetails.textContent = `Sort Order: ${parentSection.sortorder}`;
                parentDetails.style.cssText = `
                    font-size: 12px;
                    color: #9CA3AF;
                    text-align: left;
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
                    background: white;
                    color: #1F2937;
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
                    background: white;
                    color: #1F2937;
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
                const primaryColorParent = this.getPrimaryColor();
                parentEditBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorParent}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                parentEditBtn.title = "Edit";
                parentEditBtn.style.cssText = `
                    padding: 8px 16px;
                    background: white;
                    color: ${primaryColorParent};
                    border: none;
                    border-radius: 6px;
                    font-size: 13px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: all 0.2s ease;
                `;
                parentEditBtn.onmouseenter = () => {
                    parentEditBtn.style.backgroundColor = primaryColorParent;
                    parentEditBtn.style.color = "white";
                    const svg = parentEditBtn.querySelector("svg path");
                    if (svg) svg.setAttribute("stroke", "white");
                };
                parentEditBtn.onmouseleave = () => {
                    parentEditBtn.style.backgroundColor = "white";
                    parentEditBtn.style.color = primaryColorParent;
                    const svg = parentEditBtn.querySelector("svg path");
                    if (svg) svg.setAttribute("stroke", primaryColorParent);
                };
                parentEditBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.editingSectionId = parentSection.sectionid;
                    this.showSectionModal();
                };
                
                const dangerColorParent = this.getDangerColor();
                const parentDeleteBtn = document.createElement("button");
                parentDeleteBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorParent}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                `;
                parentDeleteBtn.title = "Delete";
                parentDeleteBtn.style.cssText = `
                    padding: 6px;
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
                parentDeleteBtn.onmouseenter = () => {
                    parentDeleteBtn.style.borderColor = dangerColorParent;
                    parentDeleteBtn.style.backgroundColor = "#FFF5F5";
                };
                parentDeleteBtn.onmouseleave = () => {
                    parentDeleteBtn.style.borderColor = "#E5E7EB";
                    parentDeleteBtn.style.backgroundColor = "white";
                };
                parentDeleteBtn.onclick = async (e) => {
                    e.stopPropagation();
                    if (await this.showConfirm(`Delete section "${parentSection.sectionname}" and all its sub-sections? This will also delete all field maps for these sections.`)) {
                        // Delete parent and all its children
                        const sectionIdsToDelete = [parentSection.sectionid, ...childSections.map(c => c.sectionid)];
                        this.sections = this.sections.filter(s => !sectionIdsToDelete.includes(s.sectionid));
                        this.fieldmaps = this.fieldmaps.filter(fm => !sectionIdsToDelete.includes(fm.sectionid));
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
                    expandIcon.style.transform = isExpanded ? "rotate(-90deg)" : "rotate(0deg)";
                };
                
                // Default to expanded
                childrenContainer.style.display = "block";
                expandIcon.style.transform = "rotate(0deg)";
                
                // Add child sections
                if (childSections.length === 0) {
                    const noChildrenMsg = document.createElement("div");
                    noChildrenMsg.textContent = "No sub-sections";
                    noChildrenMsg.style.cssText = `
                        padding: 12px;
                        text-align: left;
                        color: #9CA3AF;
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
                            border: 1px solid #E5E7EB;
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
                            color: #1F2937;
                            margin-bottom: 4px;
                        `;
                        childInfo.appendChild(childName);
                        
                        const childDetails = document.createElement("div");
                        childDetails.textContent = `Sort Order: ${childSection.sortorder}`;
                        childDetails.style.cssText = `
                            font-size: 11px;
                            color: #9CA3AF;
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
                            background: white;
                            color: #1F2937;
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
                            background: white;
                            color: #1F2937;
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
                        const primaryColorChild = this.getPrimaryColor();
                        childEditBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorChild}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        childEditBtn.title = "Edit";
                        childEditBtn.style.cssText = `
                            padding: 6px 12px;
                            background: white;
                            color: ${primaryColorChild};
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            cursor: pointer;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            transition: all 0.2s ease;
                        `;
                        childEditBtn.onmouseenter = () => {
                            childEditBtn.style.backgroundColor = primaryColorChild;
                            childEditBtn.style.color = "white";
                            const svg = childEditBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", "white");
                        };
                        childEditBtn.onmouseleave = () => {
                            childEditBtn.style.backgroundColor = "white";
                            childEditBtn.style.color = primaryColorChild;
                            const svg = childEditBtn.querySelector("svg path");
                            if (svg) svg.setAttribute("stroke", primaryColorChild);
                        };
                        childEditBtn.onclick = (e) => {
                            e.stopPropagation();
                            this.editingSectionId = childSection.sectionid;
                            this.showSectionModal();
                        };
                        
                        const dangerColorChild = this.getDangerColor();
                        const childDeleteBtn = document.createElement("button");
                        childDeleteBtn.innerHTML = `
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorChild}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        `;
                        childDeleteBtn.title = "Delete";
                        childDeleteBtn.style.cssText = `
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
                        childDeleteBtn.onmouseenter = () => {
                            childDeleteBtn.style.borderColor = dangerColorChild;
                            childDeleteBtn.style.backgroundColor = "#FFF5F5";
                        };
                        childDeleteBtn.onmouseleave = () => {
                            childDeleteBtn.style.borderColor = "#E5E7EB";
                            childDeleteBtn.style.backgroundColor = "white";
                        };
                        childDeleteBtn.onclick = async (e) => {
                            e.stopPropagation();
                            if (await this.showConfirm(`Delete sub-section "${childSection.sectionname}"? This will also delete all field maps for this section.`)) {
                                this.sections = this.sections.filter(s => s.sectionid !== childSection.sectionid);
                                this.fieldmaps = this.fieldmaps.filter(fm => fm.sectionid !== childSection.sectionid);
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

    // Show section modal (supports n-level hierarchy)
    private showSectionModal(preSelectedParentId: string | null = null): void {
        const section = this.editingSectionId
            ? this.sections.find(s => s.sectionid === this.editingSectionId)!
            : {
                sectionid: this.generateGuid(),
                sectionname: "",
                templateid: this.template.lstemplateid || this.generateGuid(),
                parentsectionid: preSelectedParentId,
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
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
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
        title.textContent = this.editingSectionId ? "Edit Section" : "Add Section";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        modalContent.appendChild(title);
        
        const formData: Record<string, string | number | null> = { ...section };
        
        // Auto-set template ID if not set
        if (!formData.templateid) {
            formData.templateid = this.template.lstemplateid || this.generateGuid();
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
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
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
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        sectionNameInput.oninput = () => {
            formData.sectionname = sectionNameInput.value || null;
        };
        sectionNameDiv.appendChild(sectionNameInput);
        modalContent.appendChild(sectionNameDiv);
        
        // Parent Section selector (supports n-level hierarchy)
        const parentSectionDiv = document.createElement("div");
        parentSectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const parentSectionLabel = document.createElement("label");
        parentSectionLabel.textContent = "Parent Section (optional)";
        parentSectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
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
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        // Add "None" option for top-level section
        const noneOption = document.createElement("option");
        noneOption.value = "";
        noneOption.textContent = "None (Top-level section)";
        noneOption.selected = !formData.parentsectionid;
        parentSectionSelect.appendChild(noneOption);
        
        // Get sections to exclude (current section and all its descendants to prevent circular references)
        const excludedSectionIds = new Set<string>();
        if (this.editingSectionId) {
            excludedSectionIds.add(this.editingSectionId);
            const descendants = this.getSectionAndChildrenIds(this.editingSectionId);
            descendants.forEach(id => excludedSectionIds.add(id));
        }
        
        // Helper function to get section path (for display)
        const getSectionPath = (sectionId: string, visited: Set<string> = new Set()): string => {
            if (visited.has(sectionId)) return ""; // Prevent infinite loops
            visited.add(sectionId);
            
            const section = this.sections.find(s => s.sectionid === sectionId);
            if (!section) return "";
            
            if (!section.parentsectionid) {
                return section.sectionname;
            }
            
            const parentPath = getSectionPath(section.parentsectionid, visited);
            return parentPath ? `${parentPath} > ${section.sectionname}` : section.sectionname;
        };
        
        // Get all sections except excluded ones, sorted by hierarchy
        const availableSections = this.sections
            .filter(s => !excludedSectionIds.has(s.sectionid))
            .sort((a, b) => {
                // Sort by hierarchy depth first, then by sort order
                const getDepth = (sectionId: string | null, depth: number = 0): number => {
                    if (!sectionId) return depth;
                    const section = this.sections.find(s => s.sectionid === sectionId);
                    if (!section || !section.parentsectionid) return depth;
                    return getDepth(section.parentsectionid, depth + 1);
                };
                
                const depthA = getDepth(a.parentsectionid);
                const depthB = getDepth(b.parentsectionid);
                if (depthA !== depthB) return depthA - depthB;
                return a.sortorder - b.sortorder;
            });
        
        availableSections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            const path = getSectionPath(section.sectionid);
            option.textContent = path;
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
        
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 8px 16px;
            background: ${this.getPrimaryColor()};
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
                await this.showAlert("Please fill in required fields");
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

    // Render fieldmaps management (Type1: fieldmaps can be added to any section, not just sub-sections)
    private renderFieldmaps(container: HTMLDivElement): void {
        container.innerHTML = "";
        
        const fieldmapsDiv = document.createElement("div");
        fieldmapsDiv.style.cssText = `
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
                text-align: left;
                padding: 40px;
                color: #9CA3AF;
                font-size: 14px;
            `;
            fieldmapsDiv.appendChild(emptyMsg);
            container.appendChild(fieldmapsDiv);
            return;
        }
        
        // Create hierarchical display with all sections (Type1 allows fields in any section)
        const sectionsMap = new Map<string, Section>();
        this.sections.forEach(s => sectionsMap.set(s.sectionid, s));
        
        // Group fieldmaps by section
        const fieldmapsBySection = new Map<string, FieldMap[]>();
        this.fieldmaps.forEach(fm => {
            if (!fieldmapsBySection.has(fm.sectionid)) {
                fieldmapsBySection.set(fm.sectionid, []);
            }
            fieldmapsBySection.get(fm.sectionid)!.push(fm);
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
            
            // Parent section item (can also contain fields in Type1)
            const parentItem = document.createElement("div");
            parentItem.style.cssText = `
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                background: white;
                margin-bottom: 24px;
                overflow: hidden;
            `;
            
            const parentHeader = document.createElement("div");
            parentHeader.style.cssText = `
                padding: 16px;
                background: #F5F5F7;
                font-weight: 600;
                font-size: 16px;
                color: #1F2937;
                border-bottom: 2px solid #E5E7EB;
                display: flex;
                justify-content: space-between;
                align-items: center;
            `;
            
            const parentTitle = document.createElement("span");
            parentTitle.textContent = parentSection.sectionname;
            parentHeader.appendChild(parentTitle);
            
            // Add Field button for parent section
            const addFieldBtnParent = document.createElement("button");
            addFieldBtnParent.textContent = "+ Add Field";
            addFieldBtnParent.style.cssText = `
                padding: 6px 12px;
                background: ${this.getPrimaryColor()};
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
            `;
            addFieldBtnParent.onclick = () => {
                this.editingFieldMapId = null;
                this.showFieldmapModal(parentSection.sectionid);
            };
            parentHeader.appendChild(addFieldBtnParent);
            parentItem.appendChild(parentHeader);
            
            // Parent section fields
            const parentFieldmaps = (fieldmapsBySection.get(parentSection.sectionid) || []).sort((a, b) => a.sortorder - b.sortorder);
            if (parentFieldmaps.length > 0) {
                const parentFieldsContainer = document.createElement("div");
                parentFieldsContainer.style.cssText = "padding: 16px; background: white; border-bottom: 1px solid #E5E7EB;";
                
                parentFieldmaps.forEach((fieldmap, index) => {
                    const fieldmapItem = this.createFieldmapItem(fieldmap, index, parentFieldmaps.length, parentSection.sectionid);
                    parentFieldsContainer.appendChild(fieldmapItem);
                });
                
                parentItem.appendChild(parentFieldsContainer);
            }
            
            // Sub-sections container
            childSections.forEach(childSection => {
                const sectionFieldmaps = (fieldmapsBySection.get(childSection.sectionid) || []).sort((a, b) => a.sortorder - b.sortorder);
                
                const childSectionDiv = document.createElement("div");
                childSectionDiv.style.cssText = `
                    padding: 16px;
                    border-bottom: 1px solid #E5E7EB;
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
                    border-bottom: 1px dashed #E5E7EB;
                `;
                
                const childTitle = document.createElement("div");
                childTitle.textContent = childSection.sectionname;
                childTitle.style.cssText = `
                    font-weight: 600;
                    font-size: 14px;
                    color: #1F2937;
                `;
                childHeader.appendChild(childTitle);
                
                const addFieldBtn = document.createElement("button");
                addFieldBtn.textContent = "+ Add Field";
                addFieldBtn.style.cssText = `
                    padding: 6px 12px;
                    background: ${this.getPrimaryColor()};
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                `;
                addFieldBtn.onclick = () => {
                    this.editingFieldMapId = null;
                    this.showFieldmapModal(childSection.sectionid);
                };
                childHeader.appendChild(addFieldBtn);
                childSectionDiv.appendChild(childHeader);
                
                // Fieldmaps for this sub-section
                if (sectionFieldmaps.length === 0) {
                    const emptyMsg = document.createElement("div");
                    emptyMsg.textContent = "No fields mapped. Click 'Add Field' to map a field.";
                    emptyMsg.style.cssText = `
                        padding: 12px;
                        text-align: left;
                        color: #9CA3AF;
                        font-size: 12px;
                        font-style: italic;
                        background: #fafafa;
                        border-radius: 4px;
                    `;
                    childSectionDiv.appendChild(emptyMsg);
                } else {
                    sectionFieldmaps.forEach((fieldmap, index) => {
                        const fieldmapItem = this.createFieldmapItem(fieldmap, index, sectionFieldmaps.length, childSection.sectionid);
                        childSectionDiv.appendChild(fieldmapItem);
                    });
                }
                
                parentItem.appendChild(childSectionDiv);
            });
            
            fieldmapsDiv.appendChild(parentItem);
        });
        
        container.appendChild(fieldmapsDiv);
    }

    // Create fieldmap item display
    private createFieldmapItem(fieldmap: FieldMap, index: number, totalCount: number, sectionId: string): HTMLDivElement {
        const fieldmapItem = document.createElement("div");
        fieldmapItem.style.cssText = `
            padding: 12px;
            margin-bottom: 8px;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #fafafa;
        `;
        
        const fieldmapInfo = document.createElement("div");
        fieldmapInfo.style.cssText = "flex: 1;";
        
        const fieldName = document.createElement("div");
        fieldName.textContent = fieldmap.fieldlabel;
        fieldName.style.cssText = `
            font-weight: 500;
            font-size: 14px;
            color: #1F2937;
            margin-bottom: 4px;
            text-align: left;
        `;
        fieldmapInfo.appendChild(fieldName);
        
        const details = document.createElement("div");
        const isMasterItem = fieldmap.fieldtype === "master";
        const displayType = isMasterItem ? `master` : fieldmap.fieldtype;
        details.textContent = `Type: ${displayType} | Sort Order: ${fieldmap.sortorder}`;
        details.style.cssText = `
            font-size: 11px;
            color: #9CA3AF;
            text-align: left;
        `;
        fieldmapInfo.appendChild(details);
        fieldmapItem.appendChild(fieldmapInfo);
        
        // Buttons
        const buttons = document.createElement("div");
        buttons.style.cssText = "display: flex; gap: 6px;";
        
        const moveUpBtn = document.createElement("button");
        moveUpBtn.textContent = "↑";
        moveUpBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: #1F2937;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: 12px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            ${index === 0 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveUpBtn.onclick = () => {
            if (index > 0) {
                const sectionFieldmaps = this.fieldmaps.filter(fm => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
                const temp = sectionFieldmaps[index].sortorder;
                sectionFieldmaps[index].sortorder = sectionFieldmaps[index - 1].sortorder;
                sectionFieldmaps[index - 1].sortorder = temp;
                this.render();
                this.updateOutput();
            }
        };
        
        const moveDownBtn = document.createElement("button");
        moveDownBtn.textContent = "↓";
        moveDownBtn.style.cssText = `
            padding: 6px 10px;
            background: white;
            color: #1F2937;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: 12px;
            font-family: 'Inter', sans-serif;
            cursor: pointer;
            ${index === totalCount - 1 ? "opacity: 0.5; cursor: not-allowed;" : ""}
        `;
        moveDownBtn.onclick = () => {
            if (index < totalCount - 1) {
                const sectionFieldmaps = this.fieldmaps.filter(fm => fm.sectionid === sectionId).sort((a, b) => a.sortorder - b.sortorder);
                const temp = sectionFieldmaps[index].sortorder;
                sectionFieldmaps[index].sortorder = sectionFieldmaps[index + 1].sortorder;
                sectionFieldmaps[index + 1].sortorder = temp;
                this.render();
                this.updateOutput();
            }
        };
        
        const editBtn = document.createElement("button");
        const primaryColorFieldMap = this.getPrimaryColor();
        editBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.3333 2.00001C11.5084 1.82491 11.7163 1.686 11.9447 1.59129C12.1731 1.49659 12.4173 1.44824 12.6633 1.44824C12.9094 1.44824 13.1536 1.49659 13.382 1.59129C13.6104 1.686 13.8183 1.82491 13.9933 2.00001C14.1684 2.1751 14.3073 2.383 14.402 2.61141C14.4967 2.83982 14.545 3.08401 14.545 3.33001C14.545 3.57601 14.4967 3.8202 14.402 4.04861C14.3073 4.27702 14.1684 4.48492 13.9933 4.66001L5.05333 13.6L1.33333 14.6667L2.4 10.9467L11.3333 2.00001Z" stroke="${primaryColorFieldMap}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        editBtn.title = "Edit";
        editBtn.style.cssText = `
            padding: 6px 12px;
            background: white;
            color: ${primaryColorFieldMap};
            border: none;
            border-radius: 4px;
            font-size: 12px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        editBtn.onmouseenter = () => {
            editBtn.style.backgroundColor = primaryColorFieldMap;
            editBtn.style.color = "white";
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", "white");
        };
        editBtn.onmouseleave = () => {
            editBtn.style.backgroundColor = "white";
            editBtn.style.color = primaryColorFieldMap;
            const svg = editBtn.querySelector("svg path");
            if (svg) svg.setAttribute("stroke", primaryColorFieldMap);
        };
        editBtn.onclick = () => {
            this.editingFieldMapId = fieldmap.fieldid;
            this.showFieldmapModal(sectionId);
        };
        
        const dangerColorFieldmap = this.getDangerColor();
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 4H14M12.6667 4V13.3333C12.6667 13.6869 12.5262 14.0261 12.2761 14.2761C12.0261 14.5262 11.6869 14.6667 11.3333 14.6667H4.66667C4.31305 14.6667 3.97391 14.5262 3.72386 14.2761C3.47381 14.0261 3.33333 13.6869 3.33333 13.3333V4M5.33333 4V2.66667C5.33333 2.31305 5.47381 1.97391 5.72386 1.72386C5.97391 1.47381 6.31305 1.33333 6.66667 1.33333H9.33333C9.68696 1.33333 10.0261 1.47381 10.2761 1.72386C10.5262 1.97391 10.6667 2.31305 10.6667 2.66667V4M6.66667 7.33333V11.3333M9.33333 7.33333V11.3333" stroke="${dangerColorFieldmap}" stroke-width="1.33333" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
        deleteBtn.title = "Delete";
        deleteBtn.style.cssText = `
            padding: 6px;
            background: white;
            border: 1px solid #E5E7EB;
            border-radius: 4px;
            font-size: 12px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        deleteBtn.onmouseenter = () => {
            deleteBtn.style.borderColor = dangerColorFieldmap;
            deleteBtn.style.backgroundColor = "#FFF5F5";
        };
        deleteBtn.onmouseleave = () => {
            deleteBtn.style.borderColor = "#E5E7EB";
            deleteBtn.style.backgroundColor = "white";
        };
        deleteBtn.onclick = async () => {
            if (await this.showConfirm(`Delete field map for "${fieldmap.fieldlabel}"?`)) {
                this.fieldmaps = this.fieldmaps.filter(fm => fm.fieldid !== fieldmap.fieldid);
                this.render();
                this.updateOutput();
            }
        };
        
        buttons.appendChild(moveUpBtn);
        buttons.appendChild(moveDownBtn);
        buttons.appendChild(editBtn);
        buttons.appendChild(deleteBtn);
        fieldmapItem.appendChild(buttons);
        
        return fieldmapItem;
    }

    // Show fieldmap modal (Type1: simpler - no separate Fields table, all properties in fieldmap)
    private showFieldmapModal(preSelectedSectionId?: string): void {
        const existingFieldmap = this.editingFieldMapId
            ? this.fieldmaps.find(fm => fm.fieldid === this.editingFieldMapId)
            : null;
        
        const defaultSectionId = preSelectedSectionId || (this.sections.length > 0 ? this.sections[0].sectionid : "");
        
        // Calculate initial sort order for new fieldmaps
        let initialSortOrder = 1;
        if (!existingFieldmap && defaultSectionId) {
            const existingMapsForSection = this.fieldmaps.filter(fm => fm.sectionid === defaultSectionId);
            initialSortOrder = existingMapsForSection.length > 0 ? Math.max(...existingMapsForSection.map(fm => fm.sortorder)) + 1 : 1;
        }
        
        const fieldmap: Partial<FieldMap> & { [key: string]: any } = existingFieldmap || {
            fieldid: this.generateGuid(),
            sectionid: defaultSectionId,
            fieldlabel: "",
            fieldtype: "text",
            options: null,
            hinttexts: null,
            unit: null,
            minvalue: null,
            maxvalue: null,
            isrequired: false,
            sortorder: initialSortOrder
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
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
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
        title.textContent = this.editingFieldMapId ? "Edit Field" : "Add Field";
        title.style.cssText = `
            margin: 0 0 24px 0;
            font-size: 20px;
            font-weight: 600;
            color: #1F2937;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        modalContent.appendChild(title);
        
        const formData: Partial<FieldMap> & { [key: string]: any } = { ...fieldmap };
        
        // Section selector
        const sectionDiv = document.createElement("div");
        sectionDiv.style.cssText = "margin-bottom: 20px;";
        
        const sectionLabel = document.createElement("label");
        sectionLabel.textContent = "Section *";
        sectionLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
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
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        // Show all sections (Type1 allows fields in any section)
        const allSections = [...this.sections].sort((a, b) => {
            // Sort by parent first, then sort order
            if (a.parentsectionid !== b.parentsectionid) {
                if (!a.parentsectionid) return -1;
                if (!b.parentsectionid) return 1;
            }
            return a.sortorder - b.sortorder;
        });
        
        allSections.forEach(section => {
            const option = document.createElement("option");
            option.value = section.sectionid;
            // Show parent section name for context if it's a sub-section
            const parentSection = section.parentsectionid ? this.sections.find(s => s.sectionid === section.parentsectionid) : null;
            const displayName = parentSection ? `${parentSection.sectionname} > ${section.sectionname}` : section.sectionname;
            option.textContent = displayName;
            if (String(formData.sectionid) === section.sectionid) {
                option.selected = true;
            }
            sectionSelect.appendChild(option);
        });
        
        sectionSelect.onchange = () => {
            formData.sectionid = sectionSelect.value;
            // Auto-calculate sort order when section changes (only for new fieldmaps, not when editing)
            if (!this.editingFieldMapId) {
                const existingMaps = this.fieldmaps.filter(fm => fm.sectionid === sectionSelect.value);
                formData.sortorder = existingMaps.length > 0 ? Math.max(...existingMaps.map(fm => fm.sortorder)) + 1 : 1;
            }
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
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        fieldLabelDiv.appendChild(fieldLabelLabel);
        
        const fieldLabelInput = document.createElement("input");
        fieldLabelInput.id = "fieldmap-fieldlabel";
        fieldLabelInput.type = "text";
        fieldLabelInput.value = String(formData.fieldlabel || "");
        fieldLabelInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        fieldLabelInput.oninput = () => {
            formData.fieldlabel = fieldLabelInput.value;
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
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        fieldTypeDiv.appendChild(fieldTypeLabel);
        
        const fieldTypeSelect = document.createElement("select");
        fieldTypeSelect.id = "fieldmap-fieldtype";
        fieldTypeSelect.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        FIELD_TYPES.forEach(type => {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type;
            if (String(formData.fieldtype || "text") === type) {
                option.selected = true;
            }
            fieldTypeSelect.appendChild(option);
        });
        
        fieldTypeSelect.onchange = () => {
            formData.fieldtype = fieldTypeSelect.value;
            // Show/hide additional fields based on field type
            this.updateFieldTypeDependentFields(modalContent, formData, fieldTypeSelect.value);
        };
        fieldTypeDiv.appendChild(fieldTypeSelect);
        modalContent.appendChild(fieldTypeDiv);
        
        // Additional fields container (options, hinttexts, unit, minvalue, maxvalue, isrequired)
        const additionalFieldsContainer = document.createElement("div");
        additionalFieldsContainer.id = "additional-fields-container";
        modalContent.appendChild(additionalFieldsContainer);
        
        // Initial update of dependent fields
        this.updateFieldTypeDependentFields(modalContent, formData, String(formData.fieldtype || "text"));
        
        // Set initial values for additional fields
        this.setAdditionalFieldValues(modalContent, formData);
        
        // Declare addAnotherBtn variable early
        let addAnotherBtn: HTMLButtonElement | null = null;
        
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
        
        // Helper function to save the current fieldmap
        const saveCurrentFieldmap = async (closeModal: boolean = true): Promise<boolean> => {
            // Read values from UI inputs
            const sectionSelect = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
            const fieldLabelInput = modalContent.querySelector("#fieldmap-fieldlabel") as HTMLInputElement;
            const fieldTypeSelect = modalContent.querySelector("#fieldmap-fieldtype") as HTMLSelectElement;
            
            if (!sectionSelect || !sectionSelect.value) {
                await this.showAlert("Please select a section");
                return false;
            }
            
            if (!fieldLabelInput || !fieldLabelInput.value.trim()) {
                await this.showAlert("Please fill in Field Label");
                return false;
            }
            
            if (!fieldTypeSelect || !fieldTypeSelect.value) {
                await this.showAlert("Please select a Field Type");
                return false;
            }
            
            const sectionId = sectionSelect.value;
            const fieldLabel = fieldLabelInput.value.trim();
            const fieldType = fieldTypeSelect.value;
            
            // Read additional field properties from UI
            let options: string | null = null;
            let hinttexts: string | null = null;
            let unit: string | null = null;
            let minvalue: string | null = null;
            let maxvalue: string | null = null;
            let isrequired: boolean = false;
            
            // Read options (for choice, dropdown, or master type)
            if (fieldType === "choice" || fieldType === "dropdown") {
                const optionsInput = modalContent.querySelector("#fieldmap-options") as HTMLInputElement;
                if (optionsInput && optionsInput.value.trim()) {
                    options = optionsInput.value.trim();
                }
            } else if (fieldType === "master") {
                const masterSelect = modalContent.querySelector("#fieldmap-master-category") as HTMLSelectElement;
                if (masterSelect && masterSelect.value) {
                    options = masterSelect.value; // Store category name in options for master type
                } else {
                    await this.showAlert("Please select a master item category");
                    return false;
                }
            }
            
            // Read hinttexts
            const hinttextsInput = modalContent.querySelector("#fieldmap-hinttexts") as HTMLInputElement;
            if (hinttextsInput && hinttextsInput.value.trim()) {
                hinttexts = hinttextsInput.value.trim();
            }
            
            // Read unit (for number)
            if (fieldType === "number") {
                const unitInput = modalContent.querySelector("#fieldmap-unit") as HTMLInputElement;
                if (unitInput && unitInput.value.trim()) {
                    unit = unitInput.value.trim();
                }
                
                const minValueInput = modalContent.querySelector("#fieldmap-minvalue") as HTMLInputElement;
                if (minValueInput && minValueInput.value.trim()) {
                    minvalue = minValueInput.value.trim();
                }
                
                const maxValueInput = modalContent.querySelector("#fieldmap-maxvalue") as HTMLInputElement;
                if (maxValueInput && maxValueInput.value.trim()) {
                    maxvalue = maxValueInput.value.trim();
                }
            }
            
            // Read isrequired
            const requiredCheckbox = modalContent.querySelector("#fieldmap-isrequired") as HTMLInputElement;
            if (requiredCheckbox) {
                isrequired = requiredCheckbox.checked;
            }
            
            // Calculate sort order
            const existingMaps = this.fieldmaps.filter(fm => fm.sectionid === sectionId);
            let sortOrder: number;
            if (this.editingFieldMapId) {
                const existingMap = this.fieldmaps.find(fm => fm.fieldid === this.editingFieldMapId);
                sortOrder = existingMap?.sortorder || 1;
            } else {
                sortOrder = existingMaps.length > 0 ? Math.max(...existingMaps.map(fm => fm.sortorder)) + 1 : 1;
            }
            
            const fieldmapData: FieldMap = {
                fieldid: this.editingFieldMapId || this.generateGuid(),
                sectionid: sectionId,
                fieldlabel: fieldLabel,
                fieldtype: fieldType,
                options: options,
                hinttexts: hinttexts,
                unit: unit,
                minvalue: minvalue,
                maxvalue: maxvalue,
                isrequired: isrequired,
                sortorder: sortOrder
            };
            
            if (this.editingFieldMapId) {
                const index = this.fieldmaps.findIndex(fm => fm.fieldid === this.editingFieldMapId);
                this.fieldmaps[index] = fieldmapData;
            } else {
                this.fieldmaps.push(fieldmapData);
            }
            
            // Update output immediately
            this.updateOutput();
            return true;
        };
        
        // Save button
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.style.cssText = `
            padding: 8px 16px;
            background: ${this.getPrimaryColor()};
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
            if (await saveCurrentFieldmap(true)) {
                document.body.removeChild(modal);
                this.editingFieldMapId = null;
                this.render();
            }
        };
        
        // Add Another button (only show when creating new fieldmap, not editing)
        if (!this.editingFieldMapId) {
            addAnotherBtn = document.createElement("button");
            addAnotherBtn.textContent = "Save & Add Another";
            addAnotherBtn.style.cssText = `
                padding: 8px 16px;
                background: #107c10;
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                transition: opacity 0.2s ease;
            `;
            addAnotherBtn.onmouseenter = () => {
                if (addAnotherBtn) addAnotherBtn.style.opacity = "0.9";
            };
            addAnotherBtn.onmouseleave = () => {
                if (addAnotherBtn) addAnotherBtn.style.opacity = "1";
            };
            addAnotherBtn.onclick = async () => {
                if (await saveCurrentFieldmap(false)) {
                    // Reset form for another fieldmap
                    const sectionSelect = modalContent.querySelector("#fieldmap-section-select") as HTMLSelectElement;
                    const fieldLabelInput = modalContent.querySelector("#fieldmap-fieldlabel") as HTMLInputElement;
                    const fieldTypeSelect = modalContent.querySelector("#fieldmap-fieldtype") as HTMLSelectElement;
                    
                    // Clear field label
                    if (fieldLabelInput) fieldLabelInput.value = "";
                    
                    // Reset to default field type
                    if (fieldTypeSelect) {
                        fieldTypeSelect.value = "text";
                        formData.fieldtype = "text";
                        this.updateFieldTypeDependentFields(modalContent, formData, "text");
                    }
                    
                    // Update sort order for the current section
                    if (sectionSelect && sectionSelect.value) {
                        const existingMaps = this.fieldmaps.filter(fm => fm.sectionid === sectionSelect.value);
                        formData.sortorder = existingMaps.length > 0 ? Math.max(...existingMaps.map(fm => fm.sortorder)) + 1 : 1;
                    }
                    
                    // Reset formData
                    formData.fieldlabel = "";
                    formData.fieldtype = "text";
                    formData.options = null;
                    formData.hinttexts = null;
                    formData.unit = null;
                    formData.minvalue = null;
                    formData.maxvalue = null;
                    formData.isrequired = false;
                    
                    // Focus on field label input
                    if (fieldLabelInput) fieldLabelInput.focus();
                    
                    // Re-render to show updated fieldmaps list
                    this.render();
                }
            };
            buttons.appendChild(addAnotherBtn);
        }
        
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
        
        // Focus on first input
        const firstInput = modalContent.querySelector("select, input") as HTMLElement;
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }

    // Update field type dependent fields visibility
    private updateFieldTypeDependentFields(container: HTMLElement, formData: any, fieldType: string): void {
        const additionalFieldsContainer = container.querySelector("#additional-fields-container") as HTMLDivElement;
        if (!additionalFieldsContainer) return;
        
        additionalFieldsContainer.innerHTML = "";
        
        // Options field (for choice, dropdown, master)
        if (fieldType === "choice" || fieldType === "dropdown") {
            const optionsDiv = document.createElement("div");
            optionsDiv.style.cssText = "margin-bottom: 20px;";
            
            const optionsLabel = document.createElement("label");
            optionsLabel.textContent = fieldType === "choice" ? "Options (comma-separated) *" : "Options (comma-separated) *";
            optionsLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1F2937;
                font-size: 14px;
                text-align: left;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            optionsDiv.appendChild(optionsLabel);
            
            const optionsInput = document.createElement("input");
            optionsInput.id = "fieldmap-options";
            optionsInput.type = "text";
            optionsInput.placeholder = "Option1, Option2, Option3";
            optionsInput.value = String(formData.options || "");
            optionsInput.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            optionsInput.oninput = () => {
                formData.options = optionsInput.value || null;
            };
            optionsDiv.appendChild(optionsInput);
            additionalFieldsContainer.appendChild(optionsDiv);
        } else if (fieldType === "master") {
            // Master category selector
            const masterDiv = document.createElement("div");
            masterDiv.style.cssText = "margin-bottom: 20px;";
            
            const masterLabel = document.createElement("label");
            masterLabel.textContent = "Master Item Category *";
            masterLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1F2937;
                font-size: 14px;
                text-align: left;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            masterDiv.appendChild(masterLabel);
            
            const masterSelect = document.createElement("select");
            masterSelect.id = "fieldmap-master-category";
            masterSelect.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            
            const masterItemsList = this.masterItems
                .split(",")
                .map(item => item.trim())
                .filter(item => item.length > 0);
            
            if (masterItemsList.length === 0) {
                const noOption = document.createElement("option");
                noOption.value = "";
                noOption.textContent = "No master items available. Add master items in Template Details.";
                noOption.disabled = true;
                masterSelect.appendChild(noOption);
            } else {
                // Add empty option
                const emptyOption = document.createElement("option");
                emptyOption.value = "";
                emptyOption.textContent = "-- Select Master Item --";
                if (!formData.options) {
                    emptyOption.selected = true;
                }
                masterSelect.appendChild(emptyOption);
                
                // Add master items as options
                masterItemsList.forEach(item => {
                    const option = document.createElement("option");
                    option.value = item;
                    option.textContent = item;
                    if (formData.options === item) {
                        option.selected = true;
                    }
                    masterSelect.appendChild(option);
                });
            }
            
            masterSelect.onchange = () => {
                formData.options = masterSelect.value || null;
            };
            masterDiv.appendChild(masterSelect);
            additionalFieldsContainer.appendChild(masterDiv);
        }
        
        // Unit, Min Value, Max Value (for number)
        if (fieldType === "number") {
            // Unit
            const unitDiv = document.createElement("div");
            unitDiv.style.cssText = "margin-bottom: 20px;";
            
            const unitLabel = document.createElement("label");
            unitLabel.textContent = "Unit (optional)";
            unitLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1F2937;
                font-size: 14px;
                text-align: left;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            unitDiv.appendChild(unitLabel);
            
            const unitInput = document.createElement("input");
            unitInput.id = "fieldmap-unit";
            unitInput.type = "text";
            unitInput.placeholder = "e.g., kg, L, cm";
            unitInput.value = String(formData.unit || "");
            unitInput.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            unitInput.oninput = () => {
                formData.unit = unitInput.value || null;
            };
            unitDiv.appendChild(unitInput);
            additionalFieldsContainer.appendChild(unitDiv);
            
            // Min Value
            const minValueDiv = document.createElement("div");
            minValueDiv.style.cssText = "margin-bottom: 20px;";
            
            const minValueLabel = document.createElement("label");
            minValueLabel.textContent = "Min Value (optional)";
            minValueLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1F2937;
                font-size: 14px;
                text-align: left;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            minValueDiv.appendChild(minValueLabel);
            
            const minValueInput = document.createElement("input");
            minValueInput.id = "fieldmap-minvalue";
            minValueInput.type = "number";
            minValueInput.placeholder = "Minimum value";
            minValueInput.value = String(formData.minvalue || "");
            minValueInput.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            minValueInput.oninput = () => {
                formData.minvalue = minValueInput.value || null;
            };
            minValueDiv.appendChild(minValueInput);
            additionalFieldsContainer.appendChild(minValueDiv);
            
            // Max Value
            const maxValueDiv = document.createElement("div");
            maxValueDiv.style.cssText = "margin-bottom: 20px;";
            
            const maxValueLabel = document.createElement("label");
            maxValueLabel.textContent = "Max Value (optional)";
            maxValueLabel.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-weight: 600;
                color: #1F2937;
                font-size: 14px;
                text-align: left;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            maxValueDiv.appendChild(maxValueLabel);
            
            const maxValueInput = document.createElement("input");
            maxValueInput.id = "fieldmap-maxvalue";
            maxValueInput.type = "number";
            maxValueInput.placeholder = "Maximum value";
            maxValueInput.value = String(formData.maxvalue || "");
            maxValueInput.style.cssText = `
                width: 100%;
                height: 38px;
                padding: 5px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            `;
            maxValueInput.oninput = () => {
                formData.maxvalue = maxValueInput.value || null;
            };
            maxValueDiv.appendChild(maxValueInput);
            additionalFieldsContainer.appendChild(maxValueDiv);
        }
        
        // Hint Texts (for all field types)
        const hinttextsDiv = document.createElement("div");
        hinttextsDiv.style.cssText = "margin-bottom: 20px;";
        
        const hinttextsLabel = document.createElement("label");
        hinttextsLabel.textContent = "Hint Texts (optional)";
        hinttextsLabel.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #1F2937;
            font-size: 14px;
            text-align: left;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        hinttextsDiv.appendChild(hinttextsLabel);
        
        const hinttextsInput = document.createElement("input");
        hinttextsInput.id = "fieldmap-hinttexts";
        hinttextsInput.type = "text";
        hinttextsInput.placeholder = "Helpful hint text for users";
        hinttextsInput.value = String(formData.hinttexts || "");
        hinttextsInput.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 5px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: 14px;
            box-sizing: border-box;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        hinttextsInput.oninput = () => {
            formData.hinttexts = hinttextsInput.value || null;
        };
        hinttextsDiv.appendChild(hinttextsInput);
        additionalFieldsContainer.appendChild(hinttextsDiv);
        
        // Is Required checkbox (for all field types)
        const requiredDiv = document.createElement("div");
        requiredDiv.style.cssText = "margin-bottom: 20px;";
        
        const requiredLabel = document.createElement("label");
        requiredLabel.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 600;
            color: #1F2937;
            font-size: 14px;
            cursor: pointer;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        `;
        
        const requiredCheckbox = document.createElement("input");
        requiredCheckbox.id = "fieldmap-isrequired";
        requiredCheckbox.type = "checkbox";
        requiredCheckbox.checked = formData.isrequired === true || formData.isrequired === 1 || String(formData.isrequired) === "1";
        requiredCheckbox.style.cssText = `
            width: 18px;
            height: 18px;
            cursor: pointer;
        `;
        requiredCheckbox.onchange = () => {
            formData.isrequired = requiredCheckbox.checked;
        };
        
        requiredLabel.appendChild(requiredCheckbox);
        requiredLabel.appendChild(document.createTextNode("Required Field"));
        requiredDiv.appendChild(requiredLabel);
        additionalFieldsContainer.appendChild(requiredDiv);
    }

    // Set additional field values from formData
    private setAdditionalFieldValues(container: HTMLElement, formData: any): void {
        // Options
        const optionsInput = container.querySelector("#fieldmap-options") as HTMLInputElement;
        if (optionsInput && formData.options) {
            optionsInput.value = String(formData.options);
        }
        
        // Master category
        const masterSelect = container.querySelector("#fieldmap-master-category") as HTMLSelectElement;
        if (masterSelect && formData.options) {
            masterSelect.value = String(formData.options);
        }
        
        // Unit
        const unitInput = container.querySelector("#fieldmap-unit") as HTMLInputElement;
        if (unitInput && formData.unit) {
            unitInput.value = String(formData.unit);
        }
        
        // Min Value
        const minValueInput = container.querySelector("#fieldmap-minvalue") as HTMLInputElement;
        if (minValueInput && formData.minvalue) {
            minValueInput.value = String(formData.minvalue);
        }
        
        // Max Value
        const maxValueInput = container.querySelector("#fieldmap-maxvalue") as HTMLInputElement;
        if (maxValueInput && formData.maxvalue) {
            maxValueInput.value = String(formData.maxvalue);
        }
        
        // Hint Texts
        const hinttextsInput = container.querySelector("#fieldmap-hinttexts") as HTMLInputElement;
        if (hinttextsInput && formData.hinttexts) {
            hinttextsInput.value = String(formData.hinttexts);
        }
        
        // Is Required
        const requiredCheckbox = container.querySelector("#fieldmap-isrequired") as HTMLInputElement;
        if (requiredCheckbox) {
            requiredCheckbox.checked = formData.isrequired === true || formData.isrequired === 1 || String(formData.isrequired) === "1";
        }
    }

    // Update output properties
    private updateOutput(): void {
        this.notifyOutputChanged();
    }

    // Custom styled alert dialog matching theme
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
            okBtn.style.cssText = `
                padding: 8px 16px;
                background: ${this.getPrimaryColor()};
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

    // Custom styled confirm dialog matching theme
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
            confirmBtn.style.cssText = `
                padding: 8px 16px;
                background: ${this.getPrimaryColor()};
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
            
            // Close on background click (resolves to false)
            modal.onclick = (e) => {
                if (e.target === modal) {
                    document.body.removeChild(modal);
                    resolve(false);
                }
            };
            
            // Focus on cancel button
            setTimeout(() => cancelBtn.focus(), 100);
        });
    }
}