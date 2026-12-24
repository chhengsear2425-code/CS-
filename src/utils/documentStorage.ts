// Lightweight IndexedDB binary storage for employee uploaded documents and work report files.
// Falls back gracefully to an in-memory map if IndexedDB is blocked in the browser context.

const DB_NAME = 'hrc_employee_files_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredFileRecord {
  id: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  savedAt: number;
}

const memoryFallback = new Map<string, StoredFileRecord>();

function openFilesDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveUploadedFileBlob(id: string, file: File): Promise<void> {
  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    throw new Error('ទំហំឯកសារធំពេក (អតិបរមា 10MB)។');
  }

  const safeName = file.name.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '_').slice(0, 180) || 'document';
  const record: StoredFileRecord = {
    id,
    name: safeName,
    type: file.type || 'application/octet-stream',
    size: file.size,
    blob: file,
    savedAt: Date.now(),
  };

  memoryFallback.set(id, record);

  const db = await openFilesDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getUploadedFileBlob(id: string): Promise<StoredFileRecord | null> {
  const cached = memoryFallback.get(id);
  if (cached) return cached;

  const db = await openFilesDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const result = req.result as StoredFileRecord | undefined;
        if (result) {
          memoryFallback.set(id, result);
          resolve(result);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteUploadedFileBlob(id: string): Promise<void> {
  memoryFallback.delete(id);

  const db = await openFilesDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const safeFileName =
    fileName.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 180) || 'download';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const ACCEPTED_DOCUMENT_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp';

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function isImageFile(fileType: string, fileName: string): boolean {
  if (fileType.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif)$/i.test(fileName);
}

export function isPdfFile(fileType: string, fileName: string): boolean {
  if (fileType === 'application/pdf') return true;
  return /\.pdf$/i.test(fileName);
}

export function getFileExtensionBadge(fileName: string, fileType: string): {
  label: string;
  toneClass: string;
} {
  const ext = fileName.split('.').pop()?.toUpperCase() || '';
  if (ext === 'PDF' || fileType === 'application/pdf') {
    return { label: 'PDF', toneClass: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  if (ext === 'DOC' || ext === 'DOCX') {
    return { label: 'WORD', toneClass: 'bg-blue-50 text-blue-700 border-blue-200' };
  }
  if (ext === 'XLS' || ext === 'XLSX' || ext === 'CSV') {
    return { label: 'EXCEL', toneClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (ext === 'PPT' || ext === 'PPTX') {
    return { label: 'PPT', toneClass: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  if (isImageFile(fileType, fileName)) {
    return { label: ext || 'IMG', toneClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  }
  return { label: ext || 'FILE', toneClass: 'bg-slate-100 text-slate-700 border-slate-200' };
}
