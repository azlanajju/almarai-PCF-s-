import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { buildLogsheetHtml } from "./components/htmlBuilder";
import { downloadHtmlAsPdf } from "./components/pdfExport";
import { getTemplateName, parseInputs, toSafeString } from "./components/utils";

const SPINNER_STYLE_ID = "logsheet-export-spinner-style";
const POPUP_STYLE_ID = "logsheet-export-popup-style";

export class LogsheetExportv4 implements ComponentFramework.StandardControl<IInputs, IOutputs> {
    private notifyOutputChanged!: () => void;
    private container!: HTMLDivElement;
    private downloadButton!: HTMLButtonElement;
    private isExporting = false;
    private buttonLabel = "Download PDF";
    private themeColor = "#004687";

    private exportStatus = "";
    private recordCount = 0;

    public init(
        context: ComponentFramework.Context<IInputs>,
        notifyOutputChanged: () => void,
        _state: ComponentFramework.Dictionary,
        container: HTMLDivElement
    ): void {
        this.notifyOutputChanged = notifyOutputChanged;
        this.container = container;
        this.container.innerHTML = "";
        this.container.style.cssText =
            "width:100%;height:100%;margin:0;padding:0;box-sizing:border-box;" +
            "display:flex;font-family:'Segoe UI',Arial,sans-serif;";

        context.mode.trackContainerResize(true);

        this.ensureSpinnerStyles();
        this.ensurePopupStyles();

        this.downloadButton = document.createElement("button");
        this.downloadButton.type = "button";
        this.downloadButton.style.cssText =
            "width:100%;height:100%;margin:0;padding:0;border:1px solid #004687;border-radius:5px;" +
            "background:#004687;color:#fff;cursor:pointer;font-size:13px;font-family:inherit;" +
            "display:flex;align-items:center;justify-content:center;white-space:nowrap;" +
            "box-sizing:border-box;flex:1 1 auto;min-width:0;min-height:0;";

        this.renderButtonContent(false);
        this.container.appendChild(this.downloadButton);
        this.applyContainerSize(context);
    }

    public updateView(context: ComponentFramework.Context<IInputs>): void {
        const buttonText = toSafeString(context.parameters.buttonText?.raw) || "Download PDF";
        this.themeColor = toSafeString(context.parameters.themeColor?.raw) || "#004687";
        this.buttonLabel = buttonText;

        this.applyContainerSize(context);
        this.downloadButton.style.background = this.themeColor;
        this.downloadButton.style.borderColor = this.themeColor;
        this.applyLoadingState(this.isExporting);

        const data = parseInputs(
            toSafeString(context.parameters.formType?.raw),
            toSafeString(context.parameters.templatesJson?.raw),
            toSafeString(context.parameters.pagesJson?.raw),
            toSafeString(context.parameters.sectionsJson?.raw),
            toSafeString(context.parameters.fieldMapsJson?.raw),
            toSafeString(context.parameters.cellsJson?.raw),
            toSafeString(context.parameters.valuesJson?.raw),
            toSafeString(context.parameters.masterItemsJson?.raw),
            this.themeColor,
            toSafeString(context.parameters.generalInput?.raw),
            toSafeString(context.parameters.headerFieldsJson?.raw),
            toSafeString(context.parameters.headerValuesJson?.raw),
            toSafeString(context.parameters.footerFieldsJson?.raw),
            toSafeString(context.parameters.footerValuesJson?.raw),
            toSafeString(context.parameters.keyfindingsValues?.raw)
        );

        this.recordCount = data.values.length;

        this.downloadButton.onclick = () => {
            void this.handleExport(data);
        };

        this.notifyOutputChanged();
    }

    private applyContainerSize(context: ComponentFramework.Context<IInputs>): void {
        const width = context.mode.allocatedWidth;
        const height = context.mode.allocatedHeight;

        this.container.style.width = width > 0 ? `${width}px` : "100%";
        this.container.style.height = height > 0 ? `${height}px` : "100%";
        this.downloadButton.style.width = "100%";
        this.downloadButton.style.height = "100%";
    }

    private ensureSpinnerStyles(): void {
        if (document.getElementById(SPINNER_STYLE_ID)) return;
        const style = document.createElement("style");
        style.id = SPINNER_STYLE_ID;
        style.textContent = `
@keyframes logsheet-export-spin {
  to { transform: rotate(360deg); }
}
.logsheet-export-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255,255,255,0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: logsheet-export-spin 0.7s linear infinite;
  flex-shrink: 0;
  box-sizing: border-box;
}
`;
        document.head.appendChild(style);
    }

