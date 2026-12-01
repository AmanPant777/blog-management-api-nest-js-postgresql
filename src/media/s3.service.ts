import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class S3Service {
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    this.bucket = this.configService.getOrThrow<string>('AWS_S3_BUCKET');
    this.s3 = new S3Client({
      region: this.configService.getOrThrow<string>('AWS_REGION'),
      credentials: {
        accessKeyId: this.configService.getOrThrow<string>('AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.getOrThrow<string>(
          'AWS_SECRET_ACCESS_KEY',
        ),
      },
    });
  }
  // ? Generate upload URL
  async getUploadUrl(key: string, mimeType: string): Promise<string> {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: mimeType,
      });
      return await getSignedUrl(this.s3, command, {
        expiresIn: Number(
          this.configService.getOrThrow<string>('AWS_S3_UPLOAD_EXPIRES') ?? 300,
        ),
      });
    } catch (error) {
      throw new InternalServerErrorException('Failed to generate upload URL');
    }
  }
  // ? Generate download URL
  async getDownloadUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.s3, command, {
      expiresIn: Number(
        this.configService.getOrThrow<string>('AWS_S3_DOWNLOAD_EXPIRES') ?? 300,
      ),
    });
  }
  // ? Check whether object exists and retrieve metadata
  async getFileMetadata(key: string) {
    try {
      const command = new HeadObjectCommand({ Bucket: this.bucket, Key: key });
      return await this.s3.send(command);
    } catch (error) {
      if (
        error instanceof Error &&
        ['NotFound', 'NoSuchKey', '404'].includes(error.name)
      ) {
        return null; // File does not exist
      }
      throw error;
    }
  }
  // ? Delete object from S3
  async deleteFile(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    await this.s3.send(command);
  }
}
