export interface Template {
    lstemplateid: string;
    lstemplatename: string;
    revisionnumber: string;
    instructions?: string;
    headercontent?: string;
    footercontent?: string;
    templatetype: string;
}

export interface Section {
    sectionid: string;
    sectionname: string;
    templateid: string;
    parentsectionid: string | null;
    sortorder: number;
}

export interface Cell {
    cellid: string;
    celltype: "row" | "column";
    cellname: string;
    sectionid: string;
    sortorder: number;
    cellfieldtype: string;
    options?: string | null;
    hinttexts?: string | null;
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
    cells: Cell[];
    activeTab: "template" | "sections" | "cells" | "headerAndFooter";
    editingSectionId: string | null;
    editingCellId: string | null;
    masterItems: string;
    headerFields: HeaderFooterFields;
    footerFields: HeaderFooterFields;

    render(): void;
    updateOutput(): void;
    setActiveTab(tab: "template" | "sections" | "cells" | "headerAndFooter"): void;
    updateTemplateField(key: keyof Template, value: string): void;
    setSections(sections: Section[]): void;
    setCells(cells: Cell[]): void;
    setEditingSectionId(id: string | null): void;
    setEditingCellId(id: string | null): void;
    setHeaderFields(fields: HeaderFooterFields): void;
    setFooterFields(fields: HeaderFooterFields): void;
}
