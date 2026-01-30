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

export class SidebarV2 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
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

        this.container.className = "SidebarV2-container";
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
                    parent: plantNode,
                    hierarchyId: item.hierarchy_id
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
                return 'Plant';
            case 'area':
                return 'Area';
            default:
                return '';
        }
    }

    private setNodeIcon(iconElement: HTMLDivElement, level: 'location' | 'site' | 'plant' | 'area'): void {
        let svgContent: string = "";
        
        try {
            switch (level) {
                case 'location':
                    // Use location.svg icon - exact content from file with currentColor
                    svgContent = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M16.6667 8.33268C16.6667 12.4935 12.0509 16.8268 10.5009 18.1652C10.3565 18.2738 10.1807 18.3325 10 18.3325C9.81938 18.3325 9.6436 18.2738 9.49921 18.1652C7.94921 16.8268 3.33337 12.4935 3.33337 8.33268C3.33337 6.56457 4.03575 4.86888 5.286 3.61864C6.53624 2.36839 8.23193 1.66602 10 1.66602C11.7682 1.66602 13.4638 2.36839 14.7141 3.61864C15.9643 4.86888 16.6667 6.56457 16.6667 8.33268Z" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M10 10.834C11.3807 10.834 12.5 9.7147 12.5 8.33398C12.5 6.95327 11.3807 5.83398 10 5.83398C8.61929 5.83398 7.5 6.95327 7.5 8.33398C7.5 9.7147 8.61929 10.834 10 10.834Z" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>`;
                    break;
                case 'site':
                    // Use site.svg icon - exact content from file with currentColor
                    svgContent = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 18.3327V3.33268C5 2.89065 5.17559 2.46673 5.48816 2.15417C5.80072 1.84161 6.22464 1.66602 6.66667 1.66602H13.3333C13.7754 1.66602 14.1993 1.84161 14.5118 2.15417C14.8244 2.46673 15 2.89065 15 3.33268V18.3327H5Z" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M4.99996 10H3.33329C2.89127 10 2.46734 10.1756 2.15478 10.4882C1.84222 10.8007 1.66663 11.2246 1.66663 11.6667V16.6667C1.66663 17.1087 1.84222 17.5326 2.15478 17.8452C2.46734 18.1577 2.89127 18.3333 3.33329 18.3333H4.99996" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M15 7.5H16.6667C17.1087 7.5 17.5326 7.6756 17.8452 7.98816C18.1577 8.30072 18.3333 8.72464 18.3333 9.16667V16.6667C18.3333 17.1087 18.1577 17.5326 17.8452 17.8452C17.5326 18.1577 17.1087 18.3333 16.6667 18.3333H15" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8.33337 5H11.6667" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8.33337 8.33398H11.6667" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8.33337 11.666H11.6667" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8.33337 15H11.6667" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>`;
                    break;
                case 'plant':
                    // Use plant.svg icon - updated version
                    svgContent = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <g clip-path="url(#clip_plant)">
                            <path d="M13.3333 8.49667V4.33L6.66667 8.49667V1.66667H7.5V0H0V1.66667H0.833333V17.5C0.833333 18.8783 1.955 20 3.33333 20H17.5C18.8783 20 20 18.8783 20 17.5V4.33L13.3333 8.49667ZM18.3333 17.5C18.3333 17.9592 17.96 18.3333 17.5 18.3333H3.33333C2.87333 18.3333 2.5 17.9592 2.5 17.5V1.66667H5V15.8333H6.66667V10.4625L11.6667 7.3375V11.5042L18.3333 7.3375V17.5ZM9.16667 13.3333H11.6667V15.8333H9.16667V13.3333ZM15.8333 15.8333H13.3333V13.3333H15.8333V15.8333Z" fill="currentColor"/>
                        </g>
                        <defs>
                            <clipPath id="clip_plant">
                                <rect width="20" height="20" fill="white"/>
                            </clipPath>
                        </defs>
                    </svg>`;
                    break;
                case 'area':
                    // Use area.svg icon - updated version
                    svgContent = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <g clip-path="url(#clip_area)">
                            <path d="M18.2008 8.33333H17.075C16.9658 8.64333 16.835 8.945 16.6858 9.23833L17.3792 13.3333H13.0575L12.2833 14.0908L12.8158 18.3333H7.18583L7.7175 14.0917L6.9425 13.3333H2.62167L3.35 9.29917C3.18667 8.98667 3.04583 8.665 2.92917 8.33333H1.79917L0.0125 18.6075L0 20H20V18.75L18.2008 8.33333ZM5.5075 18.3333H1.75167L2.33167 15H5.89167L5.50667 18.3333H5.5075ZM14.4925 18.3333L14.1075 15H17.6683L18.2483 18.3333H14.4925ZM10 13.9925L14.1242 9.95833C15.2258 8.85667 15.8333 7.39167 15.8333 5.83333C15.8333 4.275 15.2258 2.81083 14.1242 1.70833C13.0233 0.606667 11.5583 0 10 0C8.44167 0 6.9775 0.606667 5.875 1.70833C3.60083 3.9825 3.60083 7.68333 5.88167 9.96417L10 13.9925ZM7.05333 2.88667C7.84 2.1 8.88667 1.66667 10 1.66667C11.1133 1.66667 12.1592 2.1 12.9458 2.88667C13.7325 3.67333 14.1667 4.72 14.1667 5.83333C14.1667 6.94667 13.7325 7.9925 12.9525 8.77333L10 11.6617L7.05333 8.78C5.42917 7.155 5.42917 4.51083 7.05333 2.88667ZM7.49917 5.825C7.49917 4.44417 8.61833 3.325 9.99917 3.325C11.38 3.325 12.4992 4.44417 12.4992 5.825C12.4992 7.20583 11.38 8.325 9.99917 8.325C8.61833 8.325 7.49917 7.20583 7.49917 5.825Z" fill="currentColor"/>
                        </g>
                        <defs>
                            <clipPath id="clip_area">
                                <rect width="20" height="20" fill="white"/>
                            </clipPath>
                        </defs>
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
            // Fallback to simple icon
            iconElement.innerHTML = `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
                <path d="M2 2h12v12H2V2zm1 1v10h10V3H3z" stroke="currentColor" fill="none"/>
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
