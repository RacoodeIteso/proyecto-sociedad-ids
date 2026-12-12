import {
    createStorageProvider,
    type StorageProvider,
} from '../factories/storage.factory';
import type { FileObject } from '../models/FileObject';

export class FileService {
    constructor(
        private readonly storage: StorageProvider = createStorageProvider()
    ) {}

    /**
     * Genera una URL firmada para que el cliente pueda subir un archivo directamente a R2
     * Esto es más eficiente que pasar el Buffer por nuestro servidor.
     */
    async getUploadUrl(key: string, contentType: string): Promise<string> {
        return await this.storage.getSignedUrlForUpload(key, contentType);
    }

    /**
     * Genera una URL firmada para descargar un archivo de forma segura.
     */
    async getDownloadUrl(key: string): Promise<string> {
        return await this.storage.getSignedUrlForDownload(key);
    }

    /**
     * Lista todos los archivos en un prefijo determinado (ej: "uploads/users/")
     */
    async listFiles(prefix: string = ''): Promise<FileObject[]> {
        return await this.storage.listFiles(prefix);
    }

    /**
     * Elimina un archivo del bucket.
     */
    async deleteFile(key: string): Promise<void> {
        return await this.storage.deleteFile(key);
    }

}
