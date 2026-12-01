import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { MediaService } from './media.service';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('media')
@UseGuards(JwtAuthGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}
  // ! Generate upload URL
  @Post('presigned-url')
  async createUploadUrl(@Req() req: any, @Body() dto: CreateUploadUrlDto) {
    return this.mediaService.createUploadUrl(req.user.id, dto);
  }
  // Confirm successful upload
  @Post('confirm')
  async confirmUpload(@Req() req: any, @Body() dto: ConfirmUploadDto) {
    return this.mediaService.confirmUpload(req.user.id, dto);
  }
  // Get media download URL
  @Get(':id/url')
  async getMedia(@Req() req: any, @Param('id') id: string) {
    return this.mediaService.getMedia(req.user.id, id);
  }
  // Delete media
  @Delete(':id')
  async deleteMedia(@Req() req: any, @Param('id') id: string) {
    return this.mediaService.deleteMedia(req.user.id, id);
  }
}
