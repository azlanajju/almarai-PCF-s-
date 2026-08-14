export type Dict = Record<string, unknown>;

export type FormType = "type1" | "type2" | "type3" | "type4";

/** Header/footer schema field (Form Header / Footer PCF format). */
export interface ChromeField {
    type: string;
    data?: unknown;
}

export type ChromeFields = Record<string, ChromeField>;

/** id → display name from masterItemsJson (attachments / keyed master items). */
export type MasterLookup = Record<string, string>;

export interface ParsedInputs {
    formType: FormType;
    templates: Dict[];
    pages: Dict[];
    sections: Dict[];
    fieldMaps: Dict[];
    cells: Dict[];
    values: Dict[];
    masterItemsJson: string;
    /** Resolved attachment/master id → name lookup for PDF display. */
    masterLookup: MasterLookup;
    themeColor: string;
    /** Flat general metadata (LogsheetID, TaskID, …) printed above header. */
    generalInput: Dict;
    headerFields: ChromeFields;
    headerValues: Dict;
    footerFields: ChromeFields;
    /** One or more footer rows (Form Footer supports multi-row). */
    footerRows: Dict[];
    /** Key findings rows (dynamic columns from object keys). */
    keyFindingsRows: Dict[];
}
