import { Component, computed, inject, signal } from '@angular/core';
import {
  EmpanadaOrderRecord,
  EmpanadaOrderStatus,
  GenerateEmpanadaOrder,
} from '../../services/generate-empanada-order';

export interface EmpanadaOption {
  label: string;
  value: string;
}

export interface TimeSlotOption {
  label: string;
  value: string;
}

export interface OrderFormSnapshot {
  customerName: string;
  phoneNumber: string;
  flavorValue: string;
  count: number;
  deliveryType: string;
  deliveryAddress: string;
  date: string;
  time: string;
  email: string;
}

export interface GeneratedOrder extends OrderFormSnapshot {
  id?: number;
  customerId?: number;
  orderNumber: string;
  flavorLabel: string;
  unitPrice: number;
  totalPrice: number;
  status: EmpanadaOrderStatus;
}

export interface OrderValidationErrors {
  customerName?: string;
  phoneNumber?: string;
  flavor?: string;
  count?: string;
  deliveryType?: string;
  deliveryAddress?: string;
  date?: string;
  time?: string;
  email?: string;
}

const WEB3FORMS_ACCESS_KEY = '69afbcc4-881d-40ae-ab4a-9b96cc5f81b6';
const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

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
  private readonly orderService = inject(GenerateEmpanadaOrder);

  readonly unitPrice = 20;

  readonly customerName = signal<string>('');

  onCustomerNameInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.customerName.set(inputElement.value);
    this.clearError('customerName');
    this.unchangedOrderNotice.set('');
  }

  readonly phoneNumber = signal<string>('');

  onPhoneNumberInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.phoneNumber.set(inputElement.value);
    this.clearError('phoneNumber');
    this.unchangedOrderNotice.set('');
  }

  readonly flavors = signal<EmpanadaOption[]>([
    { label: 'Piña', value: 'pina' },
    { label: 'Manzana', value: 'manzana' },
    { label: 'Guayaba', value: 'guayaba' },
    { label: 'Camote', value: 'camote' },
    { label: 'Crema Pastelera', value: 'crema-pastelera' },
    { label: 'Cajeta', value: 'cajeta' },
    { label: 'Calabaza', value: 'Calabaza' },
    { label: 'Fresa', value: 'fresa' },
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
    { label: '09:30 AM', value: '09:30' },
    { label: '10:00 AM', value: '10:00' },
    { label: '10:30 AM', value: '10:30' },
    { label: '11:00 AM', value: '11:00' },
    { label: '11:30 AM', value: '11:30' },
    { label: '12:00 PM', value: '12:00' },
    { label: '12:30 PM', value: '12:30' },
    { label: '01:00 PM', value: '13:00' },
    { label: '01:30 PM', value: '13:30' },
    { label: '02:00 PM', value: '14:00' },
    { label: '02:30 PM', value: '14:30' },
    { label: '03:00 PM', value: '15:00' },
    { label: '03:30 PM', value: '15:30' },
    { label: '04:00 PM', value: '16:00' },
    { label: '04:30 PM', value: '16:30' },
    { label: '05:00 PM', value: '17:00' },
    { label: '05:30 PM', value: '17:30' },
    { label: '06:00 PM', value: '18:00' },
    { label: '06:30 PM', value: '18:30' },
    { label: '07:00 PM', value: '19:00' },
    { label: '07:30 PM', value: '19:30' },
    { label: '08:00 PM', value: '20:00' },
    { label: '08:30 PM', value: '20:30' },
    { label: '09:00 PM', value: '21:00' },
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
  readonly customerOrders = signal<GeneratedOrder[]>([]);
  readonly customerOrdersTotal = computed(() =>
    this.customerOrders()
      .filter((item) => item.status !== 'cerrado')
      .reduce((sum, item) => sum + item.totalPrice, 0)
  );
  readonly unchangedOrderNotice = signal<string>('');
  readonly isSendingEmail = signal<boolean>(false);
  readonly emailStatusMessage = signal<string>('');
  readonly emailStatusType = signal<'success' | 'error' | ''>('');

  private getCurrentSnapshot(): OrderFormSnapshot {
    const deliveryType = this.selectedDeliveryType().trim();

    return {
      customerName: this.customerName().trim(),
      phoneNumber: this.phoneNumber().trim(),
      flavorValue: this.selectedFlavor().trim(),
      count: this.selectedCount(),
      deliveryType,
      deliveryAddress: deliveryType === 'entrega' ? this.deliveryAddress().trim() : '',
      date: this.selectedDate().trim(),
      time: this.selectedTime().trim(),
      email: this.customerEmail().trim().toLowerCase(),
    };
  }

  private isSameAsGeneratedOrder(current: OrderFormSnapshot, existing: GeneratedOrder): boolean {
    return (
      current.customerName === existing.customerName &&
      current.phoneNumber === existing.phoneNumber &&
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

    if (!snapshot.customerName) {
      errors.customerName = 'Ingresa tu nombre.';
    } else if (snapshot.customerName.length < 2) {
      errors.customerName = 'Ingresa un nombre válido (mínimo 2 caracteres).';
    }

    if (!snapshot.phoneNumber) {
      errors.phoneNumber = 'Ingresa tu número de teléfono.';
    } else if (!PHONE_REGEX.test(snapshot.phoneNumber)) {
      errors.phoneNumber = 'Ingresa un número de teléfono válido.';
    }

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

  private async saveOrderToSupabase(order: GeneratedOrder): Promise<EmpanadaOrderRecord> {
    return this.orderService.insertEmpanadaOrder({
      order_number: order.orderNumber,
      customer_name: order.customerName,
      customer_email: order.email,
      phone_number: order.phoneNumber,
      flavor_value: order.flavorValue,
      flavor_label: order.flavorLabel,
      count: order.count,
      unit_price: order.unitPrice,
      total_price: order.totalPrice,
      delivery_type: order.deliveryType,
      delivery_address: order.deliveryType === 'entrega' ? order.deliveryAddress : null,
      order_date: order.date,
      order_time: order.time,
      status: order.status,
    });
  }

  private async sendOrderToWeb3Forms(order: GeneratedOrder): Promise<void> {
    const payload = {
      access_key: WEB3FORMS_ACCESS_KEY,
      subject: `Nuevo pedido de empanadas - ${order.orderNumber}`,
      from_name: 'Pedido de Empanadas',
      customer_name: order.customerName,
      phone_number: order.phoneNumber,
      email: order.email,
      order_number: order.orderNumber,
      flavor: order.flavorLabel,
      count: order.count,
      unit_price: `$${order.unitPrice}`,
      total_price: `$${order.totalPrice}`,
      delivery_type: order.deliveryType,
      delivery_address: order.deliveryType === 'entrega' ? order.deliveryAddress : 'N/A',
      order_date: order.date,
      order_time: order.time,
      status: order.status,
      message: [
        `Número de orden: ${order.orderNumber}`,
        `Cliente: ${order.customerName}`,
        `Teléfono: ${order.phoneNumber}`,
        `Sabor: ${order.flavorLabel}`,
        `Cantidad: ${order.count}`,
        `Precio unitario: $${order.unitPrice}`,
        `Total: $${order.count} × $${order.unitPrice} = $${order.totalPrice}`,
        `Tipo de entrega: ${order.deliveryType}`,
        order.deliveryType === 'entrega' ? `Dirección: ${order.deliveryAddress}` : null,
        `Fecha: ${order.date}`,
        `Hora: ${order.time}`,
        `Estatus: ${order.status}`,
        `Correo del cliente: ${order.email}`,
      ]
        .filter(Boolean)
        .join('\n'),
    };

    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as { success?: boolean; message?: string };

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'No se pudo enviar el correo mediante Web3Forms.');
    }
  }

  private async processOrderSideEffects(order: GeneratedOrder): Promise<void> {
    this.isSendingEmail.set(true);
    this.emailStatusMessage.set('Guardando pedido y enviando correo...');
    this.emailStatusType.set('');

    const [dbResult, emailResult] = await Promise.allSettled([
      this.saveOrderToSupabase(order),
      this.sendOrderToWeb3Forms(order),
    ]);

    const dbSaved = dbResult.status === 'fulfilled';
    const emailSent = emailResult.status === 'fulfilled';

    if (dbSaved) {
      const savedRecord = dbResult.value;
      const enrichedOrder: GeneratedOrder = {
        ...order,
        id: savedRecord.id,
        customerId: savedRecord.customer_id,
        phoneNumber: savedRecord.phone_number ?? order.phoneNumber,
        status: savedRecord.status ?? 'abierto',
      };
      this.generatedOrder.set(enrichedOrder);
      this.customerOrders.update((prev) => [enrichedOrder, ...prev]);
    }

    if (dbSaved && emailSent) {
      this.emailStatusType.set('success');
      this.emailStatusMessage.set(
        `Pedido ${order.orderNumber} guardado y correo enviado correctamente.`
      );
    } else if (dbSaved && !emailSent) {
      this.emailStatusType.set('error');
      this.emailStatusMessage.set(
        `Pedido ${order.orderNumber} guardado , pero falló el envío de correo.`
      );
    } else if (!dbSaved && emailSent) {
      this.emailStatusType.set('error');
      this.emailStatusMessage.set(
        `Correo enviado para ${order.orderNumber}, pero no se pudo guardar.`
      );
    } else {
      this.emailStatusType.set('error');
      this.emailStatusMessage.set(
        `No se pudo guardar el pedido ${order.orderNumber} ni enviar el correo.`
      );
    }

    this.isSendingEmail.set(false);
  }

  generateOrder(): void {
    if (this.isSendingEmail()) {
      return;
    }

    const snapshot = this.getCurrentSnapshot();
    const errors = this.validateForm(snapshot);
    this.validationErrors.set(errors);

    if (Object.keys(errors).length > 0) {
      this.generatedOrder.set(null);
      this.unchangedOrderNotice.set('');
      this.emailStatusMessage.set('');
      this.emailStatusType.set('');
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

    const newOrder: GeneratedOrder = {
      orderNumber: createOrderNumber(),
      customerName: snapshot.customerName,
      phoneNumber: snapshot.phoneNumber,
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
      status: 'abierto',
    };

    this.generatedOrder.set(newOrder);
    void this.processOrderSideEffects(newOrder);
  }

  addAnotherOrderForCustomer(): void {
    this.selectedFlavor.set('');
    this.selectedCount.set(1);
    this.selectedDeliveryType.set('');
    this.deliveryAddress.set('');
    this.selectedDate.set('');
    this.selectedTime.set('');
    this.validationErrors.set({});
    this.unchangedOrderNotice.set('');
    this.emailStatusMessage.set('');
    this.emailStatusType.set('');
    this.generatedOrder.set(null);
  }

  resetOrder(): void {
    this.customerName.set('');
    this.phoneNumber.set('');
    this.selectedFlavor.set('');
    this.selectedCount.set(1);
    this.selectedDeliveryType.set('');
    this.deliveryAddress.set('');
    this.selectedDate.set('');
    this.selectedTime.set('');
    this.customerEmail.set('');
    this.validationErrors.set({});
    this.unchangedOrderNotice.set('');
    this.emailStatusMessage.set('');
    this.emailStatusType.set('');
    this.generatedOrder.set(null);
    this.customerOrders.set([]);
  }
}