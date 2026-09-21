import type { Category } from './categories';

export type ReceiptImage = {
  uri: string;
  width?: number;
  height?: number;
  fileSize?: number;
};

export type ExtractedReceipt = {
  date?: string;
  amountCents?: number;
  vatCents?: number;
  vendor?: string;
  category?: Category;
  odometerKm?: number;
  poorPhoto: boolean;
};

/**
 * Single vision port for receipt photos, odometer photos, and file extracts.
 * Swap the vendor by calling setVisionPort().
 */
export interface VisionPort {
  extractReceipt(image: ReceiptImage): Promise<ExtractedReceipt>;
}

export function isPoorPhoto(image: ReceiptImage): boolean {
  if (image.width && image.width < 480) return true;
  if (image.height && image.height < 480) return true;
  if (image.fileSize !== undefined && image.fileSize < 12_000) return true;
  return false;
}

export const heuristicVisionPort: VisionPort = {
  async extractReceipt(image: ReceiptImage): Promise<ExtractedReceipt> {
    return { poorPhoto: isPoorPhoto(image) };
  },
};

let visionPort: VisionPort = heuristicVisionPort;

export function setVisionPort(port: VisionPort): void {
  visionPort = port;
}

export function getVisionPort(): VisionPort {
  return visionPort;
}

export async function extractReceipt(image: ReceiptImage): Promise<ExtractedReceipt> {
  return visionPort.extractReceipt(image);
}
