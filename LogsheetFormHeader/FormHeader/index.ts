import { IInputs, IOutputs } from "./generated/ManifestTypes";

interface HeaderField {
    type: "Text" | "Master" | "Dropdown" | "Date" | "Boolean";
    data: string | string[] | boolean | null;
}

interface HeaderFields {
    [key: string]: HeaderField;
}

export class FormHeaderV1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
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
        
        // Update master items if changed
        if (masterItemsJson !== this.lastMasterItemsJson) {
            this.lastMasterItemsJson = masterItemsJson;
            this.parseMasterItems(masterItemsJson);
            shouldRender = true; // Re-render to update master dropdowns
        }
        
        // Update field values if changed
        if (valuesJson !== this.lastValuesJson) {
            this.lastValuesJson = valuesJson;
            this.parseFieldValues(valuesJson);
            shouldRender = true; // Re-render to update field values
        }
        
        // Only update if JSON has changed
        if (headerFieldsJson !== this.lastHeaderFieldsJson) {
            this.lastHeaderFieldsJson = headerFieldsJson;
            this.parseHeaderFields(headerFieldsJson);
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
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.headerFields = parsed || {};
        } catch (error) {
            console.error("Error parsing header fields JSON:", error);
            this.headerFields = {};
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
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.fieldValues = parsed || {};
        } catch (error) {
            console.error("Error parsing field values JSON:", error);
            this.fieldValues = {};
        }
    }

    private render(): void {
        // Clear container
        this.container.innerHTML = "";

        const fieldsContainer = document.createElement("div");
        fieldsContainer.style.cssText = `
            display: flex;
            flex-wrap: wrap;
            gap: 16px;
            padding: 16px;
            align-items: flex-start;
            width: 100%;
            box-sizing: border-box;
            text-align: left;
        `;

        const fieldKeys = Object.keys(this.headerFields);
        
        if (fieldKeys.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.textContent = "No header fields configured";
            emptyMessage.style.cssText = `
                padding: 16px;
                color: #666;
                font-style: italic;
            `;
            this.container.appendChild(emptyMessage);
            return;
        }

        fieldKeys.forEach((fieldName) => {
            const field = this.headerFields[fieldName];
            const fieldContainer = this.createFieldContainer(fieldName, field);
            fieldsContainer.appendChild(fieldContainer);
        });

        this.container.appendChild(fieldsContainer);
    }

    private createFieldContainer(fieldName: string, field: HeaderField): HTMLDivElement {
        const container = document.createElement("div");
        container.style.cssText = `
            display: flex;
            flex-direction: column;
            min-width: 200px;
            flex: 1 1 200px;
            max-width: 100%;
            box-sizing: border-box;
            text-align: left;
            align-items: flex-start;
        `;

        // Label
        const label = document.createElement("label");
        label.textContent = this.formatFieldName(fieldName);
        label.style.cssText = `
            font-size: 12px;
            font-weight: 600;
            color: #323130;
            margin-bottom: 6px;
            display: block;
            text-align: left;
            width: 100%;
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
            padding: 8px 12px;
            border: 1px solid #8a8886;
            border-radius: 2px;
            font-size: 14px;
            font-family: inherit;
            box-sizing: border-box;
            background: #ffffff;
            text-align: left;
        `;

        input.addEventListener("input", () => {
            this.headerFields[fieldName].data = input.value;
            this.updateOutput();
        });

        input.addEventListener("focus", () => {
            input.style.borderColor = "#0078d4";
            input.style.outline = "none";
        });

        input.addEventListener("blur", () => {
            input.style.borderColor = "#8a8886";
        });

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
            padding: 8px 12px;
            border: 1px solid #8a8886;
            border-radius: 2px;
            font-size: 14px;
            font-family: inherit;
            box-sizing: border-box;
            background: #ffffff;
            text-align: left;
        `;

        const dropdown = document.createElement("div");
        dropdown.style.cssText = `
            position: absolute;
            top: 100%;
            left: 0;
            right: 0;
            background: #ffffff;
            border: 1px solid #8a8886;
            border-top: none;
            border-radius: 0 0 2px 2px;
            max-height: 200px;
            overflow-y: auto;
            z-index: 1000;
            display: none;
            box-shadow: 0 4px 8px rgba(0,0,0,0.1);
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
                    padding: 8px 12px;
                    color: #666;
                    font-style: italic;
                `;
                dropdown.appendChild(noResults);
            } else {
                filtered.forEach((option) => {
                    const optionDiv = document.createElement("div");
                    optionDiv.textContent = option;
                    optionDiv.style.cssText = `
                        padding: 8px 12px;
                        cursor: pointer;
                        font-size: 14px;
                    `;

                    optionDiv.addEventListener("mouseenter", () => {
                        optionDiv.style.backgroundColor = "#f3f2f1";
                    });

                    optionDiv.addEventListener("mouseleave", () => {
                        optionDiv.style.backgroundColor = "transparent";
                    });

                    optionDiv.addEventListener("click", () => {
                        input.value = option;
                        this.headerFields[fieldName].data = option;
                        dropdown.style.display = "none";
                        this.updateOutput();
                    });

                    dropdown.appendChild(optionDiv);
                });
            }
        };

        input.addEventListener("input", () => {
            const value = input.value;
            updateDropdown(value);
            if (value && masterOptions.length > 0) {
                dropdown.style.display = "block";
            } else {
                dropdown.style.display = "none";
            }
            this.headerFields[fieldName].data = value;
            this.updateOutput();
        });

        input.addEventListener("focus", () => {
            input.style.borderColor = "#0078d4";
            input.style.outline = "none";
            if (masterOptions.length > 0) {
                updateDropdown(input.value);
                dropdown.style.display = "block";
            }
        });

        input.addEventListener("blur", () => {
            // Delay hiding dropdown to allow click events
            setTimeout(() => {
                dropdown.style.display = "none";
            }, 200);
            input.style.borderColor = "#8a8886";
        });

        // Allow adding new values (if user types something not in the list)
        input.addEventListener("keydown", (e) => {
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
            padding: 8px 12px;
            border: 1px solid #8a8886;
            border-radius: 2px;
            font-size: 14px;
            font-family: inherit;
            box-sizing: border-box;
            background: #ffffff;
            cursor: pointer;
            text-align: left;
        `;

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

        select.addEventListener("change", () => {
            this.headerFields[fieldName].data = select.value;
            this.updateOutput();
        });

        select.addEventListener("focus", () => {
            select.style.borderColor = "#0078d4";
            select.style.outline = "none";
        });

        select.addEventListener("blur", () => {
            select.style.borderColor = "#8a8886";
        });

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
            padding: 8px 12px;
            border: 1px solid #8a8886;
            border-radius: 2px;
            font-size: 14px;
            font-family: inherit;
            box-sizing: border-box;
            background: #ffffff;
            text-align: left;
        `;

        input.addEventListener("change", () => {
            this.headerFields[fieldName].data = input.value || null;
            this.updateOutput();
        });

        input.addEventListener("focus", () => {
            input.style.borderColor = "#0078d4";
            input.style.outline = "none";
        });

        input.addEventListener("blur", () => {
            input.style.borderColor = "#8a8886";
        });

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
        checkbox.style.cssText = `
            width: 18px;
            height: 18px;
            cursor: pointer;
            margin-right: 8px;
        `;

        const label = document.createElement("label");
        label.textContent = initialValue ? "Yes" : "No";
        label.style.cssText = `
            font-size: 14px;
            color: #323130;
            cursor: pointer;
            user-select: none;
            text-align: left;
        `;

        checkbox.addEventListener("change", () => {
            this.headerFields[fieldName].data = checkbox.checked;
            label.textContent = checkbox.checked ? "Yes" : "No";
            this.updateOutput();
        });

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

    public getOutputs(): IOutputs {
        try {
            const outputJson = JSON.stringify(this.headerFields);
            return {
                headerFieldsOutput: outputJson
            };
        } catch (error) {
            console.error("Error getting outputs:", error);
            return {
                headerFieldsOutput: ""
            };
        }
    }

    public destroy(): void {
        // Cleanup if necessary
    }
}
