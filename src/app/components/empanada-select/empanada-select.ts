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
}
