import {
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class ConfirmUploadDto {
    @IsString()
    @IsNotEmpty()
    s3Key: string;

    @IsString()
    @IsNotEmpty()
    originalName:string

    @IsOptional()
    @IsString()
    postId?: string;
}