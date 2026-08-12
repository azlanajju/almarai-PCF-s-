import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

const HTML2CANVAS_TIMEOUT_MS = 90000;
/** Soft guard against runaway page loops from bad canvas metrics. */
const MAX_PDF_PAGES = 200;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => {
            reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`));
        }, ms);

        void (async () => {
            try {
                const value = await promise;
                window.clearTimeout(timer);
                resolve(value);
            } catch (err) {
                window.clearTimeout(timer);
                reject(err);
            }
        })();
    });
}

/**
 * Renders HTML into a multi-page A4 PDF and triggers download.
 */
export async function downloadHtmlAsPdf(html: string, fileName: string): Promise<void> {
    if (!html || !html.trim()) {
        throw new Error("PDF content is empty — nothing to render.");
    }

    const host = document.createElement("div");
    host.style.cssText =
        "position:fixed;left:-10000px;top:0;width:794px;background:#F5F5F7;z-index:-1;opacity:1;";
    host.innerHTML = html;
    document.body.appendChild(host);

    try {
        let canvas: HTMLCanvasElement;
        try {
            canvas = await withTimeout(
                html2canvas(host, {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: "#F5F5F7",
                    logging: false,
                    windowWidth: 794
                }),
                HTML2CANVAS_TIMEOUT_MS,
                "PDF render"
            );
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(`Failed to render page for PDF: ${message}`);
        }

        if (!canvas || canvas.width < 1 || canvas.height < 1) {
            throw new Error("PDF render produced an empty canvas.");
        }

        let imgData: string;
        try {
            imgData = canvas.toDataURL("image/jpeg", 0.92);
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(
                `Failed to convert render to image (content may be too large): ${message}`
            );
        }

        if (!imgData || !imgData.startsWith("data:image")) {
            throw new Error("PDF image conversion returned invalid data.");
        }

        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 8;
        const usableWidth = pageWidth - margin * 2;
        const usableHeight = pageHeight - margin * 2;
        const imgHeight = (canvas.height * usableWidth) / canvas.width;

        if (!Number.isFinite(imgHeight) || imgHeight <= 0) {
            throw new Error("Invalid PDF page height calculated from render.");
        }

        let heightLeft = imgHeight;
        let position = margin;
        let pageCount = 1;

        try {
            pdf.addImage(imgData, "JPEG", margin, position, usableWidth, imgHeight);
            heightLeft -= usableHeight;

            while (heightLeft > 0) {
                pageCount += 1;
                if (pageCount > MAX_PDF_PAGES) {
                    throw new Error(
                        `PDF exceeded ${MAX_PDF_PAGES} pages — content may be too large.`
                    );
                }
                position = margin - (imgHeight - heightLeft);
                pdf.addPage();
                pdf.addImage(imgData, "JPEG", margin, position, usableWidth, imgHeight);
                heightLeft -= usableHeight;
            }

            pdf.save(fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`);
        } catch (err) {
            if (err instanceof Error && err.message.startsWith("PDF exceeded")) {
                throw err;
            }
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(`Failed to build or save PDF: ${message}`);
        }
    } finally {
        if (host.parentNode) {
            document.body.removeChild(host);
        }
    }
}
