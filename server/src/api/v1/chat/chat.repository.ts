import { Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';

import {
  chatConversationDocuments,
  chatConversations,
  chatMessages,
  documentChunks,
  documents,
} from '../../../database/schemas';
import { DatabaseService } from '../../../services/database/database.service';

import type {
  ChatConversation,
  ChatMessage,
  NewChatConversationDocument,
  NewChatMessage,
} from '../../../database/schemas';
import type { Document } from '../../../database/schemas/documents.schema';

export type ChunkContentResult = {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
};

@Injectable()
export class ChatRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findDocumentsByIdsForUser(params: {
    userId: string;
    documentIds: string[];
  }): Promise<Document[]> {
    if (params.documentIds.length === 0) {
      return [];
    }

    return this.databaseService.instance
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.userId, params.userId),
          inArray(documents.id, params.documentIds),
        ),
      );
  }

  async createConversation(params: {
    userId: string;
    title: string | null;
    documentIds: string[];
  }): Promise<ChatConversation> {
    return this.databaseService.instance.transaction(async (transaction) => {
      const [conversation] = await transaction
        .insert(chatConversations)
        .values({
          userId: params.userId,
          title: params.title,
        })
        .returning();

      const documentRows = params.documentIds.map<NewChatConversationDocument>(
        (documentId) => ({
          userId: params.userId,
          conversationId: conversation.id,
          documentId,
        }),
      );

      await transaction.insert(chatConversationDocuments).values(documentRows);

      return conversation;
    });
  }

  async findConversationForUser(params: {
    userId: string;
    conversationId: string;
  }): Promise<ChatConversation | null> {
    const [conversation] = await this.databaseService.instance
      .select()
      .from(chatConversations)
      .where(
        and(
          eq(chatConversations.id, params.conversationId),
          eq(chatConversations.userId, params.userId),
        ),
      )
      .limit(1);

    return conversation ?? null;
  }

  async listConversationsForUser(
    userId: string,
  ): Promise<Array<{ conversation: ChatConversation; documents: Document[] }>> {
    const conversationRows = await this.databaseService.instance
      .select()
      .from(chatConversations)
      .where(eq(chatConversations.userId, userId))
      .orderBy(desc(chatConversations.updatedAt))
      .limit(50);

    if (conversationRows.length === 0) {
      return [];
    }

    const conversationIds = conversationRows.map(
      (conversation) => conversation.id,
    );
    const documentRows = await this.databaseService.instance
      .select({
        conversationId: chatConversationDocuments.conversationId,
        document: documents,
      })
      .from(chatConversationDocuments)
      .innerJoin(
        documents,
        eq(documents.id, chatConversationDocuments.documentId),
      )
      .where(
        and(
          eq(chatConversationDocuments.userId, userId),
          inArray(chatConversationDocuments.conversationId, conversationIds),
        ),
      );

    return conversationRows.map((conversation) => ({
      conversation,
      documents: documentRows
        .filter((row) => row.conversationId === conversation.id)
        .map((row) => row.document),
    }));
  }

  async getConversationDetail(params: {
    userId: string;
    conversationId: string;
  }): Promise<{
    conversation: ChatConversation;
    documents: Document[];
    messages: ChatMessage[];
  } | null> {
    const conversation = await this.findConversationForUser(params);

    if (!conversation) {
      return null;
    }

    const [documentRows, messageRows] = await Promise.all([
      this.getConversationDocuments(params),
      this.databaseService.instance
        .select()
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.userId, params.userId),
            eq(chatMessages.conversationId, params.conversationId),
          ),
        )
        .orderBy(asc(chatMessages.createdAt)),
    ]);

    return {
      conversation,
      documents: documentRows,
      messages: messageRows,
    };
  }

  async getConversationDocuments(params: {
    userId: string;
    conversationId: string;
  }): Promise<Document[]> {
    const rows = await this.databaseService.instance
      .select({ document: documents })
      .from(chatConversationDocuments)
      .innerJoin(
        documents,
        eq(documents.id, chatConversationDocuments.documentId),
      )
      .where(
        and(
          eq(chatConversationDocuments.userId, params.userId),
          eq(chatConversationDocuments.conversationId, params.conversationId),
        ),
      );

    return rows.map((row) => row.document);
  }

  async replaceConversationDocuments(params: {
    userId: string;
    conversationId: string;
    documentIds: string[];
  }): Promise<void> {
    await this.databaseService.instance.transaction(async (transaction) => {
      await transaction
        .delete(chatConversationDocuments)
        .where(
          and(
            eq(chatConversationDocuments.userId, params.userId),
            eq(chatConversationDocuments.conversationId, params.conversationId),
          ),
        );

      const documentRows = params.documentIds.map<NewChatConversationDocument>(
        (documentId) => ({
          userId: params.userId,
          conversationId: params.conversationId,
          documentId,
        }),
      );

      await transaction.insert(chatConversationDocuments).values(documentRows);

      await transaction
        .update(chatConversations)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(chatConversations.id, params.conversationId),
            eq(chatConversations.userId, params.userId),
          ),
        );
    });
  }

  async addMessage(params: NewChatMessage): Promise<ChatMessage> {
    return this.databaseService.instance.transaction(async (transaction) => {
      const [message] = await transaction
        .insert(chatMessages)
        .values(params)
        .returning();

      await transaction
        .update(chatConversations)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(chatConversations.id, params.conversationId),
            eq(chatConversations.userId, params.userId),
          ),
        );

      return message;
    });
  }

  async updateMessageTokenUsage(params: {
    userId: string;
    messageId: string;
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  }): Promise<void> {
    await this.databaseService.instance
      .update(chatMessages)
      .set({
        inputTokens: params.inputTokens,
        outputTokens: params.outputTokens,
        totalTokens: params.totalTokens,
      })
      .where(
        and(
          eq(chatMessages.id, params.messageId),
          eq(chatMessages.userId, params.userId),
        ),
      );
  }

  async findChunksByIdsForUser(params: {
    userId: string;
    chunkIds: string[];
  }): Promise<ChunkContentResult[]> {
    if (params.chunkIds.length === 0) {
      return [];
    }

    return this.databaseService.instance
      .select({
        id: documentChunks.id,
        documentId: documentChunks.documentId,
        chunkIndex: documentChunks.chunkIndex,
        content: documentChunks.content,
      })
      .from(documentChunks)
      .where(
        and(
          eq(documentChunks.userId, params.userId),
          inArray(documentChunks.id, params.chunkIds),
        ),
      );
  }
}
