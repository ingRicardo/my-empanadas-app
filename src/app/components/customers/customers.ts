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
  EmpanadaCustomerRecord,
} from '../../services/generate-empanada-order';

export interface CustomerFormErrors {
  customerName?: string;
  customerEmail?: string;
  phoneNumber?: string;
}

@Component({
  selector: 'app-customers',
  imports: [],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Customers implements OnInit {
  private readonly orderService = inject(GenerateEmpanadaOrder);
  private readonly platformId = inject(PLATFORM_ID);

  // List & status state
  readonly customers = signal<EmpanadaCustomerRecord[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');

  // Form state (used for both creating and editing)
  readonly editingCustomerId = signal<number | null>(null);
  readonly isEditing = computed<boolean>(() => this.editingCustomerId() !== null);
  readonly customerName = signal<string>('');
  readonly customerEmail = signal<string>('');
  readonly phoneNumber = signal<string>('');
  readonly formErrors = signal<CustomerFormErrors>({});

  // Delete confirmation state
  readonly confirmingDeleteId = signal<number | null>(null);
  readonly deletingId = signal<number | null>(null);

  readonly filteredCustomers = computed<EmpanadaCustomerRecord[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) {
      return this.customers();
    }
    return this.customers().filter(
      (c) =>
        String(c.id).includes(q) ||
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_email.toLowerCase().includes(q) ||
        (c.phone_number ?? '').toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      void this.loadCustomers();
    }
  }

  async loadCustomers(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const list = await this.orderService.getEmpanadaCustomers();
      this.customers.set(list);
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudieron cargar los clientes.'
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onNameInput(event: Event): void {
    this.customerName.set((event.target as HTMLInputElement).value);
    this.formErrors.update((errs) => ({ ...errs, customerName: undefined }));
  }

  onEmailInput(event: Event): void {
    this.customerEmail.set((event.target as HTMLInputElement).value);
    this.formErrors.update((errs) => ({ ...errs, customerEmail: undefined }));
  }

  onPhoneInput(event: Event): void {
    this.phoneNumber.set((event.target as HTMLInputElement).value);
    this.formErrors.update((errs) => ({ ...errs, phoneNumber: undefined }));
  }

  startEdit(customer: EmpanadaCustomerRecord): void {
    this.confirmingDeleteId.set(null);
    this.editingCustomerId.set(customer.id);
    this.customerName.set(customer.customer_name);
    this.customerEmail.set(customer.customer_email);
    this.phoneNumber.set(customer.phone_number ?? '');
    this.formErrors.set({});
    this.errorMessage.set(null);
    this.statusMessage.set(null);
  }

  cancelEdit(): void {
    this.editingCustomerId.set(null);
    this.customerName.set('');
    this.customerEmail.set('');
    this.phoneNumber.set('');
    this.formErrors.set({});
  }

  private validateForm(): boolean {
    const errors: CustomerFormErrors = {};
    const name = this.customerName().trim();
    const email = this.customerEmail().trim();
    const phone = this.phoneNumber().trim();

    if (!name) {
      errors.customerName = 'El nombre es obligatorio.';
    }

    if (!email) {
      errors.customerEmail = 'El correo electrónico es obligatorio.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.customerEmail = 'Ingresa un correo electrónico válido.';
    }

    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      errors.phoneNumber = 'Ingresa un número de teléfono válido.';
    }

    this.formErrors.set(errors);
    return Object.keys(errors).length === 0;
  }

  async saveCustomer(): Promise<void> {
    if (this.isSaving()) {
      return;
    }

    if (!this.validateForm()) {
      return;
    }

    const payload = {
      customer_name: this.customerName().trim(),
      customer_email: this.customerEmail().trim().toLowerCase(),
      phone_number: this.phoneNumber().trim() || null,
    };

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    try {
      const editId = this.editingCustomerId();
      if (editId !== null) {
        const updated = await this.orderService.updateEmpanadaCustomer(editId, payload);
        this.customers.update((list) =>
          list.map((c) => (c.id === editId ? updated : c))
        );
        this.cancelEdit();
        this.statusMessage.set(
          `Cliente #${updated.id} actualizado y sincronizado en sus órdenes.`
        );
      } else {
        const created = await this.orderService.createEmpanadaCustomer(payload);
        this.customers.update((list) => [created, ...list]);
        this.cancelEdit();
        this.statusMessage.set(`Cliente #${created.id} creado correctamente.`);
      }
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo guardar el cliente.'
      );
    } finally {
      this.isSaving.set(false);
    }
  }

  requestDelete(customer: EmpanadaCustomerRecord): void {
    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.confirmingDeleteId.set(customer.id);
  }

  cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  async confirmDeleteCustomer(customer: EmpanadaCustomerRecord): Promise<void> {
    if (this.deletingId() === customer.id) {
      return;
    }

    this.confirmingDeleteId.set(null);
    this.deletingId.set(customer.id);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    try {
      await this.orderService.deleteEmpanadaCustomer(customer);
      this.customers.update((list) => list.filter((c) => c.id !== customer.id));
      if (this.editingCustomerId() === customer.id) {
        this.cancelEdit();
      }
      this.statusMessage.set('Cliente y sus órdenes eliminados.');
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el cliente.'
      );
    } finally {
      this.deletingId.set(null);
    }
  }
}