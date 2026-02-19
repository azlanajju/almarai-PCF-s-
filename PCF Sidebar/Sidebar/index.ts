import { IInputs, IOutputs } from "./generated/ManifestTypes";

interface HierarchyItem {
    hierarchy_id: number;
    location: string;
    site: string;
    plant: string;
    area: string;
}

interface TreeNode {
    id: string;
    label: string;
    level: 'location' | 'site' | 'plant' | 'area';
    path: string;
    children: TreeNode[];
    expanded: boolean;
    selected: boolean;
    parent?: TreeNode;
    hierarchyId?: number;
}

export class SidebarV4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private treeRoot: TreeNode[] = [];
    private selectedNode: TreeNode | null = null;
    private lastHierarchyJson: string = "";
    private lastAppliedActivePath: string = "";

    constructor() {
        // Empty
    }

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;

        this.container.className = "SidebarV4-container";
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            font-family: Arial, sans-serif;
            font-size: 10px;
            background-color: #ffffff;
            overflow-y: auto;
            overflow-x: hidden;
            box-sizing: border-box;
        `;
    }

    private getFontSizePx(context: ComponentFramework.Context<IInputs>): number {
        const param = context.parameters.fontSize;
        if (!param || param.raw === undefined || param.raw === null) return 10;
        const n = typeof param.raw === "number" ? param.raw : parseInt(String(param.raw).trim(), 10);
        return Number.isNaN(n) || n < 1 ? 10 : n;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const fontSizePx = this.getFontSizePx(context);
        this.container.style.fontFamily = "Arial, sans-serif";
        this.container.style.fontSize = `${fontSizePx}px`;

        const hierarchyJson = context.parameters.hierarchyDataJson.raw || "";
        
        // Only rebuild tree if JSON has changed
        if (hierarchyJson !== this.lastHierarchyJson) {
            this.lastHierarchyJson = hierarchyJson;
            this.buildTree(hierarchyJson);
            this.renderTree();
            this.lastAppliedActivePath = ""; // so current activePath is re-applied after data change
        }

        // When activePath input value changes, navigate to that item (select it and expand parents)
        const activePathParam = context.parameters.activePath;
        const currentPath = this.normalizePath(activePathParam?.raw == null ? "" : String(activePathParam.raw));
        if (currentPath !== this.lastAppliedActivePath) {
            this.lastAppliedActivePath = currentPath;
            this.applyActivePathFromInput(context);
        }
    }

    /** Normalize path: trim and use forward slashes for matching tree paths */
    private normalizePath(input: string | null | undefined): string {
        if (input == null) return "";
        return String(input).trim().replace(/\\/g, "/");
    }

    /** Find a node by exact path match in the tree */
    private findNodeByPath(nodes: TreeNode[], path: string): TreeNode | null {
        for (const node of nodes) {
            if (node.path === path) return node;
            const found = this.findNodeByPath(node.children, path);
            if (found) return found;
        }
        return null;
    }

    /** When activePath input is set, select that item and expand parents; then re-render if selection changed */
    private applyActivePathFromInput(context: ComponentFramework.Context<IInputs>): void {
        const param = context.parameters.activePath;
        const raw = param?.raw;
        const path = this.normalizePath(raw == null ? "" : String(raw));
        if (!path || this.treeRoot.length === 0) return;

        const node = this.findNodeByPath(this.treeRoot, path);
        if (!node) return;

        if (this.selectedNode === node) return;

        this.clearAllSelections(this.treeRoot);
        node.selected = true;
        this.selectedNode = node;
        let parent = node.parent;
        while (parent) {
            parent.expanded = true;
            parent = parent.parent;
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
            const items: HierarchyItem[] = JSON.parse(hierarchyJson);

            // Preserve expanded and selected states from previous tree (before clearing)
            const expandedStates = new Map<string, boolean>();
            const selectedNodeId = this.selectedNode?.id || null;
            const saveExpandedStates = (nodes: TreeNode[]) => {
                nodes.forEach(node => {
                    expandedStates.set(node.id, node.expanded);
                    saveExpandedStates(node.children);
                });
            };
            saveExpandedStates(this.treeRoot);

            // Clear existing tree so we rebuild from current data only (prevents duplication when input changes)
            this.treeRoot = [];

            const locationMap = new Map<string, TreeNode>();
            const siteMap = new Map<string, TreeNode>();
            const plantMap = new Map<string, TreeNode>();

            // Build tree structure from current items
            items.forEach(item => {
                // Location level
                const locationKey = item.location;
                let locationNode = locationMap.get(locationKey);
                if (!locationNode) {
                    locationNode = {
                        id: `location-${locationKey}`,
                        label: item.location,
                        level: 'location',
                        path: item.location,
                        children: [],
                        expanded: expandedStates.get(`location-${locationKey}`) || false,
                        selected: false
                    };
                    locationMap.set(locationKey, locationNode);
                    this.treeRoot.push(locationNode);
                }

                // Site level
                const siteKey = `${locationKey}|${item.site}`;
                let siteNode = siteMap.get(siteKey);
                if (!siteNode) {
                    siteNode = {
                        id: `site-${siteKey}`,
                        label: item.site,
                        level: 'site',
                        path: `${item.location}/${item.site}`,
                        children: [],
                        expanded: expandedStates.get(`site-${siteKey}`) || false,
                        selected: false,
                        parent: locationNode
                    };
                    siteMap.set(siteKey, siteNode);
                    locationNode.children.push(siteNode);
                }

                // Plant level
                const plantKey = `${siteKey}|${item.plant}`;
                let plantNode = plantMap.get(plantKey);
                if (!plantNode) {
                    plantNode = {
                        id: `plant-${plantKey}`,
                        label: item.plant,
                        level: 'plant',
                        path: `${item.location}/${item.site}/${item.plant}`,
                        children: [],
                        expanded: expandedStates.get(`plant-${plantKey}`) || false,
                        selected: false,
                        parent: siteNode
                    };
                    plantMap.set(plantKey, plantNode);
                    siteNode.children.push(plantNode);
                }

                // Area level (department) - only add when area is non-empty; otherwise stop at plant level
                const areaValue = (item.area ?? "").toString().trim();
                if (areaValue !== "") {
                    const areaNode: TreeNode = {
                        id: `area-${plantKey}|${areaValue}`,
                        label: areaValue,
                        level: 'area',
                        path: `${item.location}/${item.site}/${item.plant}/${areaValue}`,
                        children: [],
                        expanded: false,
                        selected: false,
                        parent: plantNode,
                        hierarchyId: item.hierarchy_id
                    };
                    plantNode.children.push(areaNode);
                }
            });

            // Restore selected node
            if (selectedNodeId) {
                const findNode = (nodes: TreeNode[]): TreeNode | null => {
                    for (const node of nodes) {
                        if (node.id === selectedNodeId) {
                            return node;
                        }
                        const found = findNode(node.children);
                        if (found) return found;
                    }
                    return null;
                };
                this.selectedNode = findNode(this.treeRoot);
                if (this.selectedNode) {
                    this.selectedNode.selected = true;
                    // Expand all parents of selected node
                    let parent = this.selectedNode.parent;
                    while (parent) {
                        parent.expanded = true;
                        parent = parent.parent;
                    }
                }
            }

        } catch (error) {
            console.error("Error parsing hierarchy JSON:", error);
            this.treeRoot = [];
        }
    }

    private renderTree(): void {
        // Clear container
        this.container.innerHTML = "";

        if (this.treeRoot.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.textContent = "No hierarchy data available";
            emptyMessage.style.cssText = "padding: 16px; color: #666; text-align: center;";
            this.container.appendChild(emptyMessage);
            return;
        }

        const treeList = document.createElement("ul");
        treeList.className = "tree-view";
        treeList.style.cssText = "list-style: none; margin: 0; padding: 8px 0;";

        this.treeRoot.forEach(node => {
            const nodeElement = this.createTreeNodeElement(node);
            treeList.appendChild(nodeElement);
        });

        this.container.appendChild(treeList);
    }

    private createTreeNodeElement(node: TreeNode): HTMLLIElement {
        const li = document.createElement("li");
        li.className = "tree-item";
        li.title = this.getTooltipText(node.level);
        if (node.expanded) {
            li.classList.add("expanded");
        }
        if (node.selected) {
            li.classList.add("selected");
        }

        // Create inner container for flex layout
        const innerContainer = document.createElement("div");
        innerContainer.className = "tree-item-inner";

        // Expand/collapse icon (if has children)
        if (node.children.length > 0) {
            const expandIcon = document.createElement("div");
            expandIcon.className = "tree-expand-icon";
            if (node.expanded) {
                expandIcon.classList.add("expanded");
            }
            expandIcon.innerHTML = this.getExpandIcon();
            expandIcon.onclick = (e) => {
                e.stopPropagation();
                node.expanded = !node.expanded;
                this.renderTree();
            };
            innerContainer.appendChild(expandIcon);
        } else {
            const spacer = document.createElement("div");
            spacer.style.width = "20px";
            spacer.style.marginRight = "4px";
            spacer.style.flexShrink = "0";
            innerContainer.appendChild(spacer);
        }

        // Node icon
        const icon = document.createElement("div");
        icon.className = "tree-item-icon";
        this.setNodeIcon(icon, node.level);
        innerContainer.appendChild(icon);

        // Node label
        const label = document.createElement("div");
        label.className = "tree-item-label";
        label.textContent = node.label;
        innerContainer.appendChild(label);

        // Append inner container to list item
        li.appendChild(innerContainer);

        // Click handler for selection - only on the list item
        li.onclick = (e) => {
            // Don't select if clicking on expand icon
            const target = e.target as HTMLElement;
            if (target.closest('.tree-expand-icon')) {
                return;
            }
            // Stop propagation to prevent parent click handlers from firing
            e.stopPropagation();
            e.preventDefault();
            this.selectNode(node);
        };

        // Add children if expanded
        if (node.children.length > 0 && node.expanded) {
            const childrenList = document.createElement("ul");
            childrenList.className = "tree-children";

            node.children.forEach(child => {
                const childElement = this.createTreeNodeElement(child);
                childrenList.appendChild(childElement);
            });

            li.appendChild(childrenList);
        }

        return li;
    }


    private getTooltipText(level: 'location' | 'site' | 'plant' | 'area'): string {
        switch (level) {
            case 'location':
                return 'Location';
            case 'site':
                return 'Site/Business Unit';
            case 'plant':
                return 'Plant/Region';
            case 'area':
                return 'Area/Department';
            default:
                return '';
        }
    }

    private setNodeIcon(iconElement: HTMLDivElement, level: 'location' | 'site' | 'plant' | 'area'): void {
        let svgContent: string = "";
        try {
            switch (level) {
                case 'location':
                    // From assets/icons/location.svg - stroke uses currentColor (inherits from row)
                    svgContent = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit">
<path d="M12 13.4299C13.7231 13.4299 15.12 12.0331 15.12 10.3099C15.12 8.58681 13.7231 7.18994 12 7.18994C10.2769 7.18994 8.88 8.58681 8.88 10.3099C8.88 12.0331 10.2769 13.4299 12 13.4299Z" stroke="currentColor" stroke-width="0.36"/>
<path d="M3.62001 8.49C5.59001 -0.169998 18.42 -0.159997 20.38 8.5C21.53 13.58 18.37 17.88 15.6 20.54C13.59 22.48 10.41 22.48 8.39001 20.54C5.63001 17.88 2.47001 13.57 3.62001 8.49Z" stroke="currentColor" stroke-width="0.36"/>
</svg>`;
                    break;
                case 'site':
                    svgContent = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit">
