import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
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
    const existingAccount = await this.prisma.chartOfAccount.findFirst({
      where: { tenantId: dto.tenantId, code: { equals: dto.code, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingAccount) throw new BadRequestException(`Account code ${dto.code} already exists`);

    if (dto.parentId) {
      const parent = await this.prisma.chartOfAccount.findFirst({
        where: { id: dto.parentId, tenantId: dto.tenantId },
        select: { id: true },
      });
      if (!parent) throw new BadRequestException('Parent account does not belong to this tenant');
    }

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

  async setAccountStatus(id: string, active: boolean, actorId?: string, actorTenantId?: string) {
    const existing = await this.prisma.chartOfAccount.findUnique({ where: { id } });
    if (!existing) throw new BadRequestException('Account not found');
    if (actorTenantId && existing.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (!active) {
      const [debits, credits] = await Promise.all([
        this.prisma.journalEntryLine.aggregate({
          where: { tenantId: existing.tenantId, debitAccountId: id },
          _sum: { debit: true },
        }),
        this.prisma.journalEntryLine.aggregate({
          where: { tenantId: existing.tenantId, creditAccountId: id },
          _sum: { credit: true },
        }),
      ]);
      const balance = Number(debits._sum.debit ?? 0) - Number(credits._sum.credit ?? 0);
      if (Math.abs(balance) > 0.005) {
        throw new BadRequestException(`Cannot deactivate account with balance ${balance}`);
      }
    }

    const account = await this.prisma.chartOfAccount.update({ where: { id }, data: { active } });
    await this.audit.record({
      tenantId: account.tenantId,
      userId: actorId,
      action: active ? 'chart_account.activated' : 'chart_account.deactivated',
      entity: 'ChartOfAccount',
      entityId: account.id,
      metadata: { code: account.code, type: account.type },
    });
    return account;
  }

  private async ensureActiveAccounts(tenantId: string, accountIds: Array<string | undefined>) {
    const ids = Array.from(new Set(accountIds.filter((id): id is string => Boolean(id))));
    if (ids.length === 0) return;

    const accounts = await this.prisma.chartOfAccount.findMany({
      where: { tenantId, id: { in: ids } },
      select: { id: true, code: true, name: true, active: true },
    });
    const accountsById = new Map(accounts.map((account) => [account.id, account]));

    for (const id of ids) {
      const account = accountsById.get(id);
      if (!account) throw new BadRequestException(`Account ${id} does not belong to this tenant`);
      if (!account.active) throw new BadRequestException(`Account ${account.code} - ${account.name} is inactive`);
    }
  }

  private async ensureAccountsBelongToTenant(tenantId: string, accountIds: Array<string | undefined>) {
    const ids = Array.from(new Set(accountIds.filter((id): id is string => Boolean(id))));
    if (ids.length === 0) return;

    const accounts = await this.prisma.chartOfAccount.findMany({
      where: { tenantId, id: { in: ids } },
      select: { id: true },
    });
    const accountIdsForTenant = new Set(accounts.map((account) => account.id));
    for (const id of ids) {
      if (!accountIdsForTenant.has(id)) throw new BadRequestException(`Account ${id} does not belong to this tenant`);
    }
  }

  private async ensureJournalVoucherAvailable(tenantId: string, voucherNo: string) {
    const existing = await this.prisma.journalEntry.findUnique({
      where: { tenantId_voucherNo: { tenantId, voucherNo } },
      select: { id: true },
    });
    if (existing) throw new BadRequestException(`Journal voucher ${voucherNo} already exists`);
  }

  private async ensureSalesInvoiceNoAvailable(tenantId: string, invoiceNo: string) {
    const existing = await this.prisma.salesInvoice.findUnique({
      where: { tenantId_invoiceNo: { tenantId, invoiceNo } },
      select: { id: true },
    });
    if (existing) throw new BadRequestException(`Sales invoice ${invoiceNo} already exists`);
  }

  private async ensurePurchaseInvoiceNoAvailable(tenantId: string, invoiceNo: string) {
    const existing = await this.prisma.purchaseInvoice.findUnique({
      where: { tenantId_invoiceNo: { tenantId, invoiceNo } },
      select: { id: true },
    });
    if (existing) throw new BadRequestException(`Purchase invoice ${invoiceNo} already exists`);
  }

  private async ensureSettlementVoucherAvailable(tenantId: string, voucherNo: string, kind: 'receipt' | 'payment') {
    const existing =
      kind === 'receipt'
        ? await this.prisma.receipt.findFirst({ where: { tenantId, voucherNo }, select: { id: true } })
        : await this.prisma.payment.findFirst({ where: { tenantId, voucherNo }, select: { id: true } });
    if (existing) throw new BadRequestException(`${kind === 'receipt' ? 'Receipt' : 'Payment'} voucher ${voucherNo} already exists`);
  }

  private async ensureFiscalYearBelongsToTenant(tenantId: string, fiscalYearId: string) {
    const fiscalYear = await this.prisma.fiscalYear.findFirst({
      where: { id: fiscalYearId, tenantId },
      select: { id: true },
    });
    if (!fiscalYear) throw new BadRequestException('Fiscal year does not belong to this tenant');
  }

  private async ensureFiscalYearPostingAllowed(tenantId: string, fiscalYearId: string, dateAd: string | Date) {
    const fiscalYear = await this.prisma.fiscalYear.findFirst({
      where: { id: fiscalYearId, tenantId },
      select: { label: true, closed: true, startAd: true, endAd: true },
    });
    if (!fiscalYear) throw new BadRequestException('Fiscal year does not belong to this tenant');
    if (fiscalYear.closed) throw new BadRequestException(`Fiscal year ${fiscalYear.label} is closed`);

    const postingDate = new Date(dateAd);
    if (Number.isNaN(postingDate.getTime())) throw new BadRequestException('Posting date is invalid');
    if (postingDate < fiscalYear.startAd || postingDate > fiscalYear.endAd) {
      throw new BadRequestException(`Posting date must be within fiscal year ${fiscalYear.label}`);
    }
  }

  private async ensureActiveInventoryForInvoice(tenantId: string, itemIds: string[], warehouseId: string) {
    const [items, warehouse] = await Promise.all([
      this.prisma.item.findMany({
        where: { tenantId, id: { in: Array.from(new Set(itemIds)) } },
        select: { id: true, sku: true, name: true, active: true },
      }),
      this.prisma.warehouse.findFirst({
        where: { id: warehouseId, tenantId },
        select: { code: true, name: true, active: true },
      }),
    ]);

    if (!warehouse) throw new BadRequestException('Warehouse does not belong to this tenant');
    if (!warehouse.active) throw new BadRequestException(`Warehouse ${warehouse.code} - ${warehouse.name} is inactive`);

    const itemsById = new Map(items.map((item) => [item.id, item]));
    for (const itemId of itemIds) {
      const item = itemsById.get(itemId);
      if (!item) throw new BadRequestException(`Item ${itemId} does not belong to this tenant`);
      if (!item.active) throw new BadRequestException(`Item ${item.sku} - ${item.name} is inactive`);
    }
  }

  private async ensurePartyBelongsToTenant(tenantId: string, partyId: string, kind: 'customer' | 'vendor') {
    const party =
      kind === 'customer'
        ? await this.prisma.customer.findFirst({ where: { id: partyId, tenantId }, select: { id: true } })
        : await this.prisma.vendor.findFirst({ where: { id: partyId, tenantId }, select: { id: true } });
    if (!party) throw new BadRequestException(`${kind === 'customer' ? 'Customer' : 'Vendor'} does not belong to this tenant`);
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
    await this.ensureFiscalYearPostingAllowed(dto.tenantId, dto.fiscalYearId, dto.dateAd);
    await this.ensureJournalVoucherAvailable(dto.tenantId, dto.voucherNo);
    if (dto.lines.length < 2) throw new BadRequestException('Journal entry needs at least two lines');
    const debit = dto.lines.reduce((sum, line) => sum + Number(line.debit), 0);
    const credit = dto.lines.reduce((sum, line) => sum + Number(line.credit), 0);
    for (const line of dto.lines) {
      const lineDebit = Number(line.debit);
      const lineCredit = Number(line.credit);
      if (lineDebit < 0 || lineCredit < 0) throw new BadRequestException('Journal line amounts cannot be negative');
      if (lineDebit === 0 && lineCredit === 0) throw new BadRequestException('Journal line amount is required');
      if (lineDebit > 0 && lineCredit > 0) throw new BadRequestException('Journal line cannot have both debit and credit');
      if (lineDebit > 0 && !line.debitAccountId) throw new BadRequestException('Debit account is required');
      if (lineCredit > 0 && !line.creditAccountId) throw new BadRequestException('Credit account is required');
    }
    if (Math.abs(debit - credit) > 0.005) throw new BadRequestException('Journal entry must balance');
    await this.ensureActiveAccounts(dto.tenantId, dto.lines.flatMap((line) => [line.debitAccountId, line.creditAccountId]));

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
    await this.ensureFiscalYearPostingAllowed(dto.tenantId, dto.fiscalYearId, dto.dateAd);
    await Promise.all([
      this.ensureSalesInvoiceNoAvailable(dto.tenantId, dto.invoiceNo),
      this.ensureJournalVoucherAvailable(dto.tenantId, `SI-${dto.invoiceNo}`),
    ]);
    const subtotal = dto.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const vatAmount = dto.items.reduce((sum, item) => sum + (item.quantity * item.rate * item.vatRate) / 100, 0);
    const total = subtotal + vatAmount;
    await this.ensureActiveAccounts(dto.tenantId, [dto.receivableAccountId, dto.salesAccountId, dto.vatPayableAccountId]);
    await this.ensureActiveInventoryForInvoice(dto.tenantId, dto.items.map((item) => item.itemId), dto.warehouseId);
    await this.ensurePartyBelongsToTenant(dto.tenantId, dto.customerId, 'customer');

    const invoice = await this.prisma.$transaction(async (tx) => {
      const requestedByItem = new Map<string, number>();
      for (const item of dto.items) {
        requestedByItem.set(item.itemId, (requestedByItem.get(item.itemId) ?? 0) + item.quantity);
      }
      const stockMovements = await tx.stockMovement.findMany({
        where: {
          tenantId: dto.tenantId,
          warehouseId: dto.warehouseId,
          itemId: { in: Array.from(requestedByItem.keys()) },
        },
        select: { itemId: true, quantity: true, item: { select: { sku: true, name: true } } },
      });
      const availableByItem = new Map<string, { quantity: number; label: string }>();
      for (const movement of stockMovements) {
        const current = availableByItem.get(movement.itemId) ?? {
          quantity: 0,
          label: `${movement.item.sku} - ${movement.item.name}`,
        };
        current.quantity += Number(movement.quantity);
        availableByItem.set(movement.itemId, current);
      }
      for (const [itemId, requested] of requestedByItem) {
        const available = availableByItem.get(itemId);
        if (!available || available.quantity < requested) {
          throw new BadRequestException(
            `Insufficient stock for ${available?.label ?? itemId}. Available ${available?.quantity ?? 0}, requested ${requested}`,
          );
        }
      }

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
      await tx.stockMovement.createMany({
        data: dto.items.map((item) => ({
          tenantId: dto.tenantId,
          itemId: item.itemId,
          warehouseId: dto.warehouseId,
          type: StockMovementType.SALE,
          quantity: new Prisma.Decimal(-item.quantity),
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          reference: `SI-${dto.invoiceNo}`,
        })),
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
    await this.ensureFiscalYearPostingAllowed(dto.tenantId, dto.fiscalYearId, dto.dateAd);
    await Promise.all([
      this.ensurePurchaseInvoiceNoAvailable(dto.tenantId, dto.invoiceNo),
      this.ensureJournalVoucherAvailable(dto.tenantId, `PI-${dto.invoiceNo}`),
    ]);
    const subtotal = dto.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
    const vatAmount = dto.items.reduce((sum, item) => sum + (item.quantity * item.rate * item.vatRate) / 100, 0);
    const total = subtotal + vatAmount;
    await this.ensureActiveAccounts(dto.tenantId, [dto.payableAccountId, dto.purchaseAccountId, dto.vatReceivableAccountId]);
    await this.ensureActiveInventoryForInvoice(dto.tenantId, dto.items.map((item) => item.itemId), dto.warehouseId);
    await this.ensurePartyBelongsToTenant(dto.tenantId, dto.vendorId, 'vendor');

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
      await tx.stockMovement.createMany({
        data: dto.items.map((item) => ({
          tenantId: dto.tenantId,
          itemId: item.itemId,
          warehouseId: dto.warehouseId,
          type: StockMovementType.PURCHASE,
          quantity: new Prisma.Decimal(item.quantity),
          dateAd: new Date(dto.dateAd),
          dateBs: dto.dateBs,
          reference: `PI-${dto.invoiceNo}`,
        })),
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

  async cancelSalesInvoice(id: string, actorId?: string, actorTenantId?: string) {
    const invoice = await this.prisma.salesInvoice.findUnique({ where: { id } });
    if (!invoice) throw new BadRequestException('Sales invoice not found');
    if (actorTenantId && invoice.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (invoice.status === 'CANCELLED') return invoice;
    await this.ensureFiscalYearPostingAllowed(invoice.tenantId, invoice.fiscalYearId, invoice.dateAd);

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
            dateAd: invoice.dateAd,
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
      const originalStockMovements = await tx.stockMovement.findMany({
        where: { tenantId: invoice.tenantId, reference: `SI-${invoice.invoiceNo}` },
      });
      if (originalStockMovements.length > 0) {
        await tx.stockMovement.createMany({
          data: originalStockMovements.map((movement) => ({
            tenantId: movement.tenantId,
            itemId: movement.itemId,
            warehouseId: movement.warehouseId,
            type: StockMovementType.ADJUSTMENT,
            quantity: new Prisma.Decimal(movement.quantity).negated(),
            dateAd: invoice.dateAd,
            dateBs: movement.dateBs,
            reference: `CN-SI-${invoice.invoiceNo}`,
          })),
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

  async cancelPurchaseInvoice(id: string, actorId?: string, actorTenantId?: string) {
    const invoice = await this.prisma.purchaseInvoice.findUnique({ where: { id } });
    if (!invoice) throw new BadRequestException('Purchase invoice not found');
    if (actorTenantId && invoice.tenantId !== actorTenantId) throw new ForbiddenException('Cannot access another tenant');
    if (invoice.status === 'CANCELLED') return invoice;
    await this.ensureFiscalYearPostingAllowed(invoice.tenantId, invoice.fiscalYearId, invoice.dateAd);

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
            dateAd: invoice.dateAd,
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
      const originalStockMovements = await tx.stockMovement.findMany({
        where: { tenantId: invoice.tenantId, reference: `PI-${invoice.invoiceNo}` },
      });
      if (originalStockMovements.length > 0) {
        await tx.stockMovement.createMany({
          data: originalStockMovements.map((movement) => ({
            tenantId: movement.tenantId,
            itemId: movement.itemId,
            warehouseId: movement.warehouseId,
            type: StockMovementType.ADJUSTMENT,
            quantity: new Prisma.Decimal(movement.quantity).negated(),
            dateAd: invoice.dateAd,
            dateBs: movement.dateBs,
            reference: `CN-PI-${invoice.invoiceNo}`,
          })),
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
    await this.ensureFiscalYearPostingAllowed(dto.tenantId, dto.fiscalYearId, dto.dateAd);
    await Promise.all([
      this.ensureSettlementVoucherAvailable(dto.tenantId, dto.voucherNo, 'receipt'),
      this.ensureJournalVoucherAvailable(dto.tenantId, `RV-${dto.voucherNo}`),
    ]);
    await this.ensureActiveAccounts(dto.tenantId, [dto.cashAccountId, dto.receivableAccountId]);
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
    await this.ensureFiscalYearPostingAllowed(dto.tenantId, dto.fiscalYearId, dto.dateAd);
    await Promise.all([
      this.ensureSettlementVoucherAvailable(dto.tenantId, dto.voucherNo, 'payment'),
      this.ensureJournalVoucherAvailable(dto.tenantId, `PV-${dto.voucherNo}`),
    ]);
    await this.ensureActiveAccounts(dto.tenantId, [dto.cashAccountId, dto.payableAccountId]);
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

  async journalRegister(tenantId: string, fiscalYearId?: string) {
    const entries = await this.prisma.journalEntry.findMany({
      where: {
        tenantId,
        ...(fiscalYearId ? { fiscalYearId } : {}),
      },
      include: {
        lines: {
          include: {
            debitAccount: true,
            creditAccount: true,
          },
        },
      },
      orderBy: [{ dateAd: 'desc' }, { voucherNo: 'desc' }],
      take: 100,
    });

    return entries.map((entry) => ({
      id: entry.id,
      voucherNo: entry.voucherNo,
      dateAd: entry.dateAd,
      dateBs: entry.dateBs,
      source: entry.source,
      narration: entry.narration,
      posted: entry.posted,
      debit: entry.lines.reduce((sum, line) => sum + Number(line.debit), 0),
      credit: entry.lines.reduce((sum, line) => sum + Number(line.credit), 0),
      lines: entry.lines.map((line) => ({
        id: line.id,
        debit: Number(line.debit),
        credit: Number(line.credit),
        memo: line.memo,
        account: line.debitAccount
          ? { id: line.debitAccount.id, code: line.debitAccount.code, name: line.debitAccount.name }
          : line.creditAccount
            ? { id: line.creditAccount.id, code: line.creditAccount.code, name: line.creditAccount.name }
            : null,
      })),
    }));
  }

  async cashBook(tenantId: string, fiscalYearId?: string) {
    const cashAccounts = await this.prisma.chartOfAccount.findMany({
      where: {
        tenantId,
        type: 'ASSET',
        active: true,
        OR: [{ name: { contains: 'cash', mode: 'insensitive' } }, { name: { contains: 'bank', mode: 'insensitive' } }],
      },
      orderBy: [{ code: 'asc' }],
    });
    const cashAccountIds = cashAccounts.map((account) => account.id);
    if (cashAccountIds.length === 0) return [];

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        tenantId,
        OR: [{ debitAccountId: { in: cashAccountIds } }, { creditAccountId: { in: cashAccountIds } }],
        ...(fiscalYearId ? { journalEntry: { fiscalYearId } } : {}),
      },
      include: {
        journalEntry: true,
        debitAccount: true,
        creditAccount: true,
      },
      orderBy: [{ journalEntry: { dateAd: 'asc' } }, { id: 'asc' }],
    });

    let balance = 0;
    return lines.map((line) => {
      const isDebitCash = line.debitAccountId ? cashAccountIds.includes(line.debitAccountId) : false;
      const account = isDebitCash ? line.debitAccount : line.creditAccount;
      const receipt = isDebitCash ? Number(line.debit) : 0;
      const payment = isDebitCash ? 0 : Number(line.credit);
      balance += receipt - payment;

      return {
        id: line.id,
        journalEntryId: line.journalEntryId,
        voucherNo: line.journalEntry.voucherNo,
        dateAd: line.journalEntry.dateAd,
        dateBs: line.journalEntry.dateBs,
        source: line.journalEntry.source,
        narration: line.journalEntry.narration,
        account: account ? { id: account.id, code: account.code, name: account.name } : null,
        receipt,
        payment,
        balance,
      };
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

  private async accountBalances(tenantId: string, fiscalYearId: string) {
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

  async trialBalance(tenantId: string, fiscalYearId: string) {
    await this.ensureFiscalYearBelongsToTenant(tenantId, fiscalYearId);
    return this.accountBalances(tenantId, fiscalYearId);
  }

  async financialStatements(tenantId: string, fiscalYearId: string) {
    await this.ensureFiscalYearBelongsToTenant(tenantId, fiscalYearId);
    const balances = await this.accountBalances(tenantId, fiscalYearId);
    const profitAndLossRows = balances
      .filter((row) => row.type === 'INCOME' || row.type === 'EXPENSE')
      .map((row) => ({
        ...row,
        amount: row.type === 'INCOME' ? row.credit - row.debit : row.debit - row.credit,
      }));
    const balanceSheetRows = balances
      .filter((row) => row.type === 'ASSET' || row.type === 'LIABILITY' || row.type === 'EQUITY')
      .map((row) => ({
        ...row,
        amount: row.type === 'ASSET' ? row.debit - row.credit : row.credit - row.debit,
      }));

    const income = profitAndLossRows
      .filter((row) => row.type === 'INCOME')
      .reduce((sum, row) => sum + row.amount, 0);
    const expense = profitAndLossRows
      .filter((row) => row.type === 'EXPENSE')
      .reduce((sum, row) => sum + row.amount, 0);
    const assets = balanceSheetRows
      .filter((row) => row.type === 'ASSET')
      .reduce((sum, row) => sum + row.amount, 0);
    const liabilities = balanceSheetRows
      .filter((row) => row.type === 'LIABILITY')
      .reduce((sum, row) => sum + row.amount, 0);
    const equity = balanceSheetRows
      .filter((row) => row.type === 'EQUITY')
      .reduce((sum, row) => sum + row.amount, 0);

    return {
      profitAndLoss: {
        rows: profitAndLossRows,
        totals: {
          income,
          expense,
          netProfit: income - expense,
        },
      },
      balanceSheet: {
        rows: balanceSheetRows,
        totals: {
          assets,
          liabilities,
          equity,
          retainedEarnings: income - expense,
          liabilitiesAndEquity: liabilities + equity + income - expense,
        },
      },
    };
  }

  async generalLedger(tenantId: string, fiscalYearId: string, accountId: string) {
    await Promise.all([
      this.ensureFiscalYearBelongsToTenant(tenantId, fiscalYearId),
      this.ensureAccountsBelongToTenant(tenantId, [accountId]),
    ]);

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        tenantId,
        OR: [{ debitAccountId: accountId }, { creditAccountId: accountId }],
        journalEntry: { fiscalYearId },
      },
      include: {
        journalEntry: true,
        debitAccount: true,
        creditAccount: true,
      },
      orderBy: [{ journalEntry: { dateAd: 'asc' } }, { id: 'asc' }],
    });

    let balance = 0;
    return lines.map((line) => {
      const debit = Number(line.debit);
      const credit = Number(line.credit);
      balance += debit - credit;
      return {
        id: line.id,
        journalEntryId: line.journalEntryId,
        voucherNo: line.journalEntry.voucherNo,
        dateAd: line.journalEntry.dateAd,
        dateBs: line.journalEntry.dateBs,
        source: line.journalEntry.source,
        narration: line.journalEntry.narration,
        memo: line.memo,
        debit,
        credit,
        balance,
        oppositeAccount:
          line.debitAccountId === accountId
            ? line.creditAccount
              ? { id: line.creditAccount.id, code: line.creditAccount.code, name: line.creditAccount.name }
              : null
            : line.debitAccount
              ? { id: line.debitAccount.id, code: line.debitAccount.code, name: line.debitAccount.name }
              : null,
      };
    });
  }
}
