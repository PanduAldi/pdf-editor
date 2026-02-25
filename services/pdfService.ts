import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { EditorElement, ElementType, TextElement, ImageElement, PDFPageInfo } from '../types';

// Initialize PDF.js worker
// We use the unpkg link for the module version (.mjs) of the worker to match the ESM build of the library.
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs`;

export const renderPDFPages = async (file: File): Promise<PDFPageInfo[]> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;
  const pages: PDFPageInfo[] = [];

  // Render slightly higher quality for display
  const scale = 1.5; 

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    if (context) {
      await page.render({
        canvasContext: context,
        viewport: viewport,
      } as any).promise;

      pages.push({
        imageSrc: canvas.toDataURL('image/png'),
        width: viewport.width,
        height: viewport.height,
        originalWidth: viewport.width / scale,
        originalHeight: viewport.height / scale,
      });
    }
  }

  return pages;
};

export const saveModifiedPDF = async (
  originalFile: File,
  elements: EditorElement[],
  pagesInfo: PDFPageInfo[]
): Promise<Uint8Array> => {
  const arrayBuffer = await originalFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();

  for (const element of elements) {
    const pageIndex = element.pageIndex;
    if (pageIndex >= pages.length) continue;

    const page = pages[pageIndex];
    const pageInfo = pagesInfo[pageIndex];
    
    // Calculate scaling factors
    // pageInfo.width is the RENDERED width (e.g., scaled by 1.5)
    // page.getWidth() is the PDF point width
    const pdfWidth = page.getWidth();
    const pdfHeight = page.getHeight();
    
    const scaleX = pdfWidth / pageInfo.width;
    const scaleY = pdfHeight / pageInfo.height;

    const x = element.x * scaleX;
    // PDF coordinates start at bottom-left, HTML at top-left
    // We must invert Y
    const y = pdfHeight - (element.y * scaleY);

    if (element.type === ElementType.TEXT) {
      const textEl = element as TextElement;
      // Adjust y for text because pdf-lib draws from baseline, HTML from top
      // A rough approximation is to subtract the font size
      
      const fontSize = textEl.fontSize * scaleY; // Scale font size to PDF units

      // Convert hex color to RGB
      const r = parseInt(textEl.color.slice(1, 3), 16) / 255;
      const g = parseInt(textEl.color.slice(3, 5), 16) / 255;
      const b = parseInt(textEl.color.slice(5, 7), 16) / 255;

      page.drawText(textEl.content, {
        x: x,
        y: y - fontSize + (4 * scaleY), // slight adjustment for baseline
        size: fontSize,
        font: helveticaFont,
        color: rgb(r, g, b),
      });
    } else if (element.type === ElementType.IMAGE) {
        const imgEl = element as ImageElement;
        const imgBytes = await imgEl.file.arrayBuffer();
        let image;
        
        try {
            if (imgEl.file.type === 'image/png') {
                image = await pdfDoc.embedPng(imgBytes);
            } else {
                image = await pdfDoc.embedJpg(imgBytes);
            }
            
            const w = (imgEl.width || 100) * scaleX;
            const h = (imgEl.height || 100) * scaleY;

            page.drawImage(image, {
                x: x,
                y: y - h, // Draw image from bottom-left
                width: w,
                height: h,
            });
        } catch (e) {
            console.error("Failed to embed image", e);
        }
    }
  }

  return await pdfDoc.save();
};