<path d="M7.5 11H4.6C4.03995 11 3.75992 11 3.54601 11.109C3.35785 11.2049 3.20487 11.3578 3.10899 11.546C3 11.7599 3 12.0399 3 12.6V21M16.5 11H19.4C19.9601 11 20.2401 11 20.454 11.109C20.6422 11.2049 20.7951 11.3578 20.891 11.546C21 11.7599 21 12.0399 21 12.6V21M16.5 21V6.2C16.5 5.0799 16.5 4.51984 16.282 4.09202C16.0903 3.71569 15.7843 3.40973 15.408 3.21799C14.9802 3 14.4201 3 13.3 3H10.7C9.57989 3 9.01984 3 8.59202 3.21799C8.21569 3.40973 7.90973 3.71569 7.71799 4.09202C7.5 4.51984 7.5 5.0799 7.5 6.2V21M22 21H2M11 7H13M11 11H13M11 15H13" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
                    break;
                case 'plant':
                    svgContent = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit">
<path d="M7 16H8M11.5 16H12.5M16 16H17M18.4 20H5.6C5.03995 20 4.75992 20 4.54601 19.891C4.35785 19.7951 4.20487 19.6422 4.10899 19.454C4 19.2401 4 18.9601 4 18.4V4.8C4 4.51997 4 4.37996 4.0545 4.273C4.10243 4.17892 4.17892 4.10243 4.273 4.0545C4.37996 4 4.51997 4 4.8 4H7.2C7.48003 4 7.62004 4 7.727 4.0545C7.82108 4.10243 7.89757 4.17892 7.9455 4.273C8 4.37996 8 4.51997 8 4.8V9.06863C8 9.67445 8 9.97735 8.1198 10.1176C8.22374 10.2393 8.37967 10.3039 8.53923 10.2914C8.72312 10.2769 8.93731 10.0627 9.36569 9.63431L12.6343 6.36569C13.0627 5.93731 13.2769 5.72312 13.4608 5.70865C13.6203 5.69609 13.7763 5.76068 13.8802 5.88238C14 6.02265 14 6.32556 14 6.93137V9.06863C14 9.67445 14 9.97735 14.1198 10.1176C14.2237 10.2393 14.3797 10.3039 14.5392 10.2914C14.7231 10.2769 14.9373 10.0627 15.3657 9.63431L18.6343 6.36569C19.0627 5.93731 19.2769 5.72312 19.4608 5.70865C19.6203 5.69609 19.7763 5.76068 19.8802 5.88238C20 6.02265 20 6.32556 20 6.93137V18.4C20 18.9601 20 19.2401 19.891 19.454C19.7951 19.6422 19.6422 19.7951 19.454 19.891C19.2401 20 18.9601 20 18.4 20Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round"/>
</svg>`;
                    break;
                case 'area':
                    svgContent = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit">
<path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M12 18C15.3137 18 18 15.3137 18 12C18 8.68629 15.3137 6 12 6C8.68629 6 6 8.68629 6 12C6 15.3137 8.68629 18 12 18Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M12 14C13.1046 14 14 13.1046 14 12C14 10.8954 13.1046 10 12 10C10.8954 10 10 10.8954 10 12C10 13.1046 10.8954 14 12 14Z" stroke="currentColor" stroke-width="0.36" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
                    break;
                default:
                    svgContent = `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 2h12v12H2V2zm1 1v10h10V3H3z" stroke="currentColor" fill="none"/>
                    </svg>`;
            }
            
            iconElement.innerHTML = svgContent;
        } catch (error) {
            console.error("Error loading icon:", error);
            iconElement.innerHTML = `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 2h12v12H2V2zm1 1v10h10V3H3z" stroke="currentColor" fill="none"/>
                </svg>`;
        }
    }

    private getExpandIcon(): string {
        return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:inherit">
<path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
    }

    private getAddIcon(): string {
        return `<svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg">
            <path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;
    }

    private clearAllSelections(nodes: TreeNode[]): void {
        nodes.forEach(node => {
            node.selected = false;
            if (node.children.length > 0) {
                this.clearAllSelections(node.children);
            }
        });
    }

    private selectNode(node: TreeNode): void {
        // Clear all selections first
        this.clearAllSelections(this.treeRoot);

        // Select only the clicked node
        node.selected = true;
        this.selectedNode = node;

        // Ensure parent nodes are expanded so selected node is visible
        let parent = node.parent;
        while (parent) {
            parent.expanded = true;
            parent = parent.parent;
        }

        // Update output immediately
        this.notifyOutputChanged();

        // Re-render to show selection
        this.renderTree();
    }

    public getOutputs(): IOutputs {
        const selectedPath = this.selectedNode ? this.selectedNode.path : "";
        const selectedLevel = this.selectedNode ? this.selectedNode.level : "";
        const selectedHierarchyId = this.selectedNode && this.selectedNode.hierarchyId !== undefined ? this.selectedNode.hierarchyId : undefined;
        return {
            selectedPath: selectedPath,
            selectedLevel: selectedLevel,
            selectedHierarchyId: selectedHierarchyId
        };
    }

    public destroy(): void {
        // Cleanup if necessary
    }
}
