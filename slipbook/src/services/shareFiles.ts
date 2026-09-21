import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import type { ExcelPack } from '@/services/exports';

export async function shareExcel(pack: ExcelPack, filename: string): Promise<void> {
  const wb = XLSX.utils.book_new();
  for (const sheet of pack.sheets) {
    const rows = [...sheet.rows, [], pack.footerLines];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  if (Platform.OS === 'web') {
    XLSX.writeFile(wb, filename);
    return;
  }
  const b64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(bytes);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: filename,
  });
}

export async function sharePdf(html: string): Promise<void> {
  await Print.printAsync({ html });
}
