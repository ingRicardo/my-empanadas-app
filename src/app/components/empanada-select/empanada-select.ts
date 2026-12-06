import { Component, computed, signal } from '@angular/core';

export interface EmpanadaOption {
  label: string;
  value: string;
}

export interface TimeSlotOption {
  label: string;
  value: string;
}

export interface OrderFormSnapshot {
  flavorValue: string;
  count: number;
  deliveryType: string;
  deliveryAddress: string;
  date: string;
  time: string;
  email: string;
}

export interface GeneratedOrder extends OrderFormSnapshot {
  orderNumber: string;
  flavorLabel: string;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderValidationErrors {
  flavor?: string;
  count?: string;
  deliveryType?: string;
  deliveryAddress?: string;
  date?: string;
  time?: string;
  email?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createOrderNumber(): string {
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString().slice(-4);
  return `EMP-${suffix}-${randomPart}`;
}

@Component({
  selector: 'app-empanada-select',
  imports: [],
  templateUrl: './empanada-select.html',
  styleUrl: './empanada-select.css',
})
export class EmpanadaSelect {
  readonly unitPrice = 20;

  readonly flavors = signal<EmpanadaOption[]>([
    { label: 'Piña', value: 'pina' },
    { label: 'Manzana', value: 'manzana' },
    { label: 'Guayaba', value: 'guayaba' },
    { label: 'Camote', value: 'camote' },
    { label: 'Crema Pastelera', value: 'crema-pastelera' },
  ]);

  readonly selectedFlavor = signal<string>('');

  readonly selectedFlavorLabel = computed(() => {
    const currentValue = this.selectedFlavor();
    return this.flavors().find((item) => item.value === currentValue)?.label ?? currentValue;
  });

  onFlavorChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedFlavor.set(selectElement.value);
    this.clearError('flavor');
    this.unchangedOrderNotice.set('');
  }

  readonly counts = signal<number[]>([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
    27, 28, 29, 30,
  ]);
  readonly selectedCount = signal<number>(1);

  readonly liveTotal = computed(() => this.selectedCount() * this.unitPrice);

  onCountChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedCount.set(Number(selectElement.value));
    this.clearError('count');
    this.unchangedOrderNotice.set('');
  }

  readonly selectedDeliveryType = signal<string>('');
  readonly deliveryAddress = signal<string>('');

  onDeliveryTypeChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    const nextType = selectElement.value;
    this.selectedDeliveryType.set(nextType);
    this.clearError('deliveryType');
    this.unchangedOrderNotice.set('');

