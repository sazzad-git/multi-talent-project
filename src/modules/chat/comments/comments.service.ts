import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async createComment(userId: string, createCommentDto: CreateCommentDto) {
    try {
      // Fetch the message with conversation and order details
      const message = await this.prisma.message.findUnique({
        where: { id: createCommentDto.message_id },
        include: {
          conversation: {
            include: {
              order: true,
            },
          },
        },
      });

      if (!message) {
        throw new Error('Message not found');
      }

      // Check if the conversation is related to an order
      const order = message.conversation?.order;
      if (order) {
        // Enforce authorization: only buyer or seller can create a comment
        if (
          userId !== order.order_user_id &&
          userId !== order.service_owner_id
        ) {
          throw new Error(
            'You are not authorized to comment on this order conversation',
          );
        }
      }

      const createComment = await this.prisma.comments.create({
        data: {
          ...createCommentDto,
          user_id: userId,
        },
      });

      return {
        success: true,
        message: 'Successfully created a comment',
        data: createComment,
      };
    } catch (error) {
      console.log(error);
      return {
        success: false,
        message: error.message || 'Failed to create a comment',
      };
    }
  }

  async findAllComments(message_id: string) {
    try {
      const allComments = await this.prisma.comments.findMany({
        where: { message_id },
        select: {
          id: true,
          message_id: true,
          comment: true,
          time: true,
          parent_id: true,
          file_name: true,
          like: true,
          dislike: true,
          user_id: true,
          created_at: true,
          deleted_at: true,
        },
      });

      if (!allComments || allComments.length === 0) {
        return {
          success: true,
          message: 'No comments found',
          data: [],
        };
      }

      // Create a map to store comments by their ID
      const commentMap = new Map();
      const rootComments = [];

      // Initialize the map and add a replies array to each comment
      allComments.forEach((comment) => {
        comment['replies'] = [];
        commentMap.set(comment.id, comment);
      });

      // Build the hierarchy
      allComments.forEach((comment) => {
        if (comment.parent_id) {
          const parent = commentMap.get(comment.parent_id);
          if (parent) {
            parent.replies.push(comment);
          }
        } else {
          rootComments.push(comment);
        }
      });

      return {
        success: true,
        message: 'Successfully get all comments',
        data: rootComments,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch comments',
      };
    }
  }

  async findOneComment(id: string) {
    try {
      const comment = await this.prisma.comments.findUnique({
        where: { id },
        select: {
          id: true,
          message_id: true,
          parent_id: true,
          comment: true,
          time: true,
          file_name: true,
          like: true,
          dislike: true,
          user_id: true,
          created_at: true,
          deleted_at: true,
        },
      });

      if (!comment) {
        return {
          success: false,
          message: 'this comment not found',
        };
      }

      return {
        success: true,
        message: 'Successfully get a comment',
        data: comment,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to fetch comment',
      };
    }
  }

  async updateComment(
    userId: string,
    id: string,
    updateCommentDto: UpdateCommentDto,
  ) {
    try {
      const comment = await this.prisma.comments.findUnique({
        where: { id },
      });

      if (!comment) {
        throw new Error('Comment not found');
      }

      if (comment.user_id !== userId) {
        throw new Error('You are not authorized to update this comment');
      }

      if (updateCommentDto.like) {
        updateCommentDto.dislike = false;
      }

      if (updateCommentDto.dislike) {
        updateCommentDto.like = false;
      }

      return await this.prisma.comments.update({
        where: { id },
        data: updateCommentDto,
      });
    } catch (error) {
      return {
        success: false,
        message: error.message || 'Failed to update comment',
      };
    }
  }

  async removeComment(userId: string, id: string) {
    try {
      const comment = await this.prisma.comments.findUnique({
        where: { id },
      });

      if (!comment) {
        throw new Error('Comment not found');
      }

      if (comment.user_id !== userId) {
        throw new Error('You are not authorized to remove this comment');
      }

      return await this.prisma.comments.delete({
        where: { id },
      });
    } catch (error) {
      return {
        success: false,
        message: error.message || 'Failed to remove comment',
      };
    }
  }
}
