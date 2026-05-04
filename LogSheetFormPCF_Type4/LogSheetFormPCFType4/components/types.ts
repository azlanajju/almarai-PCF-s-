export interface Page {
    pageId: string;
    pageName: string;
    sortOrder: number;
}

export interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    pages: Page[];
    sections: Section[];
}

export interface Section {
    sectionId: string;
    sectionName: string;
    pageId: string | null;
    parentSectionId: string | null;
    parentSectionName: string | null;
    sortOrder: number;
    fields: Field[];
    children?: Section[];
}

export interface Field {
    fieldId: string;
    fieldLabel: string;
    fieldType: string;
    options?: string;
    placeholderText?: string;
    unit?: string;
    isRequired: boolean;
    minValue?: string;
    maxValue?: string;
    sortOrder: number;
}

export interface FieldValue {
    sectionName: string;
    sectionSortOrder: number;
    parentSectionName: string | null;
    fieldLabel: string;
    fieldType: string;
    fieldSortOrder: number;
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
    remarks?: string;
    values: FieldValue[];
    isDirty: boolean;
}

export interface OutputData {
    templateId: string;
    templateName: string;
    records: FormRecord[];
    recordCount: number;
    isDirty: boolean;
}

export interface FieldMap {
    fieldid: string;
    sectionid: string;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    hinttexts?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired?: boolean | number | null;
    sortorder: number;
}

export type MasterItemsData = Record<string, {
    Items: string[] | Array<{ key: string; link: string }>;
}>;

export interface RenderContext {
    fontSize: number;
    isViewMode: boolean;
    showRequiredBorders: boolean;
    isOnline: boolean;
    primaryButtonColor: string;
    sectionBackgroundColor: string;
    record: FormRecord | null;
    formStructure: FormStructure | null;
    selectedPageId: string | null;
    masterItemsData: MasterItemsData | null;
    renderForm(): void;
    updateOutput(): void;
    setSelectedPageId(id: string): void;
}