    if (nextType !== 'entrega') {
      this.deliveryAddress.set('');
      this.clearError('deliveryAddress');
    }
  }

  onDeliveryAddressInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.deliveryAddress.set(inputElement.value);
    this.clearError('deliveryAddress');
    this.unchangedOrderNotice.set('');
  }

  readonly minDate = computed(() => formatLocalDate(new Date()));
  readonly selectedDate = signal<string>('');

  onDateChange(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.selectedDate.set(inputElement.value);
    this.clearError('date');
    this.unchangedOrderNotice.set('');
  }

  readonly timeSlots = signal<TimeSlotOption[]>([
    { label: '09:00 AM', value: '09:00' },
    { label: '10:00 AM', value: '10:00' },
    { label: '11:00 AM', value: '11:00' },
    { label: '12:00 PM', value: '12:00' },
    { label: '01:00 PM', value: '13:00' },
    { label: '02:00 PM', value: '14:00' },
    { label: '03:00 PM', value: '15:00' },
    { label: '04:00 PM', value: '16:00' },
    { label: '05:00 PM', value: '17:00' },
    { label: '06:00 PM', value: '18:00' },
    { label: '07:00 PM', value: '19:00' },
  ]);

  readonly selectedTime = signal<string>('');

  onTimeChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedTime.set(selectElement.value);
    this.clearError('time');
    this.unchangedOrderNotice.set('');
  }

  readonly customerEmail = signal<string>('');

  onEmailInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.customerEmail.set(inputElement.value);
    this.clearError('email');
    this.unchangedOrderNotice.set('');
  }

  readonly validationErrors = signal<OrderValidationErrors>({});
  readonly hasValidationErrors = computed(() => Object.keys(this.validationErrors()).length > 0);
  readonly generatedOrder = signal<GeneratedOrder | null>(null);
  readonly unchangedOrderNotice = signal<string>('');

  private getCurrentSnapshot(): OrderFormSnapshot {
    const deliveryType = this.selectedDeliveryType().trim();

    return {
      flavorValue: this.selectedFlavor().trim(),
      count: this.selectedCount(),
      deliveryType,
      deliveryAddress: deliveryType === 'entrega' ? this.deliveryAddress().trim() : '',
      date: this.selectedDate().trim(),
      time: this.selectedTime().trim(),
      email: this.customerEmail().trim(),
    };
  }

  private isSameAsGeneratedOrder(current: OrderFormSnapshot, existing: GeneratedOrder): boolean {
    return (
      current.flavorValue === existing.flavorValue &&
      current.count === existing.count &&
      current.deliveryType === existing.deliveryType &&
      current.deliveryAddress === existing.deliveryAddress &&
      current.date === existing.date &&
      current.time === existing.time &&
      current.email === existing.email
    );
  }

  private clearError(field: keyof OrderValidationErrors): void {
    const current = this.validationErrors();
    if (!(field in current)) {
      return;
    }

    const updated = { ...current };
    delete updated[field];
    this.validationErrors.set(updated);
  }

  private validateForm(snapshot: OrderFormSnapshot): OrderValidationErrors {
    const errors: OrderValidationErrors = {};
    const min = this.minDate();

    if (!snapshot.flavorValue) {
      errors.flavor = 'Selecciona un sabor de empanada.';
    }

    if (!Number.isFinite(snapshot.count) || snapshot.count < 1) {
      errors.count = 'Selecciona una cantidad válida (mínimo 1).';
    }

    if (snapshot.deliveryType !== 'recoger' && snapshot.deliveryType !== 'entrega') {
      errors.deliveryType = 'Selecciona un tipo de entrega.';
    }

    if (snapshot.deliveryType === 'entrega') {
      if (!snapshot.deliveryAddress) {
        errors.deliveryAddress = 'Ingresa la dirección de entrega.';
      } else if (snapshot.deliveryAddress.length < 5) {
        errors.deliveryAddress = 'Ingresa una dirección más detallada (mínimo 5 caracteres).';
      }
    }

    if (!snapshot.date) {
      errors.date = 'Selecciona una fecha.';
    } else if (snapshot.date < min) {
      errors.date = `La fecha no puede ser anterior a ${min}.`;
    }

    if (!snapshot.time) {
      errors.time = 'Selecciona una hora.';
    }

    if (!snapshot.email) {
      errors.email = 'Ingresa un correo electrónico.';
    } else if (!EMAIL_REGEX.test(snapshot.email)) {
      errors.email = 'Ingresa un correo electrónico válido (ejemplo: correo@ejemplo.com).';
    }

    return errors;
  }

  generateOrder(): void {
    const snapshot = this.getCurrentSnapshot();
    const errors = this.validateForm(snapshot);
    this.validationErrors.set(errors);

    if (Object.keys(errors).length > 0) {
      this.generatedOrder.set(null);
      this.unchangedOrderNotice.set('');
      return;
    }

    const existingOrder = this.generatedOrder();
    if (existingOrder && this.isSameAsGeneratedOrder(snapshot, existingOrder)) {
      this.unchangedOrderNotice.set(
        `Los datos del pedido no han cambiado. Se conserva la orden ${existingOrder.orderNumber}.`
      );
      return;
    }

    this.unchangedOrderNotice.set('');
    const totalPrice = snapshot.count * this.unitPrice;

    this.generatedOrder.set({
      orderNumber: createOrderNumber(),
      flavorValue: snapshot.flavorValue,
      flavorLabel: this.selectedFlavorLabel(),
      count: snapshot.count,
      unitPrice: this.unitPrice,
      totalPrice,
      deliveryType: snapshot.deliveryType,
      deliveryAddress: snapshot.deliveryAddress,
      date: snapshot.date,
      time: snapshot.time,
      email: snapshot.email,
    });
  }

  resetOrder(): void {
    this.selectedFlavor.set('');
    this.selectedCount.set(1);
    this.selectedDeliveryType.set('');
    this.deliveryAddress.set('');
    this.selectedDate.set('');
    this.selectedTime.set('');
    this.customerEmail.set('');
    this.validationErrors.set({});
    this.unchangedOrderNotice.set('');
    this.generatedOrder.set(null);
  }
}