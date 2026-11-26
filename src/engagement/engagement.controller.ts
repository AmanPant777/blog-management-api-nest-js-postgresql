import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Req,
  Body,
  Query,
  UseGuards,
  ParseUUIDPipe,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { EngagementService } from './engagement.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RecordViewDto } from './dto/record-view.dto';

@Controller('engagement')
export class EngagementController {
  constructor(private readonly engagementService: EngagementService) {}
  // ==========================================
  // ! LIKE POST
  // ==========================================
  @Post('posts/:postId/like')
  @UseGuards(JwtAuthGuard)
  likePost(@Req() req: any, @Param('postId', ParseUUIDPipe) postId: string) {
    return this.engagementService.likePost(req.user.id, postId);
  }
  // ==========================================
  // ! UNLIKE POST
  // ==========================================
  @Delete('posts/:postId/like')
  @UseGuards(JwtAuthGuard)
  unlikePost(@Req() req: any, @Param('postId', ParseUUIDPipe) postId: string) {
    return this.engagementService.unlikePost(req.user.id, postId);
  }
  // ==========================================
  // ! GET LIKES COUNT
  // ==========================================
  @Get('posts/:postId/likes')
  getLikesCount(@Param('postId', ParseUUIDPipe) postId: string) {
    return this.engagementService.getLikesCount(postId);
  }
  // ==========================================
  // ! CHECK POST LIKED
  // ==========================================
  @Get('posts/:postId/liked')
  @UseGuards(JwtAuthGuard)
  isPostLiked(@Req() req: any, @Param('postId', ParseUUIDPipe) postId: string) {
    return this.engagementService.isPostLiked(req.user.id, postId);
  }
  // ==========================================
  // ! BOOKMARK POST
  // ==========================================
  @Post('posts/:postId/bookmark')
  @UseGuards(JwtAuthGuard)
  bookmarkPost(
    @Req() req: any,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.engagementService.bookmarkPost(req.user.id, postId);
  }
  // ==========================================
  // ! REMOVE BOOKMARK
  // ==========================================
  @Delete('posts/:postId/bookmark')
  @UseGuards(JwtAuthGuard)
  removeBookmark(
    @Req() req: any,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.engagementService.removeBookmark(req.user.id, postId);
  }
  // ==========================================
  // ! GET USER BOOKMARKS
  // ==========================================
  @Get('users/me/bookmarks')
  @UseGuards(JwtAuthGuard)
  getUserBookmarks(
    @Req() req: any,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.engagementService.getUserBookmarks(
      req.user.id,
      page,
      Math.min(limit, 50),
    );
  }
  // ==========================================
  // ! CHECK BOOKMARK
  // ==========================================
  @Get('posts/:postId/bookmarked')
  @UseGuards(JwtAuthGuard)
  isPostBookmarked(
    @Req() req: any,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.engagementService.isPostBookmarked(req.user.id, postId);
  }
   // ==========================================
  // ! RECORD POST VIEW
  // ==========================================

  @Post('posts/:postId/views')
  recordView(
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body() dto: RecordViewDto,
  ) {
    return this.engagementService.recordView(
      postId,
      dto.visitorId,
    );
  }
  // ==========================================
  // ! GET VIEWS COUNT
  // ==========================================

  @Get('posts/:postId/views')
  getViewsCount(
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.engagementService.getViewsCount(postId);
  }
 // ==========================================
  // ! GET POST STATISTICS
  // ==========================================

  @Get('posts/:postId/stats')
  getPostStats(
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.engagementService.getPostStats(postId);
  }

  // ==========================================
  // ! GET USER LIKED POSTS
  // ==========================================

  @Get('users/me/liked-posts')
  @UseGuards(JwtAuthGuard)
  getUserLikedPosts(
    @Req() req: any,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe)
    limit: number,
  ) {
    return this.engagementService.getUserLikedPosts(
      req.user.id,
      page,
      Math.min(limit, 50),
    );
  }


}
