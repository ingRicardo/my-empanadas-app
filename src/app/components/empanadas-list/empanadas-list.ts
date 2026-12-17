import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  OnInit,
  signal,
  computed,
  inject,
  PLATFORM_ID,
  ChangeDetectionStrategy,
} from '@angular/core';
import {
  GenerateEmpanadaOrder,
  EmpanadaOrderRecord,
  EmpanadaOrderStatus,
  EmpanadaDailyBatchRecord,
} from '../../services/generate-empanada-order';

export interface GroupedOrderBundle {
  orderNumber: string;
  items: EmpanadaOrderRecord[];
  status: EmpanadaOrderStatus;
  deliveryType: string;
  deliveryAddress: string | null;
  orderDate: string;
  orderTime: string;
  orderPieces: number;
  orderTotal: number;
}

export interface CustomerOrdersCardGroup {
  cardKey: string;
  customerId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orders: EmpanadaOrderRecord[];
  orderBundles: GroupedOrderBundle[];
  totalPieces: number;
  totalPrice: number;
}

export interface FlavorBatchSummary {
  flavorValue: string;
  flavorLabel: string;
  pieces: number;
  ordersCount: number;
}

export interface BatchFlavorOption {
  label: string;
  value: string;
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-empanadas-list',
  imports: [],
  templateUrl: './empanadas-list.html',
  styleUrl: './empanadas-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmpanadasList implements OnInit {
  private readonly orderService = inject(GenerateEmpanadaOrder);
  private readonly platformId = inject(PLATFORM_ID);

  // State Signals
  readonly orders = signal<EmpanadaOrderRecord[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly updatingOrderIds = signal<number[]>([]);
  readonly deletingOrderIds = signal<number[]>([]);
  readonly confirmDeleteCustomerKey = signal<string | null>(null);
  readonly confirmDeleteBundleNumber = signal<string | null>(null);
  readonly confirmDeleteItemId = signal<number | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');
  readonly deliveryFilter = signal<string>('todos');
  readonly statusFilter = signal<string>('todos');

  // Daily Batch & Live Sales Money Tracking State (empty defaults for flavor, made count, and quantity)
  readonly batchFlavors = signal<BatchFlavorOption[]>([
    { label: 'Piña', value: 'pina' },
    { label: 'Manzana', value: 'manzana' },
    { label: 'Guayaba', value: 'guayaba' },
    { label: 'Camote', value: 'camote' },
    { label: 'Crema Pastelera', value: 'crema-pastelera' },
    { label: 'Cajeta', value: 'cajeta' },
    { label: 'Calabaza', value: 'Calabaza' },
    { label: 'Fresa', value: 'fresa' },
  ]);
  readonly selectedBatchDate = signal<string>(formatLocalDate(new Date()));
  readonly batchFlavorValue = signal<string>('');
  readonly batchMadeCount = signal<number | null>(null);
  readonly batchUnitPrice = signal<number>(20);
  readonly subtractAmount = signal<number | null>(null);
  readonly dailyBatches = signal<EmpanadaDailyBatchRecord[]>([]);
  readonly isSavingBatch = signal<boolean>(false);
  readonly updatingBatchIds = signal<number[]>([]);
  readonly confirmingRemoveEntireBatch = signal<boolean>(false);
  readonly batchStatusMessage = signal<string | null>(null);
  readonly lastSaleDeltaMoney = signal<number | null>(null);

  readonly totalMadeToday = computed<number>(() =>
    this.dailyBatches().reduce((sum, b) => sum + Number(b.made_count || 0), 0)
  );

  readonly totalSoldToday = computed<number>(() =>
    this.dailyBatches().reduce((sum, b) => sum + Number(b.sold_count || 0), 0)
  );

  readonly totalRemainingToday = computed<number>(() =>
    this.dailyBatches().reduce(
      (sum, b) => sum + Math.max(0, Number(b.made_count || 0) - Number(b.sold_count || 0)),
      0
    )
  );

  readonly totalBatchSalesMoney = computed<number>(() =>
    this.dailyBatches().reduce(
      (sum, b) => sum + Number(b.sold_count || 0) * this.getBatchUnitPrice(b),
      0
    )
  );

  readonly potentialBatchMoney = computed<number>(() =>
    this.dailyBatches().reduce(
      (sum, b) => sum + Number(b.made_count || 0) * this.getBatchUnitPrice(b),
      0
    )
  );

  readonly effectiveSubtractAmount = computed<number>(() => {
    const qty = this.subtractAmount();
    return qty !== null && Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1;
  });

  // Filtered Orders List
  readonly filteredOrders = computed<EmpanadaOrderRecord[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const delivery = this.deliveryFilter();
    const status = this.statusFilter();

    return this.orders().filter((order) => {
      const currentStatus: EmpanadaOrderStatus = order.status ?? 'abierto';

      const matchesDelivery =
        delivery === 'todos' || order.delivery_type.toLowerCase() === delivery;

      const matchesStatus = status === 'todos' || currentStatus === status;

      const matchesQuery =
        !query ||
        order.order_number.toLowerCase().includes(query) ||
        order.customer_name.toLowerCase().includes(query) ||
        order.flavor_label.toLowerCase().includes(query) ||
        order.customer_email.toLowerCase().includes(query) ||
        (order.phone_number ?? '').toLowerCase().includes(query) ||
        String(order.customer_id ?? '').includes(query);

      return matchesDelivery && matchesStatus && matchesQuery;
    });
  });

