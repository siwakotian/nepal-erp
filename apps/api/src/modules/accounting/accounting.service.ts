import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogService } from '../audit/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { CreateCustomerDto, CreateVendorDto } from './dto/create-party.dto';
import { CreatePurchaseInvoiceDto } from './dto/create-purchase-invoice.dto';
import { CreateSalesInvoiceDto } from './dto/create-sales-invoice.dto';
import { CreatePaymentDto, CreateReceiptDto } from './dto/create-settlement.dto';

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  chartOfAccounts(tenantId: string) {
    return this.prisma.chartOfAccount.findMany({
      where: { tenantId },
      orderBy: [{ code: 'asc' }],
    });
  }

  async createAccount(dto: CreateAccountDto, actorId?: string) {
    const account = await this.prisma.chartOfAccount.create({
      data: {
        tenantId: dto.tenantId,
        code: dto.code,
        name: dto.name,
        type: dto.type,
        parentId: dto.parentId,
      },
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'chart_account.created',
      entity: 'ChartOfAccount',
      entityId: account.id,
      metadata: { code: account.code, type: account.type },
    });

    return account;
  }

  customers(tenantId: string) {
    return this.prisma.customer.findMany({
      where: { tenantId },
      orderBy: [{ name: 'asc' }],
    });
  }

  vendors(tenantId: string) {
    return this.prisma.vendor.findMany({
      where: { tenantId },
      orderBy: [{ name: 'asc' }],
    });
  }

  async createCustomer(dto: CreateCustomerDto, actorId?: string) {
    const customer = await this.prisma.customer.create({ data: dto });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'customer.created',
      entity: 'Customer',
      entityId: customer.id,
      metadata: { panVatNo: customer.panVatNo },
    });
    return customer;
  }

  async createVendor(dto: CreateVendorDto, actorId?: string) {
    const vendor = await this.prisma.vendor.create({ data: dto });
    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'vendor.created',
      entity: 'Vendor',
      entityId: vendor.id,
      metadata: { panVatNo: vendor.panVatNo },
    });
    return vendor;
  }

  async createJournal(dto: CreateJournalEntryDto, actorId?: string) {
    const debit = dto.lines.reduce((sum, line) => sum + Number(line.debit), 0);
    const credit = dto.lines.reduce((sum, line) => sum + Number(line.credit), 0);
    if (debit !== credit) throw new BadRequestException('Journal entry must balance');

    const entry = await this.prisma.journalEntry.create({
      data: {
        tenantId: dto.tenantId,
        fiscalYearId: dto.fiscalYearId,
        voucherNo: dto.voucherNo,
        dateAd: new Date(dto.dateAd),
        dateBs: dto.dateBs,
        narration: dto.narration,
        lines: {
          create: dto.lines.map((line) => ({
            tenantId: dto.tenantId,
            debitAccountId: line.debitAccountId,
            creditAccountId: line.creditAccountId,
            debit: new Prisma.Decimal(line.debit),
            credit: new Prisma.Decimal(line.credit),
            memo: line.memo,
          })),
        },
      },
      include: { lines: true },
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'journal.created',
      entity: 'JournalEntry',
      entityId: entry.id,
    });
    return entry;
  }

  async createSalesInvoice(dto: CreateSalesInvoiceDto, actorId?: string) {
    const subtotal = dto.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const vatAmount = dto.items.reduce((sum, item) => sum + (item.quantity * item.rate * item.vatRate) / 100, 0);
    const total = subtotal + vatAmount;

    const invoice = await this.prisma.$transaction(async (tx) => {
      const created = await tx.salesInvoice.create({
        data: {
          tenantId: dto.tenantId,
          customerId: dto.customerId,
          fiscalYearId: dto.fiscalYearId,
          invoiceNo: dto.invoiceNo,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          subtotal,
          vatAmount,
          total,
          items: {
            create: dto.items.map((item) => ({
              tenantId: dto.tenantId,
              itemId: item.itemId,
              quantity: item.quantity,
              rate: item.rate,
              vatRate: item.vatRate,
              amount: item.quantity * item.rate,
            })),
          },
        },
        include: { items: true },
      });

      await tx.journalEntry.create({
        data: {
          tenantId: dto.tenantId,
          fiscalYearId: dto.fiscalYearId,
          voucherNo: `SI-${dto.invoiceNo}`,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          source: 'SALES_INVOICE',
          narration: `Sales invoice ${dto.invoiceNo}`,
          lines: {
            create: [
              {
                tenantId: dto.tenantId,
                debitAccountId: dto.receivableAccountId,
                debit: total,
                credit: 0,
              },
              {
                tenantId: dto.tenantId,
                creditAccountId: dto.salesAccountId,
                debit: 0,
                credit: subtotal,
              },
              {
                tenantId: dto.tenantId,
                creditAccountId: dto.vatPayableAccountId,
                debit: 0,
                credit: vatAmount,
              },
            ],
          },
        },
      });
      return created;
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'sales_invoice.posted',
      entity: 'SalesInvoice',
      entityId: invoice.id,
    });
    return invoice;
  }

  async createPurchaseInvoice(dto: CreatePurchaseInvoiceDto, actorId?: string) {
    const subtotal = dto.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const vatAmount = dto.items.reduce((sum, item) => sum + (item.quantity * item.rate * item.vatRate) / 100, 0);
    const total = subtotal + vatAmount;

    const invoice = await this.prisma.$transaction(async (tx) => {
      const created = await tx.purchaseInvoice.create({
        data: {
          tenantId: dto.tenantId,
          vendorId: dto.vendorId,
          fiscalYearId: dto.fiscalYearId,
          invoiceNo: dto.invoiceNo,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          subtotal,
          vatAmount,
          total,
          items: {
            create: dto.items.map((item) => ({
              tenantId: dto.tenantId,
              itemId: item.itemId,
              quantity: item.quantity,
              rate: item.rate,
              vatRate: item.vatRate,
              amount: item.quantity * item.rate,
            })),
          },
        },
        include: { items: true },
      });

      await tx.journalEntry.create({
        data: {
          tenantId: dto.tenantId,
          fiscalYearId: dto.fiscalYearId,
          voucherNo: `PI-${dto.invoiceNo}`,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          source: 'PURCHASE_INVOICE',
          narration: `Purchase invoice ${dto.invoiceNo}`,
          lines: {
            create: [
              {
                tenantId: dto.tenantId,
                debitAccountId: dto.purchaseAccountId,
                debit: subtotal,
                credit: 0,
              },
              {
                tenantId: dto.tenantId,
                debitAccountId: dto.vatReceivableAccountId,
                debit: vatAmount,
                credit: 0,
              },
              {
                tenantId: dto.tenantId,
                creditAccountId: dto.payableAccountId,
                debit: 0,
                credit: total,
              },
            ],
          },
        },
      });
      return created;
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'purchase_invoice.posted',
      entity: 'PurchaseInvoice',
      entityId: invoice.id,
    });
    return invoice;
  }

  async cancelSalesInvoice(id: string, actorId?: string) {
    const invoice = await this.prisma.salesInvoice.findUnique({ where: { id } });
    if (!invoice) throw new BadRequestException('Sales invoice not found');
    if (invoice.status === 'CANCELLED') return invoice;

    const reversal = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.salesInvoice.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });
      const originalJournal = await tx.journalEntry.findUnique({
        where: { tenantId_voucherNo: { tenantId: invoice.tenantId, voucherNo: `SI-${invoice.invoiceNo}` } },
        include: { lines: true },
      });
      if (originalJournal) {
        await tx.journalEntry.create({
          data: {
            tenantId: invoice.tenantId,
            fiscalYearId: invoice.fiscalYearId,
            voucherNo: `CN-SI-${invoice.invoiceNo}`,
            dateAd: new Date(),
            source: 'SALES_INVOICE',
            narration: `Cancel sales invoice ${invoice.invoiceNo}`,
            lines: {
              create: originalJournal.lines.map((line) => ({
                tenantId: invoice.tenantId,
                debitAccountId: line.creditAccountId,
                creditAccountId: line.debitAccountId,
                debit: line.credit,
                credit: line.debit,
                memo: `Reversal ${originalJournal.voucherNo}`,
              })),
            },
          },
        });
      }
      return updated;
    });

    await this.audit.record({
      tenantId: invoice.tenantId,
      userId: actorId,
      action: 'sales_invoice.cancelled',
      entity: 'SalesInvoice',
      entityId: invoice.id,
      metadata: { invoiceNo: invoice.invoiceNo },
    });
    return reversal;
  }

  async cancelPurchaseInvoice(id: string, actorId?: string) {
    const invoice = await this.prisma.purchaseInvoice.findUnique({ where: { id } });
    if (!invoice) throw new BadRequestException('Purchase invoice not found');
    if (invoice.status === 'CANCELLED') return invoice;

    const reversal = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseInvoice.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });
      const originalJournal = await tx.journalEntry.findUnique({
        where: { tenantId_voucherNo: { tenantId: invoice.tenantId, voucherNo: `PI-${invoice.invoiceNo}` } },
        include: { lines: true },
      });
      if (originalJournal) {
        await tx.journalEntry.create({
          data: {
            tenantId: invoice.tenantId,
            fiscalYearId: invoice.fiscalYearId,
            voucherNo: `CN-PI-${invoice.invoiceNo}`,
            dateAd: new Date(),
            source: 'PURCHASE_INVOICE',
            narration: `Cancel purchase invoice ${invoice.invoiceNo}`,
            lines: {
              create: originalJournal.lines.map((line) => ({
                tenantId: invoice.tenantId,
                debitAccountId: line.creditAccountId,
                creditAccountId: line.debitAccountId,
                debit: line.credit,
                credit: line.debit,
                memo: `Reversal ${originalJournal.voucherNo}`,
              })),
            },
          },
        });
      }
      return updated;
    });

    await this.audit.record({
      tenantId: invoice.tenantId,
      userId: actorId,
      action: 'purchase_invoice.cancelled',
      entity: 'PurchaseInvoice',
      entityId: invoice.id,
      metadata: { invoiceNo: invoice.invoiceNo },
    });
    return reversal;
  }

  async createReceipt(dto: CreateReceiptDto, actorId?: string) {
    const receipt = await this.prisma.$transaction(async (tx) => {
      const created = await tx.receipt.create({
        data: {
          tenantId: dto.tenantId,
          voucherNo: dto.voucherNo,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          amount: dto.amount,
          narration: dto.narration,
        },
      });
      await tx.journalEntry.create({
        data: {
          tenantId: dto.tenantId,
          fiscalYearId: dto.fiscalYearId,
          voucherNo: `RV-${dto.voucherNo}`,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          source: 'RECEIPT',
          narration: dto.narration || `Receipt ${dto.voucherNo}`,
          lines: {
            create: [
              {
                tenantId: dto.tenantId,
                debitAccountId: dto.cashAccountId,
                debit: dto.amount,
                credit: 0,
              },
              {
                tenantId: dto.tenantId,
                creditAccountId: dto.receivableAccountId,
                debit: 0,
                credit: dto.amount,
              },
            ],
          },
        },
      });
      return created;
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'receipt.posted',
      entity: 'Receipt',
      entityId: receipt.id,
    });
    return receipt;
  }

  async createPayment(dto: CreatePaymentDto, actorId?: string) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          tenantId: dto.tenantId,
          voucherNo: dto.voucherNo,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          amount: dto.amount,
          narration: dto.narration,
        },
      });
      await tx.journalEntry.create({
        data: {
          tenantId: dto.tenantId,
          fiscalYearId: dto.fiscalYearId,
          voucherNo: `PV-${dto.voucherNo}`,
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          source: 'PAYMENT',
          narration: dto.narration || `Payment ${dto.voucherNo}`,
          lines: {
            create: [
              {
                tenantId: dto.tenantId,
                debitAccountId: dto.payableAccountId,
                debit: dto.amount,
                credit: 0,
              },
              {
                tenantId: dto.tenantId,
                creditAccountId: dto.cashAccountId,
                debit: 0,
                credit: dto.amount,
              },
            ],
          },
        },
      });
      return created;
    });

    await this.audit.record({
      tenantId: dto.tenantId,
      userId: actorId,
      action: 'payment.posted',
      entity: 'Payment',
      entityId: payment.id,
    });
    return payment;
  }

  receipts(tenantId: string) {
    return this.prisma.receipt.findMany({
      where: { tenantId },
      orderBy: [{ dateAd: 'desc' }, { voucherNo: 'desc' }],
      take: 50,
    });
  }

  payments(tenantId: string) {
    return this.prisma.payment.findMany({
      where: { tenantId },
      orderBy: [{ dateAd: 'desc' }, { voucherNo: 'desc' }],
      take: 50,
    });
  }

  salesInvoices(tenantId: string) {
    return this.prisma.salesInvoice.findMany({
      where: { tenantId },
      include: {
        customer: true,
        items: { include: { item: true } },
      },
      orderBy: [{ dateAd: 'desc' }, { invoiceNo: 'desc' }],
      take: 50,
    });
  }

  purchaseInvoices(tenantId: string) {
    return this.prisma.purchaseInvoice.findMany({
      where: { tenantId },
      include: {
        vendor: true,
        items: { include: { item: true } },
      },
      orderBy: [{ dateAd: 'desc' }, { invoiceNo: 'desc' }],
      take: 50,
    });
  }

  async salesVatBook(tenantId: string) {
    const invoices = await this.prisma.salesInvoice.findMany({
      where: { tenantId },
      include: { customer: true },
      orderBy: [{ dateAd: 'desc' }, { invoiceNo: 'desc' }],
      take: 100,
    });
    return invoices.map((invoice) => ({
      invoiceId: invoice.id,
      invoiceNo: invoice.invoiceNo,
      dateAd: invoice.dateAd,
      dateBs: invoice.dateBs,
      partyName: invoice.customer.name,
      panVatNo: invoice.customer.panVatNo,
      taxableAmount: Number(invoice.subtotal),
      vatAmount: Number(invoice.vatAmount),
      total: Number(invoice.total),
      status: invoice.status,
    }));
  }

  async purchaseVatBook(tenantId: string) {
    const invoices = await this.prisma.purchaseInvoice.findMany({
      where: { tenantId },
      include: { vendor: true },
      orderBy: [{ dateAd: 'desc' }, { invoiceNo: 'desc' }],
      take: 100,
    });
    return invoices.map((invoice) => ({
      invoiceId: invoice.id,
      invoiceNo: invoice.invoiceNo,
      dateAd: invoice.dateAd,
      dateBs: invoice.dateBs,
      partyName: invoice.vendor.name,
      panVatNo: invoice.vendor.panVatNo,
      taxableAmount: Number(invoice.subtotal),
      vatAmount: Number(invoice.vatAmount),
      total: Number(invoice.total),
      status: invoice.status,
    }));
  }

  async trialBalance(tenantId: string, fiscalYearId: string) {
    const accounts = await this.prisma.chartOfAccount.findMany({
      where: { tenantId },
      orderBy: [{ code: 'asc' }],
    });
    const lines = await this.prisma.journalEntryLine.findMany({
      where: { tenantId, journalEntry: { fiscalYearId } },
      select: {
        debitAccountId: true,
        creditAccountId: true,
        debit: true,
        credit: true,
      },
    });

    const totals = new Map<string, { debit: number; credit: number }>();
    for (const line of lines) {
      if (line.debitAccountId) {
        const total = totals.get(line.debitAccountId) ?? { debit: 0, credit: 0 };
        total.debit += Number(line.debit);
        totals.set(line.debitAccountId, total);
      }
      if (line.creditAccountId) {
        const total = totals.get(line.creditAccountId) ?? { debit: 0, credit: 0 };
        total.credit += Number(line.credit);
        totals.set(line.creditAccountId, total);
      }
    }

    return accounts
      .map((account) => {
        const total = totals.get(account.id) ?? { debit: 0, credit: 0 };
        return {
          accountId: account.id,
          code: account.code,
          name: account.name,
          type: account.type,
          debit: total.debit,
          credit: total.credit,
          balance: total.debit - total.credit,
        };
      })
      .filter((row) => row.debit !== 0 || row.credit !== 0);
  }
}
