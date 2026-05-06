import { conversationIdSchema } from './conversation-id.dto';
import { createConversationSchema } from './create-conversation.dto';
import { updateConversationDocumentsSchema } from './update-conversation-documents.dto';

const documentId = '11111111-1111-4111-8111-111111111111';

describe('conversation dto schemas', () => {
  it('accepts one or more document ids', () => {
    expect(
      createConversationSchema.parse({
        documentIds: [documentId],
      }),
    ).toEqual({
      documentIds: [documentId],
    });
  });

  it('rejects an empty document list', () => {
    expect(() =>
      createConversationSchema.parse({
        documentIds: [],
      }),
    ).toThrow();
  });

  it('rejects invalid document ids', () => {
    expect(() =>
      updateConversationDocumentsSchema.parse({
        documentIds: ['not-a-uuid'],
      }),
    ).toThrow();
  });

  it('accepts a valid conversation id param', () => {
    expect(
      conversationIdSchema.parse({
        id: documentId,
      }),
    ).toEqual({
      id: documentId,
    });
  });
});