  // Group Orders by customer_id AND bundle multi-flavor lines sharing the same order_number
  readonly groupedCards = computed<CustomerOrdersCardGroup[]>(() => {
    const map = new Map<string, CustomerOrdersCardGroup>();

    for (const order of this.filteredOrders()) {
      const hasCustomerId = order.customer_id !== null && order.customer_id !== undefined;
      const cardKey = hasCustomerId
        ? `customer-${order.customer_id}`
        : `order-${order.order_number}`;

      const phoneValue = order.phone_number?.trim() || '—';

      let group = map.get(cardKey);
      if (!group) {
        group = {
          cardKey,
          customerId: hasCustomerId ? order.customer_id : null,
          customerName: order.customer_name?.trim() || '—',
          customerEmail: order.customer_email || '—',
          customerPhone: phoneValue,
          orders: [],
          orderBundles: [],
          totalPieces: 0,
          totalPrice: 0,
        };
        map.set(cardKey, group);
      } else if (group.customerPhone === '—' && phoneValue !== '—') {
        group.customerPhone = phoneValue;
      }

      const currentStatus: EmpanadaOrderStatus = order.status ?? 'abierto';
      const normalizedOrder: EmpanadaOrderRecord = {
        ...order,
        status: currentStatus,
      };

      group.orders.push(normalizedOrder);

      let bundle = group.orderBundles.find((b) => b.orderNumber === order.order_number);
      if (!bundle) {
        bundle = {
          orderNumber: order.order_number,
          items: [],
          status: currentStatus,
          deliveryType: order.delivery_type,
          deliveryAddress: order.delivery_address,
          orderDate: order.order_date,
          orderTime: order.order_time,
          orderPieces: 0,
          orderTotal: 0,
        };
        group.orderBundles.push(bundle);
      }

      bundle.items.push(normalizedOrder);
      bundle.orderPieces += Number(order.count);
      bundle.orderTotal += Number(order.total_price);

      if (currentStatus !== 'cerrado') {
        group.totalPieces += Number(order.count);
        group.totalPrice += Number(order.total_price);
      }
    }

    return Array.from(map.values());
  });

