import { streamChatSchema } from './stream-chat.dto';

describe('streamChatSchema', () => {
  it('accepts a valid chat message with an optional model', () => {
    const result = streamChatSchema.parse({
      message: ' Explain RAG ',
      model: 'llama3.1:8b',
    });

    expect(result).toEqual({
      message: 'Explain RAG',
      model: 'llama3.1:8b',
    });
  });

  it('rejects an empty message', () => {
    const result = streamChatSchema.safeParse({
      message: '   ',
    });

    expect(result.success).toBe(false);
  });
});
