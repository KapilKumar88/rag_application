import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ApiCommonErrorResponses } from '../../../common/swagger/common-api-responses.decorator';
import { apiErrorResponseSchema } from '../../../common/swagger/api-response-schemas';
import { ChatService } from './chat.service';
import { streamChatSchema } from './dto/stream-chat.dto';

import type { Request, Response } from 'express';
import type { StreamChatDto } from './dto/stream-chat.dto';
import type { ChatStreamEvent } from './chat.service';

@ApiTags('Chat')
@Controller({ path: 'chat', version: '1' })
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('stream')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stream a stateless LLM chat response' })
  @ApiProduces('text/event-stream')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['message'],
      properties: {
        message: {
          type: 'string',
          minLength: 1,
          maxLength: 8000,
          example: 'Explain what RAG means in simple terms.',
        },
        model: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          example: 'llama3.1:8b',
        },
      },
    },
  })
  @ApiOkResponse({
    description:
      'Server-sent event stream. Events: token, done, error. Each event data payload is JSON.',
    content: {
      'text/event-stream': {
        schema: {
          type: 'string',
          example:
            'event: token\\ndata: {"content":"Hello"}\\n\\nevent: done\\ndata: {"message":"Complete"}\\n\\n',
        },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({
      message: 'Authentication required',
    }),
  })
  @ApiCommonErrorResponses()
  @Header('Content-Type', 'text/event-stream')
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('Connection', 'keep-alive')
  @HttpCode(HttpStatus.OK)
  async stream(
    @Body(new ZodValidationPipe(streamChatSchema)) payload: StreamChatDto,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const abortController = new AbortController();
    const abortStream = () => abortController.abort();

    request.on('close', abortStream);
    response.flushHeaders();

    try {
      for await (const event of this.chatService.streamChat(
        payload,
        abortController.signal,
      )) {
        if (abortController.signal.aborted) {
          break;
        }

        response.write(this.serializeSseEvent(event));
      }
    } finally {
      request.off('close', abortStream);
      response.end();
    }
  }

  private serializeSseEvent(event: ChatStreamEvent): string {
    return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
  }
}