    private ensurePopupStyles(): void {
        if (document.getElementById(POPUP_STYLE_ID)) return;
        const style = document.createElement("style");
        style.id = POPUP_STYLE_ID;
        style.textContent = `
.logsheet-export-popup-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  font-family: 'Segoe UI', Arial, sans-serif;
}
.logsheet-export-popup {
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 12px 40px rgba(0,0,0,0.2);
  width: 100%;
  max-width: 420px;
  padding: 20px 22px;
  box-sizing: border-box;
}
.logsheet-export-popup-title {
  margin: 0 0 8px 0;
  font-size: 15px;
  font-weight: 700;
  color: #111827;
}
.logsheet-export-popup-message {
  margin: 0 0 18px 0;
  font-size: 13px;
  line-height: 1.45;
  color: #374151;
  word-break: break-word;
}
.logsheet-export-popup-actions {
  display: flex;
  justify-content: flex-end;
}
.logsheet-export-popup-ok {
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-family: inherit;
  color: #fff;
  cursor: pointer;
}
.logsheet-export-popup--success .logsheet-export-popup-ok { background: #059669; }
.logsheet-export-popup--error .logsheet-export-popup-ok { background: #DC2626; }
.logsheet-export-popup--info .logsheet-export-popup-ok { background: #2563EB; }
`;
        document.head.appendChild(style);
    }

    private showPopup(message: string, kind: "error" | "info" | "success"): void {
        const existing = document.querySelector(".logsheet-export-popup-overlay");
        if (existing) existing.remove();

        const titles = {
            success: "Download complete",
            error: "Download failed",
            info: "Download"
        };

        const overlay = document.createElement("div");
        overlay.className = "logsheet-export-popup-overlay";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");

        const dialog = document.createElement("div");
        dialog.className = `logsheet-export-popup logsheet-export-popup--${kind}`;

        const title = document.createElement("h2");
        title.className = "logsheet-export-popup-title";
        title.textContent = titles[kind];

        const body = document.createElement("p");
        body.className = "logsheet-export-popup-message";
        body.textContent = message;

        const actions = document.createElement("div");
        actions.className = "logsheet-export-popup-actions";

        const ok = document.createElement("button");
        ok.type = "button";
        ok.className = "logsheet-export-popup-ok";
        ok.textContent = "OK";

        const close = (): void => {
            overlay.remove();
            document.removeEventListener("keydown", onKeyDown);
        };
        const onKeyDown = (e: KeyboardEvent): void => {
            if (e.key === "Escape") close();
        };

        ok.onclick = close;
        overlay.onclick = (e) => {
            if (e.target === overlay) close();
        };
        document.addEventListener("keydown", onKeyDown);

        actions.appendChild(ok);
        dialog.append(title, body, actions);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        ok.focus();
    }

    private renderButtonContent(loading: boolean): void {
        this.downloadButton.innerHTML = "";
        if (loading) {
            const spinner = document.createElement("span");
            spinner.className = "logsheet-export-spinner";
            spinner.setAttribute("aria-hidden", "true");
            this.downloadButton.appendChild(spinner);
            this.downloadButton.setAttribute("aria-busy", "true");
            this.downloadButton.setAttribute("aria-label", "Generating PDF");
        } else {
            this.downloadButton.textContent = this.buttonLabel;
            this.downloadButton.removeAttribute("aria-busy");
            this.downloadButton.removeAttribute("aria-label");
        }
    }

    private applyLoadingState(loading: boolean): void {
        this.downloadButton.disabled = loading;
        this.downloadButton.style.opacity = loading ? "0.85" : "1";
        this.downloadButton.style.cursor = loading ? "wait" : "pointer";
        this.renderButtonContent(loading);
    }

    private async handleExport(data: ReturnType<typeof parseInputs>): Promise<void> {
        if (this.isExporting) return;

        if (
            data.values.length === 0 &&
            Object.keys(data.headerFields).length === 0 &&
            Object.keys(data.footerFields).length === 0 &&
            Object.keys(data.generalInput).length === 0 &&
            data.keyFindingsRows.length === 0
        ) {
            this.exportStatus = `Nothing to export for ${data.formType.toUpperCase()}.`;
            this.showPopup(this.exportStatus, "info");
            this.notifyOutputChanged();
            return;
        }

        this.isExporting = true;
        this.applyLoadingState(true);

        try {
            const html = buildLogsheetHtml(data);
            if (!html || !html.trim()) {
                throw new Error("HTML builder returned empty content.");
            }
            const templateName = getTemplateName(data.templates, data.values[0]);
            const safeName =
                templateName
                    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
                    .replace(/\s+/g, " ")
                    .trim() || "Log Sheet";
            await downloadHtmlAsPdf(html, `${safeName}.pdf`);
            this.exportStatus = `Downloaded 1 PDF with ${Math.max(data.values.length, 1)} record(s).`;
            this.showPopup(this.exportStatus, "success");
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            this.exportStatus = `PDF export failed: ${message}`;
            this.showPopup(this.exportStatus, "error");
            console.error("LogsheetExportv4 PDF error:", err);
        } finally {
            this.isExporting = false;
            this.applyLoadingState(false);
            this.notifyOutputChanged();
        }
    }

    public getOutputs(): IOutputs {
        return {
            exportStatus: this.exportStatus,
            recordCount: this.recordCount
        };
    }

    public destroy(): void {
        if (this.downloadButton) {
            this.downloadButton.onclick = null;
        }
        const popup = document.querySelector(".logsheet-export-popup-overlay");
        if (popup) popup.remove();
    }
}
