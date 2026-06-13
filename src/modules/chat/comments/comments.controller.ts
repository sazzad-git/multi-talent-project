import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

@ApiTags('Comments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  createComment(
    @Body() createCommentDto: CreateCommentDto,
    @Req() req: Request,
  ) {
    const userId = req.user.userId;
    return this.commentsService.createComment(userId, createCommentDto);
  }

  @Get(':message_id/comments')
  findAllComments(@Param('message_id') message_id: string) {
    return this.commentsService.findAllComments(message_id);
  }

  @Get(':id/comment')
  findOneComment(@Param('id') id: string) {
    return this.commentsService.findOneComment(id);
  }

  @Patch(':id')
  updateComment(
    @Param('id') id: string,
    @Body() updateCommentDto: UpdateCommentDto,
    @Req() req: Request,
  ) {
    const userId = req.user.userId;
    return this.commentsService.updateComment(userId, id, updateCommentDto);
  }

  @Delete(':id')
  removeComment(@Param('id') id: string, @Req() req: Request) {
    const userId = req.user.userId;
    return this.commentsService.removeComment(userId, id);
  }
}
