export interface Template {
    templateid: string;
    templatename: string;
    description?: string;
    templatetype: string;
}

export interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
}

export interface Field {
    fieldid: string;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    placeholdertext?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired: boolean;
}

export interface FieldMap {
    sectionfieldmapid: string;
    sectionid: string;
    fieldid: string;
    sortorder: number;
    fieldlabel: string;
    fieldtype: string;
    options?: string | null;
    placeholders?: string | null;
    unit?: string | null;
    minvalue?: string | null;
    maxvalue?: string | null;
    isrequired: boolean;
}

export interface HeaderFooterField {
    type: "Text" | "Dropdown" | "Date" | "Boolean" | "Master" | "Number" | "Time";
    data: string | string[] | boolean | null;
}

export interface HeaderFooterFields {
    [key: string]: HeaderFooterField;
}

export interface RenderContext {
    template: Template;
    sections: Section[];
    fields: Field[];
    fieldMaps: FieldMap[];
    activeTab: "template" | "sections" | "fieldMaps" | "headerAndFooter";
    editingSectionId: string | null;
    editingFieldMapId: string | null;
    masterItems: string;
    headerFields: HeaderFooterFields;
    footerFields: HeaderFooterFields;

    render(): void;
    updateOutput(): void;
    setActiveTab(tab: "template" | "sections" | "fieldMaps" | "headerAndFooter"): void;
    updateTemplateField(key: keyof Template, value: string): void;
    setSections(sections: Section[]): void;
    setFields(fields: Field[]): void;
    setFieldMaps(fieldMaps: FieldMap[]): void;
    setEditingSectionId(id: string | null): void;
    setEditingFieldMapId(id: string | null): void;
    setHeaderFields(fields: HeaderFooterFields): void;
    setFooterFields(fields: HeaderFooterFields): void;
}
