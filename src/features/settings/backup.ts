import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { AppData, BACKUP_VERSION, backupSchema } from '../../domain/models';
export async function exportBackup(data: AppData) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error('Sharing is not available on this device.');
  const backup = backupSchema.parse({
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  });
  const file = new File(Paths.cache, `ev-companion-${Date.now()}.json`);
  try {
    file.writeSync(JSON.stringify(backup, null, 2));
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Export EV Companion backup',
    });
  } finally {
    if (file.exists) file.delete();
  }
}
export async function pickBackup() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  try {
    if (file.size > 20 * 1024 * 1024)
      throw new Error('Backup is too large (maximum 20 MB).');
    const text = await file.text();
    try {
      return backupSchema.parse(JSON.parse(text));
    } catch {
      throw new Error(
        'This file is not a valid EV Companion backup. Your data was not changed.',
      );
    }
  } finally {
    if (file.exists) file.delete();
  }
}
