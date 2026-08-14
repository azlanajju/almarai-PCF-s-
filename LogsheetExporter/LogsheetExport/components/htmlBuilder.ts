import { ChromeFields, Dict, ParsedInputs } from "./types";
import { buildLogoHeaderHtml } from "./logo";
import {
    chromeFieldDisplayValue,
    escapeHtml,
    formatFieldName,
    formatGeneralKey,
    formatGeneralValue,
    formatKeyFindingsColumn,
    getTemplateName,
    resolveDisplayValue,
    toSafeString
} from "./utils";

function sortByOrder(a: Dict, b: Dict): number {
    return (Number(a.sortorder) || 0) - (Number(b.sortorder) || 0);
}

/** Resolve values for PDF — maps attachment/master GUIDs to names when masterItemsJson is provided. */
function displayVal(data: ParsedInputs, value: unknown): string {
    return resolveDisplayValue(value, data.masterLookup);
}

function sectionHeader(name: string, themeColor: string): string {
    return `<div class="section-header" style="background:${themeColor};color:#fff;padding:12px 16px;font-weight:600;font-size:13px;border-radius:8px 8px 0 0;">${escapeHtml(name)}</div>`;
}

function fieldRow(label: string, value: string): string {
    return `<tr>
      <td style="width:40%;padding:10px 12px;border-bottom:1px solid #E5E7EB;color:#6B7280;font-size:11px;vertical-align:top;">${escapeHtml(label)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E5E7EB;color:#111827;font-size:12px;font-weight:500;vertical-align:top;white-space:pre-wrap;">${escapeHtml(value) || "&nbsp;"}</td>
    </tr>`;
}

