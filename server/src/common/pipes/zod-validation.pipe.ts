import {
  Injectable,
  PipeTransform,
  UnprocessableEntityException,
} from '@nestjs/common';
import { z } from 'zod';

@Injectable()
export class ZodValidationPipe<TInput, TOutput> implements PipeTransform<
  TInput,
  TOutput
> {
  constructor(private readonly schema: z.ZodType<TOutput, TInput>) {}

  transform(value: TInput): TOutput {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Validation failed',
        data: z.treeifyError(result.error),
      });
    }

    return result.data;
  }
}
