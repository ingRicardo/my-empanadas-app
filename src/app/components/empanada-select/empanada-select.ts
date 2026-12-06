import { Component, computed, signal } from '@angular/core';

export interface EmpanadaOption {
  label: string;
  value: string;
}

export interface TimeSlotOption {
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
  selector: 'app-empanada-select',
  imports: [],
  templateUrl: './empanada-select.html',
  styleUrl: './empanada-select.css',
})
export class EmpanadaSelect {
  readonly flavors = signal<EmpanadaOption[]>([
    { label: 'Piña', value: 'pina' },
    { label: 'Manzana', value: 'manzana' },
    { label: 'Guayaba', value: 'guayaba' },
    { label: 'Camote', value: 'camote' },
    { label: 'Crema Pastelera', value: 'crema-pastelera' },
  ]);

  readonly selectedFlavor = signal<string>('');

  onFlavorChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedFlavor.set(selectElement.value);
  }

  readonly counts = signal<number[]>([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
    27, 28, 29, 30,
  ]);
  readonly selectedCount = signal<number>(1);

  onCountChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedCount.set(Number(selectElement.value));
  }

  readonly selectedDeliveryType = signal<string>('');
  readonly deliveryAddress = signal<string>('');

  onDeliveryTypeChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    const nextType = selectElement.value;
    this.selectedDeliveryType.set(nextType);

    if (nextType !== 'entrega') {
      this.deliveryAddress.set('');
    }
  }

  onDeliveryAddressInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.deliveryAddress.set(inputElement.value);
  }

  readonly minDate = computed(() => formatLocalDate(new Date()));
  readonly selectedDate = signal<string>('');

  onDateChange(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.selectedDate.set(inputElement.value);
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
  }

  readonly customerEmail = signal<string>('');

  onEmailInput(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    this.customerEmail.set(inputElement.value);
  }
}