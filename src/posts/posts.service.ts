import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import slugify from 'slugify';
import { PostStatus } from '../generated/prisma/client';
@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) {}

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
    return this.prisma.post.findMany({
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
        category: true,
        tags: { include: { tag: true } },
      },
      orderBy: {
        publishedAt: 'desc',
      },
    });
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

  async publish(postId: string, userId: string, isAdmin: false) {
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
}
