import { Injectable, ConflictException } from '@nestjs/common';
import slugify from 'slugify';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  async create(name: string) {
    const slug = slugify(name, { lower: true, strict: true });
    const exists = await this.prisma.tag.findUnique({
      where: { slug },
    });
    if (exists) {
      throw new ConflictException('Tag already exists');
    }
    return this.prisma.tag.create({
      data: {
        name,
        slug,
      },
    });
  }

  findAll() {
    return this.prisma.tag.findMany({
      include: {
        _count: {
          select: {
            posts: true,
          },
        },
      },
    });
  }
}
