import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { StorageProvider } from '../factories/storage.factory'
import type { FileObject } from '../models/FileObject'
import { Logger } from '../logger/logger'

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID!
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID!
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY!
const R2_BUCKET = process.env.R2_BUCKET!

export class R2StorageProvider implements StorageProvider {
    private readonly client = new S3Client({
        region: 'auto',
        endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId: R2_ACCESS_KEY_ID,
            secretAccessKey: R2_SECRET_ACCESS_KEY
        },
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED"
    })

    async getSignedUrlForUpload(
        key: string,
        contentType: string
    ): Promise<string> {
        const command = new PutObjectCommand({
            Bucket: R2_BUCKET,
            Key: key,
            ContentType: contentType
        })

        try {
            return await getSignedUrl(this.client, command, { expiresIn: 3600 })
        } catch (error) {
            Logger.error(`Error generating signed URL: ${error}`)
            throw error
        }
    }

    async getSignedUrlForDownload(key: string): Promise<string> {
        const command = new GetObjectCommand({
            Bucket: R2_BUCKET,
            Key: key
        })

        try {
            return await getSignedUrl(this.client, command, { expiresIn: 3600 })
        } catch (error) {
            Logger.error(`Error generating signed URL: ${error}`)
            throw error
        }
    }

    async listFiles(prefix: string = ''): Promise<FileObject[]> {
        const command = new ListObjectsV2Command({
            Bucket: R2_BUCKET,
            Prefix: prefix
        })

        try {
            const response = await this.client.send(command)
            return response.Contents || []
        } catch (error) {
            Logger.error(`Error listing files: ${error}`)
            throw error
        }
    }

    async deleteFile(key: string): Promise<void> {
        const command = new DeleteObjectCommand({
            Bucket: R2_BUCKET,
            Key: key
        })

        try {
            await this.client.send(command)
        } catch (error) {
            Logger.error(`Error deleting file: ${error}`)
            throw error
        }
    }
}

const storage = new R2StorageProvider()

export { R2_BUCKET }
export default storage
