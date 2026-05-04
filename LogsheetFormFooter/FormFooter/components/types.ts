export interface FooterField {
    type: "Text" | "Master" | "Dropdown" | "Date" | "Boolean" | "Number" | "Time";
    data: string | string[] | boolean | null;
}

export interface FooterFields {
    [key: string]: FooterField;
}

export interface FooterRow {
    [fieldName: string]: string | number | boolean | null;
}

export interface RenderContext {
    fontSize: number;
    isViewMode: boolean;
    overlayNamespace: string;
    footerFields: FooterFields;
    masterDataCache: { [category: string]: string[] };
    rows: FooterRow[];
    addRow(): void;
    deleteRow(rowIndex: number): void;
    updateRowValue(rowIndex: number, fieldName: string, value: string | number | boolean | null): void;
}
