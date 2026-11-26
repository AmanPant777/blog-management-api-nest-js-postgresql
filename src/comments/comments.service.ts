import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, postId: string, dto: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({
      where: {
        id: postId,
        status: 'PUBLISHED',
      },
    });
    if (!post) throw new NotFoundException('Post not found');
    if (dto.parentId) {
      const parent = await this.prisma.comment.findFirst({
        where: {
          id: dto.parentId,
          postId,
          status: 'APPROVED',
        },
      });
      if (!parent) {
        throw new NotFoundException('Parent comment not found');
      }
    }
    return this.prisma.comment.create({
      data: {
        content: dto.content,
        userId,
        postId,
        parentId: dto.parentId,
        status: 'PENDING',
      },
    });
  }

  findApproved(postId: string) {
    return this.prisma.comment.findMany({
      where: {
        postId,
        status: 'APPROVED',
        parentId: null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        replies: {
          where: { status: 'APPROVED' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async moderate(id: string, status: 'APPROVED' | 'REJECTED') {
    const comment = await this.prisma.comment.findUnique({
      where: {
        id,
      },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return this.prisma.comment.update({
      where: { id },
      data: {
        status,
      },
    });
  }

  async remove(id: string, userId: string, isAdmin = false) {
    const comment = await this.prisma.comment.findUnique({
      where: { id },
    });
    if (!comment) throw new NotFoundException();
    if (comment.userId !== userId && !isAdmin) {
      throw new ForbiddenException();
    }
    return this.prisma.comment.delete({
      where: { id },
    });
  }
}
