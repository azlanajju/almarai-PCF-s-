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
}

export class Sidebar implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private context!: ComponentFramework.Context<IInputs>;
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private treeRoot: TreeNode[] = [];
    private selectedNode: TreeNode | null = null;
    private lastHierarchyJson: string = "";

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

        this.container.className = "sidebar-container";
        this.container.style.cssText = `
            width: 100%;
            height: 100%;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #ffffff;
            overflow-y: auto;
            overflow-x: hidden;
            box-sizing: border-box;
        `;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;

        const hierarchyJson = context.parameters.hierarchyDataJson.raw || "";
        
        // Only rebuild tree if JSON has changed
        if (hierarchyJson !== this.lastHierarchyJson) {
            this.lastHierarchyJson = hierarchyJson;
            this.buildTree(hierarchyJson);
            this.renderTree();
        }
    }

    private buildTree(hierarchyJson: string): void {
        if (!hierarchyJson || hierarchyJson.trim() === "") {
            this.treeRoot = [];
            return;
        }

        try {
            const items: HierarchyItem[] = JSON.parse(hierarchyJson);
            const locationMap = new Map<string, TreeNode>();
            const siteMap = new Map<string, TreeNode>();
            const plantMap = new Map<string, TreeNode>();

            // Preserve expanded and selected states
            const expandedStates = new Map<string, boolean>();
            const selectedNodeId = this.selectedNode?.id || null;

            // Save current expanded states
            const saveExpandedStates = (nodes: TreeNode[]) => {
                nodes.forEach(node => {
                    expandedStates.set(node.id, node.expanded);
                    saveExpandedStates(node.children);
                });
            };
            saveExpandedStates(this.treeRoot);

            // Build tree structure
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

                // Area level
                const areaNode: TreeNode = {
                    id: `area-${plantKey}|${item.area}`,
                    label: item.area,
                    level: 'area',
                    path: `${item.location}/${item.site}/${item.plant}/${item.area}`,
                    children: [],
                    expanded: false,
                    selected: false,
                    parent: plantNode
                };
                plantNode.children.push(areaNode);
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
        icon.innerHTML = this.getNodeIcon(node.level);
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


    private getNodeIcon(level: 'location' | 'site' | 'plant' | 'area'): string {
        switch (level) {
            case 'location':
                return `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                    <path d="M8 0C5.24 0 3 2.24 3 5c0 3.5 5 11 5 11s5-7.5 5-11c0-2.76-2.24-5-5-5zm0 7c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/>
                </svg>`;
            case 'site':
                return `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 2h12v12H2V2zm1 1v10h10V3H3zm2 2h6v1H5V5zm0 2h6v1H5V7zm0 2h4v1H5V9z"/>
                </svg>`;
            case 'plant':
            case 'area':
                return `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 2h12v12H2V2zm1 1v10h10V3H3zm1 1h8v1H4V4zm0 2h8v1H4V6zm0 2h8v1H4V8zm0 2h6v1H4v-1z"/>
                </svg>`;
            default:
                return `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 2h12v12H2V2zm1 1v10h10V3H3z"/>
                </svg>`;
        }
    }

    private getExpandIcon(): string {
        // Use chevronDown.svg - it points down, will rotate to point right when collapsed
        return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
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
        return {
            selectedPath: selectedPath
        };
    }

    public destroy(): void {
        // Cleanup if necessary
    }
}
