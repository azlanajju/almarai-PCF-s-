export interface Template {
    templateid: string;
    templatename: string;
    instructions?: string;
}

export interface Page {
    pageid: string;
    pagename: string;
    templateid: string;
    sortorder: number;
}

export interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    pageid: string | null;
    parentsectionid: string | null;
    sortorder: number;
}

export interface FieldMap {
    fieldid: string;
    sectionid: string;
    fieldlabel: string;
    fieldtype: "text" | "number" | "dropdown" | "selections" | "checkbox" | "date" | "time";
    options?: string | null;
    hinttexts?: string | null;
    isrequired?: boolean;
    sortorder: number;
}

export interface HeaderFooterField {
    type: "Text" | "Dropdown" | "Date" | "Boolean" | "Master" | "Number" | "Time";
    data: string | string[] | boolean | null;
}

export type HeaderFooterFields = Record<string, HeaderFooterField>;

export interface RenderContext {
    template: Template;
    pages: Page[];
    sections: Section[];
    fieldmaps: FieldMap[];
    activeTab: "template" | "pages" | "sectionsAndFields" | "headerAndFooter";
    editingPageId: string | null;
    editingSectionId: string | null;
    editingFieldMapId: string | null;
    expandedSections: Set<string>;
    headerFields: HeaderFooterFields;
    footerFields: HeaderFooterFields;
    /** Comma-separated master category names from `masterItemsJson` input (shared for header/footer and sections). */
    masterItems?: string;

    render(): void;
    updateOutput(): void;
    setActiveTab(tab: "template" | "pages" | "sectionsAndFields" | "headerAndFooter"): void;
    updateTemplateField(key: keyof Template, value: string): void;
    setPages(pages: Page[]): void;
    setSections(sections: Section[]): void;
    setFieldmaps(fieldmaps: FieldMap[]): void;
    setEditingPageId(id: string | null): void;
    setEditingSectionId(id: string | null): void;
    setEditingFieldMapId(id: string | null): void;
    setHeaderFields(fields: HeaderFooterFields): void;
    setFooterFields(fields: HeaderFooterFields): void;
    generateValuesJson(): string;
}
