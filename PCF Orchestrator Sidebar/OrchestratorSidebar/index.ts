import { IInputs, IOutputs } from "./generated/ManifestTypes";

/** Inline SVG from Assets/icons/folder.svg – stroke uses currentColor to inherit (Sidebar-style). */
const FOLDER_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit"><path d="M3 8.2C3 7.07989 3 6.51984 3.21799 6.09202C3.40973 5.71569 3.71569 5.40973 4.09202 5.21799C4.51984 5 5.0799 5 6.2 5H9.67452C10.1637 5 10.4083 5 10.6385 5.05526C10.8425 5.10425 11.0376 5.18506 11.2166 5.29472C11.4184 5.4184 11.5914 5.59135 11.9373 5.93726L12.0627 6.06274C12.4086 6.40865 12.5816 6.5816 12.7834 6.70528C12.9624 6.81494 13.1575 6.89575 13.3615 6.94474C13.5917 7 13.8363 7 14.3255 7H17.8C18.9201 7 19.4802 7 19.908 7.21799C20.2843 7.40973 20.5903 7.71569 20.782 8.09202C21 8.51984 21 9.0799 21 10.2V15.8C21 16.9201 21 17.4802 20.782 17.908C20.5903 18.2843 20.2843 18.5903 19.908 18.782C19.4802 19 18.9201 19 17.8 19H6.2C5.07989 19 4.51984 19 4.09202 18.782C3.71569 18.5903 3.40973 18.2843 3.21799 17.908C3 17.4802 3 16.9201 3 15.8V8.2Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** Inline SVG from Assets/icons/process.svg – stroke uses currentColor to inherit (Sidebar-style). */
const PROCESS_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit"><path d="M15 12C15 13.6569 13.6569 15 12 15C10.3431 15 9 13.6569 9 12C9 10.3431 10.3431 9 12 9C13.6569 9 15 10.3431 15 12Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.9046 3.06005C12.6988 3 12.4659 3 12 3C11.5341 3 11.3012 3 11.0954 3.06005C10.7942 3.14794 10.5281 3.32808 10.3346 3.57511C10.2024 3.74388 10.1159 3.96016 9.94291 4.39272C9.69419 5.01452 9.00393 5.33471 8.36857 5.123L7.79779 4.93281C7.3929 4.79785 7.19045 4.73036 6.99196 4.7188C6.70039 4.70181 6.4102 4.77032 6.15701 4.9159C5.98465 5.01501 5.83376 5.16591 5.53197 5.4677C5.21122 5.78845 5.05084 5.94882 4.94896 6.13189C4.79927 6.40084 4.73595 6.70934 4.76759 7.01551C4.78912 7.2239 4.87335 7.43449 5.04182 7.85566C5.30565 8.51523 5.05184 9.26878 4.44272 9.63433L4.16521 9.80087C3.74031 10.0558 3.52786 10.1833 3.37354 10.3588C3.23698 10.5141 3.13401 10.696 3.07109 10.893C3 11.1156 3 11.3658 3 11.8663C3 12.4589 3 12.7551 3.09462 13.0088C3.17823 13.2329 3.31422 13.4337 3.49124 13.5946C3.69158 13.7766 3.96395 13.8856 4.50866 14.1035C5.06534 14.3261 5.35196 14.9441 5.16236 15.5129L4.94721 16.1584C4.79819 16.6054 4.72367 16.829 4.7169 17.0486C4.70875 17.3127 4.77049 17.5742 4.89587 17.8067C5.00015 18.0002 5.16678 18.1668 5.5 18.5C5.83323 18.8332 5.99985 18.9998 6.19325 19.1041C6.4258 19.2295 6.68733 19.2913 6.9514 19.2831C7.17102 19.2763 7.39456 19.2018 7.84164 19.0528L8.36862 18.8771C9.00393 18.6654 9.6942 18.9855 9.94291 19.6073C10.1159 20.0398 10.2024 20.2561 10.3346 20.4249C10.5281 20.6719 10.7942 20.8521 11.0954 20.94C11.3012 21 11.5341 21 12 21C12.4659 21 12.6988 21 12.9046 20.94C13.2058 20.8521 13.4719 20.6719 13.6654 20.4249C13.7976 20.2561 13.8841 20.0398 14.0571 19.6073C14.3058 18.9855 14.9961 18.6654 15.6313 18.8773L16.1579 19.0529C16.605 19.2019 16.8286 19.2764 17.0482 19.2832C17.3123 19.2913 17.5738 19.2296 17.8063 19.1042C17.9997 18.9999 18.1664 18.8333 18.4996 18.5001C18.8328 18.1669 18.9994 18.0002 19.1037 17.8068C19.2291 17.5743 19.2908 17.3127 19.2827 17.0487C19.2759 16.8291 19.2014 16.6055 19.0524 16.1584L18.8374 15.5134C18.6477 14.9444 18.9344 14.3262 19.4913 14.1035C20.036 13.8856 20.3084 13.7766 20.5088 13.5946C20.6858 13.4337 20.8218 13.2329 20.9054 13.0088C21 12.7551 21 12.4589 21 11.8663C21 11.3658 21 11.1156 20.9289 10.893C20.866 10.696 20.763 10.5141 20.6265 10.3588C20.4721 10.1833 20.2597 10.0558 19.8348 9.80087L19.5569 9.63416C18.9478 9.26867 18.6939 8.51514 18.9578 7.85558C19.1262 7.43443 19.2105 7.22383 19.232 7.01543C19.2636 6.70926 19.2003 6.40077 19.0506 6.13181C18.9487 5.94875 18.7884 5.78837 18.4676 5.46762C18.1658 5.16584 18.0149 5.01494 17.8426 4.91583C17.5894 4.77024 17.2992 4.70174 17.0076 4.71872C16.8091 4.73029 16.6067 4.79777 16.2018 4.93273L15.6314 5.12287C14.9961 5.33464 14.3058 5.0145 14.0571 4.39272C13.8841 3.96016 13.7976 3.74388 13.6654 3.57511C13.4719 3.32808 13.2058 3.14794 12.9046 3.06005Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** One row from the input JSON: folder or process (leaf). */
interface HierarchyItem {
    ID: number;
    FolderName: string;
    ParentFolder: string;
    ProcessName?: string;
    HierarchyOrder?: number;
    IsDisabled?: boolean;
}

