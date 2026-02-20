import { IInputs, IOutputs } from "./generated/ManifestTypes";

interface HeaderField {
    type: "Text" | "Master" | "Dropdown" | "Date" | "Boolean";
    data: string | string[] | boolean | null;
}

interface HeaderFields {
    [key: string]: HeaderField;
}

export class ALM_FormHeaderV1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private headerFields: HeaderFields = {};
    private lastHeaderFieldsJson: string = "";
    private masterDataCache: { [category: string]: string[] } = {};
    private masterItemsJson: string = "";
    private lastMasterItemsJson: string = "";
    private fieldValues: { [fieldName: string]: string | boolean | null } = {};
    private lastValuesJson: string = "";
    private fieldCount: number = 0;
    private rowCount: number = 0;
    private lastAllocatedWidth: number = 0;
    private lastDisplayMode: string = "";
    private lastFontSize: number = -1;

    private get isViewMode(): boolean {
        const mode = this.getParameterString(this.context?.parameters?.displayMode).trim().toLowerCase();
        return mode === "view" || mode === "readonly";
    }

    private get fontSize(): number {
        const raw = this.getParameterString(this.context?.parameters?.fontSize).trim() || "";
        if (!raw) return 10;
        const n = parseInt(raw, 10);
        return (isNaN(n) || n < 6 || n > 72) ? 10 : n;
    }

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
            background: #ffffff;
            box-sizing: border-box;
            overflow: hidden;
        `;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const headerFieldsJson = this.getParameterString(context.parameters.headerFieldsJson);
        const masterItemsJson = this.getParameterString(context.parameters.masterItemsJson);
        const valuesJson = this.getParameterString(context.parameters.valuesJson);
        
        let shouldRender = false;
        
        // Parse header fields first (needed for normalization)
        if (headerFieldsJson !== this.lastHeaderFieldsJson) {
            this.lastHeaderFieldsJson = headerFieldsJson;
            this.parseHeaderFields(headerFieldsJson);
            shouldRender = true;
        }
        
        // Update master items if changed
        if (masterItemsJson !== this.lastMasterItemsJson) {
            this.lastMasterItemsJson = masterItemsJson;
            this.parseMasterItems(masterItemsJson);
            shouldRender = true; // Re-render to update master dropdowns
        }
        
        // Update field values if changed (normalize after header fields are parsed)
        if (valuesJson !== this.lastValuesJson) {
            this.lastValuesJson = valuesJson;
            this.parseFieldValues(valuesJson);
            shouldRender = true; // Re-render to update field values
        }
        
        // Re-render if display mode or fontSize changed
        const displayMode = this.getParameterString(context.parameters.displayMode);
        const fontSize = this.fontSize;
        if (displayMode !== this.lastDisplayMode || fontSize !== this.lastFontSize) {
            this.lastDisplayMode = displayMode;
            this.lastFontSize = fontSize;
            shouldRender = true;
        }
        
        if (shouldRender) {
            this.render();
        }

        // Update container dimensions
        const width = context.mode.allocatedWidth;
        const height = context.mode.allocatedHeight;
        
        if (width > 0) {
            this.container.style.width = `${width}px`;
        }
        if (height > 0) {
            this.container.style.height = `${height}px`;
        }

        // Recompute row count when width or field count changes (matches grid: minmax(280px, 1fr), gap 20px)
        const prevRowCount = this.rowCount;
        const availableWidth = this.getGridAvailableWidth(width);
        this.computeRowCount(availableWidth);
        if (this.rowCount !== prevRowCount) {
            this.updateOutput();
        }
    }

    /**
     * Gets the width available for the grid (used to compute columns/rows).
     * Uses allocatedWidth when valid; otherwise reads the rendered grid width from DOM.
     * If still unknown, uses a desktop fallback so we don't report 1 column (12 rows) before layout.
     */
    private getGridAvailableWidth(allocatedWidth: number): number {
        if (allocatedWidth > 80) {
            return allocatedWidth - 80; // card margin 20+20, padding 20+20
        }
        const grid = this.container?.querySelector("[data-header-grid]") as HTMLElement | null;
        if (grid?.clientWidth && grid.clientWidth > 0) {
            return grid.clientWidth;
        }
        // Fallback when host hasn't provided width yet (e.g. Power Apps): assume desktop so row count isn't 12
        return 900;
    }

    /**
     * Computes how many rows the header grid uses at the current width.
     * Matches CSS: grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px.
     */
    private computeRowCount(availableWidth: number): void {
        this.lastAllocatedWidth = availableWidth;
        const n = this.fieldCount;
        if (n <= 0) {
            this.rowCount = 0;
            return;
        }
        const minColWidth = 280;
        const gap = 20;
        const columns = Math.max(1, Math.floor((availableWidth + gap) / (minColWidth + gap)));
        this.rowCount = Math.ceil(n / columns);
    }

    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        if (parameter.raw === null || parameter.raw === undefined) return "";
        return String(parameter.raw);
    }

    private parseHeaderFields(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.headerFields = {};
                this.fieldCount = 0;
                this.updateOutput();
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.headerFields = parsed || {};
            
            // Calculate and update field count
            this.fieldCount = Object.keys(this.headerFields).length;
            
            // Normalize all header fields to ensure they have default data values
            this.normalizeHeaderFields();
            
            // Normalize field values to ensure all fields are present
            this.normalizeFieldValues();
            
            // Update output to reflect the new field count
            this.updateOutput();
        } catch (error) {
            console.error("Error parsing header fields JSON:", error);
            this.headerFields = {};
            this.fieldCount = 0;
            this.updateOutput();
        }
    }

    private parseMasterItems(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.masterDataCache = {};
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.masterDataCache = {};
            
            // Parse master items structure: { "CategoryName": { "Items": [...] } }
            Object.keys(parsed).forEach((category) => {
                const categoryData = parsed[category];
                if (categoryData && categoryData.Items && Array.isArray(categoryData.Items)) {
                    // Extract string values from Items array
                    this.masterDataCache[category] = categoryData.Items
                        .map((item: any) => {
                            // If item is an object, extract a display value, otherwise use the string
                            if (typeof item === "string") {
                                return item;
                            } else if (typeof item === "object" && item !== null) {
                                // Try to find a common property like "name", "value", or "text"
                                return item.name || item.value || item.text || JSON.stringify(item);
                            }
                            return String(item);
                        })
                        .filter((item: string) => item && item.trim() !== "");
                }
            });
        } catch (error) {
            console.error("Error parsing master items JSON:", error);
            this.masterDataCache = {};
        }
    }

    private parseFieldValues(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.fieldValues = {};
                // Normalize to ensure all fields have default values
                this.normalizeFieldValues();
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.fieldValues = parsed || {};
            // Normalize to ensure all fields are present
            this.normalizeFieldValues();
        } catch (error) {
            console.error("Error parsing field values JSON:", error);
            this.fieldValues = {};
            this.normalizeFieldValues();
        }
    }

    private render(): void {
        // Clear container
        this.container.innerHTML = "";

        // Add Inter font if not already loaded
        if (!document.head.querySelector('style[data-inter-font-header]')) {
            const fontStyle = document.createElement("style");
            fontStyle.setAttribute("data-inter-font-header", "true");
            
            let fontBasePath = "./assets/Inter/static/";
            try {
                const scripts = document.getElementsByTagName('script');
                if (scripts.length > 0) {
                    const scriptSrc = scripts[scripts.length - 1].src;
                    if (scriptSrc) {
                        const baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));
                        fontBasePath = baseUrl + "/assets/Inter/static/";
                    }
                }
            } catch (e) {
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

        // Main card container
        const cardContainer = document.createElement("div");
        cardContainer.style.cssText = `
            background: white;
            border: 0.5px solid #E5E7EB;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            margin: 10px 20px;
            overflow: hidden;
        `;

        const fieldsContainer = document.createElement("div");
        fieldsContainer.setAttribute("data-header-grid", "true");
        fieldsContainer.style.cssText = `
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 20px;
            padding: 20px;
            align-items: start;
            width: 100%;
            box-sizing: border-box;
        `;

        const fieldKeys = Object.keys(this.headerFields);
        
        if (fieldKeys.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.textContent = "No header fields configured";
            emptyMessage.style.cssText = `
                padding: 20px;
                color: #9CA3AF;
                font-style: italic;
                font-family: 'Inter', sans-serif;
                text-align: center;
            `;
            cardContainer.appendChild(emptyMessage);
            this.container.appendChild(cardContainer);
            return;
        }

        fieldKeys.forEach((fieldName) => {
            const field = this.headerFields[fieldName];
            const fieldContainer = this.createFieldContainer(fieldName, field);
            fieldsContainer.appendChild(fieldContainer);
        });

        cardContainer.appendChild(fieldsContainer);
        this.container.appendChild(cardContainer);
    }

    private createFieldContainer(fieldName: string, field: HeaderField): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = `
            display: flex;
            flex-direction: column;
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
        `;

        // Label
        const label = document.createElement("label");
        label.textContent = this.formatFieldName(fieldName);
        label.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color:#6A7282;
            font-size: ${this.fontSize}px;
            text-align: left;
            font-family: 'Inter', sans-serif;
        `;
        container.appendChild(label);

        // Input based on type
        const input = this.createInput(fieldName, field);
        container.appendChild(input);

        return container;
    }

    private formatFieldName(name: string): string {
        // Convert camelCase/PascalCase to Title Case
        return name
            .replace(/([A-Z])/g, " $1")
            .replace(/^./, (str) => str.toUpperCase())
            .trim();
    }

    private createInput(fieldName: string, field: HeaderField): HTMLElement {
        switch (field.type) {
            case "Text":
                return this.createTextInput(fieldName, field);
            case "Master":
                return this.createMasterInput(fieldName, field);
            case "Dropdown":
                return this.createDropdownInput(fieldName, field);
            case "Date":
                return this.createDateInput(fieldName, field);
            case "Boolean":
                return this.createBooleanInput(fieldName, field);
            default:
                return this.createTextInput(fieldName, field);
        }
    }

    private createTextInput(fieldName: string, field: HeaderField): HTMLInputElement {
        const input = document.createElement("input");
        input.type = "text";
        // Use value from fieldValues if provided, otherwise fall back to data
        const initialValue = this.fieldValues[fieldName] !== undefined
            ? (typeof this.fieldValues[fieldName] === "string" ? this.fieldValues[fieldName] as string : "")
            : (typeof field.data === "string" ? field.data : "");
        input.value = initialValue || "";
        input.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 12px 16px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${this.isViewMode ? "#F5F5F7" : "#faf9f7"};
            text-align: left;
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;
        input.readOnly = this.isViewMode;

        if (!this.isViewMode) input.addEventListener("input", () => {
            this.headerFields[fieldName].data = input.value;
            this.fieldValues[fieldName] = input.value;
            this.updateOutput();
        });

        if (!this.isViewMode) {
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
                input.style.boxShadow = "0 0 0 3px rgba(0, 70, 135, 0.1)";
                input.style.outline = "none";
            });
            input.addEventListener("blur", () => {
                input.style.borderColor = "#E5E7EB";
                input.style.boxShadow = "none";
            });
        }

        return input;
    }

    private createMasterInput(fieldName: string, field: HeaderField): HTMLDivElement {
        const wrapper = document.createElement("div");
        wrapper.style.cssText = `
            position: relative;
            width: 100%;
        `;

        const input = document.createElement("input");
        input.type = "text";
        // Use value from fieldValues if provided, otherwise fall back to data
        const initialValue = this.fieldValues[fieldName] !== undefined
            ? (typeof this.fieldValues[fieldName] === "string" ? this.fieldValues[fieldName] as string : "")
            : (typeof field.data === "string" ? field.data : "");
        input.value = initialValue || "";
        input.setAttribute("autocomplete", "off");
        input.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 12px 16px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${this.isViewMode ? "#F5F5F7" : "#faf9f7"};
            text-align: left;
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;
        input.readOnly = this.isViewMode;

        const dropdown = document.createElement("div");
        dropdown.style.cssText = `
            position: absolute;
            top: 100%;
            left: 0;
            right: 0;
            background: #faf9f7;
            border: 1px solid #E5E7EB;
            border-top: none;
            border-radius: 0 0 8px 8px;
            max-height: 200px;
            overflow-y: auto;
            z-index: 1000;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
            margin-top: 4px;
        `;

        const category = typeof field.data === "string" ? field.data : "";
        let masterOptions: string[] = [];

        // Initialize master data cache if needed
        if (category && !this.masterDataCache[category]) {
            // For now, we'll use placeholder data. In a real scenario, this would come from an API
            // You can extend this to fetch from a master data source
            this.masterDataCache[category] = this.getMasterDataForCategory(category);
        }

        if (category && this.masterDataCache[category]) {
            masterOptions = this.masterDataCache[category];
        }

        const updateDropdown = (filter: string = "") => {
            dropdown.innerHTML = "";
            const filtered = masterOptions.filter(option =>
                option.toLowerCase().includes(filter.toLowerCase())
            );

            if (filtered.length === 0 && filter) {
                const noResults = document.createElement("div");
                noResults.textContent = "No results found";
                noResults.style.cssText = `
                    padding: 10px 16px;
                    color: #9CA3AF;
                    font-style: italic;
                    font-family: 'Inter', sans-serif;
                    font-size: ${this.fontSize}px;
                `;
                dropdown.appendChild(noResults);
            } else {
                filtered.forEach((option) => {
                    const optionDiv = document.createElement("div");
                    optionDiv.textContent = option;
                    optionDiv.style.cssText = `
                        padding: 10px 16px;
                        cursor: pointer;
                        font-size: ${this.fontSize}px;
                        font-family: 'Inter', sans-serif;
                        color: #1F2937;
                        transition: background-color 0.15s ease;
                    `;

                    optionDiv.addEventListener("mouseenter", () => {
                        optionDiv.style.backgroundColor = "#F5F5F7";
                    });

                    optionDiv.addEventListener("mouseleave", () => {
                        optionDiv.style.backgroundColor = "transparent";
                    });

                    optionDiv.addEventListener("click", () => {
                        input.value = option;
                        this.headerFields[fieldName].data = option;
                        this.fieldValues[fieldName] = option;
                        dropdown.style.display = "none";
                        this.updateOutput();
                    });

                    dropdown.appendChild(optionDiv);
                });
            }
        };

        if (!this.isViewMode) {
            input.addEventListener("input", () => {
                const value = input.value;
                updateDropdown(value);
                if (value && masterOptions.length > 0) {
                    dropdown.style.display = "block";
                } else {
                    dropdown.style.display = "none";
                }
                this.headerFields[fieldName].data = value;
                this.fieldValues[fieldName] = value;
                this.updateOutput();
            });
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
                input.style.boxShadow = "0 0 0 3px rgba(0, 70, 135, 0.1)";
                input.style.outline = "none";
                if (masterOptions.length > 0) {
                    updateDropdown(input.value);
                    dropdown.style.display = "block";
                }
            });
            input.addEventListener("blur", () => {
                setTimeout(() => {
                    dropdown.style.display = "none";
                }, 200);
                input.style.borderColor = "#E5E7EB";
                input.style.boxShadow = "none";
            });
        } else {
            dropdown.style.display = "none";
        }

        if (!this.isViewMode) input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                const value = input.value.trim();
                if (value && !masterOptions.includes(value)) {
                    // Add to cache for this session
                    if (!this.masterDataCache[category]) {
                        this.masterDataCache[category] = [];
                    }
                    this.masterDataCache[category].push(value);
                    masterOptions = this.masterDataCache[category];
                }
                dropdown.style.display = "none";
                e.preventDefault();
            }
        });

        wrapper.appendChild(input);
        wrapper.appendChild(dropdown);

        return wrapper;
    }

    private getMasterDataForCategory(category: string): string[] {
        // First check if we have master items from the input property
        if (this.masterDataCache[category]) {
            return this.masterDataCache[category];
        }
        
        // Fallback to placeholder data if master items not provided
        const examples: { [key: string]: string[] } = {
            "Departments": ["HR", "IT", "Finance", "Operations", "Sales", "Marketing"],
            "Locations": ["New York", "London", "Tokyo", "Sydney", "Paris"],
            "Status": ["Active", "Inactive", "Pending", "Approved"]
        };

        return examples[category] || [];
    }

    private createDropdownInput(fieldName: string, field: HeaderField): HTMLSelectElement {
        const select = document.createElement("select");
        const options = Array.isArray(field.data) ? field.data : [];
        // Use value from fieldValues if provided, otherwise fall back to data
        const currentValue = this.fieldValues[fieldName] !== undefined
            ? (typeof this.fieldValues[fieldName] === "string" ? this.fieldValues[fieldName] as string : "")
            : (typeof field.data === "string" ? field.data : "");

        select.style.cssText = `
            width: 100%;
            min-height: 42px;
            height: 42px;
            padding: 10px 16px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            line-height: 1.4;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${this.isViewMode ? "#F5F5F7" : "#faf9f7"};
            cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
            text-align: left;
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
        `;
        select.disabled = this.isViewMode;

        // Add empty option
        const emptyOption = document.createElement("option");
        emptyOption.value = "";
        emptyOption.textContent = "-- Select --";
        select.appendChild(emptyOption);

        // Add options from data array
        options.forEach((option) => {
            const optionElement = document.createElement("option");
            optionElement.value = option;
            optionElement.textContent = option;
            if (option === currentValue) {
                optionElement.selected = true;
            }
            select.appendChild(optionElement);
        });

        if (!this.isViewMode) {
            select.addEventListener("change", () => {
                this.headerFields[fieldName].data = select.value;
                this.fieldValues[fieldName] = select.value;
                this.updateOutput();
            });
            select.addEventListener("focus", () => {
                select.style.borderColor = "#004687";
                select.style.boxShadow = "0 0 0 3px rgba(0, 70, 135, 0.1)";
                select.style.outline = "none";
            });
            select.addEventListener("blur", () => {
                select.style.borderColor = "#E5E7EB";
                select.style.boxShadow = "none";
            });
        }

        return select;
    }

    private createDateInput(fieldName: string, field: HeaderField): HTMLInputElement {
        const input = document.createElement("input");
        input.type = "date";
        
        // Use value from fieldValues if provided, otherwise fall back to data
        const dateValue = this.fieldValues[fieldName] !== undefined
            ? (typeof this.fieldValues[fieldName] === "string" ? this.fieldValues[fieldName] as string : null)
            : (typeof field.data === "string" ? field.data : null);
        
        // Convert to date format (YYYY-MM-DD)
        if (dateValue) {
            const date = new Date(dateValue);
            if (!isNaN(date.getTime())) {
                input.value = date.toISOString().split("T")[0];
            }
        }

        input.style.cssText = `
            width: 100%;
            height: 38px;
            padding: 12px 16px;
            border: 1px solid #E5E7EB;
            border-radius: 8px;
            font-size: ${this.fontSize}px;
            box-sizing: border-box;
            font-family: 'Inter', sans-serif;
            transition: all 0.2s ease;
            background: ${this.isViewMode ? "#F5F5F7" : "#faf9f7"};
            text-align: left;
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;
        input.readOnly = this.isViewMode;

        if (!this.isViewMode) {
            input.addEventListener("change", () => {
                this.headerFields[fieldName].data = input.value || null;
                this.fieldValues[fieldName] = input.value || null;
                this.updateOutput();
            });
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
                input.style.boxShadow = "0 0 0 3px rgba(0, 70, 135, 0.1)";
                input.style.outline = "none";
            });
            input.addEventListener("blur", () => {
                input.style.borderColor = "#E5E7EB";
                input.style.boxShadow = "none";
            });
        }

        return input;
    }

    private createBooleanInput(fieldName: string, field: HeaderField): HTMLDivElement {
        const wrapper = document.createElement("div");
        wrapper.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: flex-start;
            height: 32px;
            width: 100%;
        `;

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        // Use value from fieldValues if provided, otherwise fall back to data
        const initialValue = this.fieldValues[fieldName] !== undefined
            ? (typeof this.fieldValues[fieldName] === "boolean" ? this.fieldValues[fieldName] as boolean : false)
            : (typeof field.data === "boolean" ? field.data : false);
        checkbox.checked = initialValue;
        checkbox.disabled = this.isViewMode;
        checkbox.style.cssText = `
            width: 18px;
            height: 18px;
            cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
            margin-right: 8px;
        `;

        const label = document.createElement("label");
        label.textContent = initialValue ? "Yes" : "No";
        label.style.cssText = `
            font-size: ${this.fontSize}px;
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
            user-select: none;
            text-align: left;
            font-family: 'Inter', sans-serif;
        `;

        if (!this.isViewMode) checkbox.addEventListener("change", () => {
            this.headerFields[fieldName].data = checkbox.checked;
            this.fieldValues[fieldName] = checkbox.checked;
            label.textContent = checkbox.checked ? "Yes" : "No";
            this.updateOutput();
        });

        wrapper.style.pointerEvents = this.isViewMode ? "none" : "auto";
        wrapper.appendChild(checkbox);
        wrapper.appendChild(label);

        return wrapper;
    }

    private updateOutput(): void {
        try {
            this.notifyOutputChanged();
        } catch (error) {
            console.error("Error updating output:", error);
        }
    }

    private normalizeHeaderFields(): void {
        const fieldKeys = Object.keys(this.headerFields);
        
        fieldKeys.forEach((fieldName) => {
            const field = this.headerFields[fieldName];
            // Ensure each field has a data property with appropriate default
            if (field.data === undefined || field.data === null) {
                switch (field.type) {
                    case "Boolean":
                        field.data = false;
                        break;
                    case "Date":
                        field.data = null;
                        break;
                    default:
                        field.data = "";
                        break;
                }
            }
        });
    }

    private normalizeFieldValues(): void {
        const fieldKeys = Object.keys(this.headerFields);
        
        // If no header fields are defined, return
        if (fieldKeys.length === 0) {
            return;
        }
        
        fieldKeys.forEach((fieldName) => {
            const field = this.headerFields[fieldName];
            // If field value doesn't exist, set default based on field type
            if (!this.fieldValues.hasOwnProperty(fieldName)) {
                switch (field.type) {
                    case "Boolean":
                        this.fieldValues[fieldName] = false;
                        break;
                    case "Date":
                        this.fieldValues[fieldName] = null;
                        break;
                    default:
                        this.fieldValues[fieldName] = "";
                        break;
                }
            }
        });
    }

    private getNormalizedOutput(): { [fieldName: string]: string | boolean | null } {
        const normalizedOutput: { [fieldName: string]: string | boolean | null } = {};
        const fieldKeys = Object.keys(this.headerFields);
        
        // If no header fields are defined, return empty object
        if (fieldKeys.length === 0) {
            return {};
        }
        
        fieldKeys.forEach((fieldName) => {
            const field = this.headerFields[fieldName];
            // Use fieldValues if available, otherwise use field.data, otherwise use default
            if (this.fieldValues.hasOwnProperty(fieldName)) {
                normalizedOutput[fieldName] = this.fieldValues[fieldName];
            } else if (field.data !== undefined && field.data !== null) {
                // Convert field.data to appropriate type
                if (field.type === "Boolean") {
                    normalizedOutput[fieldName] = typeof field.data === "boolean" ? field.data : false;
                } else if (field.type === "Date") {
                    normalizedOutput[fieldName] = typeof field.data === "string" ? field.data : null;
                } else {
                    normalizedOutput[fieldName] = String(field.data);
                }
            } else {
                // Set default value based on field type
                switch (field.type) {
                    case "Boolean":
                        normalizedOutput[fieldName] = false;
                        break;
                    case "Date":
                        normalizedOutput[fieldName] = null;
                        break;
                    default:
                        normalizedOutput[fieldName] = "";
                        break;
                }
            }
        });
        
        return normalizedOutput;
    }

    public getOutputs(): IOutputs {
        try {
            // Normalize field values to ensure all fields are present
            this.normalizeFieldValues();
            
            // Get normalized output with all fields
            const normalizedOutput = this.getNormalizedOutput();
            const outputJson = JSON.stringify(normalizedOutput);
            
            // Calculate current field count (in case it wasn't updated)
            this.fieldCount = Object.keys(this.headerFields).length;
            // Ensure row count is up to date; use measured width when host hasn't provided allocated width yet
            const availableWidth = this.lastAllocatedWidth > 0 ? this.lastAllocatedWidth : this.getGridAvailableWidth(0);
            this.computeRowCount(availableWidth);
            
            return {
                headerFieldsOutput: outputJson,
                fieldCountOutput: this.fieldCount,
                rowCountOutput: this.rowCount
            };
        } catch (error) {
            console.error("Error getting outputs:", error);
            return {
                headerFieldsOutput: "",
                fieldCountOutput: 0,
                rowCountOutput: 0
            };
        }
    }

    public destroy(): void {
        // Cleanup if necessary
    }
}
