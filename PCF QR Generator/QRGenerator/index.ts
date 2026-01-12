import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { QRCodeComponent, getCanvasComponent } from './QRCodeComponent';
import * as QRCodeLib from "qrcode";

export class QRCodeV4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private _container: HTMLDivElement;
    private _notifyOutputChanged: () => void;
    private _context: ComponentFramework.Context<IInputs>;
    private _qrValue = "";
    private _powerAppCompatibleSVG = "";
    private _qrCodePNG = "";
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

        // Generate outputs for backward compatibility
        if (inputText) {
            // Generate SVG for output
            QRCodeLib.toString(inputText, { 
                type: 'svg',
                width: qrSize,
                margin: 2
            })
                .then((svgString: string) => {
                    if (!this._isMounted) return Promise.resolve("");
                    this._qrValue = svgString;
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
                    this._notifyOutputChanged();
                    return undefined;
                })
                .catch((error: Error) => {
                    if (!this._isMounted) return;
                    this._qrValue = "";
                    this._powerAppCompatibleSVG = "";
                    this._qrCodePNG = "";
                    this._notifyOutputChanged();
                });
        } else {
            this._qrValue = "";
            this._powerAppCompatibleSVG = "";
            this._qrCodePNG = "";
            this._notifyOutputChanged();
        }

        // Render React component
        ReactDOM.render(
            React.createElement(
                QRCodeComponent,
                {
                    inputText: inputText,
                    height: height,
                    downloadButtonFontSize: context.parameters.DownloadButtonFontSize?.raw,
                    downloadButtonBackgroundColor: context.parameters.DownloadButtonBackgroundColor?.raw || undefined,
                    downloadButtonIconColor: context.parameters.DownloadButtonIconColor?.raw || undefined,
                    downloadButtonBorderColor: context.parameters.DownloadButtonBorderColor?.raw || undefined,
                    downloadButtonBorderRadius: context.parameters.DownloadButtonBorderRadius?.raw,
                    onDownload: () => this.downloadPNG()
                }
            ),
            this._container
        );
    }

    public getOutputs(): IOutputs {
        return {
            QRValue: this._qrValue,
            PowerAppCompatibleSVG: this._powerAppCompatibleSVG,
            QRCodePNG: this._qrCodePNG
        };
    }


    private downloadPNG(): void {
        // Try to get PNG from canvas first (faster, uses already rendered QR)
        const canvasComponent = getCanvasComponent();
        if (canvasComponent && canvasComponent["canvas"]) {
            try {
                const canvas: HTMLCanvasElement = canvasComponent["canvas"];
                const dataUri = canvas.toDataURL("image/png");
                const link = document.createElement("a");
                link.href = dataUri;
                link.download = "QRCode.png";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                return;
            } catch (error) {
                // Fall back to generating PNG if canvas method fails
                console.warn("Canvas download failed, generating PNG:", error);
            }
        }

        // Fallback: Generate PNG on-demand for download
        const inputText = this._context.parameters.InputText.raw || "";
        const height = this._context.parameters.Height?.raw ?? 200;
        const qrSize = Math.max(50, Math.min(1000, height));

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
        if (this._container) {
            ReactDOM.unmountComponentAtNode(this._container);
            this._container.innerHTML = "";
        }
    }
}
