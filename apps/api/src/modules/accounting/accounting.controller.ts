import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireModule } from '../../common/decorators/module-key.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { LicenseGuard } from '../../common/guards/license.guard';
import { ModuleEnabledGuard } from '../../common/guards/module-enabled.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequestUser } from '../../common/types/request-user';
import { AccountingService } from './accounting.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { CreateCustomerDto, CreateVendorDto } from './dto/create-party.dto';
import { CreatePurchaseInvoiceDto } from './dto/create-purchase-invoice.dto';
import { CreateSalesInvoiceDto } from './dto/create-sales-invoice.dto';
import { CreatePaymentDto, CreateReceiptDto } from './dto/create-settlement.dto';

@RequireModule('accounting')
@UseGuards(AuthGuard('jwt'), LicenseGuard, ModuleEnabledGuard, PermissionsGuard)
@Controller('accounting')
export class AccountingController {
  constructor(private readonly accounting: AccountingService) {}

  @Get('chart-of-accounts')
  @Permissions('accounting.reports.read')
  chartOfAccounts(@Query('tenantId') tenantId: string) {
    return this.accounting.chartOfAccounts(tenantId);
  }

  @Post('chart-of-accounts')
  @Permissions('accounting.accounts.create')
  createAccount(@Body() dto: CreateAccountDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createAccount(dto, user.sub);
  }

  @Patch('chart-of-accounts/:id/activate')
  @Permissions('accounting.accounts.create')
  activateAccount(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.accounting.setAccountStatus(id, true, user.sub);
  }

  @Patch('chart-of-accounts/:id/deactivate')
  @Permissions('accounting.accounts.create')
  deactivateAccount(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.accounting.setAccountStatus(id, false, user.sub);
  }

  @Get('customers')
  @Permissions('accounting.reports.read')
  customers(@Query('tenantId') tenantId: string) {
    return this.accounting.customers(tenantId);
  }

  @Post('customers')
  @Permissions('accounting.parties.create')
  createCustomer(@Body() dto: CreateCustomerDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createCustomer(dto, user.sub);
  }

  @Get('vendors')
  @Permissions('accounting.reports.read')
  vendors(@Query('tenantId') tenantId: string) {
    return this.accounting.vendors(tenantId);
  }

  @Post('vendors')
  @Permissions('accounting.parties.create')
  createVendor(@Body() dto: CreateVendorDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createVendor(dto, user.sub);
  }

  @Post('journals')
  @Permissions('accounting.journals.create')
  createJournal(@Body() dto: CreateJournalEntryDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createJournal(dto, user.sub);
  }

  @Get('journals')
  @Permissions('accounting.reports.read')
  journalRegister(@Query('tenantId') tenantId: string, @Query('fiscalYearId') fiscalYearId?: string) {
    return this.accounting.journalRegister(tenantId, fiscalYearId);
  }

  @Get('cash-book')
  @Permissions('accounting.reports.read')
  cashBook(@Query('tenantId') tenantId: string, @Query('fiscalYearId') fiscalYearId?: string) {
    return this.accounting.cashBook(tenantId, fiscalYearId);
  }

  @Post('sales-invoices')
  @Permissions('accounting.sales.create')
  createSalesInvoice(@Body() dto: CreateSalesInvoiceDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createSalesInvoice(dto, user.sub);
  }

  @Patch('sales-invoices/:id/cancel')
  @Permissions('accounting.sales.create')
  cancelSalesInvoice(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.accounting.cancelSalesInvoice(id, user.sub);
  }

  @Get('sales-invoices')
  @Permissions('accounting.reports.read')
  salesInvoices(@Query('tenantId') tenantId: string) {
    return this.accounting.salesInvoices(tenantId);
  }

  @Post('purchase-invoices')
  @Permissions('accounting.purchases.create')
  createPurchaseInvoice(@Body() dto: CreatePurchaseInvoiceDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createPurchaseInvoice(dto, user.sub);
  }

  @Patch('purchase-invoices/:id/cancel')
  @Permissions('accounting.purchases.create')
  cancelPurchaseInvoice(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.accounting.cancelPurchaseInvoice(id, user.sub);
  }

  @Get('purchase-invoices')
  @Permissions('accounting.reports.read')
  purchaseInvoices(@Query('tenantId') tenantId: string) {
    return this.accounting.purchaseInvoices(tenantId);
  }

  @Get('vat-book/sales')
  @Permissions('accounting.reports.read')
  salesVatBook(@Query('tenantId') tenantId: string) {
    return this.accounting.salesVatBook(tenantId);
  }

  @Get('vat-book/purchases')
  @Permissions('accounting.reports.read')
  purchaseVatBook(@Query('tenantId') tenantId: string) {
    return this.accounting.purchaseVatBook(tenantId);
  }

  @Post('receipts')
  @Permissions('accounting.receipts.create')
  createReceipt(@Body() dto: CreateReceiptDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createReceipt(dto, user.sub);
  }

  @Get('receipts')
  @Permissions('accounting.reports.read')
  receipts(@Query('tenantId') tenantId: string) {
    return this.accounting.receipts(tenantId);
  }

  @Post('payments')
  @Permissions('accounting.payments.create')
  createPayment(@Body() dto: CreatePaymentDto, @CurrentUser() user: RequestUser) {
    return this.accounting.createPayment(dto, user.sub);
  }

  @Get('payments')
  @Permissions('accounting.reports.read')
  payments(@Query('tenantId') tenantId: string) {
    return this.accounting.payments(tenantId);
  }

  @Get('trial-balance')
  @Permissions('accounting.reports.read')
  trialBalance(@Query('tenantId') tenantId: string, @Query('fiscalYearId') fiscalYearId: string) {
    return this.accounting.trialBalance(tenantId, fiscalYearId);
  }

  @Get('financial-statements')
  @Permissions('accounting.reports.read')
  financialStatements(@Query('tenantId') tenantId: string, @Query('fiscalYearId') fiscalYearId: string) {
    return this.accounting.financialStatements(tenantId, fiscalYearId);
  }

  @Get('general-ledger')
  @Permissions('accounting.reports.read')
  generalLedger(
    @Query('tenantId') tenantId: string,
    @Query('fiscalYearId') fiscalYearId: string,
    @Query('accountId') accountId: string,
  ) {
    return this.accounting.generalLedger(tenantId, fiscalYearId, accountId);
  }
}
