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
import { SupabaseService, CakeOrderRecord } from '../../services/generate-order-cake'; // Adjust path to your service

@Component({
  selector: 'app-cake-list',
  imports: [],
  templateUrl: './cake-list.html',
  styleUrl: './cake-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CakeList implements OnInit {
  private readonly supabaseService = inject(SupabaseService);
  private readonly platformId = inject(PLATFORM_ID);

  // Label Lookup Maps (converts DB values to readable Spanish labels)
  private readonly flavorLabels: Record<string, string> = {
    vainilla: 'Vainilla Clásica',
    chocolate: 'Chocolate Amargo',
    'red-velvet': 'Red Velvet',
    'tres-leches': 'Tres Leches',
    zanahoria: 'Pastel de Zanahoria',
  };

  private readonly fillingLabels: Record<string, string> = {
    'fresa-crema': 'Fresas con Crema',
    'cajeta-nuez': 'Cajeta con Nuez',
    'ganache-chocolate': 'Ganache de Chocolate',
    'queso-crema': 'Betún de Queso Crema',
    nutella: 'Crema de Avellanas (Nutella)',
  };

  private readonly sizeLabels: Record<string, string> = {
    chico: 'Chico (10 - 12 porciones)',
    mediano: 'Mediano (20 - 25 porciones)',
    grande: 'Grande (35 - 40 porciones)',
    'extra-grande': 'Extra Grande (50+ porciones)',
  };

  private readonly shapeLabels: Record<string, string> = {
    redondo: 'Redondo',
    cuadrado: 'Cuadrado',
    rectangular: 'Rectangular',
    corazon: 'Corazón',
  };

  // State Signals
  readonly orders = signal<CakeOrderRecord[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');
  readonly deliveryFilter = signal<string>('todos');

  // Filtered Orders List
  readonly filteredOrders = computed<CakeOrderRecord[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const delivery = this.deliveryFilter();

    return this.orders().filter((order) => {
      const matchesDelivery =
        delivery === 'todos' || order.type_of_delivery.toLowerCase() === delivery;

      const flavorLabel = this.getFlavorLabel(order.bread_flavor).toLowerCase();
      const fillingLabel = this.getFillingLabel(order.filling_flavor).toLowerCase();

      const matchesQuery =
        !query ||
        order.order_number.toLowerCase().includes(query) ||
        flavorLabel.includes(query) ||
        fillingLabel.includes(query) ||
        order.customer_email.toLowerCase().includes(query);

      return matchesDelivery && matchesQuery;
    });
  });

  // Summary Metrics
  readonly totalCakesCount = computed<number>(() =>
    this.filteredOrders().reduce((acc, order) => acc + order.quantity, 0)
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
      const data = await this.supabaseService.getCakeOrders();
      this.orders.set(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'No se pudieron cargar los pedidos de pasteles.';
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

  getFlavorLabel(value: string): string {
    return this.flavorLabels[value] ?? value;
  }

  getFillingLabel(value: string): string {
    return this.fillingLabels[value] ?? value;
  }

  getSizeLabel(value: string): string {
    return this.sizeLabels[value] ?? value;
  }

  getShapeLabel(value: string): string {
    return this.shapeLabels[value] ?? value;
  }
}