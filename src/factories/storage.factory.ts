import type { FileObject } from "../types/file.types";
import { R2StorageProvider } from "../lib/r2_connect";

export interface StorageProvider {
  getSignedUrlForUpload(
    key: string,
    contentType: string
  ): Promise<string>;
  getSignedUrlForDownload(key: string): Promise<string>;
  listFiles(prefix?: string): Promise<FileObject[]>;
  deleteFile(key: string): Promise<void>;
}

export function createStorageProvider(): StorageProvider {
  return new R2StorageProvider();
}
