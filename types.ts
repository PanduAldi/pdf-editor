export enum ElementType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
}

export interface BaseElement {
  id: string;
  type: ElementType;
  x: number; // Percentage relative to page width (0-100) or pixels? Let's use Pixels relative to rendered scale for simpler drag math, then convert.
  y: number; // Pixels
  pageIndex: number;
  width?: number;
  height?: number;
}

export interface TextElement extends BaseElement {
  type: ElementType.TEXT;
  content: string;
  fontSize: number;
  color: string;
  fontFamily: string;
}

export interface ImageElement extends BaseElement {
  type: ElementType.IMAGE;
  src: string; // Data URL
  file: File;
}

export type EditorElement = TextElement | ImageElement;

export interface PDFPageInfo {
  imageSrc: string; // The rendered canvas as data URL
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

export interface PDFState {
  file: File | null;
  pages: PDFPageInfo[];
  elements: EditorElement[];
  selectedElementId: string | null;
  scale: number;
  isProcessing: boolean;
}