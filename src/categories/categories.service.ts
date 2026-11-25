import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import slugify from 'slugify';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async create(name: string, description?: string) {
    const slug = slugify(name, { lower: true, strict: true });
    const exists = await this.prisma.category.findUnique({
      where: {
        slug,
      },
    });
    if (exists) {
      throw new ConflictException('Category already exists');
    }
    return this.prisma.category.create({
      data: {
        name,
        slug,
        description,
      },
    });
  }

  async findAll() {
    return this.prisma.category.findMany({
      include: {
        _count: {
          select: { posts: true },
        },
      },
    });
  }
  findBySlug(slug: string) {
    return this.prisma.category.findUnique({
      where: {
        slug,
      },
      include: {
        posts: {
          where: {
            status: 'PUBLISHED',
          },
        },
      },
    });
  }
  remove(id: string) {
    return this.prisma.category.delete({
      where: { id },
    });
  }
}