  // Active ('abierto') Piece Breakdown Grouped by Flavor
  readonly flavorBreakdown = computed<FlavorBatchSummary[]>(() => {
    const map = new Map<string, FlavorBatchSummary>();

    for (const order of this.filteredOrders()) {
      if ((order.status ?? 'abierto') === 'cerrado') {
        continue;
      }

      const key = (order.flavor_value || order.flavor_label || '').trim().toLowerCase();
      const label = order.flavor_label?.trim() || order.flavor_value || 'Sin sabor';
      const pieces = Number(order.count) || 0;

      const existing = map.get(key);
      if (existing) {
        existing.pieces += pieces;
        existing.ordersCount += 1;
      } else {
        map.set(key, {
          flavorValue: order.flavor_value || key,
          flavorLabel: label,
          pieces,
          ordersCount: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.pieces !== a.pieces) {
        return b.pieces - a.pieces;
      }
      return a.flavorLabel.localeCompare(b.flavorLabel, 'es');
    });
  });

  // Summary Metrics (exclude 'cerrado' orders from active piezas & total)
  readonly totalEmpanadasCount = computed<number>(() =>
    this.filteredOrders()
      .filter((order) => (order.status ?? 'abierto') !== 'cerrado')
      .reduce((acc, order) => acc + Number(order.count), 0)
  );

  readonly totalRevenue = computed<number>(() =>
    this.filteredOrders()
      .filter((order) => (order.status ?? 'abierto') !== 'cerrado')
      .reduce((acc, order) => acc + Number(order.total_price), 0)
  );

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      void this.loadOrders();
      void this.loadDailyBatches();
    }
  }

  MathAbs(value: number): number {
    return Math.abs(value);
  }

  clearError(): void {
    this.errorMessage.set(null);
  }

  getBatchUnitPrice(batch: EmpanadaDailyBatchRecord): number {
    const recordPrice = Number(batch.unit_price);
    if (Number.isFinite(recordPrice) && recordPrice > 0) {
      return recordPrice;
    }
    const defaultPrice = Number(this.batchUnitPrice());
    return Number.isFinite(defaultPrice) && defaultPrice >= 0 ? defaultPrice : 20;
  }

  getBatchSoldMoney(batch: EmpanadaDailyBatchRecord): number {
    return Math.max(0, Number(batch.sold_count || 0)) * this.getBatchUnitPrice(batch);
  }

  getRemainingPieces(batch: EmpanadaDailyBatchRecord): number {
    return Math.max(0, Number(batch.made_count || 0) - Number(batch.sold_count || 0));
  }

  async loadDailyBatches(): Promise<void> {
    this.batchStatusMessage.set(null);
    this.lastSaleDeltaMoney.set(null);
    try {
      const rows = await this.orderService.getDailyBatchesByDate(this.selectedBatchDate());
      const fallbackPrice = Number(this.batchUnitPrice()) || 20;
      this.dailyBatches.set(
        rows.map((row) => ({
          ...row,
          unit_price:
            row.unit_price && Number(row.unit_price) > 0
              ? Number(row.unit_price)
              : fallbackPrice,
        }))
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudieron cargar los lotes del día.'
      );
    }
  }

  onBatchDateChange(event: Event): void {
    const nextDate = (event.target as HTMLInputElement).value;
    if (!nextDate) {
      return;
    }
    this.confirmingRemoveEntireBatch.set(false);
    this.selectedBatchDate.set(nextDate);
    void this.loadDailyBatches();
  }

  onBatchFlavorChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.batchFlavorValue.set(val);
    this.errorMessage.set(null);

    if (!val) {
      this.batchMadeCount.set(null);
      return;
    }

    const existing = this.dailyBatches().find((b) => b.flavor_value === val);
    if (existing) {
      this.batchMadeCount.set(existing.made_count);
      if (existing.unit_price && existing.unit_price > 0) {
        this.batchUnitPrice.set(existing.unit_price);
      }
    } else {
      this.batchMadeCount.set(null);
    }
  }

  onBatchMadeCountInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (raw === '') {
      this.batchMadeCount.set(null);
      return;
    }
    const parsed = Number(raw);
    this.batchMadeCount.set(Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null);
  }

  onBatchUnitPriceInput(event: Event): void {
    const parsed = Number((event.target as HTMLInputElement).value);
    const nextPrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : 20;
    this.batchUnitPrice.set(nextPrice);

    this.dailyBatches.update((list) =>
      list.map((b) => ({
        ...b,
        unit_price: nextPrice,
      }))
    );
  }

  onSubtractAmountInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (raw === '') {
      this.subtractAmount.set(null);
      return;
    }
    const parsed = Number(raw);
    this.subtractAmount.set(Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : null);
  }

  async saveDailyBatch(): Promise<void> {
    if (this.isSavingBatch()) {
      return;
    }

    const flavorVal = this.batchFlavorValue().trim();
    if (!flavorVal) {
      this.errorMessage.set('Selecciona un sabor antes de guardar el lote.');
      return;
    }

    const rawMade = this.batchMadeCount();
    if (rawMade === null || !Number.isFinite(rawMade) || rawMade < 0) {
      this.errorMessage.set('Ingresa la cantidad de piezas hechas antes de guardar el lote.');
      return;
    }

    const flavorObj = this.batchFlavors().find((f) => f.value === flavorVal);
    const flavorLabel = flavorObj?.label ?? flavorVal;
    const madeCount = Math.floor(rawMade);
    const unitPrice = Math.max(0, Number(this.batchUnitPrice()) || 20);
    const existingBatch = this.dailyBatches().find((b) => b.flavor_value === flavorVal);

    this.isSavingBatch.set(true);
    this.errorMessage.set(null);
    this.batchStatusMessage.set(null);

    try {
      const saved = await this.orderService.upsertDailyBatch({
        batch_date: this.selectedBatchDate(),
        flavor_value: flavorVal,
        flavor_label: flavorLabel,
        made_count: madeCount,
        sold_count: existingBatch?.sold_count ?? 0,
        unit_price: unitPrice,
      });

      const hydrated: EmpanadaDailyBatchRecord = {
        ...saved,
        unit_price: unitPrice,
      };

      this.dailyBatches.update((list) => {
        const idx = list.findIndex((item) => item.flavor_value === hydrated.flavor_value);
        if (idx === -1) {
          return [...list, hydrated].sort((a, b) =>
            a.flavor_label.localeCompare(b.flavor_label, 'es')
          );
        }
        return list.map((item, i) => (i === idx ? hydrated : item));
      });

      this.batchFlavorValue.set('');
      this.batchMadeCount.set(null);

      this.batchStatusMessage.set(
        `Lote guardado: ${hydrated.made_count} piezas de ${hydrated.flavor_label} ($${unitPrice} c/u).`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo guardar el lote del día.'
      );
    } finally {
      this.isSavingBatch.set(false);
    }
  }

  isUpdatingBatch(batchId: number): boolean {
    return this.updatingBatchIds().includes(batchId);
  }

  async subtractSoldFromBatch(batch: EmpanadaDailyBatchRecord, qtyToSubtract: number): Promise<void> {
    const amount = Math.max(1, Math.floor(qtyToSubtract));
    if (this.isUpdatingBatch(batch.id)) {
      return;
    }

    const nextSold = Math.min(batch.made_count, batch.sold_count + amount);
    const actualSoldDelta = nextSold - batch.sold_count;
    if (actualSoldDelta <= 0) {
      this.batchStatusMessage.set(
        `Ya se registraron todas las ${batch.made_count} piezas de ${batch.flavor_label} como vendidas.`
      );
      return;
    }

    const unitPrice = this.getBatchUnitPrice(batch);
    const moneyAdded = actualSoldDelta * unitPrice;

    this.updatingBatchIds.update((ids) => [...ids, batch.id]);
    this.errorMessage.set(null);

    try {
      const updated = await this.orderService.updateDailyBatchSoldCount(batch.id, nextSold);
      const hydrated: EmpanadaDailyBatchRecord = {
        ...updated,
        unit_price: unitPrice,
      };

      this.dailyBatches.update((list) =>
        list.map((item) => (item.id === batch.id ? hydrated : item))
      );

      this.lastSaleDeltaMoney.set(moneyAdded);
      const remaining = this.getRemainingPieces(hydrated);
      const batchMoney = this.getBatchSoldMoney(hydrated);
      this.batchStatusMessage.set(
        `+${actualSoldDelta} ${hydrated.flavor_label} (+$${moneyAdded}) • Lote: $${batchMoney} • ${remaining} disponibles.`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudieron restar las piezas vendidas.'
      );
    } finally {
      this.updatingBatchIds.update((ids) => ids.filter((id) => id !== batch.id));
    }
  }

  async undoSoldFromBatch(batch: EmpanadaDailyBatchRecord, qtyToRestore = 1): Promise<void> {
    const amount = Math.max(1, Math.floor(qtyToRestore));
    if (this.isUpdatingBatch(batch.id) || batch.sold_count <= 0) {
      return;
    }

    const nextSold = Math.max(0, batch.sold_count - amount);
    const actualUndone = batch.sold_count - nextSold;
    const unitPrice = this.getBatchUnitPrice(batch);
    const moneyReverted = actualUndone * unitPrice;

    this.updatingBatchIds.update((ids) => [...ids, batch.id]);
    this.errorMessage.set(null);

    try {
      const updated = await this.orderService.updateDailyBatchSoldCount(batch.id, nextSold);
      const hydrated: EmpanadaDailyBatchRecord = {
        ...updated,
        unit_price: unitPrice,
      };

      this.dailyBatches.update((list) =>
        list.map((item) => (item.id === batch.id ? hydrated : item))
      );

      this.lastSaleDeltaMoney.set(-moneyReverted);
      this.batchStatusMessage.set(
        `Devuelta ${actualUndone} pieza de ${hydrated.flavor_label} (-$${moneyReverted}).`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo corregir la venta.'
      );
    } finally {
      this.updatingBatchIds.update((ids) => ids.filter((id) => id !== batch.id));
    }
  }

  async removeDailyBatch(batch: EmpanadaDailyBatchRecord): Promise<void> {
    if (this.isUpdatingBatch(batch.id)) {
      return;
    }

    this.updatingBatchIds.update((ids) => [...ids, batch.id]);
    this.errorMessage.set(null);
    this.batchStatusMessage.set(null);
    this.lastSaleDeltaMoney.set(null);

    try {
      await this.orderService.deleteDailyBatch(batch.id);
      this.dailyBatches.update((list) => list.filter((item) => item.id !== batch.id));
      this.batchStatusMessage.set(
        `Lote de ${batch.flavor_label} (${batch.batch_date}) eliminado.`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el lote.'
      );
    } finally {
      this.updatingBatchIds.update((ids) => ids.filter((id) => id !== batch.id));
    }
  }

  requestRemoveEntireBatch(): void {
    if (this.dailyBatches().length === 0 || this.isSavingBatch()) {
      return;
    }
    this.errorMessage.set(null);
    this.batchStatusMessage.set(null);
    this.confirmingRemoveEntireBatch.set(true);
  }

  cancelRemoveEntireBatch(): void {
    this.confirmingRemoveEntireBatch.set(false);
  }

  async removeEntireDailyBatch(): Promise<void> {
    const targetDate = this.selectedBatchDate();
    if (!targetDate || this.isSavingBatch()) {
      return;
    }

    this.isSavingBatch.set(true);
    this.confirmingRemoveEntireBatch.set(false);
    this.errorMessage.set(null);
    this.batchStatusMessage.set(null);
    this.lastSaleDeltaMoney.set(null);

    try {
      await this.orderService.deleteDailyBatchesByDate(targetDate);
      this.dailyBatches.set([]);
      this.batchStatusMessage.set(
        `Se eliminó el lote completo del día ${targetDate}.`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el lote completo.'
      );
    } finally {
      this.isSavingBatch.set(false);
    }
  }

  async loadOrders(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      const data = await this.orderService.getEmpanadaOrders();
      this.orders.set(
        data.map((item) => ({
          ...item,
          status: item.status ?? 'abierto',
        }))
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'No se pudieron cargar los pedidos.';
      this.errorMessage.set(message);
    } finally {
      this.isLoading.set(false);
    }
  }

  isUpdatingOrder(orderId: number): boolean {
    return this.updatingOrderIds().includes(orderId);
  }

  isDeletingOrder(orderId: number): boolean {
    return this.deletingOrderIds().includes(orderId);
  }

  isDeletingBundle(bundle: GroupedOrderBundle): boolean {
    return bundle.items.some((item) => this.deletingOrderIds().includes(item.id));
  }

  isDeletingCustomerOrders(group: CustomerOrdersCardGroup): boolean {
    return group.orders.some((order) => this.deletingOrderIds().includes(order.id));
  }

  isUpdatingBundle(bundle: GroupedOrderBundle): boolean {
    return (
      this.isDeletingBundle(bundle) ||
      bundle.items.some((item) => this.updatingOrderIds().includes(item.id))
    );
  }

  requestDeleteCustomerOrders(cardKey: string): void {
    this.errorMessage.set(null);
    this.confirmDeleteBundleNumber.set(null);
    this.confirmDeleteItemId.set(null);
    this.confirmDeleteCustomerKey.set(cardKey);
  }

  cancelDeleteCustomerOrders(): void {
    this.confirmDeleteCustomerKey.set(null);
  }

  async deleteCustomerOrders(group: CustomerOrdersCardGroup): Promise<void> {
    const idsToDelete = group.orders.map((o) => o.id);
    if (idsToDelete.some((id) => this.isDeletingOrder(id))) {
      return;
    }

    this.confirmDeleteCustomerKey.set(null);
    this.errorMessage.set(null);
    this.deletingOrderIds.update((ids) => [...ids, ...idsToDelete]);

    try {
      await this.orderService.deleteOrdersByCustomer(
        idsToDelete,
        group.customerId,
        group.customerEmail
      );
      const deletedSet = new Set(idsToDelete);
      this.orders.update((list) => list.filter((item) => !deletedSet.has(item.id)));
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error
          ? err.message
          : 'No se pudieron eliminar los pedidos del cliente.'
      );
    } finally {
      const deletedSet = new Set(idsToDelete);
      this.deletingOrderIds.update((ids) => ids.filter((id) => !deletedSet.has(id)));
    }
  }

  requestDeleteBundle(orderNumber: string): void {
    this.errorMessage.set(null);
    this.confirmDeleteCustomerKey.set(null);
    this.confirmDeleteItemId.set(null);
    this.confirmDeleteBundleNumber.set(orderNumber);
  }

  cancelDeleteBundle(): void {
    this.confirmDeleteBundleNumber.set(null);
  }

  async deleteBundle(bundle: GroupedOrderBundle): Promise<void> {
    const idsToDelete = bundle.items.map((item) => item.id);
    if (idsToDelete.some((id) => this.isDeletingOrder(id))) {
      return;
    }

    this.confirmDeleteBundleNumber.set(null);
    this.errorMessage.set(null);
    this.deletingOrderIds.update((ids) => [...ids, ...idsToDelete]);

    try {
      await this.orderService.deleteEmpanadaOrderBundle(
        idsToDelete,
        bundle.orderNumber
      );
      const deletedSet = new Set(idsToDelete);
      this.orders.update((list) => list.filter((item) => !deletedSet.has(item.id)));
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar la orden.'
      );
    } finally {
      const deletedSet = new Set(idsToDelete);
      this.deletingOrderIds.update((ids) => ids.filter((id) => !deletedSet.has(id)));
    }
  }

  requestDeleteOrderItem(itemId: number): void {
    this.errorMessage.set(null);
    this.confirmDeleteCustomerKey.set(null);
    this.confirmDeleteBundleNumber.set(null);
    this.confirmDeleteItemId.set(itemId);
  }

  cancelDeleteOrderItem(): void {
    this.confirmDeleteItemId.set(null);
  }

  async deleteOrderItem(item: EmpanadaOrderRecord): Promise<void> {
    if (this.isDeletingOrder(item.id)) {
      return;
    }

    this.confirmDeleteItemId.set(null);
    this.errorMessage.set(null);
    this.deletingOrderIds.update((ids) => [...ids, item.id]);

    try {
      await this.orderService.deleteEmpanadaOrder(item.id);
      this.orders.update((list) => list.filter((row) => row.id !== item.id));
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el sabor del pedido.'
      );
    } finally {
      this.deletingOrderIds.update((ids) => ids.filter((id) => id !== item.id));
    }
  }

  async onBundleStatusChange(bundle: GroupedOrderBundle, event: Event): Promise<void> {
    for (const item of bundle.items) {
      await this.onOrderStatusChange(item, event);
    }
  }

  async onOrderStatusChange(order: EmpanadaOrderRecord, event: Event): Promise<void> {
    const nextStatus = (event.target as HTMLSelectElement).value as EmpanadaOrderStatus;
    const previousStatus: EmpanadaOrderStatus = order.status ?? 'abierto';

    if (nextStatus === previousStatus) {
      return;
    }

    this.errorMessage.set(null);
    this.updatingOrderIds.update((ids) => [...ids, order.id]);

    this.orders.update((list) =>
      list.map((item) =>
        item.id === order.id ? { ...item, status: nextStatus } : item
      )
    );

    try {
      const updated = await this.orderService.updateEmpanadaOrderStatus(
        order.id,
        nextStatus
      );
      this.orders.update((list) =>
        list.map((item) =>
          item.id === order.id
            ? { ...item, ...updated, phone_number: item.phone_number ?? updated.phone_number }
            : item
        )
      );
    } catch (err: unknown) {
      this.orders.update((list) =>
        list.map((item) =>
          item.id === order.id ? { ...item, status: previousStatus } : item
        )
      );
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estatus del pedido.';
      this.errorMessage.set(message);
    } finally {
      this.updatingOrderIds.update((ids) => ids.filter((id) => id !== order.id));
    }
  }

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onDeliveryFilterChange(event: Event): void {
    this.deliveryFilter.set((event.target as HTMLSelectElement).value);
  }

  onStatusFilterChange(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
  }
}