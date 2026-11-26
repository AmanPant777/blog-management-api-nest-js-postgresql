import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PostStatus } from '../generated/prisma/client';

@Injectable()
export class EngagementService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // ! 1. LIKE A POST
  // =
  async likePost(userId: string, postId: string) {
    // ? Check whether the post exists and is published
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    });
    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    // ? Check whether the user already liked this post
    const existingLike = await this.prisma.postLike.findUnique({
      where: {
        userId_postId: {
          userId,
          postId,
        },
      },
    });
    if (existingLike) {
      throw new ConflictException('You already liked this post');
    }
    // ? Create like
    const like = await this.prisma.postLike.create({
      data: {
        userId,
        postId,
      },
    });
    return {
      message: 'Post liked successfully',
      data: like,
    };
  }
  // ==========================================
  // ! 2. UNLIKE A POST
  // ==========================================
  async unlikePost(userId: string, postId: string) {
    const result = await this.prisma.postLike.deleteMany({
      where: {
        userId,
        postId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Like not found');
    }

    return {
      message: 'Post unliked successfully',
    };
  }
  // ==========================================
  // ! 3. GET POST LIKES COUNT
  // ==========================================
  async getLikesCount(postId: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    });

    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    const totalLikes = await this.prisma.postLike.count({
      where: {
        postId,
      },
    });
    return {
      postId,
      totalLikes,
    };
  }
  // ==========================================
  // ! 4. CHECK WHETHER USER LIKED POST
  // ==========================================
  async isPostLiked(userId: string, postId: string) {
    const like = await this.prisma.postLike.findUnique({
      where: {
        userId_postId: {
          userId,
          postId,
        },
      },
    });
    return {
      postId,
      isLiked: !!like,
    };
  }
  // ==========================================
  // ! 5. BOOKMARK A POST
  // ==========================================
  async bookmarkPost(userId: string, postId: string) {
    const post = await this.prisma.post.findUnique({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    });
    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    const existingBookmark = await this.prisma.bookmark.findUnique({
      where: {
        userId_postId: {
          userId,
          postId,
        },
      },
    });
    if (existingBookmark) {
      throw new ConflictException('Post already bookmarked');
    }
    const bookmark = await this.prisma.bookmark.create({
      data: {
        userId,
        postId,
      },
    });
    return {
      message: 'Post bookmarked successfully',
      data: bookmark,
    };
  }
  // ==========================================
  // ! 6. REMOVE BOOKMARK
  // ==========================================
  async removeBookmark(userId: string, postId: string) {
    const result = await this.prisma.bookmark.deleteMany({
      where: {
        userId,
        postId,
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('Bookmark not found');
    }

    return {
      message: 'Bookmark removed successfully',
    };
  }
  // ==========================================
  // ! 7. GET USER BOOKMARKS
  // ==========================================
  async getUserBookmarks(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const where = {
      userId,
      post: {
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    };
    const [bookmarks, total] = await Promise.all([
      this.prisma.bookmark.findMany({
        where,
        skip,
        take: limit,
        include: {
          post: {
            include: {
              author: {
                select: {
                  id: true,
                  name: true,
                },
              },
              category: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.bookmark.count({ where }),
    ]);
    return {
      data: bookmarks,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
  // ==========================================
  // ! 8. CHECK WHETHER POST IS BOOKMARKED
  // ==========================================
  async isPostBookmarked(userId: string, postId: string) {
    const bookmark = await this.prisma.bookmark.findUnique({
      where: {
        userId_postId: {
          userId,
          postId,
        },
      },
    });
    return {
      postId,
      isBookmarked: !!bookmark,
    };
  }
  // ==========================================
  // ! 9. RECORD POST VIEW
  // ==========================================
  async recordView(postId: string, visitorId: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    });
    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    // ? Only count one view per visitor within 24 hours
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existingView = await this.prisma.postView.findFirst({
      where: {
        postId,
        visitorId,
        createdAt: {
          gte: twentyFourHoursAgo,
        },
      },
    });
    if (existingView) {
      return {
        message: 'View already recorded',
        isNewView: false,
      };
    }
    // ? Create view and increment counter in one transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const view = await tx.postView.create({
        data: {
          postId,
          visitorId,
        },
      });
      const updatePost = await tx.post.update({
        where: {
          id: postId,
        },
        data: {
          viewscount: {
            increment: 1,
          },
        },
        select: { viewscount: true },
      });
      return { view, totalViews: updatePost.viewscount };
    });
    return {
      message: 'View recorded successfully',
      isNewView: true,
      totalViews: result.totalViews,
    };
  }
  // ==========================================
  // ! 10. GET POST VIEWS COUNT
  // ==========================================
  async getViewsCount(postId: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
      select: {
        id: true,
        viewsCount: true,
      },
    });
    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    return {
      postId,
      totalViews: post.viewsCount,
    };
  }

  // ==========================================
  // ! 11. GET COMPLETE POST STATISTICS
  // ==========================================
  async getPostStats(postId: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        id: postId,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
      select: {
        id: true,
        viewsCount: true,
      },
    });
    if (!post) {
      throw new NotFoundException('Published post not found');
    }
    const [totalLikes, totalBookmarks, totalComments] = await Promise.all([
      this.prisma.postLike.count({ where: { postId } }),
      this.prisma.bookmark.count({ where: { postId } }),
      this.prisma.comment.count({ where: { postId, status: 'APPROVED' } }),
    ]);
    return {
      postId,
      likes: totalLikes,
      bookmarks: totalBookmarks,
      comments: totalComments,
      views: post.viewsCount,
    };
  }

  // ==========================================
  // ! 12. GET POSTS LIKED BY USER
  // ==========================================
  async getUserLikedPosts(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const where = {
      userId,
      post: {
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    };
    const [likes, total] = await Promise.all([
      this.prisma.postLike.findMany({
        where,
        skip,
        take: limit,
        include: {
          post: {
            include: {
              author: {
                select: {
                  id: true,
                  name: true,
                },
              },
              category: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.postLike.count({ where }),
    ]);
    return {
      data: likes,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
