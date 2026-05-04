export interface Template {
    lstemplateid: string;
    lstemplatename: string;
    instructions?: string;
}

export interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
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
    isrequired?: boolean;
    sortorder: number;
}

export interface HeaderFooterField {
    type: "Text" | "Dropdown" | "Date" | "Boolean" | "Master" | "Number" | "Time";
    data: string | string[] | boolean | null;
}

export interface HeaderFooterFields {
    [key: string]: HeaderFooterField;
}

export const FIELD_TYPES = [
    "text",
    "multilinetext",
    "number",
    "date",
    "time",
    "yesno",
    "dropdown",
    "checkbox",
    "attachment",
    "master",
] as const;

export type ActiveTab = "template" | "sectionsAndFields" | "headerAndFooter";

export interface RenderContext {
    // State
    template: Template;
    sections: Section[];
    fieldmaps: FieldMap[];
    masterItems: string;
    activeTab: ActiveTab;
    expandedSections: Set<string>;
    editingSectionId: string | null;
    editingFieldMapId: string | null;
    headerFields: HeaderFooterFields;
    footerFields: HeaderFooterFields;

    // Orchestration callbacks
    render(): void;
    updateOutput(): void;
    generateGuid(): string;

    // State mutation callbacks
    updateTemplate(key: keyof Template, value: string): void;
    setSections(sections: Section[]): void;
    setFieldmaps(fieldmaps: FieldMap[]): void;
    setHeaderFields(fields: HeaderFooterFields): void;
    setFooterFields(fields: HeaderFooterFields): void;
    setActiveTab(tab: ActiveTab): void;
    setEditingSectionId(id: string | null): void;
    setEditingFieldMapId(id: string | null): void;
    toggleExpandedSection(sectionId: string): void;
    /** Latest fieldmaps from the PCF control (avoids stale ctx after input sync while a modal is open) */
    getFieldmaps(): FieldMap[];
}