function wrapDocument(title: string, themeColor: string, bodyHtml: string, instructions: string): string {
    const instr = instructions
        ? `<div style="margin-bottom:14px;padding:10px 12px;background:#EEF2FF;border-left:4px solid ${themeColor};font-size:11px;color:#374151;">${escapeHtml(instructions)}</div>`
        : "";
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; background: #F5F5F7; color: #111827; }
  .page { background: #fff; padding: 20px; }
  .title { font-size: 18px; font-weight: 700; color: ${themeColor}; margin: 0 0 4px 0; }
  .subtitle { font-size: 11px; color: #6B7280; margin: 0 0 16px 0; }
  .section-tree { margin-bottom: 16px; }
  .section-node { margin-bottom: 16px; page-break-inside: avoid; }
  .section-card {
    background: #FFFFFF; border-radius: 12px; border: 2px solid #E5E7EB;
    overflow: hidden; width: 100%;
  }
  .section-header {
    background: ${themeColor}; color: #FFFFFF; padding: 14px 18px;
    font-weight: 800; font-size: 13px; letter-spacing: 0.2px;
  }
  .section-header-level-1 { background: #003366; }
  .section-header-level-2 { background: #0055a5; }
  .section-content { padding: 16px 18px; background: #fff; }
  .fields-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .fields-table td {
    padding: 10px 12px; border-bottom: 1px solid #E5E7EB; vertical-align: top;
  }
  .field-label {
    width: 38%; color: #6B7280; font-size: 11px; font-weight: 600;
  }
  .field-value {
    color: #111827; font-size: 12px; font-weight: 500; white-space: pre-wrap;
    border: 1px solid #E5E7EB; border-radius: 6px; background: #F9FAFB;
    padding: 8px 10px !important; border-bottom: none !important;
  }
  .field-row td { border-bottom: none; padding-bottom: 12px; }
  .children-wrap { margin-top: 14px; }
  .section { margin-bottom: 18px; border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden; background: #fff; page-break-inside: avoid; }
  .section-body { padding: 0; }
  table { width: 100%; border-collapse: collapse; }
  .matrix th { background: #F3F4F6; color: #374151; font-size: 10px; padding: 8px; border: 1px solid #E5E7EB; text-align: left; }
  .matrix td { font-size: 11px; padding: 8px; border: 1px solid #E5E7EB; vertical-align: top; }
  .page-banner { background: #F3F4F6; color: ${themeColor}; padding: 8px 12px; font-weight: 600; font-size: 12px; margin: 18px 0 10px; border-radius: 6px; border: 1px solid #E5E7EB; }
  .chrome-card {
    background: #fff; border: 0.5px solid #E5E7EB; border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin-bottom: 16px; overflow: hidden;
    page-break-inside: avoid;
  }
  .chrome-title {
    background: ${themeColor}; color: #fff; padding: 12px 16px; font-weight: 800; font-size: 13px;
  }
  .chrome-grid {
    display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; padding: 16px;
  }
  .chrome-field { display: flex; flex-direction: column; gap: 4px; }
  .chrome-label { font-size: 10px; font-weight: 600; color: #6B7280; text-transform: none; }
  .chrome-value {
    font-size: 12px; color: #111827; font-weight: 500;
    border: 1px solid #E5E7EB; border-radius: 6px; background: #F9FAFB;
    padding: 8px 10px; min-height: 18px; white-space: pre-wrap;
  }
  .record-banner {
    background: #EEF2FF; border: 1px solid #C7D2FE; color: ${themeColor};
    padding: 10px 14px; border-radius: 8px; font-weight: 700; font-size: 13px;
    margin: 20px 0 12px 0;
  }
  .record-block { page-break-before: always; }
  .record-block:first-of-type { page-break-before: auto; }
  .footer-row-title {
    font-size: 11px; font-weight: 700; color: ${themeColor}; margin: 8px 0 4px; padding: 0 16px;
  }
  .kf-card {
    background: #fff; border: 0.5px solid #E5E7EB; border-radius: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin-top: 20px; overflow: hidden;
  }
  .kf-body { padding: 12px 14px; display: flex; flex-direction: column; gap: 12px; }
  .kf-row {
    display: flex; flex-wrap: nowrap; gap: 10px; align-items: flex-start;
    width: 100%; overflow: hidden;
  }
  .kf-col {
    flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 4px;
  }
  .kf-label {
    font-size: 10px; font-weight: 600; color: #6B7280; line-height: 1.2;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .kf-value {
    font-size: 12px; color: #111827; font-weight: 500;
    border: 1px solid #E5E7EB; border-radius: 5px; background: #fff;
    padding: 8px 10px; min-height: 18px; white-space: pre-wrap; word-break: break-word;
  }
  .pdf-logo-header {
    display: flex; align-items: center; justify-content: flex-start;
    margin: 0 0 14px 0; padding-bottom: 12px; border-bottom: 2px solid ${themeColor};
  }
  .pdf-logo { display: flex; align-items: center; }
  .pdf-logo svg { width: 118px; height: 64px; display: block; }
  .title-row { display: flex; flex-direction: column; gap: 2px; }
</style></head>
<body><div class="page">
  ${buildLogoHeaderHtml()}
  <div class="title-row">
    <h1 class="title">${escapeHtml(title)}</h1>
    <p class="subtitle">Generated ${new Date().toLocaleString()}</p>
  </div>
  ${instr}
  ${bodyHtml}
</div></body></html>`;
}

function groupEntryValuesBySection(entryValues: Dict[]): Map<string, Dict[]> {
    const map = new Map<string, Dict[]>();
    for (const item of entryValues) {
        const key =
            toSafeString(prop(item, "sectionname", "sectionName", "SectionName")) ||
            toSafeString(prop(item, "sectionid", "sectionId", "SectionId")) ||
            "General";
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(item);
    }
    return map;
}

interface SectionNode {
    sectionid: string;
    sectionname: string;
    sortorder: number;
    children: SectionNode[];
}

function isRootParentId(parentId: string): boolean {
    const p = parentId.trim().toLowerCase();
    return (
        !p ||
        p === "null" ||
        p === "undefined" ||
        p === "00000000-0000-0000-0000-000000000000"
    );
}

/** Read a dict property with common Power Apps / Dataverse casings. */
function prop(obj: Dict, ...keys: string[]): unknown {
    if (!obj) return undefined;
    for (const key of keys) {
        if (obj[key] !== undefined && obj[key] !== null) return obj[key];
        const found = Object.keys(obj).find((k) => k.toLowerCase() === key.toLowerCase());
        if (found !== undefined && obj[found] !== undefined && obj[found] !== null) return obj[found];
    }
    return undefined;
}

function normalizeSection(s: Dict): { sectionid: string; sectionname: string; parentsectionid: string; sortorder: number; pageid: string } {
    return {
        sectionid: toSafeString(prop(s, "sectionid", "sectionId", "SectionId")),
        sectionname: toSafeString(prop(s, "sectionname", "sectionName", "SectionName")),
        parentsectionid: toSafeString(prop(s, "parentsectionid", "parentSectionId", "ParentSectionId")),
        sortorder: Number(prop(s, "sortorder", "sortOrder", "SortOrder")) || 0,
        pageid: toSafeString(prop(s, "pageid", "pageId", "PageId"))
    };
}

/** Build parent → child section tree from flat sectionsJson. */
function buildSectionTree(sections: Dict[]): SectionNode[] {
    const normalized = sections.map(normalizeSection).filter((s) => s.sectionid);
    const nodes = new Map<string, SectionNode>();
    for (const s of normalized) {
        nodes.set(s.sectionid, {
            sectionid: s.sectionid,
            sectionname: s.sectionname || s.sectionid,
            sortorder: s.sortorder,
            children: []
        });
    }

    const roots: SectionNode[] = [];
    for (const s of normalized) {
        const node = nodes.get(s.sectionid);
        if (!node) continue;
        if (isRootParentId(s.parentsectionid) || !nodes.has(s.parentsectionid)) {
            roots.push(node);
        } else {
            nodes.get(s.parentsectionid)!.children.push(node);
        }
    }

    const sortRecursive = (list: SectionNode[]): void => {
        list.sort((a, b) => a.sortorder - b.sortorder || a.sectionname.localeCompare(b.sectionname));
        list.forEach((n) => sortRecursive(n.children));
    };
    sortRecursive(roots);
    return roots;
}

function getValueForField(
    bySectionName: Map<string, Dict[]>,
    sectionName: string,
    fieldLabel: string,
    masterLookup?: ParsedInputs["masterLookup"]
): string {
    const items = bySectionName.get(sectionName) || [];
    const match = items.find(
        (i) =>
            toSafeString(prop(i, "fieldlabel", "fieldLabel", "FieldLabel")) === fieldLabel
    );
    return match ? resolveDisplayValue(match.value, masterLookup) : "";
}

function fieldMapsForSection(fieldMaps: Dict[], sectionId: string): Dict[] {
    return fieldMaps
        .filter((fm) => toSafeString(prop(fm, "sectionid", "sectionId", "SectionId")) === sectionId)
        .sort((a, b) => (Number(prop(a, "sortorder", "sortOrder")) || 0) - (Number(prop(b, "sortorder", "sortOrder")) || 0));
}

function renderType1FieldsTable(
    fieldMaps: Dict[],
    sectionName: string,
    bySectionName: Map<string, Dict[]>,
    masterLookup?: ParsedInputs["masterLookup"]
): string {
    const items = bySectionName.get(sectionName) || [];
    const usedLabels = new Set<string>();
    const rowsFromMaps = fieldMaps
        .map((fm) => {
            const label = toSafeString(prop(fm, "fieldlabel", "fieldLabel", "FieldLabel"));
            const unit = toSafeString(prop(fm, "unit", "Unit"));
            const displayLabel = unit ? `${label} (${unit})` : label;
            usedLabels.add(label);
            const value = getValueForField(bySectionName, sectionName, label, masterLookup);
            return `<tr class="field-row">
        <td class="field-label">${escapeHtml(displayLabel)}</td>
        <td class="field-value">${escapeHtml(value) || "&nbsp;"}</td>
      </tr>`;
        })
        .join("");

    // Include note/attachment (or any) values not present in fieldMaps
    const extraRows = items
        .filter((item) => {
            const label = toSafeString(prop(item, "fieldlabel", "fieldLabel", "FieldLabel"));
            return label && !usedLabels.has(label);
        })
        .map((item) => {
            const label = toSafeString(prop(item, "fieldlabel", "fieldLabel", "FieldLabel"));
            usedLabels.add(label);
            return `<tr class="field-row">
        <td class="field-label">${escapeHtml(label)}</td>
        <td class="field-value">${escapeHtml(resolveDisplayValue(item.value, masterLookup)) || "&nbsp;"}</td>
      </tr>`;
        })
        .join("");

    const rows = rowsFromMaps + extraRows;
    if (!rows) return "";
    return `<table class="fields-table">${rows}</table>`;
}

function renderType1SectionNode(
    node: SectionNode,
    level: number,
    theme: string,
    fieldMaps: Dict[],
    bySectionName: Map<string, Dict[]>,
    masterLookup?: ParsedInputs["masterLookup"]
): string {
    const indent = level * 20;
    const headerClass = level === 0 ? "" : level === 1 ? " section-header-level-1" : " section-header-level-2";
    const maps = fieldMapsForSection(fieldMaps, node.sectionid);
    const fieldsHtml = renderType1FieldsTable(maps, node.sectionname, bySectionName, masterLookup);
    const childrenHtml = node.children
        .map((child) =>
            renderType1SectionNode(child, level + 1, theme, fieldMaps, bySectionName, masterLookup)
        )
        .join("");

    // Skip empty shells: need fields, values, or visible children (not just empty child nodes)
    const hasValues = (bySectionName.get(node.sectionname) || []).length > 0;
    const hasContent = maps.length > 0 || hasValues || !!childrenHtml;
    if (!hasContent) return "";

    return `<div class="section-node" style="margin-left:${indent}px;width:calc(100% - ${indent}px);">
  <div class="section-card">
    <div class="section-header${headerClass}" style="background:${level === 0 ? theme : level === 1 ? "#003366" : "#0055a5"};">
      ${escapeHtml(node.sectionname)}
    </div>
    <div class="section-content">
      ${fieldsHtml || (node.children.length ? "" : `<div style="color:#9CA3AF;font-size:11px;">No fields in this section</div>`)}
      ${childrenHtml ? `<div class="children-wrap">${childrenHtml}</div>` : ""}
    </div>
  </div>
</div>`;
}

function buildType1Html(data: ParsedInputs, entry: Dict): string {
    const theme = data.themeColor;
    const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
    const bySectionName = groupEntryValuesBySection(entryValues);
    const tree = buildSectionTree(data.sections);

    // If sectionsJson missing, fall back to flat grouping by values
    let bodyHtml = "";
    if (tree.length > 0) {
        bodyHtml = `<div class="section-tree">${tree
            .map((node) =>
                renderType1SectionNode(node, 0, theme, data.fieldMaps, bySectionName, data.masterLookup)
            )
            .join("")}</div>`;
    } else {
        const ordered = Array.from(bySectionName.keys());
        bodyHtml = ordered
            .map((sectionName) => {
                const items = bySectionName.get(sectionName) || [];
                const rows = items
                    .map((item) => {
                        const label = toSafeString(item.fieldlabel);
                        const value = displayVal(data, item.value);
                        return `<tr class="field-row"><td class="field-label">${escapeHtml(label)}</td><td class="field-value">${escapeHtml(value) || "&nbsp;"}</td></tr>`;
                    })
                    .join("");
                return `<div class="section-node"><div class="section-card">
          <div class="section-header" style="background:${theme};">${escapeHtml(sectionName)}</div>
          <div class="section-content"><table class="fields-table">${rows}</table></div>
        </div></div>`;
            })
            .join("");
    }

    return bodyHtml || "<p>No sections or values found. Provide sectionsJson, fieldMapsJson, and valuesJson.</p>";
}

function buildType2Html(data: ParsedInputs, entry: Dict): string {
    const theme = data.themeColor;
    const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
    const cells = data.cells || [];

    const normId = (id: string): string => id.trim().toLowerCase().replace(/[{}]/g, "");
    const cellTypeOf = (c: Dict): string =>
        toSafeString(prop(c, "celltype", "cellType", "CellType")).toLowerCase();
    const cellIdOf = (c: Dict): string => toSafeString(prop(c, "cellid", "cellId", "CellId"));
    const cellNameOf = (c: Dict): string => toSafeString(prop(c, "cellname", "cellName", "CellName"));
    const cellSectionOf = (c: Dict): string =>
        toSafeString(prop(c, "sectionid", "sectionId", "SectionId"));
    const isRowCell = (c: Dict): boolean => {
        const t = cellTypeOf(c);
        return t === "row" || t === "parameter" || t === "parameters";
    };
    const isColCell = (c: Dict): boolean => {
        const t = cellTypeOf(c);
        return t === "column" || t === "col" || (!t && !isRowCell(c));
    };

    // id -> name (case/brace insensitive). Prefer explicit row cells for parameter labels.
    const rowNameById = new Map<string, string>();
    const colNameById = new Map<string, string>();
    const anyNameById = new Map<string, string>();
    for (const c of cells) {
        const id = cellIdOf(c);
        const name = cellNameOf(c);
        if (!id || !name) continue;
        const key = normId(id);
        anyNameById.set(key, name);
        if (isRowCell(c)) rowNameById.set(key, name);
        if (isColCell(c)) colNameById.set(key, name);
        if (!cellTypeOf(c)) colNameById.set(key, name);
    }

    const resolveCellName = (
        id: string,
        prefer: "row" | "col",
        explicitName?: string
    ): string => {
        const hint = (explicitName || "").trim();
        if (hint && !/^[0-9a-f-]{32,36}$/i.test(hint)) return hint;
        if (!id || id === "_") return hint || "";
        const key = normId(id);
        if (prefer === "row") {
            return rowNameById.get(key) || anyNameById.get(key) || hint || id;
        }
        return colNameById.get(key) || anyNameById.get(key) || hint || id;
    };

    type SectionBucket = { sectionId: string; sectionName: string; items: Dict[] };
    const bySection = new Map<string, SectionBucket>();
    const normalizedSections = (data.sections || []).map(normalizeSection);
    for (const item of entryValues) {
        const sectionId =
            toSafeString(prop(item, "sectionid", "sectionId")) ||
            toSafeString(prop(item, "sectionname", "sectionName")) ||
            "General";
        const rawSectionName = toSafeString(prop(item, "sectionname", "sectionName"));
        const fromSchema = normalizedSections.find((s) => normId(s.sectionid) === normId(sectionId));
        const sectionName = fromSchema?.sectionname || rawSectionName || sectionId;
        const bucketKey = fromSchema?.sectionid || sectionId;
        if (!bySection.has(bucketKey)) {
            bySection.set(bucketKey, { sectionId: bucketKey, sectionName, items: [] });
        }
        bySection.get(bucketKey)!.items.push(item);
    }

    const orderedBuckets: SectionBucket[] = [];
    const seen = new Set<string>();
    for (const s of [...normalizedSections].sort((a, b) => a.sortorder - b.sortorder)) {
        if (!s.sectionid) continue;
        const bucket =
            bySection.get(s.sectionid) ||
            [...bySection.values()].find((b) => normId(b.sectionId) === normId(s.sectionid));
        if (!bucket) continue;
        if (!isRootParentId(s.parentsectionid)) continue;
        orderedBuckets.push({ ...bucket, sectionName: s.sectionname || bucket.sectionName });
        seen.add(normId(bucket.sectionId));
    }
    for (const [id, bucket] of bySection) {
        if (!seen.has(normId(id))) orderedBuckets.push(bucket);
    }

    if (orderedBuckets.length === 0 && cells.length > 0) {
        const sectionIds = new Set<string>();
        for (const c of cells) {
            const sid = cellSectionOf(c);
            if (sid) sectionIds.add(sid);
        }
        for (const sid of sectionIds) {
            const sec = normalizedSections.find((s) => normId(s.sectionid) === normId(sid));
            orderedBuckets.push({
                sectionId: sid,
                sectionName: sec?.sectionname || sid,
                items: []
            });
        }
    }

    const sectionsHtml = orderedBuckets
        .map((bucket) => {
            const { sectionId, sectionName, items } = bucket;
            const sectionKey = normId(sectionId);

            const sectionRowCells = cells
                .filter((c) => isRowCell(c) && normId(cellSectionOf(c)) === sectionKey)
                .sort(sortByOrder);
            const rowCellsFallback =
                sectionRowCells.length > 0
                    ? sectionRowCells
                    : cells.filter(
                          (c) =>
                              normId(cellSectionOf(c)) === sectionKey &&
                              !isColCell(c) &&
                              !!cellNameOf(c)
                      );
            const sectionColCells = cells
                .filter((c) => isColCell(c) && normId(cellSectionOf(c)) === sectionKey)
                .sort(sortByOrder);

            const rowIds: string[] = [];
            const rowLabels = new Map<string, string>();
            const colIds: string[] = [];
            const colLabels = new Map<string, string>();
            const cellMap = new Map<string, string>();

            for (const rc of rowCellsFallback) {
                const id = cellIdOf(rc);
                if (!id || rowIds.includes(id)) continue;
                rowIds.push(id);
                rowLabels.set(id, resolveCellName(id, "row", cellNameOf(rc)));
            }
            for (const cc of sectionColCells) {
                const id = cellIdOf(cc);
                if (!id || colIds.includes(id)) continue;
                colIds.push(id);
                colLabels.set(id, resolveCellName(id, "col", cellNameOf(cc)));
            }

            for (const item of items) {
                const rowId = toSafeString(prop(item, "rowcellid", "rowCellId")) || "_";
                const rowNameHint = toSafeString(
                    prop(item, "rowcellname", "rowCellName", "rowname", "parametername", "parameterName")
                );
                let colId = toSafeString(prop(item, "cellid", "cellId"));
                const colName = toSafeString(prop(item, "cellname", "cellName"));
                if (!colId && colName) {
                    const match = [...colLabels.entries()].find(([, n]) => n === colName);
                    colId = match?.[0] || colName;
                }
                if (!colId) colId = "Value";

                if (!rowIds.includes(rowId)) rowIds.push(rowId);
                const resolvedRow = resolveCellName(rowId, "row", rowNameHint);
                const current = rowLabels.get(rowId);
                if (!current || current === rowId || /^[0-9a-f-]{32,36}$/i.test(current)) {
                    rowLabels.set(rowId, resolvedRow);
                }

                if (!colIds.includes(colId)) colIds.push(colId);
                const resolvedCol = resolveCellName(colId, "col", colName);
                const currentCol = colLabels.get(colId);
                if (!currentCol || currentCol === colId || /^[0-9a-f-]{32,36}$/i.test(currentCol)) {
                    colLabels.set(colId, resolvedCol);
                }

                cellMap.set(`${rowId}||${colId}`, displayVal(data, item.value));
            }

            for (const rid of rowIds) {
                const label = rowLabels.get(rid) || rid;
                if (label === rid || /^[0-9a-f-]{32,36}$/i.test(label)) {
                    rowLabels.set(rid, resolveCellName(rid, "row"));
                }
            }
            for (const cid of colIds) {
                const label = colLabels.get(cid) || cid;
                if (label === cid || /^[0-9a-f-]{32,36}$/i.test(label)) {
                    colLabels.set(cid, resolveCellName(cid, "col"));
                }
            }

            if (rowIds.length === 0 && colIds.length === 0) {
                return `<div class="section">${sectionHeader(sectionName, theme)}<div class="section-body"><p style="padding:12px;color:#9CA3AF;font-size:11px;">No parameters found.</p></div></div>`;
            }

            if (rowIds.length === 1 && rowIds[0] === "_" && colIds.length <= 1) {
                const rows = items
                    .map((i) =>
                        fieldRow(
                            toSafeString(prop(i, "cellname", "cellName")),
                            displayVal(data, i.value)
                        )
                    )
                    .join("");
                return `<div class="section">${sectionHeader(sectionName, theme)}<div class="section-body"><table>${rows}</table></div></div>`;
            }

            const head = `<tr><th>Parameters</th>${colIds
                .map((cid) => `<th>${escapeHtml(colLabels.get(cid) || cid)}</th>`)
                .join("")}</tr>`;
            const body = rowIds
                .map((rid) => {
                    const cellsHtml = colIds
                        .map((cid) => `<td>${escapeHtml(cellMap.get(`${rid}||${cid}`) || "")}</td>`)
                        .join("");
                    return `<tr><td>${escapeHtml(rowLabels.get(rid) || rid)}</td>${cellsHtml}</tr>`;
                })
                .join("");

            return `<div class="section">${sectionHeader(sectionName, theme)}<div class="section-body"><table class="matrix">${head}${body}</table></div></div>`;
        })
        .join("");

    return sectionsHtml || "<p>No values found.</p>";
}

function buildType3Html(data: ParsedInputs, entry: Dict): string {
    const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
    const fieldMaps = data.fieldMaps || [];
    const sections = (data.sections || []).map(normalizeSection).filter((s) => s.sectionid);

    const sectionById = new Map<string, (typeof sections)[0]>();
    for (const s of sections) sectionById.set(s.sectionid, s);

    const sectionColumnsRaw = prop(entry, "sectioncolumns", "sectionColumns", "SectionColumns");
    const sectionColumns: Record<string, string[]> =
        sectionColumnsRaw && typeof sectionColumnsRaw === "object" && !Array.isArray(sectionColumnsRaw)
            ? (sectionColumnsRaw as Record<string, string[]>)
            : {};
    const globalColumnsRaw = prop(entry, "columns", "Columns");
    const globalColumns = Array.isArray(globalColumnsRaw)
        ? (globalColumnsRaw as unknown[]).map((c) => toSafeString(c)).filter(Boolean)
        : [];

    const getColumnsForParent = (parentId: string, childIds: string[]): string[] => {
        const cols: string[] = [];
        const add = (list?: string[]): void => {
            if (!list) return;
            for (const c of list) {
                const name = toSafeString(c);
                if (name && !cols.includes(name)) cols.push(name);
            }
        };
        for (const childId of childIds) add(sectionColumns[childId]);
        add(sectionColumns[parentId]);
        if (cols.length === 0) add(globalColumns);
        if (cols.length === 0) {
            const ids = childIds.length > 0 ? childIds : [parentId];
            for (const item of entryValues) {
                const sid = toSafeString(prop(item, "sectionid", "sectionId"));
                if (!ids.includes(sid)) continue;
                const col = toSafeString(prop(item, "columnid", "columnId"));
                if (col && !cols.includes(col)) cols.push(col);
            }
        }
        return cols;
    };

    type FieldRow = { sectionId: string; sectionName: string; fieldLabel: string; fieldId: string };
    const fieldsForSection = (sectionId: string, sectionName: string): FieldRow[] => {
        const maps = fieldMaps
            .filter((fm) => toSafeString(prop(fm, "sectionid", "sectionId")) === sectionId)
            .sort((a, b) => (Number(prop(a, "sortorder", "sortOrder")) || 0) - (Number(prop(b, "sortorder", "sortOrder")) || 0));
        if (maps.length > 0) {
            return maps.map((fm) => ({
                sectionId,
                sectionName,
                fieldLabel:
                    toSafeString(prop(fm, "fieldlabel", "fieldLabel")) ||
                    toSafeString(prop(fm, "fieldid", "fieldId")),
                fieldId: toSafeString(prop(fm, "fieldid", "fieldId"))
            }));
        }
        const seen = new Set<string>();
        const rows: FieldRow[] = [];
        for (const item of entryValues) {
            if (toSafeString(prop(item, "sectionid", "sectionId")) !== sectionId) continue;
            const label =
                toSafeString(prop(item, "fieldlabel", "fieldLabel")) ||
                toSafeString(prop(item, "fieldid", "fieldId"));
            if (!label || seen.has(label)) continue;
            seen.add(label);
            rows.push({
                sectionId,
                sectionName:
                    toSafeString(prop(item, "sectionname", "sectionName")) || sectionName,
                fieldLabel: label,
                fieldId: toSafeString(prop(item, "fieldid", "fieldId"))
            });
        }
        return rows;
    };

    const valueLookup = new Map<string, string>();
    for (const item of entryValues) {
        const sid = toSafeString(prop(item, "sectionid", "sectionId"));
        const field =
            toSafeString(prop(item, "fieldlabel", "fieldLabel")) ||
            toSafeString(prop(item, "fieldid", "fieldId"));
        const col = toSafeString(prop(item, "columnid", "columnId")) || "Value";
        if (!sid || !field) continue;
        valueLookup.set(`${sid}||${field}||${col}`, displayVal(data, item.value));
    }

    const renderType3Table = (fieldRows: FieldRow[], columns: string[], parentName?: string): string => {
        if (fieldRows.length === 0 && !parentName) {
            return `<p style="padding:12px;color:#9CA3AF;font-size:11px;">No fields found.</p>`;
        }

        const colCount = Math.max(columns.length, 1) + 2; // Section Name + Check Item Description + data cols
        const theme = data.themeColor || "#004687";
        const parentBanner = parentName
            ? `<tr><td colspan="${colCount}" style="background:${theme};color:#ffffff;padding:12px 16px;font-weight:800;font-size:14px;text-align:left;border:1px solid ${theme};">${escapeHtml(parentName)}</td></tr>`
            : "";

        const useMatrix = columns.length > 0;
        if (!useMatrix) {
            const rows = fieldRows
                .map((fr) => {
                    const val =
                        valueLookup.get(`${fr.sectionId}||${fr.fieldLabel}||Value`) ||
                        valueLookup.get(`${fr.sectionId}||${fr.fieldLabel}||`) ||
                        "";
                    return `<tr>
            <td>${escapeHtml(fr.sectionName)}</td>
            <td>${escapeHtml(fr.fieldLabel)}</td>
            <td>${escapeHtml(val) || "&nbsp;"}</td>
          </tr>`;
                })
                .join("");
            return `<table class="matrix" style="width:100%;border-collapse:collapse;">${parentBanner}<tr><th>Section Name</th><th>Check Item Description</th><th>Value</th></tr>${rows || `<tr><td colspan="3" style="padding:12px;color:#9CA3AF;">No fields found.</td></tr>`}</table>`;
        }

        const groups: { sectionName: string; sectionId: string; rows: FieldRow[] }[] = [];
        for (const fr of fieldRows) {
            const last = groups[groups.length - 1];
            if (last && last.sectionId === fr.sectionId) {
                last.rows.push(fr);
            } else {
                groups.push({ sectionName: fr.sectionName, sectionId: fr.sectionId, rows: [fr] });
            }
        }

        const head = `<tr><th>Section Name</th><th>Check Item Description</th>${columns
            .map((c) => `<th>${escapeHtml(c)}</th>`)
            .join("")}</tr>`;

        const body =
            groups.length === 0
                ? `<tr><td colspan="${colCount}" style="padding:12px;color:#9CA3AF;">No fields found.</td></tr>`
                : groups
                      .map((group) =>
                          group.rows
                              .map((fr, idx) => {
                                  const sectionCell =
                                      idx === 0
                                          ? `<td rowspan="${group.rows.length}">${escapeHtml(group.sectionName)}</td>`
                                          : "";
                                  const vals = columns
                                      .map(
                                          (c) =>
                                              `<td>${escapeHtml(
                                                  valueLookup.get(`${fr.sectionId}||${fr.fieldLabel}||${c}`) || ""
                                              )}</td>`
                                      )
                                      .join("");
                                  return `<tr>${sectionCell}<td>${escapeHtml(fr.fieldLabel)}</td>${vals}</tr>`;
                              })
                              .join("")
                      )
                      .join("");

        return `<table class="matrix" style="width:100%;border-collapse:collapse;">${parentBanner}${head}${body}</table>`;
    };

    /** Parent section wrapper — banner is inside the table (inline styles) so PDF always paints it. */
    const parentCard = (parentName: string, fieldRows: FieldRow[], columns: string[]): string =>
        `<div style="margin-bottom:16px;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;background:#fff;">
  ${renderType3Table(fieldRows, columns, parentName)}
</div>`;

    const roots = sections
        .filter((s) => isRootParentId(s.parentsectionid))
        .sort((a, b) => a.sortorder - b.sortorder || a.sectionname.localeCompare(b.sectionname));

    let sectionsHtml = "";

    if (roots.length > 0) {
        sectionsHtml = roots
            .map((parent) => {
                const parentId = parent.sectionid;
                const parentName = parent.sectionname || parentId;
                const children = sections
                    .filter((s) => s.parentsectionid === parentId)
                    .sort((a, b) => a.sortorder - b.sortorder || a.sectionname.localeCompare(b.sectionname));

                let fieldRows: FieldRow[] = [];
                let columns: string[] = [];

                if (children.length > 0) {
                    // Always keep parent banner — even with a single child (matches Type3 form)
                    columns = getColumnsForParent(
                        parentId,
                        children.map((c) => c.sectionid)
                    );
                    for (const child of children) {
                        fieldRows = fieldRows.concat(
                            fieldsForSection(child.sectionid, child.sectionname || child.sectionid)
                        );
                    }
                } else {
                    columns = getColumnsForParent(parentId, []);
                    fieldRows = fieldsForSection(parentId, parentName);
                }

                // Still show parent banner when schema has this parent (even if no fields yet)
                if (fieldRows.length === 0 && children.length === 0) return "";
                return parentCard(parentName, fieldRows, columns);
            })
            .filter(Boolean)
            .join("");

        const coveredSectionIds = new Set<string>();
        for (const parent of roots) {
            coveredSectionIds.add(parent.sectionid);
            for (const s of sections) {
                if (s.parentsectionid === parent.sectionid) coveredSectionIds.add(s.sectionid);
            }
        }
        const orphanIds = new Set<string>();
        for (const item of entryValues) {
            const sid = toSafeString(prop(item, "sectionid", "sectionId"));
            if (sid && !coveredSectionIds.has(sid)) orphanIds.add(sid);
        }
        if (orphanIds.size > 0) {
            const orphanRows: FieldRow[] = [];
            const orphanCols: string[] = [];
            for (const sid of orphanIds) {
                const s = sectionById.get(sid);
                const name =
                    s?.sectionname ||
                    toSafeString(
                        prop(
                            entryValues.find((v) => toSafeString(prop(v, "sectionid", "sectionId")) === sid) ||
                                {},
                            "sectionname",
                            "sectionName"
                        )
                    ) ||
                    sid;
                orphanRows.push(...fieldsForSection(sid, name));
                for (const item of entryValues) {
                    if (toSafeString(prop(item, "sectionid", "sectionId")) !== sid) continue;
                    const col = toSafeString(prop(item, "columnid", "columnId"));
                    if (col && !orphanCols.includes(col)) orphanCols.push(col);
                }
            }
            if (orphanRows.length > 0) {
                sectionsHtml += parentCard("Other", orphanRows, orphanCols);
            }
        }
    } else {
        const bySection = groupEntryValuesBySection(entryValues);
        sectionsHtml = Array.from(bySection.entries())
            .map(([sectionName, items]) => {
                const sid = toSafeString(prop(items[0] || {}, "sectionid", "sectionId")) || sectionName;
                const fieldRows = fieldsForSection(sid, sectionName);
                const columns: string[] = [];
                for (const item of items) {
                    const col = toSafeString(prop(item, "columnid", "columnId"));
                    if (col && !columns.includes(col)) columns.push(col);
                }
                return parentCard(
                    sectionName,
                    fieldRows.length
                        ? fieldRows
                        : items.map((i) => ({
                              sectionId: sid,
                              sectionName,
                              fieldLabel:
                                  toSafeString(prop(i, "fieldlabel", "fieldLabel")) ||
                                  toSafeString(prop(i, "fieldid", "fieldId")),
                              fieldId: toSafeString(prop(i, "fieldid", "fieldId"))
                          })),
                    columns
                );
            })
            .join("");
    }

    return sectionsHtml || "<p>No values found.</p>";
}

function buildType4Html(data: ParsedInputs, entry: Dict): string {
    const theme = data.themeColor;
    const entryValues = Array.isArray(entry.values) ? (entry.values as Dict[]) : [];
    const bySectionName = groupEntryValuesBySection(entryValues);

    const pages = [...data.pages].sort(sortByOrder);
    const hasPages = pages.length > 0;
    const hasSections = data.sections.some(
        (s) => !!toSafeString(prop(s, "sectionid", "sectionId"))
    );

    const renderFlatByValues = (): string => {
        const ordered = Array.from(bySectionName.keys());
        return ordered
            .map((sectionName) => {
                const items = bySectionName.get(sectionName) || [];
                const rows = items
                    .map((item) =>
                        fieldRow(
                            toSafeString(prop(item, "fieldlabel", "fieldLabel")),
                            displayVal(data, item.value)
                        )
                    )
                    .join("");
                return `<div class="section">${sectionHeader(sectionName, theme)}<div class="section-body"><table>${rows}</table></div></div>`;
            })
            .join("");
    };

    const renderPageTree = (pageSections: Dict[]): string => {
        const tree = buildSectionTree(pageSections);
        if (tree.length === 0) return "";
        return `<div class="section-tree">${tree
            .map((node) =>
                renderType1SectionNode(node, 0, theme, data.fieldMaps, bySectionName, data.masterLookup)
            )
            .join("")}</div>`;
    };

    // No sections schema → flat fallback
    if (!hasSections) {
        return renderFlatByValues() || "<p>No sections or values found.</p>";
    }

    const normalizedSections = data.sections.map(normalizeSection).filter((s) => s.sectionid);
    const sectionsById = new Map<string, ReturnType<typeof normalizeSection>>();
    for (const s of normalizedSections) sectionsById.set(s.sectionid, s);

    /** Same rule as Type4 form: section is on page if self or any descendant has that pageid. */
    const sectionBelongsToPage = (sectionId: string, pageId: string): boolean => {
        const s = sectionsById.get(sectionId);
        if (!s) return false;
        if (s.pageid === pageId) return true;
        for (const child of normalizedSections) {
            if (child.parentsectionid === sectionId && sectionBelongsToPage(child.sectionid, pageId)) {
                return true;
            }
        }
        return false;
    };

    let body = "";

    if (hasPages) {
        body = pages
            .map((p) => {
                const pageId = toSafeString(prop(p, "pageid", "pageId"));
                const pageName = toSafeString(prop(p, "pagename", "pageName")) || pageId || "Page";
                const pageSections = normalizedSections.filter((s) =>
                    sectionBelongsToPage(s.sectionid, pageId)
                );

                const includedIds = new Set(pageSections.map((s) => s.sectionid));
                const withAncestors = [...pageSections];
                for (const s of pageSections) {
                    let parentId = s.parentsectionid;
                    while (parentId && !isRootParentId(parentId) && !includedIds.has(parentId)) {
                        const parent = sectionsById.get(parentId);
                        if (!parent) break;
                        withAncestors.push(parent);
                        includedIds.add(parentId);
                        parentId = parent.parentsectionid;
                    }
                }

                const deduped: Dict[] = [];
                const seenIds = new Set<string>();
                for (const s of withAncestors) {
                    if (!s.sectionid || seenIds.has(s.sectionid)) continue;
                    seenIds.add(s.sectionid);
                    deduped.push({
                        sectionid: s.sectionid,
                        sectionname: s.sectionname,
                        parentsectionid: s.parentsectionid,
                        sortorder: s.sortorder,
                        pageid: s.pageid
                    });
                }

                const treeHtml = renderPageTree(deduped);
                if (!treeHtml) return "";
                return `<div class="page-banner">${escapeHtml(pageName)}</div>${treeHtml}`;
            })
            .filter(Boolean)
            .join("");
    } else {
        body = renderPageTree(
            normalizedSections.map((s) => ({
                sectionid: s.sectionid,
                sectionname: s.sectionname,
                parentsectionid: s.parentsectionid,
                sortorder: s.sortorder,
                pageid: s.pageid
            }))
        );
    }

    if (!body && entryValues.length > 0) {
        body = renderFlatByValues();
    }

    return body || "<p>No pages, sections, or values found. Provide pagesJson, sectionsJson, fieldMapsJson, and valuesJson.</p>";
}

function renderChromeFieldsGrid(
    fields: ChromeFields,
    values: Dict,
    masterLookup?: ParsedInputs["masterLookup"]
): string {
    const keys = Object.keys(fields);
    if (keys.length === 0) return "";
    const cells = keys
        .map((key) => {
            const field = fields[key];
            const label = formatFieldName(key);
            const display = resolveDisplayValue(chromeFieldDisplayValue(field, values[key]), masterLookup);
            return `<div class="chrome-field">
        <div class="chrome-label">${escapeHtml(label)}</div>
        <div class="chrome-value">${escapeHtml(display) || "&nbsp;"}</div>
      </div>`;
        })
        .join("");
    return `<div class="chrome-grid">${cells}</div>`;
}

function renderGeneralInputBlock(data: ParsedInputs): string {
    const entries = Object.entries(data.generalInput || {});
    if (entries.length === 0) return "";

    const cells = entries
        .map(([key, value]) => {
            const label = formatGeneralKey(key);
            const display = formatGeneralValue(value);
            return `<div class="chrome-field">
        <div class="chrome-label">${escapeHtml(label)}</div>
        <div class="chrome-value">${escapeHtml(display) || "&nbsp;"}</div>
      </div>`;
        })
        .join("");

    return `<div class="chrome-card">
  <div class="chrome-title">General</div>
  <div class="chrome-grid">${cells}</div>
</div>`;
}

function renderHeaderBlock(data: ParsedInputs): string {
    const keys = Object.keys(data.headerFields);
    if (keys.length === 0) return "";
    return `<div class="chrome-card">
  <div class="chrome-title">Header</div>
  ${renderChromeFieldsGrid(data.headerFields, data.headerValues, data.masterLookup)}
</div>`;
}

function renderFooterBlock(data: ParsedInputs): string {
    const keys = Object.keys(data.footerFields);
    if (keys.length === 0) return "";

    const rows = data.footerRows.length > 0 ? data.footerRows : [{}];
    const rowsHtml = rows
        .map((row, idx) => {
            const title =
                rows.length > 1
                    ? `<div class="footer-row-title">Row ${idx + 1}</div>`
                    : "";
            return `${title}${renderChromeFieldsGrid(data.footerFields, row, data.masterLookup)}`;
        })
        .join("");

    return `<div class="chrome-card" style="margin-top:20px;">
  <div class="chrome-title">Footer</div>
  ${rowsHtml}
</div>`;
}

function collectKeyFindingsColumns(rows: Dict[]): string[] {
    const columns: string[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
        for (const key of Object.keys(row)) {
            if (!seen.has(key)) {
                seen.add(key);
                columns.push(key);
            }
        }
    }
    return columns;
}

function renderKeyFindingsBlock(data: ParsedInputs): string {
    const rows = data.keyFindingsRows || [];
    if (rows.length === 0) return "";

    const columns = collectKeyFindingsColumns(rows);
    if (columns.length === 0) return "";

    const rowsHtml = rows
        .map((row) => {
            const colsHtml = columns
                .map((col) => {
                    const label = formatKeyFindingsColumn(col);
                    const value = displayVal(data, row[col]);
                    return `<div class="kf-col">
        <div class="kf-label">${escapeHtml(label)}</div>
        <div class="kf-value">${escapeHtml(value) || "&nbsp;"}</div>
      </div>`;
                })
                .join("");
            return `<div class="kf-row">${colsHtml}</div>`;
        })
        .join("");

    return `<div class="kf-card">
  <div class="chrome-title">Key Findings</div>
  <div class="kf-body">${rowsHtml}</div>
</div>`;
}

function buildEntryBody(data: ParsedInputs, entryIndex: number): string {
    const entry = data.values[entryIndex] ?? {};
    switch (data.formType) {
        case "type2":
            return buildType2Html(data, entry);
        case "type3":
            return buildType3Html(data, entry);
        case "type4":
            return buildType4Html(data, entry);
        case "type1":
        default:
            return buildType1Html(data, entry);
    }
}

/**
 * Builds one HTML document for PDF export.
 * Layout: General → Header → Records → Footer → Key Findings
 */
export function buildLogsheetHtml(data: ParsedInputs): string {
    const templateName = getTemplateName(data.templates, data.values[0]);
    const generalHtml = renderGeneralInputBlock(data);
    const headerHtml = renderHeaderBlock(data);
    const footerHtml = renderFooterBlock(data);
    const keyFindingsHtml = renderKeyFindingsBlock(data);

    const entries = data.values.length > 0 ? data.values : [{}];
    const recordsHtml = entries
        .map((_entry, i) => `<div class="record-block">${buildEntryBody(data, i)}</div>`)
        .join("");

    const body = `${generalHtml}${headerHtml}${recordsHtml}${footerHtml}${keyFindingsHtml}`;
    return wrapDocument(templateName, data.themeColor, body, "");
}
