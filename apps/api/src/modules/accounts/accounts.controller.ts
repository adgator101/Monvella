import type {
  AccountResponse,
  AccountsListResponse,
} from '@monvella/contracts';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
import { AccountsService } from './accounts.service.js';
import {
  AccountResponseDto,
  AccountsListResponseDto,
} from './dto/account-response.dto.js';
import { CreateAccountDto } from './dto/create-account.dto.js';

@ApiTags('accounts')
@ApiBearerAuth()
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a financial account with an opening balance',
  })
  @ApiCreatedResponse({ type: AccountResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid account payload' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  createAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAccountDto,
  ): Promise<AccountResponse> {
    return this.accountsService.createAccount(user.userId, dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'List all accounts for the authenticated user with calculated balances',
  })
  @ApiOkResponse({ type: AccountsListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  listAccounts(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountsListResponse> {
    return this.accountsService.listAccounts(user.userId);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Retrieve a single financial account with its calculated current balance',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AccountResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed account UUID' })
  @ApiNotFoundResponse({ description: 'Account not found' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  getAccountById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<AccountResponse> {
    return this.accountsService.getAccountById(user.userId, id);
  }
}
