import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from './s3.service';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';
import { randomUUID } from 'crypto';
import { extname } from 'path';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES: Record<string, string[]> = {
  IMAGE: ['image/jpeg', 'image/png', 'image/webp'],
  VIDEO: ['video/mp4'],
  DOCUMENT: ['application/pdf'],
};

@Injectable()
export class MediaService {
  constructor(
    private prisma: PrismaService,
    private s3Service: S3Service,
  ) {}

  // ? 1. Generate upload URL
  async createUploadUrl(userId: string, dto: CreateUploadUrlDto) {
    if (dto.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File size exceeds 10 MB');
    }
    const allowedMimeTypes = ALLOWED_TYPES[dto.type];
    if (!allowedMimeTypes?.includes(dto.mimeType)) {
      throw new BadRequestException('Unsupported file type');
    }
    // ? Verify post ownership if a post is supplied
    if (dto.postId) {
      const post = await this.prisma.post.findFirst({
        where: { id: dto.postId, authorId: userId },
      });
      if (!post) {
        throw new ForbiddenException('You cannot upload media to this post');
      }
    }
    const extension = extname(dto.fileName).toLowerCase();

    const allowedExtensions: Record<string, string[]> = {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'video/mp4': ['.mp4'],
      'application/pdf': ['.pdf'],
    };
    if (!allowedExtensions[dto.mimeType]?.includes(extension)) {
      throw new BadRequestException('File extension does not match MIME type');
    }
    // ? Generate unique S3 key
    const fileName = `${randomUUID()}${extension}`;
    const s3Key = `users/${userId}/${fileName}`;

    // ? Generate presigned URL
    const uploadUrl = await this.s3Service.getUploadUrl(s3Key, dto.mimeType);
    return {
      message: 'Upload URL generated successfully',
      uploadUrl,
      s3Key,
      expiresIn: 300,
    };
  }

  // ? 2. Confirm upload
  async confirmUpload(userId: string, dto: ConfirmUploadDto) {
    // ? Verify the user owns this S3 key
    if (!dto.s3Key.startsWith(`users/${userId}/`)) {
      throw new ForbiddenException('You cannot confirm upload for this S3 key');
    }
    // ? Verify that the file exists in S3
    const metadata = await this.s3Service.getFileMetadata(dto.s3Key);
    if (!metadata) {
      throw new NotFoundException('Uploaded file not found in S3');
    }
    const mimeType = metadata.ContentType;
    const size = metadata.ContentLength;
    if (!mimeType || !size || size > MAX_FILE_SIZE) {
      throw new BadRequestException('Invalid file metadata');
    }
    const type = Object.entries(ALLOWED_TYPES).find(([, mimeTypes]) =>
      mimeTypes.includes(mimeType),
    )?.[0];
    if (!type) {
      await this.s3Service.deleteFile(dto.s3Key); // Clean up the uploaded file
      throw new BadRequestException('Unsupported uploaded file type');
    }
    // ? Verify post ownership again
    if (dto.postId) {
      const post = await this.prisma.post.findFirst({
        where: { id: dto.postId, authorId: userId },
      });
      if (!post) {
        throw new ForbiddenException('You cannot attach media to this post');
      }
    }
    // ! Prevent duplicate confirmation
    const existing = await this.prisma.media.findUnique({
      where: { s3Key: dto.s3Key },
    });
    if (existing) {
      throw new BadRequestException('Media already registered');
    }
    // ! Save metadata in PostgreSQL
    const media = await this.prisma.media.create({
      data: {
        fileName: dto.s3Key.split('/').pop()!,
        originalName: dto.originalName,
        mimeType,
        size,
        s3Key: dto.s3Key,
        type: type as any,
        userId,
        postId: dto.postId,
      },
    });
    return { message: 'Upload confirmed successfully', media };
  }
  // ? 3. Get media download URL
  async getMedia(userId: string, mediaId: string) {
    const media = await this.prisma.media.findFirst({
      where: { id: mediaId, userId },
    });
    if (!media) {
      throw new NotFoundException('Media not found');
    }
    const downloadUrl = await this.s3Service.getDownloadUrl(media.s3Key);
    return { media, downloadUrl };
  }

  // ? 4. Delete media
  async deleteMedia(userId: string, mediaId: string) {
    const media = await this.prisma.media.findFirst({
      where: {
        id: mediaId,
        userId,
      },
    });
    if (!media) {
      throw new NotFoundException('Media not found');
    }
    await this.s3Service.deleteFile(media.s3Key);
    await this.prisma.media.delete({
      where: { id: mediaId },
    });
    return { message: 'Media deleted successfully' };
  }
}
