import { CategoryType } from '@monvella/database';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

export class ListCategoriesQueryDto {
  @ApiPropertyOptional({
    enum: CategoryType,
    description: 'Filter categories by transaction type (INCOME or EXPENSE).',
  })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;
}

export class CategorySummaryQueryDto {
  @ApiProperty({
    enum: CategoryType,
    example: CategoryType.EXPENSE,
    description:
      'Transaction type to summarize (INCOME or EXPENSE). Transfers are always excluded.',
  })
  @IsEnum(CategoryType)
  type!: CategoryType;
}
