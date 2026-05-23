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
    showRequiredBorders: boolean;
    overlayNamespace: string;
    headerFields: HeaderFields;
    masterDataCache: { [category: string]: string[] };
    /** Master field name → category key from headerFieldsJson (never overwritten by user input). */
    masterFieldCategories: { [fieldName: string]: string };
    fieldValues: { [fieldName: string]: string | number | boolean | null };
    fieldHasValue: (fieldName: string) => boolean;
    hasMissingRequired: () => boolean;
    updateFieldValue(fieldName: string, value: string | boolean | null): void;
    syncFieldBorders: () => void;
}
