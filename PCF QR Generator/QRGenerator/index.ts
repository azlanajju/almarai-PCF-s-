import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as QRCodeLib from "qrcode";

export class QRCodeV4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private _container: HTMLDivElement;
    private _notifyOutputChanged: () => void;
    private _context: ComponentFramework.Context<IInputs>;
    private _qrValue = "";
    private _powerAppCompatibleSVG = "";
    private _qrCodePNG = "";
    private _downloadButton: HTMLButtonElement | null = null;
    private _qrContainer: HTMLDivElement | null = null;
    private _isMounted = false;

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this._container = container;
        this._notifyOutputChanged = notifyOutputChanged;
        this._context = context;
        this._isMounted = true;
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        this._context = context;
        const inputText = context.parameters.InputText.raw || "";
        const height = context.parameters.Height?.raw ?? 200; // Default to 200 if not specified
        const qrSize = Math.max(50, Math.min(1000, height)); // Clamp between 50 and 1000

        // Create container structure if it doesn't exist
        if (!this._qrContainer) {
            this._container.innerHTML = "";
            this._qrContainer = document.createElement("div");
            this._qrContainer.style.display = "flex";
            this._qrContainer.style.flexDirection = "column";
            this._qrContainer.style.alignItems = "center";
            this._qrContainer.style.gap = "10px";
            
            this._downloadButton = document.createElement("button");
            this._downloadButton.textContent = "Download";
            this._downloadButton.style.padding = "8px 16px";
            this._downloadButton.style.cursor = "pointer";
            this._downloadButton.style.display = "block";
            this._downloadButton.style.visibility = "visible";
            this._downloadButton.style.opacity = "1";
            this._downloadButton.style.border = "none";
            this._downloadButton.style.outline = "none";
            this._downloadButton.style.position = "relative";
            this._downloadButton.style.zIndex = "1000";
            this._downloadButton.style.minWidth = "100px";
            this._downloadButton.style.minHeight = "36px";
            this._downloadButton.disabled = false;
            this._downloadButton.onclick = () => this.downloadPNG();
            
            const qrDisplay = document.createElement("div");
            qrDisplay.id = "qr-display";
            
            this._qrContainer.appendChild(qrDisplay);
            this._qrContainer.appendChild(this._downloadButton);
            this._container.appendChild(this._qrContainer);
        }

        // Always ensure button is visible
        const button = this._container.querySelector("button") as HTMLButtonElement;
        if (button) {
            button.style.display = "block";
            button.style.visibility = "visible";
            button.style.position = "relative";
            button.style.zIndex = "1000";
        }
        if (this._downloadButton) {
            this._downloadButton.style.display = "block";
            this._downloadButton.style.visibility = "visible";
            this._downloadButton.style.position = "relative";
            this._downloadButton.style.zIndex = "1000";
        }

        // Apply customizable button styles
        this.applyButtonStyles(context);

        if (inputText) {
            // Clear existing content
            const qrDisplay = this._container.querySelector("#qr-display") as HTMLDivElement;
            if (qrDisplay) {
                qrDisplay.innerHTML = "";
            }

            // Generate SVG
            QRCodeLib.toString(inputText, { 
                type: 'svg',
                width: qrSize,
                margin: 2
            })
                .then((svgString: string) => {
                    if (!this._isMounted) return Promise.resolve("");
                    this._qrValue = svgString;
                    // Get fresh reference to ensure element still exists
                    const currentQrDisplay = this._container.querySelector("#qr-display") as HTMLDivElement;
                    if (currentQrDisplay) {
                        // Clear existing content
                        currentQrDisplay.innerHTML = "";
                        // Parse and append SVG as DOM element for better compatibility in live mode
                        try {
                            const parser = new DOMParser();
                            const svgDoc = parser.parseFromString(svgString, "image/svg+xml");
                            const svgElement = svgDoc.documentElement;
                            if (svgElement && svgElement.nodeName === "svg") {
                                // Clone the SVG element to avoid namespace issues
                                const clonedSvg = svgElement.cloneNode(true) as SVGElement;
                                currentQrDisplay.appendChild(clonedSvg);
                            } else {
                                // Fallback to innerHTML if parsing fails
                                currentQrDisplay.innerHTML = svgString;
                            }
                        } catch (error) {
                            // Fallback to innerHTML if DOMParser is not available
                            currentQrDisplay.innerHTML = svgString;
                        }
                    }
                    const svgWithSingleQuotes = svgString.replace(/"/g, "'");
                    const svgStart = svgWithSingleQuotes.indexOf("<svg");
                    if (svgStart >= 0) {
                        const svgContent = svgWithSingleQuotes.substring(svgStart);
                        this._powerAppCompatibleSVG = `"data:image/svg+xml;utf8, "&EncodeUrl("${svgContent}")`;
                    } else {
                        this._powerAppCompatibleSVG = "";
                    }
                    // Generate PNG as data URL for Download() function
                    return QRCodeLib.toDataURL(inputText, { 
                        type: 'image/png',
                        width: qrSize,
                        margin: 2
                    });
                })
                .then((pngDataUrl: string) => {
                    if (!this._isMounted) return undefined;
                    this._qrCodePNG = pngDataUrl;
                    // Get fresh reference to button to ensure it exists
                    const currentButton = this._container.querySelector("button") as HTMLButtonElement;
                    if (currentButton) {
                        currentButton.style.display = "block";
                        currentButton.style.visibility = "visible";
                        currentButton.style.opacity = "1";
                        currentButton.disabled = false;
                        currentButton.style.cursor = "pointer";
                    }
                    // Also update the stored reference
                    if (this._downloadButton) {
                        this._downloadButton.style.display = "block";
                        this._downloadButton.style.visibility = "visible";
                        this._downloadButton.style.opacity = "1";
                        this._downloadButton.disabled = false;
                        this._downloadButton.style.cursor = "pointer";
                    }
                    // Re-apply styles to ensure button is properly styled
                    this.applyButtonStyles(this._context);
                    this._notifyOutputChanged();
                    return undefined;
                })
                .catch((error: Error) => {
                    if (!this._isMounted) return;
                    const currentQrDisplay = this._container.querySelector("#qr-display") as HTMLDivElement;
                    if (currentQrDisplay) {
                        currentQrDisplay.innerHTML = `<div>Error generating QR code: ${error.message}</div>`;
                    }
                    this._qrValue = "";
                    this._powerAppCompatibleSVG = "";
                    this._qrCodePNG = "";
                    const errorButton = this._container.querySelector("button") as HTMLButtonElement;
                    if (errorButton) {
                        errorButton.style.display = "block";
                        errorButton.style.visibility = "visible";
                        errorButton.style.opacity = "1";
                        errorButton.disabled = false;
                        errorButton.style.cursor = "pointer";
                        errorButton.style.position = "relative";
                        errorButton.style.zIndex = "1000";
                    }
                    if (this._downloadButton) {
                        this._downloadButton.style.display = "block";
                        this._downloadButton.style.visibility = "visible";
                        this._downloadButton.style.opacity = "1";
                        this._downloadButton.disabled = false;
                        this._downloadButton.style.cursor = "pointer";
                        this._downloadButton.style.position = "relative";
                        this._downloadButton.style.zIndex = "1000";
                    }
                    this._notifyOutputChanged();
                });
        } else {
            if (this._qrContainer) {
                const qrDisplay = this._qrContainer.querySelector("#qr-display") as HTMLDivElement;
                if (qrDisplay) {
                    qrDisplay.innerHTML = "";
                }
            }
            this._qrValue = "";
            this._powerAppCompatibleSVG = "";
            this._qrCodePNG = "";
            const emptyButton = this._container.querySelector("button") as HTMLButtonElement;
            if (emptyButton) {
                emptyButton.style.display = "block";
                emptyButton.style.visibility = "visible";
                emptyButton.style.opacity = "1";
                emptyButton.disabled = false;
                emptyButton.style.cursor = "pointer";
                emptyButton.style.position = "relative";
                emptyButton.style.zIndex = "1000";
            }
            if (this._downloadButton) {
                this._downloadButton.style.display = "block";
                this._downloadButton.style.visibility = "visible";
                this._downloadButton.style.opacity = "1";
                this._downloadButton.disabled = false;
                this._downloadButton.style.cursor = "pointer";
                this._downloadButton.style.position = "relative";
                this._downloadButton.style.zIndex = "1000";
            }
            this._notifyOutputChanged();
        }
    }

    public getOutputs(): IOutputs {
        return {
            QRValue: this._qrValue,
            PowerAppCompatibleSVG: this._powerAppCompatibleSVG,
            QRCodePNG: this._qrCodePNG
        };
    }

    private applyButtonStyles(context: ComponentFramework.Context<IInputs>): void {
        // Get fresh reference to button
        const button = this._container.querySelector("button") as HTMLButtonElement;
        if (!button && !this._downloadButton) return;
        
        const targetButton = button || this._downloadButton;
        if (!targetButton) return;

        // Font Size
        const fontSize = context.parameters.DownloadButtonFontSize?.raw;
        if (fontSize !== null && fontSize !== undefined) {
            targetButton.style.fontSize = `${fontSize}px`;
        } else {
            targetButton.style.fontSize = "14px"; // Default
        }

        // Background Color
        const bgColor = context.parameters.DownloadButtonBackgroundColor?.raw;
        if (bgColor) {
            targetButton.style.backgroundColor = bgColor;
        } else {
            targetButton.style.backgroundColor = "#0078d4"; // Default
        }

        // Icon/Text Color
        const iconColor = context.parameters.DownloadButtonIconColor?.raw;
        if (iconColor) {
            targetButton.style.color = iconColor;
        } else {
            targetButton.style.color = "white"; // Default
        }

        // Border Color
        const borderColor = context.parameters.DownloadButtonBorderColor?.raw;
        if (borderColor) {
            targetButton.style.border = `1px solid ${borderColor}`;
        } else {
            targetButton.style.border = "1px solid #ccc"; // Default
        }

        // Border Radius
        const borderRadius = context.parameters.DownloadButtonBorderRadius?.raw;
        if (borderRadius !== null && borderRadius !== undefined) {
            targetButton.style.borderRadius = `${borderRadius}px`;
        } else {
            targetButton.style.borderRadius = "4px"; // Default
        }
        
        // Ensure button is ALWAYS visible and always enabled
        targetButton.style.display = "block";
        targetButton.style.visibility = "visible";
        targetButton.style.position = "relative";
        targetButton.style.zIndex = "1000";
        targetButton.style.minWidth = "100px";
        targetButton.style.minHeight = "36px";
        targetButton.disabled = false;
        targetButton.style.opacity = "1";
        targetButton.style.cursor = "pointer";
    }

    private downloadPNG(): void {
        // Always generate and download QR code with current input (even if blank)
        const inputText = this._context.parameters.InputText.raw || "";
        const height = this._context.parameters.Height?.raw ?? 200;
        const qrSize = Math.max(50, Math.min(1000, height));

        // Generate PNG on-demand for download
        QRCodeLib.toDataURL(inputText, { 
            type: 'image/png',
            width: qrSize,
            margin: 2
        })
        .then((pngDataUrl: string) => {
            if (!this._isMounted) return;
            // Create a temporary anchor element to trigger download
            const link = document.createElement("a");
            link.href = pngDataUrl;
            link.download = "QRCode.png";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        })
        .catch((error: Error) => {
            if (!this._isMounted) return;
            // Silently fail or could show error message
            console.error("Error generating QR code for download:", error);
        });
    }

    public destroy(): void {
        this._isMounted = false;
        if (this._downloadButton) {
            this._downloadButton.onclick = null;
            this._downloadButton = null;
        }
        if (this._qrContainer) {
            this._qrContainer = null;
        }
        if (this._container) {
            this._container.innerHTML = "";
        }
    }
}