type NodeLevel = "folder" | "process";

interface TreeNode {
    id: string;
    label: string;
    level: NodeLevel;
    path: string;
    children: TreeNode[];
    expanded: boolean;
    selected: boolean;
    parentNode?: TreeNode;
    itemId: number;
    hierarchyOrder: number;
    isDisabled: boolean;
}

export class OrchestratorSidebarV6 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private treeRoot: TreeNode[] = [];
    private selectedNode: TreeNode | null = null;
    private lastHierarchyJson = "";
    private lastAppliedActivePath = "";
    private customFolderIconSvg = "";
    private customProcessIconSvg = "";

    constructor() {
        // Empty
    }

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        _state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        this.container.className = "OrchestratorSidebarV6-container";
        this.container.style.cssText = `
            width: 100%; height: 100%; font-family: Arial, sans-serif; font-size: 10px;
            background-color: #ffffff; overflow-y: auto; overflow-x: hidden; box-sizing: border-box;
        `;
    }

    private getFontSizePx(ctx: ComponentFramework.Context<IInputs>): number {
        const param = ctx.parameters.fontSize;
        if (param?.raw === undefined || param?.raw === null) return 10;
        const n = typeof param.raw === "number" ? param.raw : parseInt(String(param.raw).trim(), 10);
        return Number.isNaN(n) || n < 1 ? 10 : n;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
        const fontSizePx = this.getFontSizePx(context);
        this.container.style.fontSize = `${fontSizePx}px`;

        const folderSvg = (context.parameters.folderIconSvg?.raw != null ? String(context.parameters.folderIconSvg.raw).trim() : "") as string;
        const processSvg = (context.parameters.processIconSvg?.raw != null ? String(context.parameters.processIconSvg.raw).trim() : "") as string;
        const iconsChanged = folderSvg !== this.customFolderIconSvg || processSvg !== this.customProcessIconSvg;
        if (iconsChanged) {
            this.customFolderIconSvg = folderSvg;
            this.customProcessIconSvg = processSvg;
        }

        const hierarchyJson = (context.parameters.hierarchyDataJson?.raw ?? "") as string;
        if (hierarchyJson !== this.lastHierarchyJson) {
            this.lastHierarchyJson = hierarchyJson;
            this.buildTree(hierarchyJson);
            this.renderTree();
            this.lastAppliedActivePath = "";
        } else if (iconsChanged) {
            this.renderTree();
        }

        const activePathParam = context.parameters.activePath;
        const currentPath = this.normalizePath(activePathParam?.raw == null ? "" : String(activePathParam.raw));
        if (currentPath !== this.lastAppliedActivePath) {
            this.lastAppliedActivePath = currentPath;
            this.applyActivePathFromInput(context);
        }

        const resetSelection = context.parameters.resetSelection?.raw === true;
        if (resetSelection) {
            this.selectedNode = null;
            this.clearAllSelections(this.treeRoot);
            this.renderTree();
            this.notifyOutputChanged();
        }
    }

    private normalizePath(input: string | null | undefined): string {
        if (input == null) return "";
        return String(input).trim().replace(/\\/g, "/");
    }

    private findNodeByPath(nodes: TreeNode[], path: string): TreeNode | null {
        for (const node of nodes) {
            if (node.path === path) return node;
            const found = this.findNodeByPath(node.children, path);
            if (found) return found;
        }
        return null;
    }

    private applyActivePathFromInput(context: ComponentFramework.Context<IInputs>): void {
        const raw = context.parameters.activePath?.raw;
        const path = this.normalizePath(raw == null ? "" : String(raw));
        if (!path || this.treeRoot.length === 0) return;
        const node = this.findNodeByPath(this.treeRoot, path);
        if (!node || node.isDisabled || this.selectedNode === node) return;
        this.clearAllSelections(this.treeRoot);
        node.selected = true;
        this.selectedNode = node;
        let p = node.parentNode;
        while (p) {
            p.expanded = true;
            p = p.parentNode;
        }
        this.notifyOutputChanged();
        this.renderTree();
    }

    private buildTree(hierarchyJson: string): void {
        if (!hierarchyJson || hierarchyJson.trim() === "") {
            this.treeRoot = [];
            return;
        }
        try {
            const items = JSON.parse(hierarchyJson) as HierarchyItem[];
            const expandedStates = new Map<string, boolean>();
            const selectedId = this.selectedNode?.itemId ?? null;

            const saveExpanded = (nodes: TreeNode[]): void => {
                nodes.forEach((n) => {
                    expandedStates.set(n.id, n.expanded);
                    saveExpanded(n.children);
                });
            };
            saveExpanded(this.treeRoot);
            this.treeRoot = [];
            this.selectedNode = null;

            const processName = (item: HierarchyItem) =>
                (item.ProcessName != null && String(item.ProcessName).trim() !== ""
                    ? String(item.ProcessName).trim()
                    : "") as string;
            const isProcessRow = (item: HierarchyItem) => processName(item) !== "";
            const folderName = (item: HierarchyItem) => (item.FolderName != null ? String(item.FolderName).trim() : "") || "Folder";
            const parentFolderName = (item: HierarchyItem) => (item.ParentFolder != null ? String(item.ParentFolder).trim() : "");
            const hierarchyOrder = (item: HierarchyItem) => {
                const v = item.HierarchyOrder;
                if (v != null && typeof v === "number" && !Number.isNaN(v)) return v;
                return 0;
            };
            const isDisabled = (item: HierarchyItem) => item.IsDisabled === true;

            // Folder key = (FolderName, ParentFolder) – same folder can contain many processes
            type FolderKey = string;
            const toKey = (fn: string, pf: string) => `${fn}\0${pf}`;

            const folderKeysSet = new Set<FolderKey>();
            items.forEach((item) => {
                const fn = folderName(item);
                const pf = parentFolderName(item);
                folderKeysSet.add(toKey(fn, pf));
            });
            // Ensure parent folders exist (e.g. "Manufacturing" when we have (Bakery, Manufacturing))
            const ensureParentKeys = new Set<FolderKey>(folderKeysSet);
            folderKeysSet.forEach((k) => {
                const pf = k.split("\0")[1];
                if (pf === "") return;
                const hasParent = Array.from(ensureParentKeys).some((pk) => pk.startsWith(pf + "\0"));
                if (!hasParent) ensureParentKeys.add(toKey(pf, ""));
            });

            const folderNodesByKey = new Map<FolderKey, TreeNode>();

            // Create one folder node per (FolderName, ParentFolder)
            ensureParentKeys.forEach((key) => {
                const [fn, pf] = key.split("\0");
                const firstRow = items.find((r) => folderName(r) === fn && parentFolderName(r) === pf);
                const rowId = firstRow?.ID ?? 0;
                const order = firstRow != null ? hierarchyOrder(firstRow) : 0;
                const folderNode: TreeNode = {
                    id: `folder-${key.replace(/\0/g, "|")}`,
                    label: fn,
                    level: "folder",
                    path: "",
                    children: [],
                    expanded: expandedStates.get(`folder-${key}`) ?? false,
                    selected: false,
                    itemId: rowId,
                    hierarchyOrder: order,
                    isDisabled: firstRow != null ? isDisabled(firstRow) : false,
                };
                folderNodesByKey.set(key, folderNode);
            });

            // Link folders: parent of (fn, pf) is folder (pf, parentOfPf)
            folderNodesByKey.forEach((folderNode, key) => {
                const [, pf] = key.split("\0");
                if (pf === "") {
                    this.treeRoot.push(folderNode);
                    return;
                }
                const parentKey = Array.from(folderNodesByKey.keys()).find((k) => k.startsWith(pf + "\0"));
                if (parentKey) {
                    const parentFolder = folderNodesByKey.get(parentKey)!;
                    folderNode.parentNode = parentFolder;
                    parentFolder.children.push(folderNode);
                } else {
                    this.treeRoot.push(folderNode);
                }
            });

            // Add process nodes under their folder (FolderName, ParentFolder)
            items.forEach((item) => {
                if (!isProcessRow(item)) return;
                const fn = folderName(item);
                const pf = parentFolderName(item);
                const key = toKey(fn, pf);
                const folder = folderNodesByKey.get(key);
                if (!folder) return;
                const label = processName(item);
                const processNode: TreeNode = {
                    id: `node-${item.ID}`,
                    label,
                    level: "process",
                    path: "",
                    children: [],
                    expanded: false,
                    selected: false,
                    itemId: item.ID,
                    parentNode: folder,
                    hierarchyOrder: hierarchyOrder(item),
                    isDisabled: isDisabled(item),
                };
                folder.children.push(processNode);
            });

            const assignPaths = (node: TreeNode, prefix: string): void => {
                node.path = prefix ? prefix + "/" + node.label : node.label;
                node.children.forEach((child) => assignPaths(child, node.path));
            };
            this.treeRoot.forEach((root) => assignPaths(root, ""));

            const sortAlphabetically = (a: TreeNode, b: TreeNode) =>
                a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
            this.treeRoot.sort(sortAlphabetically);
            folderNodesByKey.forEach((n) => n.children.sort(sortAlphabetically));

            if (selectedId != null) {
                const findById = (nodes: TreeNode[]): TreeNode | null => {
                    for (const node of nodes) {
                        if (node.itemId === selectedId) return node;
                        const f = findById(node.children);
                        if (f) return f;
                    }
                    return null;
                };
                this.selectedNode = findById(this.treeRoot);
                if (this.selectedNode) {
                    this.selectedNode.selected = true;
                    let p = this.selectedNode.parentNode;
                    while (p) {
                        p.expanded = true;
                        p = p.parentNode;
                    }
                }
            }
        } catch (e) {
            console.error("OrchestratorSidebarV6: Error parsing hierarchy JSON", e);
            this.treeRoot = [];
        }
    }

    private renderTree(): void {
        this.container.innerHTML = "";
        if (this.treeRoot.length === 0) {
            const empty = document.createElement("div");
            empty.textContent = "No hierarchy data available";
            empty.style.cssText = "padding: 16px; color: #666; text-align: center;";
            this.container.appendChild(empty);
            return;
        }
        const ul = document.createElement("ul");
        ul.className = "tree-view";
        ul.style.cssText = "list-style: none; margin: 0; padding: 8px 0;";
        this.treeRoot.forEach((node) => ul.appendChild(this.createTreeNodeElement(node)));
        this.container.appendChild(ul);
    }

    private getExpandIcon(): string {
        return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit"><path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }

    private isValidSvgMarkup(s: string): boolean {
        return s.length > 0 && s.toLowerCase().includes("<svg");
    }

    private setNodeIcon(iconEl: HTMLDivElement, level: NodeLevel): void {
        if (level === "folder") {
            iconEl.innerHTML = this.isValidSvgMarkup(this.customFolderIconSvg) ? this.customFolderIconSvg : FOLDER_ICON_SVG;
        } else {
            iconEl.innerHTML = this.isValidSvgMarkup(this.customProcessIconSvg) ? this.customProcessIconSvg : PROCESS_ICON_SVG;
        }
    }

    private createTreeNodeElement(node: TreeNode): HTMLLIElement {
        const li = document.createElement("li");
        li.className = "tree-item";
        li.title = node.level === "folder" ? "Folder" : "Process";
        if (node.expanded) li.classList.add("expanded");
        if (node.selected) li.classList.add("selected");
        if (node.isDisabled) li.classList.add("disabled");

        const inner = document.createElement("div");
        inner.className = "tree-item-inner";

        if (node.children.length > 0) {
            const expandIcon = document.createElement("div");
            expandIcon.className = "tree-expand-icon";
            if (node.expanded) expandIcon.classList.add("expanded");
            expandIcon.innerHTML = this.getExpandIcon();
            expandIcon.onclick = (e) => {
                if (node.isDisabled) return;
                e.stopPropagation();
                node.expanded = !node.expanded;
                this.renderTree();
            };
            inner.appendChild(expandIcon);
        } else {
            const spacer = document.createElement("div");
            spacer.style.width = "20px";
            spacer.style.marginRight = "4px";
            spacer.style.flexShrink = "0";
            inner.appendChild(spacer);
        }

        const icon = document.createElement("div");
        icon.className = "tree-item-icon";
        this.setNodeIcon(icon, node.level);
        inner.appendChild(icon);

        const label = document.createElement("div");
        label.className = "tree-item-label";
        label.textContent = node.label;
        inner.appendChild(label);

        li.appendChild(inner);
        li.onclick = (e) => {
            if ((e.target as HTMLElement).closest(".tree-expand-icon")) return;
            if (node.isDisabled) return;
            e.stopPropagation();
            e.preventDefault();
            if (node.level === "folder" && node.children.length > 0) {
                node.expanded = !node.expanded;
            }
            this.selectNode(node);
        };

        if (node.children.length > 0 && node.expanded) {
            const childrenList = document.createElement("ul");
            childrenList.className = "tree-children";
            node.children.forEach((child) => childrenList.appendChild(this.createTreeNodeElement(child)));
            li.appendChild(childrenList);
        }
        return li;
    }

    private clearAllSelections(nodes: TreeNode[]): void {
        nodes.forEach((node) => {
            node.selected = false;
            if (node.children.length > 0) this.clearAllSelections(node.children);
        });
    }

    private selectNode(node: TreeNode): void {
        if (node.isDisabled) return;
        this.clearAllSelections(this.treeRoot);
        node.selected = true;
        this.selectedNode = node;
        let p = node.parentNode;
        while (p) {
            p.expanded = true;
            p = p.parentNode;
        }
        this.notifyOutputChanged();
        this.renderTree();
    }

    public getOutputs(): IOutputs {
        return {
            selectedPath: this.selectedNode?.path ?? "",
            selectedLevel: this.selectedNode?.level ?? "",
            selectedId: this.selectedNode?.itemId,
            selectedValue: this.selectedNode?.label ?? "",
            onSelect: "",
        };
    }

    public destroy(): void {
        this.container.innerHTML = "";
    }
}
