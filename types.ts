export enum ContentType {
  TEXT = 'text',
  TABLE = 'table'
}

export interface TableContent {
  rows: string[][];
}

export interface ExtractedBlock {
  id: string;
  type: ContentType;
  text?: string;
  table?: TableContent;
}

export interface ProcessedImage {
  id: string;
  originalFile: File;
  previewUrl: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  blocks: ExtractedBlock[];
  errorMessage?: string;
}

export interface BaminiMap {
  [key: string]: string;
}