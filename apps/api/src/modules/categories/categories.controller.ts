import type {
  CategoryResponse,
  CategorySummaryResponse,
} from '@monvella/contracts';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import { CategoriesService } from './categories.service.js';
import {
  CategorySummaryQueryDto,
  ListCategoriesQueryDto,
} from './dto/category-query.dto.js';
import {
  CategoryResponseDto,
  CategorySummaryResponseDto,
} from './dto/category-response.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';

@ApiTags('categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a custom category or subcategory (maximum depth of 2)',
  })
  @ApiCreatedResponse({ type: CategoryResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid category payload, type mismatch, or depth exceeded',
  })
  @ApiNotFoundResponse({ description: 'Parent category not found' })
  @ApiConflictResponse({ description: 'Duplicate category name in scope' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  createCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    return this.categoriesService.createCategory(user.userId, dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'List predefined and user-owned categories organized hierarchically',
  })
  @ApiOkResponse({ type: [CategoryResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  listCategories(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCategoriesQueryDto,
  ): Promise<CategoryResponse[]> {
    return this.categoriesService.listCategories(user.userId, query.type);
  }

  @Get('summary')
  @ApiOperation({
    summary:
      'Aggregate income or expense totals by parent category (including subcategories, excluding transfers)',
  })
  @ApiOkResponse({ type: CategorySummaryResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid or missing category type' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  getCategorySummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CategorySummaryQueryDto,
  ): Promise<CategorySummaryResponse> {
    return this.categoriesService.getCategorySummary(user.userId, query.type);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Retrieve a predefined or user-owned category by ID',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CategoryResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed category UUID' })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  getCategoryById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CategoryResponse> {
    return this.categoriesService.getCategoryById(user.userId, id);
  }
}
