export interface HeaderField {
    type: "Text" | "Master" | "Dropdown" | "Date" | "Boolean" | "Number" | "Time";
    data: string | string[] | boolean | null;
}

export interface HeaderFields {
    [key: string]: HeaderField;
}

export interface RenderContext {
    fontSize: number;
    isViewMode: boolean;
    overlayNamespace: string;
    headerFields: HeaderFields;
    masterDataCache: { [category: string]: string[] };
    fieldValues: { [fieldName: string]: string | number | boolean | null };
    updateFieldValue(fieldName: string, value: string | boolean | null): void;
}
