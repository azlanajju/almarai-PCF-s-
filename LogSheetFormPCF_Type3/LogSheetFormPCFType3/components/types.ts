export interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    sections: Section[];
    fields: Field[];
    fieldMaps: FieldMap[];
}

export interface Section {
    sectionId: string;
    sectionName: string;
    templateId: string;
    parentSectionId: string | null;
    sortOrder: number;
}

export interface Field {
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    options?: string | null;
    placeholderText?: string | null;
    unit?: string | null;
    minValue?: string | null;
    maxValue?: string | null;
    isRequired?: boolean | number | null;
}

export interface FieldMap {
    sectionFieldMapId: string;
    sectionId: string;
    fieldId: string;
    sortOrder: number;
}

export interface FieldValue {
    sectionId: string;
    sectionName: string;
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    columnId: string;
    value: string | number | boolean | null;
    _fileData?: {
        fileId: string;
        fileName: string;
        fileSize: number;
        fileType: string;
        base64: string;
    };
}

export interface FormRecord {
    entryId: string | null;
    templateName: string;
    submittedAt: string;
    submittedBy?: string;
    values: FieldValue[];
    columns?: string[];
    sectionColumns?: Record<string, string[]>;
    isDirty: boolean;
}

export interface OutputData {
    templateId: string;
    templateName: string;
    records: FormRecord[];
    recordCount: number;
    isDirty: boolean;
}

export type MasterItemsData = Record<string, {
    Items: string[] | Array<{ key: string; link: string }>;
}>;

export interface RenderContext {
    fontSize: number;
    isViewMode: boolean;
    showRequiredBorders: boolean;
    isOnline: boolean;
    records: FormRecord[];
    currentRecordIndex: number;
    masterItemsData: MasterItemsData | null;
    formStructure: FormStructure | null;
    renderForm(): void;
    updateOutput(): void;
    setIsUpdatingValues(value: boolean): void;
    setCurrentRecordIndex(index: number): void;
}
