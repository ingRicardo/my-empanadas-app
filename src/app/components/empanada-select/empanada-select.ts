import { Component, signal } from '@angular/core';

export interface EmpanadaOption {
  label: string;
  value: string;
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

  readonly counts = signal<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
  readonly selectedCount = signal<number>(1);

  onCountChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedCount.set(Number(selectElement.value));
  }
  selectedDeliveryType = signal<string>('');

  onDeliveryTypeChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedDeliveryType.set(selectElement.value);
  }

}
