import { IInputs, IOutputs } from "./generated/ManifestTypes";

interface FooterField {
    type: "Text" | "Master" | "Dropdown" | "Date" | "Boolean";
    data: string | string[] | boolean | null;
}

interface FooterFields {
    [key: string]: FooterField;
}

interface FooterRow {
    [fieldName: string]: string | boolean | null;
}

export class ALM_LSFormFooterV1 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private footerFields: FooterFields = {};
    private lastFooterFieldsJson: string = "";
    private masterDataCache: { [category: string]: string[] } = {};
    private masterItemsJson: string = "";
    private lastMasterItemsJson: string = "";
    private rows: FooterRow[] = [{}];
    private lastValuesJson: string = "";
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

        // Load Inter font
        this.loadInterFont();

        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            background: #F5F5F7;
            box-sizing: border-box;
            overflow: hidden;
        `;
    }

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

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const footerFieldsJson = this.getParameterString(context.parameters.footerFieldsJson);
        const masterItemsJson = this.getParameterString(context.parameters.masterItemsJson);
        const valuesJson = this.getParameterString(context.parameters.valuesJson);
        
        let shouldRender = false;
        
        // Parse footer fields first (needed for normalization)
        if (footerFieldsJson !== this.lastFooterFieldsJson) {
            this.lastFooterFieldsJson = footerFieldsJson;
            this.parseFooterFields(footerFieldsJson);
            shouldRender = true;
        }
        
        // Update master items if changed
        if (masterItemsJson !== this.lastMasterItemsJson) {
            this.lastMasterItemsJson = masterItemsJson;
            this.parseMasterItems(masterItemsJson);
            shouldRender = true;
        }
        
        // Update row values if changed (normalize after footer fields are parsed)
        if (valuesJson !== this.lastValuesJson) {
            this.lastValuesJson = valuesJson;
            this.parseRowValues(valuesJson);
            shouldRender = true;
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
    }

    private getParameterString(parameter: ComponentFramework.PropertyTypes.Property | null | undefined): string {
        if (!parameter) return "";
        if (parameter.raw === null || parameter.raw === undefined) return "";
        return String(parameter.raw);
    }

    private parseFooterFields(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.footerFields = {};
                return;
            }

            const parsed = JSON.parse(jsonString);
            this.footerFields = parsed || {};
            
            // Normalize all existing rows after footer fields are updated
            this.rows = this.rows.map(row => this.normalizeRow(row));
        } catch (error) {
            console.error("Error parsing footer fields JSON:", error);
            this.footerFields = {};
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
            
            Object.keys(parsed).forEach((category) => {
                const categoryData = parsed[category];
                if (categoryData && categoryData.Items && Array.isArray(categoryData.Items)) {
                    this.masterDataCache[category] = categoryData.Items
                        .map((item: any) => {
                            if (typeof item === "string") {
                                return item;
                            } else if (typeof item === "object" && item !== null) {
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

    private parseRowValues(jsonString: string): void {
        try {
            if (!jsonString || jsonString.trim() === "") {
                this.rows = [this.createEmptyRow()];
                return;
            }

            const parsed = JSON.parse(jsonString);
            if (Array.isArray(parsed) && parsed.length > 0) {
                this.rows = parsed.map(row => this.normalizeRow(row));
            } else if (typeof parsed === "object") {
                // Single row object, convert to array
                this.rows = [this.normalizeRow(parsed)];
            } else {
                this.rows = [this.createEmptyRow()];
            }
        } catch (error) {
            console.error("Error parsing row values JSON:", error);
            this.rows = [this.createEmptyRow()];
        }
    }

    private render(): void {
        // Clear container
        this.container.innerHTML = "";

        const fieldKeys = Object.keys(this.footerFields);
        
        if (fieldKeys.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.textContent = "No footer fields configured";
            emptyMessage.style.cssText = `
                padding: 16px;
                color: #9CA3AF;
                font-style: italic;
                font-family: 'Inter', sans-serif;
                font-size: ${this.fontSize}px;
            `;
            this.container.appendChild(emptyMessage);
            return;
        }

        // Ensure at least one row exists and normalize all rows
        if (this.rows.length === 0) {
            this.rows = [this.createEmptyRow()];
        } else {
            // Normalize all rows to include all fields
            this.rows = this.rows.map(row => this.normalizeRow(row));
        }

        // Create scrollable container for table
        const tableContainer = document.createElement("div");
        tableContainer.style.cssText = `
            flex: 1;
            overflow: auto;
            width: 100%;
            padding: 0;
            box-sizing: border-box;
            background: #ffffff;
        `;

        // Create table
        const table = document.createElement("table");
        table.style.cssText = `
            width: 100%;
            border-collapse: collapse;
            border-spacing: 0;
            background: #ffffff;
        `;

        // Create header row
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headerRow.style.cssText = `
            background-color: #F3F4F6;
            border-bottom: 1px solid #E5E7EB;
        `;

        // Add delete column header (hidden in view mode)
        const deleteHeader = document.createElement("th");
        deleteHeader.style.cssText = `
            padding: 12px;
            text-align: center;
            font-weight: 600;
            font-size: ${this.fontSize}px;
            color: #1F2937;
            border-right: 1px solid #E5E7EB;
            width: 60px;
            min-width: 60px;
            position: sticky;
            left: 0;
            background-color: #F3F4F6;
            z-index: 10;
            font-family: 'Inter', sans-serif;
            ${this.isViewMode ? "display: none;" : ""}
        `;
        headerRow.appendChild(deleteHeader);

        // Add field headers
        fieldKeys.forEach((fieldName) => {
            const th = document.createElement("th");
            th.textContent = this.formatFieldName(fieldName);
            th.style.cssText = `
                padding: 12px 16px;
                text-align: left;
                font-weight: 600;
                font-size: ${this.fontSize}px;
                color: #1F2937;
                border-right: 1px solid #E5E7EB;
                min-width: 200px;
                background-color: #F3F4F6;
                font-family: 'Inter', sans-serif;
            `;
            headerRow.appendChild(th);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        // Create tbody
        const tbody = document.createElement("tbody");

        // Create data rows
        this.rows.forEach((row, rowIndex) => {
            const tr = document.createElement("tr");
            tr.style.cssText = `
                border-bottom: 1px solid #E5E7EB;
                background-color: #ffffff;
            `;

            // Add delete button cell (hidden in view mode)
            const deleteCell = document.createElement("td");
            deleteCell.style.cssText = `
                padding: 8px;
                text-align: center;
                vertical-align: middle;
                border-right: 1px solid #E5E7EB;
                position: sticky;
                left: 0;
                background-color: #ffffff;
                z-index: 5;
                ${this.isViewMode ? "display: none;" : ""}
            `;

            const deleteButton = document.createElement("button");
            deleteButton.innerHTML = "✕";
            deleteButton.style.cssText = `
                background-color: #FF3B30;
                color: white;
                border: none;
                border-radius: 50%;
                width: 22px;
                height: 22px;
                cursor: pointer;
                font-size: ${this.fontSize}px;
                font-weight: 600;
                line-height: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 0;
                margin: 0 auto;
                font-family: 'Inter', sans-serif;
                transition: all 0.2s ease;
                box-shadow: 0 1px 3px rgba(255, 59, 48, 0.3);
            `;

            deleteButton.addEventListener("mouseenter", () => {
                deleteButton.style.backgroundColor = "#E6342A";
                deleteButton.style.transform = "scale(1.1)";
                deleteButton.style.boxShadow = "0 2px 6px rgba(255, 59, 48, 0.4)";
            });

            deleteButton.addEventListener("mouseleave", () => {
                deleteButton.style.backgroundColor = "#FF3B30";
                deleteButton.style.transform = "scale(1)";
                deleteButton.style.boxShadow = "0 1px 3px rgba(255, 59, 48, 0.3)";
            });

            deleteButton.addEventListener("click", () => {
                this.deleteRow(rowIndex);
            });

            deleteCell.appendChild(deleteButton);
            tr.appendChild(deleteCell);

            // Add field cells
            fieldKeys.forEach((fieldName) => {
                const td = document.createElement("td");
                td.style.cssText = `
                    padding: 12px 16px;
                    border-right: 1px solid #E5E7EB;
                    vertical-align: middle;
                `;

                const field = this.footerFields[fieldName];
                const cellValue = row[fieldName];
                const input = this.createCellInput(fieldName, field, cellValue, rowIndex);
                td.appendChild(input);
                tr.appendChild(td);
            });

            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        tableContainer.appendChild(table);
        this.container.appendChild(tableContainer);

        // Add row button container (hidden in view mode)
        const buttonContainer = document.createElement("div");
        buttonContainer.style.cssText = `
            padding: 16px 20px;
            border-top: 1px solid #E5E7EB;
            background-color: #ffffff;
            display: ${this.isViewMode ? "none" : "flex"};
            align-items: center;
        `;

        const addButton = document.createElement("button");
        addButton.textContent = "+ Add Row";
        addButton.style.cssText = `
            background-color: #004687;
            color: white;
            border: none;
            border-radius: 8px;
            padding: 10px 20px;
            font-size: ${this.fontSize}px;
            font-weight: 600;
            cursor: pointer;
            font-family: 'Inter', sans-serif;
            transition: background-color 0.2s ease;
        `;

        addButton.addEventListener("mouseenter", () => {
            addButton.style.backgroundColor = "#003366";
        });

        addButton.addEventListener("mouseleave", () => {
            addButton.style.backgroundColor = "#004687";
        });

        addButton.addEventListener("click", () => {
            this.addRow();
        });

        buttonContainer.appendChild(addButton);
        this.container.appendChild(buttonContainer);
    }

    private formatFieldName(name: string): string {
        // Handle common field name patterns
        const nameMap: { [key: string]: string } = {
            "keyFindings": "KEY FINDINGS",
            "findings": "KEY FINDINGS",
            "correctivePreventiveActions": "CORRECTIVE & PREVENTIVE ACTIONS",
            "correctiveActions": "CORRECTIVE & PREVENTIVE ACTIONS",
            "preventiveActions": "CORRECTIVE & PREVENTIVE ACTIONS",
            "actions": "CORRECTIVE & PREVENTIVE ACTIONS",
            "effectiveness": "EFFECTIVENESS",
            "evidence": "EVIDENCE"
        };
        
        const lowerName = name.toLowerCase();
        if (nameMap[name]) {
            return nameMap[name];
        }
        
        // Check if any key matches (case-insensitive)
        for (const key in nameMap) {
            if (key.toLowerCase() === lowerName) {
                return nameMap[key];
            }
        }
        
        // Default formatting: convert camelCase to Title Case, then uppercase
        let formatted = name
            .replace(/([A-Z])/g, " $1")
            .replace(/^./, (str) => str.toUpperCase())
            .trim();
        
        // If it contains "&" or specific patterns, preserve them
        if (formatted.toLowerCase().includes("corrective") && formatted.toLowerCase().includes("preventive")) {
            return "CORRECTIVE & PREVENTIVE ACTIONS";
        }
        
        return formatted.toUpperCase();
    }

    private createCellInput(fieldName: string, field: FooterField, value: string | boolean | null | undefined, rowIndex: number): HTMLElement {
        switch (field.type) {
            case "Text":
                return this.createTextCell(fieldName, field, value as string | undefined, rowIndex);
            case "Master":
                return this.createMasterCell(fieldName, field, value as string | undefined, rowIndex);
            case "Dropdown":
                return this.createDropdownCell(fieldName, field, value as string | undefined, rowIndex);
            case "Date":
                return this.createDateCell(fieldName, field, value as string | undefined, rowIndex);
            case "Boolean":
                return this.createBooleanCell(fieldName, field, value as boolean | undefined, rowIndex);
            default:
                return this.createTextCell(fieldName, field, value as string | undefined, rowIndex);
        }
    }

    private createLargeTextInput(fieldName: string, value: string | undefined, rowIndex: number): HTMLTextAreaElement {
        const textarea = document.createElement("textarea");
        textarea.value = value || "";
        
        // Create better placeholder text based on field name
        const fieldDisplayName = this.formatFieldName(fieldName).toLowerCase();
        let placeholderText = `Enter ${fieldDisplayName}...`;
        
        // Map common field names to better placeholders
        const placeholderMap: { [key: string]: string } = {
            "key findings": "Enter key findings...",
            "keyFindings": "Enter key findings...",
            "findings": "Enter key findings...",
            "corrective & preventive actions": "Enter corrective & preventive actions..",
            "correctivePreventiveActions": "Enter corrective & preventive actions..",
            "correctiveActions": "Enter corrective & preventive actions..",
            "preventiveActions": "Enter corrective & preventive actions..",
            "actions": "Enter corrective & preventive actions..",
            "effectiveness": "Enter effectiveness...",
            "evidence": "Enter evidence..."
        };
        
        const lowerFieldName = fieldName.toLowerCase();
        const lowerDisplayName = fieldDisplayName.toLowerCase();
        
        if (placeholderMap[lowerFieldName]) {
            placeholderText = placeholderMap[lowerFieldName];
        } else if (placeholderMap[lowerDisplayName]) {
            placeholderText = placeholderMap[lowerDisplayName];
        }
        
        textarea.placeholder = placeholderText;
        textarea.style.cssText = `
            width: 100%;
            height: 100%;
            min-height: 300px;
            padding: 12px 16px;
            border: none;
            border-radius: 6px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: #ffffff;
            color: #1F2937;
            resize: vertical;
            outline: none;
            line-height: 1.6;
        `;

        // Style placeholder
        const style = document.createElement("style");
        style.textContent = `
            textarea::placeholder {
                color: #9CA3AF;
                opacity: 1;
            }
        `;
        if (!document.head.querySelector('style[data-textarea-placeholder]')) {
            style.setAttribute("data-textarea-placeholder", "true");
            document.head.appendChild(style);
        }

        textarea.addEventListener("input", () => {
            this.updateRowValue(rowIndex, fieldName, textarea.value);
        });

        textarea.addEventListener("focus", () => {
            textarea.style.outline = "none";
        });

        return textarea;
    }

    private createTextCell(fieldName: string, field: FooterField, value: string | undefined, rowIndex: number): HTMLInputElement {
        const input = document.createElement("input");
        input.type = "text";
        input.value = value || "";
        input.placeholder = "Enter value";
        input.readOnly = this.isViewMode;
        input.style.cssText = `
            width: 100%;
            height: 36px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: ${this.isViewMode ? "#F5F5F7" : "#ffffff"};
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            outline: none;
            transition: border-color 0.2s ease;
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;

        if (!this.isViewMode) input.addEventListener("input", () => {
            this.updateRowValue(rowIndex, fieldName, input.value);
        });

        if (!this.isViewMode) {
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
            });
            input.addEventListener("blur", () => {
                input.style.borderColor = "#E5E7EB";
            });
        }

        return input;
    }

    private createMasterCell(fieldName: string, field: FooterField, value: string | undefined, rowIndex: number): HTMLDivElement {
        const wrapper = document.createElement("div");
        wrapper.style.cssText = `
            position: relative;
            width: 100%;
        `;

        const input = document.createElement("input");
        input.type = "text";
        input.value = value || "";
        input.placeholder = "Enter value";
        input.setAttribute("autocomplete", "off");
        input.readOnly = this.isViewMode;
        input.style.cssText = `
            width: 100%;
            height: 36px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: ${this.isViewMode ? "#F5F5F7" : "#ffffff"};
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            transition: border-color 0.2s ease;
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;

        const dropdown = document.createElement("div");
        dropdown.style.cssText = `
            position: absolute;
            top: 100%;
            left: 0;
            right: 0;
            background: #ffffff;
            border: 1px solid #E5E7EB;
            border-top: none;
            border-radius: 0 0 6px 6px;
            max-height: 200px;
            overflow-y: auto;
            z-index: 1000;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            margin-top: 2px;
        `;

        const category = typeof field.data === "string" ? field.data : "";
        let masterOptions: string[] = [];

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
                    padding: 12px;
                    color: #9CA3AF;
                    font-style: italic;
                    font-family: 'Inter', sans-serif;
                    font-size: ${this.fontSize}px;
                    text-align: center;
                `;
                dropdown.appendChild(noResults);
            } else {
                filtered.forEach((option) => {
                    const optionDiv = document.createElement("div");
                    optionDiv.textContent = option;
                    optionDiv.style.cssText = `
                        padding: 10px 12px;
                        cursor: pointer;
                        font-size: ${this.fontSize}px;
                        font-family: 'Inter', sans-serif;
                        color: #1F2937;
                        transition: background-color 0.2s ease;
                    `;

                    optionDiv.addEventListener("mouseenter", () => {
                        optionDiv.style.backgroundColor = "#F3F4F6";
                    });

                    optionDiv.addEventListener("mouseleave", () => {
                        optionDiv.style.backgroundColor = "transparent";
                    });

                    optionDiv.addEventListener("click", () => {
                        input.value = option;
                        this.updateRowValue(rowIndex, fieldName, option);
                        dropdown.style.display = "none";
                    });

                    dropdown.appendChild(optionDiv);
                });
            }
        };

        if (!this.isViewMode) {
            input.addEventListener("input", () => {
                const val = input.value;
                updateDropdown(val);
                if (val && masterOptions.length > 0) {
                    dropdown.style.display = "block";
                } else {
                    dropdown.style.display = "none";
                }
                this.updateRowValue(rowIndex, fieldName, val);
            });
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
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
            });
        }

        wrapper.appendChild(input);
        wrapper.appendChild(dropdown);

        return wrapper;
    }

    private createDropdownCell(fieldName: string, field: FooterField, value: string | undefined, rowIndex: number): HTMLSelectElement {
        const select = document.createElement("select");
        const options = Array.isArray(field.data) ? field.data : [];

        select.style.cssText = `
            width: 100%;
            height: 36px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: ${this.isViewMode ? "#F5F5F7" : "#ffffff"};
            cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            transition: border-color 0.2s ease;
        `;
        select.disabled = this.isViewMode;

        const emptyOption = document.createElement("option");
        emptyOption.value = "";
        emptyOption.textContent = "-- Select --";
        select.appendChild(emptyOption);

        options.forEach((option) => {
            const optionElement = document.createElement("option");
            optionElement.value = option;
            optionElement.textContent = option;
            if (option === value) {
                optionElement.selected = true;
            }
            select.appendChild(optionElement);
        });

        if (!this.isViewMode) {
            select.addEventListener("change", () => {
                this.updateRowValue(rowIndex, fieldName, select.value);
            });
            select.addEventListener("focus", () => {
                select.style.borderColor = "#004687";
                select.style.outline = "none";
            });
            select.addEventListener("blur", () => {
                select.style.borderColor = "#E5E7EB";
            });
        }

        return select;
    }

    private createDateCell(fieldName: string, field: FooterField, value: string | undefined, rowIndex: number): HTMLInputElement {
        const input = document.createElement("input");
        input.type = "date";
        
        if (value) {
            const date = new Date(value);
            if (!isNaN(date.getTime())) {
                input.value = date.toISOString().split("T")[0];
            }
        }

        input.style.cssText = `
            width: 100%;
            height: 36px;
            padding: 8px 12px;
            border: 1px solid #E5E7EB;
            border-radius: 6px;
            font-size: ${this.fontSize}px;
            font-family: 'Inter', sans-serif;
            box-sizing: border-box;
            background: ${this.isViewMode ? "#F5F5F7" : "#ffffff"};
            color: ${this.isViewMode ? "#6B7280" : "#1F2937"};
            transition: border-color 0.2s ease;
            ${this.isViewMode ? "cursor: not-allowed;" : ""}
        `;
        input.readOnly = this.isViewMode;

        if (!this.isViewMode) {
            input.addEventListener("change", () => {
                this.updateRowValue(rowIndex, fieldName, input.value || null);
            });
            input.addEventListener("focus", () => {
                input.style.borderColor = "#004687";
                input.style.outline = "none";
            });
            input.addEventListener("blur", () => {
                input.style.borderColor = "#E5E7EB";
            });
        }

        return input;
    }

    private createBooleanCell(fieldName: string, field: FooterField, value: boolean | undefined, rowIndex: number): HTMLDivElement {
        const wrapper = document.createElement("div");
        wrapper.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            height: 36px;
        `;

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = value || false;
        checkbox.disabled = this.isViewMode;
        checkbox.style.cssText = `
            width: 18px;
            height: 18px;
            cursor: ${this.isViewMode ? "not-allowed" : "pointer"};
        `;

        if (!this.isViewMode) {
            checkbox.addEventListener("change", () => {
                this.updateRowValue(rowIndex, fieldName, checkbox.checked);
            });
        }

        wrapper.appendChild(checkbox);
        return wrapper;
    }

    private addRow(): void {
        this.rows.push(this.createEmptyRow());
        this.render();
        this.updateOutput();
    }

    private deleteRow(rowIndex: number): void {
        if (this.rows.length > 1) {
            this.rows.splice(rowIndex, 1);
            this.render();
            this.updateOutput();
        }
    }

    private updateRowValue(rowIndex: number, fieldName: string, value: string | boolean | null): void {
        // Ensure row exists and has all fields before updating
        if (!this.rows[rowIndex]) {
            this.rows[rowIndex] = this.createEmptyRow();
        }
        
        // Always normalize the row to ensure all fields are present
        this.rows[rowIndex] = this.normalizeRow(this.rows[rowIndex]);
        
        // Now update the specific field value
        this.rows[rowIndex][fieldName] = value;
        
        this.updateOutput();
    }

    private updateOutput(): void {
        try {
            this.notifyOutputChanged();
        } catch (error) {
            console.error("Error updating output:", error);
        }
    }

    private createEmptyRow(): FooterRow {
        const row: FooterRow = {};
        const fieldKeys = Object.keys(this.footerFields);
        
        fieldKeys.forEach((fieldName) => {
            const field = this.footerFields[fieldName];
            // Set default value based on field type
            switch (field.type) {
                case "Boolean":
                    row[fieldName] = false;
                    break;
                case "Date":
                    row[fieldName] = null;
                    break;
                default:
                    row[fieldName] = "";
                    break;
            }
        });
        
        return row;
    }

    private normalizeRow(row: FooterRow): FooterRow {
        const normalizedRow: FooterRow = {};
        const fieldKeys = Object.keys(this.footerFields);
        
        // If no footer fields are defined, return the row as-is
        if (fieldKeys.length === 0) {
            return row;
        }
        
        fieldKeys.forEach((fieldName) => {
            const field = this.footerFields[fieldName];
            // Use existing value if present, otherwise set default
            if (row && row.hasOwnProperty(fieldName)) {
                normalizedRow[fieldName] = row[fieldName];
            } else {
                // Set default value based on field type
                switch (field.type) {
                    case "Boolean":
                        normalizedRow[fieldName] = false;
                        break;
                    case "Date":
                        normalizedRow[fieldName] = null;
                        break;
                    default:
                        normalizedRow[fieldName] = "";
                        break;
                }
            }
        });
        
        return normalizedRow;
    }

    public getOutputs(): IOutputs {
        try {
            // Normalize all rows before outputting to ensure all fields are present
            // Also update the internal rows array to keep it in sync
            this.rows = this.rows.map(row => this.normalizeRow(row));
            const outputJson = JSON.stringify(this.rows);
            return {
                footerFieldsOutput: outputJson
            };
        } catch (error) {
            console.error("Error getting outputs:", error);
            return {
                footerFieldsOutput: ""
            };
        }
    }

    public destroy(): void {
        // Cleanup if necessary
    }
}
