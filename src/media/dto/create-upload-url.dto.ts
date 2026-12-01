import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsInt,
  IsOptional,
  Min,
  Max,
} from 'class-validator';
export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
}

export class CreateUploadUrlDto {
  @IsString()
  @IsNotEmpty()
  fileName: string;

  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @IsInt()
  @Min(1)
  @Max(10 * 1024 * 1024)
  size: number;

  @IsEnum(MediaType) // 10 Mb Maximum Size
  type: MediaType;

  @IsOptional()
  @IsString()
  postId?: string;
}
