import { Component, signal, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { SupabaseService, CakeOrderRecord } from '../../services/generate-order-cake';

export interface SelectOption {
  value: string;
  label: string;
  price?: number;
}

export interface ValidationErrors {
  flavor?: string;
  filling?: string;
  size?: string;
  shape?: string;
  quantity?: string;
  deliveryType?: string;
  deliveryAddress?: string;
  deliveryDate?: string;
  deliveryTime?: string;
  email?: string;
}

@Component({
  selector: 'app-cake-order',
  imports: [],
  templateUrl: './CakeOrder.html',
  styleUrl: './CakeOrder.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CakeOrder{
  private readonly supabaseService = inject(SupabaseService);

  // 1. Dropdown Catalog Options
  readonly flavors = signal<SelectOption[]>([
    { value: 'vainilla', label: 'Vainilla Clásica' },
    { value: 'chocolate', label: 'Chocolate Amargo' },
    { value: 'red-velvet', label: 'Red Velvet' },
    { value: 'tres-leches', label: 'Tres Leches' },
    { value: 'zanahoria', label: 'Pastel de Zanahoria' },
  ]);

  readonly fillings = signal<SelectOption[]>([
    { value: 'fresa-crema', label: 'Fresas con Crema' },
    { value: 'cajeta-nuez', label: 'Cajeta con Nuez' },
    { value: 'ganache-chocolate', label: 'Ganache de Chocolate' },
    { value: 'queso-crema', label: 'Betún de Queso Crema' },
    { value: 'nutella', label: 'Crema de Avellanas (Nutella)' },
  ]);

  readonly sizes = signal<SelectOption[]>([
    { value: 'chico', label: 'Chico (10 - 12 porciones) - $350', price: 350 },
    { value: 'mediano', label: 'Mediano (20 - 25 porciones) - $550', price: 550 },
    { value: 'grande', label: 'Grande (35 - 40 porciones) - $780', price: 780 },
    { value: 'extra-grande', label: 'Extra Grande (50+ porciones) - $1,050', price: 1050 },
  ]);

  readonly shapes = signal<SelectOption[]>([
    { value: 'redondo', label: 'Redondo' },
    { value: 'cuadrado', label: 'Cuadrado' },
    { value: 'rectangular', label: 'Rectangular' },
    { value: 'corazon', label: 'Corazón' },
  ]);

  readonly deliveryTypes = signal<SelectOption[]>([
    { value: 'recoger', label: 'Recoger en sucursal' },
    { value: 'domicilio', label: 'Envío a domicilio' },
  ]);

  // 2. Form State Signals
  readonly selectedFlavor = signal<string>('');
  readonly selectedFilling = signal<string>('');
  readonly selectedSize = signal<string>('');
  readonly selectedShape = signal<string>('');
  readonly designNotes = signal<string>('');
  readonly quantity = signal<number>(1);
  readonly deliveryType = signal<string>('');
  readonly deliveryAddress = signal<string>('');
  readonly deliveryDate = signal<string>('');
  readonly deliveryTime = signal<string>('');
  readonly customerEmail = signal<string>('');

  // UI & Database Request State
  readonly touchedFields = signal<Record<string, boolean>>({});
  readonly isSubmitted = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly submitError = signal<string | null>(null);
  readonly savedOrder = signal<CakeOrderRecord | null>(null);

  // 3. Dynamic Price Calculation
  readonly unitPrice = computed<number>(() => {
    const foundSize = this.sizes().find((s) => s.value === this.selectedSize());
    return foundSize?.price ?? 0;
  });

  readonly liveTotal = computed<number>(() => this.unitPrice() * this.quantity());

  // 4. Reactive Validation
  readonly validationErrors = computed<ValidationErrors>(() => {
    const errors: ValidationErrors = {};
    const touched = this.touchedFields();
    const submitted = this.isSubmitted();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if ((touched['flavor'] || submitted) && !this.selectedFlavor()) {
      errors.flavor = 'Selecciona un sabor de pan.';
    }
    if ((touched['filling'] || submitted) && !this.selectedFilling()) {
      errors.filling = 'Selecciona un sabor de relleno.';
    }
    if ((touched['size'] || submitted) && !this.selectedSize()) {
      errors.size = 'Selecciona el tamaño del pastel.';
    }
    if ((touched['shape'] || submitted) && !this.selectedShape()) {
      errors.shape = 'Selecciona la forma del pastel.';
    }
    if ((touched['quantity'] || submitted) && (!this.quantity() || this.quantity() < 1)) {
      errors.quantity = 'La cantidad debe ser al menos 1.';
    }
    if ((touched['deliveryType'] || submitted) && !this.deliveryType()) {
      errors.deliveryType = 'Selecciona un tipo de entrega.';
    }
    if (
      this.deliveryType() === 'domicilio' &&
      (touched['deliveryAddress'] || submitted) &&
      !this.deliveryAddress().trim()
    ) {
      errors.deliveryAddress = 'Ingresa la dirección de entrega.';
    }
    if ((touched['deliveryDate'] || submitted) && !this.deliveryDate()) {
      errors.deliveryDate = 'Selecciona una fecha de entrega.';
    }
    if ((touched['deliveryTime'] || submitted) && !this.deliveryTime()) {
      errors.deliveryTime = 'Selecciona una hora de entrega.';
    }
    if ((touched['email'] || submitted) && !emailRegex.test(this.customerEmail().trim())) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }

    return errors;
  });

  // 5. Event Handlers
  onFlavorChange(event: Event): void {
    this.selectedFlavor.set((event.target as HTMLSelectElement).value);
    this.markAsTouched('flavor');
  }

  onFillingChange(event: Event): void {
    this.selectedFilling.set((event.target as HTMLSelectElement).value);
    this.markAsTouched('filling');
  }

  onSizeChange(event: Event): void {
    this.selectedSize.set((event.target as HTMLSelectElement).value);
    this.markAsTouched('size');
  }

  onShapeChange(event: Event): void {
    this.selectedShape.set((event.target as HTMLSelectElement).value);
    this.markAsTouched('shape');
  }

  onQuantityChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.quantity.set(Number.isNaN(val) ? 0 : val);
    this.markAsTouched('quantity');
  }

  onDeliveryTypeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.deliveryType.set(value);
    if (value === 'recoger') {
      this.deliveryAddress.set('');
    }
    this.markAsTouched('deliveryType');
  }

  onDeliveryAddressInput(event: Event): void {
    this.deliveryAddress.set((event.target as HTMLInputElement).value);
    this.markAsTouched('deliveryAddress');
  }

  onDeliveryDateChange(event: Event): void {
    this.deliveryDate.set((event.target as HTMLInputElement).value);
    this.markAsTouched('deliveryDate');
  }

  onDeliveryTimeChange(event: Event): void {
    this.deliveryTime.set((event.target as HTMLInputElement).value);
    this.markAsTouched('deliveryTime');
  }

  onEmailInput(event: Event): void {
    this.customerEmail.set((event.target as HTMLInputElement).value);
    this.markAsTouched('email');
  }

  onDesignChange(event: Event): void {
    this.designNotes.set((event.target as HTMLTextAreaElement).value);
  }

  // Helper to display readable option labels in the confirmation receipt
  getOptionLabel(options: SelectOption[], value: string): string {
    return options.find((opt) => opt.value === value)?.label ?? value;
  }

  private markAsTouched(field: string): void {
    this.touchedFields.update((prev) => ({ ...prev, [field]: true }));
    this.submitError.set(null);
  }

  private generateOrderNumber(): string {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    return `CAKE-${Date.now().toString().slice(-6)}-${randomSuffix}`;
  }

  // 6. Submit & Reset
  async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    this.isSubmitted.set(true);
    this.submitError.set(null);

    if (Object.keys(this.validationErrors()).length > 0) {
      return;
    }

    this.isSaving.set(true);

    try {
      const insertedRecord = await this.supabaseService.insertCakeOrder({
        order_number: this.generateOrderNumber(),
        bread_flavor: this.selectedFlavor(),
        filling_flavor: this.selectedFilling(),
        size_string: this.selectedSize(),
        shape: this.selectedShape(),
        design: this.designNotes().trim() || null,
        quantity: this.quantity(),
        type_of_delivery: this.deliveryType(),
        delivery_address:
          this.deliveryType() === 'domicilio' ? this.deliveryAddress().trim() : null,
        date_of_delivery: this.deliveryDate(),
        time_of_delivery: this.deliveryTime(),
        customer_email: this.customerEmail().trim(),
        unit_price: this.unitPrice(),
      });

      this.savedOrder.set(insertedRecord);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Ocurrió un error al guardar el pedido.';
      this.submitError.set(message);
    } finally {
      this.isSaving.set(false);
    }
  }

  resetForm(): void {
    this.selectedFlavor.set('');
    this.selectedFilling.set('');
    this.selectedSize.set('');
    this.selectedShape.set('');
    this.designNotes.set('');
    this.quantity.set(1);
    this.deliveryType.set('');
    this.deliveryAddress.set('');
    this.deliveryDate.set('');
    this.deliveryTime.set('');
    this.customerEmail.set('');
    this.touchedFields.set({});
    this.isSubmitted.set(false);
    this.submitError.set(null);
    this.savedOrder.set(null);
  }
}