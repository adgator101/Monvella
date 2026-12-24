import type { TransactionResponse } from '@monvella/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { TransactionResponseDto } from './dto/transaction-response.dto.js';
import { UpdateTransactionDto } from './dto/update-transaction.dto.js';
import { TransactionsService } from './transactions.service.js';

@ApiTags('transactions')
@ApiBearerAuth()
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @ApiOperation({
    summary:
      'Record an income, expense, or atomic transfer transaction (income/expense default to Uncategorised)',
  })
  @ApiCreatedResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid transaction payload or rules' })
  @ApiNotFoundResponse({
    description: 'Account, destination account, or category not found',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  createTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    return this.transactionsService.createTransaction(user.userId, dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'Retrieve transaction history for the authenticated user (newest first)',
  })
  @ApiOkResponse({ type: [TransactionResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  listTransactions(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TransactionResponse[]> {
    return this.transactionsService.listTransactions(user.userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Retrieve detailed information for a single transaction',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed transaction UUID' })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  getTransactionById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TransactionResponse> {
    return this.transactionsService.getTransactionById(user.userId, id);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Update an active transaction (voided transactions cannot be modified)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid transaction payload or rules' })
  @ApiNotFoundResponse({
    description: 'Transaction, account, destination account, or category not found',
  })
  @ApiConflictResponse({
    description: 'Voided transactions cannot be modified',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  updateTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTransactionDto,
  ): Promise<TransactionResponse> {
    return this.transactionsService.updateTransaction(user.userId, id, dto);
  }

  @Post(':id/void')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Void an active transaction (retains record in statements, excludes from balances and summaries; idempotent)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed transaction UUID' })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  voidTransaction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TransactionResponse> {
    return this.transactionsService.voidTransaction(user.userId, id);
  }
}
