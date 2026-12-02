import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import slugify from 'slugify';
import { PostStatus } from '../generated/prisma/client';
import { SearchPostDto } from './dto/search-post.dto';
import { S3Service } from '../media/s3.service';

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private s3Service: S3Service,
  ) {}

  async create(userId: string, dto: CreatePostDto) {
    const slug = slugify(dto.title, { lower: true, strict: true });
    const status = dto.scheduledAt ? PostStatus.DRAFT : PostStatus.DRAFT;
    return this.prisma.post.create({
      data: {
        title: dto.title,
        slug: `${slug}-${Date.now()}`,
        content: dto.content,
        excerpt: dto.excerpt,
        authorId: userId,
        categoryId: dto.categoryId,
        status,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        tags: {
          create: (dto.tagIds ?? []).map((tagId) => ({
            tag: { connect: { id: tagId } },
          })),
        },
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
        category: true,
        tags: { include: { tag: true } },
      },
    });
  }

  async findPublished() {
    const posts = await this.prisma.post.findMany({
      where: {
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
        media: true,
        category: true,
        tags: { include: { tag: true } },
      },
      orderBy: {
        publishedAt: 'desc',
      },
    });
    if (!posts) {
      throw new NotFoundException('Post not found');
    }
    const postsWithMedia = await Promise.all(
      posts.map(async (post) => {
        const mediaWithUrls = await Promise.all(
          post.media.map(async (media) => ({
            ...media,
            downloadUrl: await this.s3Service.getDownloadUrl(media.s3Key),
          })),
        );

        return {
          ...post,
          media: mediaWithUrls,
        };
      }),
    );

    return postsWithMedia;
  }

  async findBySlug(slug: string) {
    const post = await this.prisma.post.findFirst({
      where: {
        slug,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
        category: true,
        tags: { include: { tag: true } },
      },
    });
    if (!post) throw new NotFoundException('Post not found');

    return post;
  }

  async findMyPosts(userId: string) {
    return this.prisma.post.findMany({
      where: {
        authorId: userId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  async update(
    postId: string,
    userId: string,
    data: Partial<CreatePostDto>,
    isAdmin = false,
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId && !isAdmin) {
      throw new ForbiddenException('You cannot edit this post');
    }
    const { tagIds, scheduledAt, ...fields } = data;
    return this.prisma.post.update({
      where: {
        id: postId,
      },
      data: {
        ...fields,
        ...(scheduledAt !== undefined && {
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        }),
        ...(tagIds !== undefined && {
          tags: {
            deleteMany: {},
            create: tagIds.map((tagId) => ({
              tag: { connect: { id: tagId } },
            })),
          },
        }),
      },
    });
  }

  async publish(postId: string, userId: string, isAdmin = false) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId && !isAdmin) {
      throw new ForbiddenException();
    }
    return this.prisma.post.update({
      where: { id: postId },
      data: {
        status: PostStatus.PUBLISHED,
        publishedAt: new Date(),
        scheduledAt: null,
      },
    });
  }
  async remove(postId: string, userId: string, isAdmin = false) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) throw new NotFoundException('Post not found');

    if (post.authorId !== userId && !isAdmin) {
      throw new ForbiddenException();
    }
    return this.prisma.post.delete({
      where: { id: postId },
    });
  }
  async searchPosts(dto: SearchPostDto) {
    const {
      search,
      categoryId,
      tagId,
      page = 1,
      limit = 10,
      sort = 'newest',
    } = dto;
    const where = {
      status: 'PUBLISHED' as const,
      publishedAt: { lte: new Date() },
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' as const } },
          { content: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
      ...(categoryId && { categoryId }),
      ...(tagId && { tags: { some: { tagId } } }),
    };
    const orderBy =
      sort === 'popular'
        ? { viewsCount: 'desc' as const }
        : sort === 'oldest'
          ? { publishedAt: 'asc' as const }
          : { publishedAt: 'desc' as const };

    const [posts, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          author: {
            select: { id: true, name: true },
          },
          category: true,
          tags: { include: { tag: true } },
        },
      }),
      this.prisma.post.count({ where }),
    ]);
    return {
      data: posts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
      },
    };
  }
}
