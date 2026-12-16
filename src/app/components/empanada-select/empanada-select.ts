import { Component, signal, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import {
  GenerateEmpanadaOrder,
  EmpanadaOrderLineItemInput,
} from '../../services/generate-empanada-order';

export interface FlavorLineRow {
  rowId: number;
  flavorValue: string;
  count: number;
}

export interface EmpanadaFlavorOption {
  label: string;
  value: string;
}

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = '69afbcc4-881d-40ae-ab4a-9b96cc5f81b6';

@Component({
  selector: 'app-empanada-select',
  imports: [],
  templateUrl: './empanada-select.html',
  styleUrl: './empanada-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmpanadaSelect {
  private readonly orderService = inject(GenerateEmpanadaOrder);
  private nextRowId = 2;

  readonly unitPrice = 20;

  readonly flavors: EmpanadaFlavorOption[] = [
    { label: 'Piña', value: 'pina' },
    { label: 'Manzana', value: 'manzana' },
    { label: 'Guayaba', value: 'guayaba' },
    { label: 'Camote', value: 'camote' },
    { label: 'Crema Pastelera', value: 'crema-pastelera' },
    { label: 'Cajeta', value: 'cajeta' },
    { label: 'Calabaza', value: 'Calabaza' },
    { label: 'Fresa', value: 'fresa' },
  ];

  readonly customerName = signal<string>('');
  readonly customerEmail = signal<string>('');
  readonly phoneNumber = signal<string>('');
  readonly deliveryType = signal<'recoger' | 'entrega'>('recoger');
  readonly deliveryAddress = signal<string>('');
  readonly orderDate = signal<string>('');
  readonly orderTime = signal<string>('');

  // Dynamic list of flavor + quantity rows
  readonly flavorRows = signal<FlavorLineRow[]>([
    { rowId: 1, flavorValue: 'pina', count: 1 },
  ]);

  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  // Detects any flavorValue selected in 2 or more rows
  readonly duplicateFlavorValues = computed<Set<string>>(() => {
    const counts = new Map<string, number>();
    for (const row of this.flavorRows()) {
      const val = row.flavorValue?.trim();
      if (!val) {
        continue;
      }
      counts.set(val, (counts.get(val) ?? 0) + 1);
    }

    const duplicates = new Set<string>();
    for (const [val, qty] of counts.entries()) {
      if (qty > 1) {
        duplicates.add(val);
      }
    }
    return duplicates;
  });

  readonly duplicateFlavorLabels = computed<string[]>(() => {
    const labels: string[] = [];
    for (const val of this.duplicateFlavorValues()) {
      const found = this.flavors.find((f) => f.value === val);
      labels.push(found?.label ?? val);
    }
    return labels;
  });

  readonly hasDuplicateFlavors = computed<boolean>(
    () => this.duplicateFlavorValues().size > 0
  );

  isRowDuplicate(flavorValue: string): boolean {
    return this.duplicateFlavorValues().has(flavorValue);
  }

  readonly resolvedLineItems = computed<EmpanadaOrderLineItemInput[]>(() => {
    const merged = new Map<string, EmpanadaOrderLineItemInput>();

    for (const row of this.flavorRows()) {
      const qty = Math.max(0, Math.floor(Number(row.count) || 0));
      if (!row.flavorValue || qty <= 0) {
        continue;
      }

      const flavorObj = this.flavors.find((f) => f.value === row.flavorValue);
      const label = flavorObj?.label ?? row.flavorValue;
      const existing = merged.get(row.flavorValue);

      if (existing) {
        existing.count += qty;
        existing.total_price = existing.count * this.unitPrice;
      } else {
        merged.set(row.flavorValue, {
          flavor_value: row.flavorValue,
          flavor_label: label,
          count: qty,
          unit_price: this.unitPrice,
          total_price: qty * this.unitPrice,
        });
      }
    }

    return Array.from(merged.values());
  });

  readonly totalPieces = computed<number>(() =>
    this.resolvedLineItems().reduce((sum, item) => sum + item.count, 0)
  );

  readonly orderTotal = computed<number>(() =>
    this.resolvedLineItems().reduce((sum, item) => sum + item.total_price, 0)
  );

  clearError(): void {
    this.errorMessage.set(null);
  }

  addFlavorRow(): void {
    this.flavorRows.update((rows) => [
      ...rows,
      { rowId: this.nextRowId++, flavorValue: this.flavors[0].value, count: 1 },
    ]);

    if (this.hasDuplicateFlavors()) {
      this.errorMessage.set(
        `Selecciona otro sabor: ya elegiste ${this.duplicateFlavorLabels().join(', ')} en otra fila. No se puede generar la orden con sabores repetidos.`
      );
    } else {
      this.errorMessage.set(null);
    }
  }

  removeFlavorRow(rowId: number): void {
    if (this.flavorRows().length <= 1) {
      return;
    }
    this.flavorRows.update((rows) => rows.filter((r) => r.rowId !== rowId));
    if (!this.hasDuplicateFlavors()) {
      this.errorMessage.set(null);
    }
  }

  onRowFlavorChange(rowId: number, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.flavorRows.update((rows) =>
      rows.map((r) => (r.rowId === rowId ? { ...r, flavorValue: value } : r))
    );
    if (this.hasDuplicateFlavors()) {
      this.errorMessage.set(
        `Selecciona otro sabor: ${this.duplicateFlavorLabels().join(', ')} está repetido. No se puede generar la orden.`
      );
    } else {
      this.errorMessage.set(null);
    }
  }

  onRowCountChange(rowId: number, event: Event): void {
    const parsed = Number((event.target as HTMLInputElement).value);
    const count = Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
    this.flavorRows.update((rows) =>
      rows.map((r) => (r.rowId === rowId ? { ...r, count } : r))
    );
  }

  private generateOrderNumber(): string {
    const p1 = Math.floor(1000 + Math.random() * 9000);
    const p2 = Math.floor(1000 + Math.random() * 9000);
    return `EMP-${p1}-${p2}`;
  }

  private async sendOrderEmailNotification(params: {
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    phoneNumber: string | null;
    items: EmpanadaOrderLineItemInput[];
    totalPieces: number;
    orderTotal: number;
    deliveryType: 'recoger' | 'entrega';
    deliveryAddress: string | null;
    orderDate: string;
    orderTime: string;
  }): Promise<void> {
    const trimmedKey = WEB3FORMS_ACCESS_KEY.trim();
    if (!trimmedKey || trimmedKey === 'YOUR_WEB3FORMS_ACCESS_KEY') {
      throw new Error(
        'Falta configurar tu Access Key real de Web3Forms en empanada-select.ts.'
      );
    }

    const itemsBreakdown = params.items
      .map(
        (item) =>
          `• ${item.flavor_label}: ${item.count} ${item.count === 1 ? 'pieza' : 'piezas'} × $${item.unit_price} = $${item.total_price}`
      )
      .join('\n');

    const deliveryLabel =
      params.deliveryType === 'entrega'
        ? `Entrega a domicilio (${params.deliveryAddress || 'Sin dirección'})`
        : 'Recoger en tienda';

    const message = [
      `Nueva orden de empanadas: ${params.orderNumber}`,
      `Cliente: ${params.customerName}`,
      `Correo: ${params.customerEmail}`,
      `Teléfono: ${params.phoneNumber || 'No proporcionado'}`,
      ``,
      `Detalle de sabores:`,
      itemsBreakdown,
      ``,
      `Total de piezas: ${params.totalPieces}`,
      `Total de la orden: $${params.orderTotal}`,
      `Entrega: ${deliveryLabel}`,
      `Fecha y hora: ${params.orderDate} a las ${params.orderTime}`,
    ].join('\n');

    const formData = new FormData();
    formData.append('access_key', trimmedKey);
    formData.append(
      'subject',
      `Nuevo Pedido ${params.orderNumber} — $${params.orderTotal} (${params.customerName})`
    );
    formData.append('from_name', 'Repostería Los Lobos - Pedidos');
    formData.append('name', params.customerName);
    formData.append('email', params.customerEmail);
    formData.append('replyto', params.customerEmail);
    formData.append('order_number', params.orderNumber);
    formData.append('phone_number', params.phoneNumber || '—');
    formData.append('flavors_summary', itemsBreakdown);
    formData.append('total_pieces', String(params.totalPieces));
    formData.append('order_total', `$${params.orderTotal}`);
    formData.append('delivery_type', deliveryLabel);
    formData.append('order_date', params.orderDate);
    formData.append('order_time', params.orderTime);
    formData.append('message', message);

    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: formData,
    });

    const data = (await response.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
    } | null;

    if (!response.ok || !data?.success) {
      throw new Error(
        data?.message ||
          'La orden se guardó, pero Web3Forms rechazó el envío del correo.'
      );
    }
  }

  async submitOrder(): Promise<void> {
    if (this.isSubmitting()) {
      return;
    }

    if (this.hasDuplicateFlavors()) {
      this.errorMessage.set(
        `Selecciona otro sabor: hay sabores repetidos (${this.duplicateFlavorLabels().join(', ')}). No se puede generar la orden.`
      );
      return;
    }

    const items = this.resolvedLineItems();
    if (items.length === 0) {
      this.errorMessage.set('Agrega al menos un sabor con cantidad mayor a 0.');
      return;
    }

    if (!this.customerName().trim() || !this.customerEmail().trim()) {
      this.errorMessage.set('Ingresa el nombre y correo electrónico del cliente.');
      return;
    }

    if (!this.orderDate() || !this.orderTime()) {
      this.errorMessage.set('Selecciona la fecha y hora de entrega.');
      return;
    }

    if (this.deliveryType() === 'entrega' && !this.deliveryAddress().trim()) {
      this.errorMessage.set('Ingresa la dirección de entrega.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const orderNumber = this.generateOrderNumber();
    const cleanName = this.customerName().trim();
    const cleanEmail = this.customerEmail().trim();
    const cleanPhone = this.phoneNumber().trim() || null;
    const cleanAddress =
      this.deliveryType() === 'entrega' ? this.deliveryAddress().trim() : null;
    const totalPieces = this.totalPieces();
    const orderTotal = this.orderTotal();

    try {
      await this.orderService.insertMultiFlavorEmpanadaOrder({
        order_number: orderNumber,
        customer_name: cleanName,
        customer_email: cleanEmail,
        phone_number: cleanPhone,
        items,
        delivery_type: this.deliveryType(),
        delivery_address: cleanAddress,
        order_date: this.orderDate(),
        order_time: this.orderTime(),
        status: 'abierto',
      });

      try {
        await this.sendOrderEmailNotification({
          orderNumber,
          customerName: cleanName,
          customerEmail: cleanEmail,
          phoneNumber: cleanPhone,
          items,
          totalPieces,
          orderTotal,
          deliveryType: this.deliveryType(),
          deliveryAddress: cleanAddress,
          orderDate: this.orderDate(),
          orderTime: this.orderTime(),
        });
      } catch (emailErr: unknown) {
        this.errorMessage.set(
          emailErr instanceof Error
            ? emailErr.message
            : 'Orden guardada, pero no se pudo enviar el correo.'
        );
      }

      this.successMessage.set(
        `Orden ${orderNumber} creada (${totalPieces} piezas — Total: $${orderTotal}).`
      );

      this.flavorRows.set([{ rowId: this.nextRowId++, flavorValue: 'pina', count: 1 }]);
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo registrar la orden.'
      );
    } finally {
      this.isSubmitting.set(false);
    }
  }
}