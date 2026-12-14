import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  EmpanadaCustomerRecord,
  GenerateEmpanadaOrder,
} from '../../services/generate-empanada-order';

interface CustomerFormErrors {
  customerName?: string;
  customerEmail?: string;
  phoneNumber?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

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

  readonly customers = signal<EmpanadaCustomerRecord[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly confirmingDeleteId = signal<number | null>(null);
  readonly deletingId = signal<number | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly searchQuery = signal<string>('');

  // Form state for Create / Edit
  readonly editingCustomerId = signal<number | null>(null);
  readonly customerName = signal<string>('');
  readonly customerEmail = signal<string>('');
  readonly phoneNumber = signal<string>('');
  readonly formErrors = signal<CustomerFormErrors>({});

  readonly isEditing = computed(() => this.editingCustomerId() !== null);

  readonly filteredCustomers = computed<EmpanadaCustomerRecord[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return this.customers();
    }

    return this.customers().filter(
      (customer) =>
        String(customer.id).includes(query) ||
        customer.customer_name.toLowerCase().includes(query) ||
        customer.customer_email.toLowerCase().includes(query) ||
        (customer.phone_number ?? '').toLowerCase().includes(query)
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
      const data = await this.orderService.getEmpanadaCustomers();
      this.customers.set(data);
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
    this.clearError('customerName');
  }

  onEmailInput(event: Event): void {
    this.customerEmail.set((event.target as HTMLInputElement).value);
    this.clearError('customerEmail');
  }

  onPhoneInput(event: Event): void {
    this.phoneNumber.set((event.target as HTMLInputElement).value);
    this.clearError('phoneNumber');
  }

  startEdit(customer: EmpanadaCustomerRecord): void {
    this.confirmingDeleteId.set(null);
    this.editingCustomerId.set(customer.id);
    this.customerName.set(customer.customer_name ?? '');
    this.customerEmail.set(customer.customer_email ?? '');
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

  requestDelete(customer: EmpanadaCustomerRecord): void {
    if (this.deletingId() !== null) {
      return;
    }
    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.confirmingDeleteId.set(customer.id);
  }

  cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  async saveCustomer(): Promise<void> {
    if (this.isSaving()) {
      return;
    }

    const name = this.customerName().trim();
    const email = this.customerEmail().trim().toLowerCase();
    const phone = this.phoneNumber().trim();

    const errors = this.validate(name, email, phone);
    this.formErrors.set(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    const editingId = this.editingCustomerId();

    try {
      if (editingId !== null) {
        const updated = await this.orderService.updateEmpanadaCustomer(editingId, {
          customer_name: name,
          customer_email: email,
          phone_number: phone || null,
        });

        this.customers.update((list) =>
          list.map((item) => (item.id === editingId ? updated : item))
        );
        this.statusMessage.set(`Cliente #${editingId} actualizado correctamente.`);
        this.cancelEdit();
      } else {
        const created = await this.orderService.createEmpanadaCustomer({
          customer_name: name,
          customer_email: email,
          phone_number: phone || null,
        });

        this.customers.update((list) => [created, ...list]);
        this.statusMessage.set(`Cliente "${created.customer_name}" creado correctamente.`);
        this.cancelEdit();
      }
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo guardar el cliente.'
      );
    } finally {
      this.isSaving.set(false);
    }
  }

  async confirmDeleteCustomer(customer: EmpanadaCustomerRecord): Promise<void> {
    if (this.deletingId() !== null) {
      return;
    }

    this.deletingId.set(customer.id);
    this.confirmingDeleteId.set(null);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    try {
      await this.orderService.deleteEmpanadaCustomer(customer);
      this.customers.update((list) => list.filter((item) => item.id !== customer.id));
      if (this.editingCustomerId() === customer.id) {
        this.cancelEdit();
      }
      this.statusMessage.set(
        `Cliente #${customer.id} (${customer.customer_name}) y todas sus órdenes relacionadas fueron eliminados.`
      );
    } catch (err: unknown) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'No se pudo eliminar el cliente.'
      );
    } finally {
      this.deletingId.set(null);
    }
  }

  private clearError(field: keyof CustomerFormErrors): void {
    const current = this.formErrors();
    if (!(field in current)) {
      return;
    }
    const next = { ...current };
    delete next[field];
    this.formErrors.set(next);
  }

  private validate(
    name: string,
    email: string,
    phone: string
  ): CustomerFormErrors {
    const errors: CustomerFormErrors = {};

    if (!name || name.length < 2) {
      errors.customerName = 'Ingresa un nombre válido (mínimo 2 caracteres).';
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      errors.customerEmail = 'Ingresa un correo electrónico válido.';
    }

    if (phone && !PHONE_REGEX.test(phone)) {
      errors.phoneNumber = 'Ingresa un número de teléfono válido.';
    }

    return errors;
  }
}