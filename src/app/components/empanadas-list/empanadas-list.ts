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
} from '../../services/generate-empanada-order';

export interface CustomerOrdersCardGroup {
  cardKey: string;
  customerId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orders: EmpanadaOrderRecord[];
  totalPieces: number;
  totalPrice: number;
}

export interface FlavorBatchSummary {
  flavorValue: string;
  flavorLabel: string;
  pieces: number;
  ordersCount: number;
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
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');
  readonly deliveryFilter = signal<string>('todos');
  readonly statusFilter = signal<string>('todos');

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

  // Group Orders Sharing the Same customer_id into One Card
  readonly groupedCards = computed<CustomerOrdersCardGroup[]>(() => {
    const map = new Map<string, CustomerOrdersCardGroup>();

    for (const order of this.filteredOrders()) {
      const hasCustomerId = order.customer_id !== null && order.customer_id !== undefined;
      const cardKey = hasCustomerId
        ? `customer-${order.customer_id}`
        : `order-${order.id}`;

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
          totalPieces: 0,
          totalPrice: 0,
        };
        map.set(cardKey, group);
      } else if (group.customerPhone === '—' && phoneValue !== '—') {
        group.customerPhone = phoneValue;
      }

      const currentStatus: EmpanadaOrderStatus = order.status ?? 'abierto';

      group.orders.push({
        ...order,
        status: currentStatus,
      });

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