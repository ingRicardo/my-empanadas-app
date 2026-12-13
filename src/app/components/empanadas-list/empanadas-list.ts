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
} from '../../services/generate-empanada-order';

export interface CustomerOrdersCardGroup {
  cardKey: string;
  customerId: number | null;
  customerName: string;
  customerEmail: string;
  orders: EmpanadaOrderRecord[];
  totalPieces: number;
  totalPrice: number;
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
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');
  readonly deliveryFilter = signal<string>('todos');

  // Filtered Orders List
  readonly filteredOrders = computed<EmpanadaOrderRecord[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const delivery = this.deliveryFilter();

    return this.orders().filter((order) => {
      const matchesDelivery =
        delivery === 'todos' || order.delivery_type.toLowerCase() === delivery;

      const matchesQuery =
        !query ||
        order.order_number.toLowerCase().includes(query) ||
        order.customer_name.toLowerCase().includes(query) ||
        order.flavor_label.toLowerCase().includes(query) ||
        order.customer_email.toLowerCase().includes(query) ||
        String(order.customer_id ?? '').includes(query);

      return matchesDelivery && matchesQuery;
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

      let group = map.get(cardKey);
      if (!group) {
        group = {
          cardKey,
          customerId: hasCustomerId ? order.customer_id : null,
          customerName: order.customer_name?.trim() || '—',
          customerEmail: order.customer_email || '—',
          orders: [],
          totalPieces: 0,
          totalPrice: 0,
        };
        map.set(cardKey, group);
      }

      group.orders.push(order);
      group.totalPieces += Number(order.count);
      group.totalPrice += Number(order.total_price);
    }

    return Array.from(map.values());
  });

  // Summary Metrics
  readonly totalEmpanadasCount = computed<number>(() =>
    this.filteredOrders().reduce((acc, order) => acc + order.count, 0)
  );

  readonly totalRevenue = computed<number>(() =>
    this.filteredOrders().reduce((acc, order) => acc + Number(order.total_price), 0)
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
      this.orders.set(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'No se pudieron cargar los pedidos.';
      this.errorMessage.set(message);
    } finally {
      this.isLoading.set(false);
    }
  }

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onDeliveryFilterChange(event: Event): void {
    this.deliveryFilter.set((event.target as HTMLSelectElement).value);
  }
}