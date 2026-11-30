import fs from 'node:fs';
import path from 'node:path';
import type { CarbonDatabase } from '../database/sqlite';
import { classifyExtension, probeMediaFile } from './mediaProbe';
import { SUPPORTED_SUBTITLE_EXTENSIONS } from '../utils/formatters';

export interface ScanSummary {
  scannedFiles: number;
  addedOrUpdated: number;
  missingMarked: number;
  errors: string[];
}

export async function scanFolderRecursively(
  db: CarbonDatabase,
  folderPath: string,
  cacheDir: string,
): Promise<ScanSummary> {
  const summary: ScanSummary = {
    scannedFiles: 0,
    addedOrUpdated: 0,
    missingMarked: 0,
    errors: [],
  };

  if (!fs.existsSync(folderPath)) {
    summary.errors.push(`Folder not found: ${folderPath}`);
    return summary;
  }

  const collectedFiles: string[] = [];
  walkDirectory(folderPath, collectedFiles);

  for (const filePath of collectedFiles) {
    const ext = path.extname(filePath).toLowerCase();
    const mediaType = classifyExtension(ext);
    if (!mediaType) continue;

    summary.scannedFiles += 1;
    try {
      const probed = await probeMediaFile(filePath, cacheDir);
      const saved = db.upsertMedia(probed);
      summary.addedOrUpdated += 1;

      // Look for matching .lrc sidecar lyrics
      const stem = filePath.slice(0, filePath.length - ext.length);
      const lrcPath = `${stem}.lrc`;
      if (fs.existsSync(lrcPath)) {
        const lrcContent = fs.readFileSync(lrcPath, 'utf8');
        db.saveLyrics(saved.id, lrcContent, 'lrc', 'sidecar');
      }

      // Look for matching sidecar subtitles (.srt, .vtt, .ass, .ssa, .sub)
      for (const subExt of SUPPORTED_SUBTITLE_EXTENSIONS) {
        const subPath = `${stem}${subExt}`;
        if (fs.existsSync(subPath)) {
          const already = saved.subtitleTracks.some((s) => s.filePath === subPath);
          if (!already) {
            const subContent = fs.readFileSync(subPath, 'utf8');
            db.addExternalSubtitle(
              saved.id,
              `Sidecar (${subExt.replace('.', '').toUpperCase()})`,
              'en',
              subExt.replace('.', ''),
              subContent,
              subPath,
            );
          }
        }
      }
    } catch (err) {
      summary.errors.push(`${path.basename(filePath)}: ${err instanceof Error ? err.message : 'Probe error'}`);
    }
  }

  return summary;
}

export async function rescanAllLibraries(
  db: CarbonDatabase,
  cacheDir: string,
): Promise<ScanSummary> {
  const totalSummary: ScanSummary = {
    scannedFiles: 0,
    addedOrUpdated: 0,
    missingMarked: 0,
    errors: [],
  };

  // Mark missing files if they no longer exist on disk
  const existing = db.listMedia();
  for (const item of existing) {
    const exists = fs.existsSync(item.filePath);
    if (!exists && !item.missing) {
      db.markMissing(item.id, true);
      totalSummary.missingMarked += 1;
    } else if (exists && item.missing) {
      db.markMissing(item.id, false);
    }
  }

  const folders = db.listFolders();
  for (const folder of folders) {
    if (!fs.existsSync(folder.folderPath)) continue;
    db.upsertFolder(folder.folderPath, folder.mediaType);
    const res = await scanFolderRecursively(db, folder.folderPath, cacheDir);
    totalSummary.scannedFiles += res.scannedFiles;
    totalSummary.addedOrUpdated += res.addedOrUpdated;
    totalSummary.errors.push(...res.errors);
  }

  return totalSummary;
}

function walkDirectory(dir: string, out: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDirectory(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
}
