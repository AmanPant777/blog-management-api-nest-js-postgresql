import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { S3Service } from '../media/s3.service';

@Module({
  imports: [S3Service],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
