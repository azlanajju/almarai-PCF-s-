export interface FormStructure {
    templateId: string;
    templateName: string;
    description?: string;
    sections: Section[];
    cells: Cell[];
}

export interface Section {
    sectionId: string;
    sectionName: string;
    templateId: string;
    parentSectionId: string | null;
    sortOrder: number;
}

export interface Cell {
    cellId: string;
    cellType: string; // "row" or "column"
    cellName: string;
    sectionId: string;
    sortOrder: number;
    cellFieldType: string;
    options?: string | null;
    hintTexts?: string | null;
    unit?: string | null;
    minValue?: string | null;
    maxValue?: string | null;
    isRequired?: boolean | number | null;
}

export interface CellValue {
    sectionId: string;
    sectionName: string;
    cellId: string;
    cellName: string;
    cellFieldType: string;
    value: string | number | boolean | null;
    rowCellId?: string;
    rowCellName?: string;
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
    values: CellValue[];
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
