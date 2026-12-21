import { isPlatformBrowser } from '@angular/common';
import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type EmpanadaOrderStatus = 'abierto' | 'cerrado';

export interface EmpanadaCustomerRecord {
  id: number;
  customer_name: string;
  customer_email: string;
  phone_number?: string | null;
  created_at: string;
}

export interface EmpanadaCustomerInput {
  customer_name: string;
  customer_email: string;
  phone_number?: string | null;
}

export interface EmpanadaOrderRecord extends EmpanadaOrderInsert {
  id: number;
  customer_id: number;
  phone_number?: string | null;
  status: EmpanadaOrderStatus;
  created_at: string;
}

export interface EmpanadaOrderInsert {
  customer_id?: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  phone_number?: string | null;
  flavor_value: string;
  flavor_label: string;
  count: number;
  unit_price: number;
  total_price: number;
  delivery_type: string;
  delivery_address: string | null;
  order_date: string;
  order_time: string;
  status?: EmpanadaOrderStatus;
}

export interface EmpanadaOrderLineItemInput {
  flavor_value: string;
  flavor_label: string;
  count: number;
  unit_price: number;
  total_price: number;
}

export interface MultiFlavorEmpanadaOrderInput {
  order_number: string;
  customer_name: string;
  customer_email: string;
  phone_number?: string | null;
  items: EmpanadaOrderLineItemInput[];
  delivery_type: string;
  delivery_address: string | null;
  order_date: string;
  order_time: string;
  status?: EmpanadaOrderStatus;
}

export interface EmpanadaDailyBatchRecord {
  id: number;
  batch_date: string;
  flavor_value: string;
  flavor_label: string;
  made_count: number;
  sold_count: number;
  unit_price?: number;
  created_at: string;
  updated_at: string;
}

export interface EmpanadaDailyBatchInput {
  batch_date: string;
  flavor_value: string;
  flavor_label: string;
  made_count: number;
  sold_count?: number;
  unit_price?: number;
}

export interface CakeOrderInsert {
  order_number: string;
  bread_flavor: string;
  filling_flavor: string;
  size_string: string;
  shape: string;
  design: string | null;
  quantity: number;
  type_of_delivery: string;
  delivery_address: string | null;
  date_of_delivery: string;
  time_of_delivery: string;
  customer_email: string;
  unit_price: number;
}

export interface CakeOrderRecord extends CakeOrderInsert {
  id: string;
  total_price: number;
  status: string;
  created_at: string;
}

const SUPABASE_URL = 'https://dgyboplrbvdtkwecupcp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Ve9dd617sJ88bqDuqPISfA_TLPIA8Er';

@Injectable({
  providedIn: 'root',
})
export class GenerateEmpanadaOrder {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly client: SupabaseClient | null = this.isBrowser
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        realtime: {
          params: {
            eventsPerSecond: 0,
          },
        },
      })
    : null;

  async getEmpanadaCustomers(): Promise<EmpanadaCustomerRecord[]> {
    if (!this.client) {
      return [];
    }

    const { data, error } = await this.client
      .from('empanada_customers')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      throw new Error(`Error al cargar clientes: ${error.message}`);
    }

    return (data ?? []) as EmpanadaCustomerRecord[];
  }

  async createEmpanadaCustomer(
    input: EmpanadaCustomerInput
  ): Promise<EmpanadaCustomerRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const normalizedName = input.customer_name.trim();
    const normalizedEmail = input.customer_email.trim().toLowerCase();
    const normalizedPhone = input.phone_number?.trim() || null;

    const { data, error } = await this.client
      .from('empanada_customers')
      .insert({
        customer_name: normalizedName,
        customer_email: normalizedEmail,
        phone_number: normalizedPhone,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Error al crear cliente: ${error.message}`);
    }

    return data as EmpanadaCustomerRecord;
  }

  async updateEmpanadaCustomer(
    customerId: number,
    input: EmpanadaCustomerInput
  ): Promise<EmpanadaCustomerRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const normalizedName = input.customer_name.trim();
    const normalizedEmail = input.customer_email.trim().toLowerCase();
    const normalizedPhone = input.phone_number?.trim() || null;

    // Fetch existing customer so we can also catch legacy orders matched by previous email
    const { data: existingCustomer } = await this.client
      .from('empanada_customers')
      .select('customer_email')
      .eq('id', customerId)
      .maybeSingle();

    const { data, error } = await this.client
      .from('empanada_customers')
      .update({
        customer_name: normalizedName,
        customer_email: normalizedEmail,
        phone_number: normalizedPhone,
      })
      .eq('id', customerId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al actualizar cliente: ${error.message}`);
    }

    const updatedCustomer = data as EmpanadaCustomerRecord;

    // empanada_orders does not have a phone_number column; phone is hydrated from empanada_customers
    const orderSyncPayload = {
      customer_name: updatedCustomer.customer_name,
      customer_email: updatedCustomer.customer_email,
    };

    const { error: syncByIdError } = await this.client
      .from('empanada_orders')
      .update(orderSyncPayload)
      .eq('customer_id', customerId);

    if (syncByIdError) {
      throw new Error(
        `Cliente actualizado, pero falló sincronizar órdenes: ${syncByIdError.message}`
      );
    }

    const previousEmail = existingCustomer?.customer_email?.trim().toLowerCase();
    if (previousEmail && previousEmail !== normalizedEmail) {
      const { error: syncByEmailError } = await this.client
        .from('empanada_orders')
        .update(orderSyncPayload)
        .ilike('customer_email', previousEmail);

      if (syncByEmailError) {
        throw new Error(
          `Cliente actualizado, pero falló sincronizar órdenes por correo anterior: ${syncByEmailError.message}`
        );
      }
    }

    return updatedCustomer;
  }

  async deleteEmpanadaCustomer(
    customer: Pick<EmpanadaCustomerRecord, 'id' | 'customer_email'>
  ): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { error: deleteByIdError } = await this.client
      .from('empanada_orders')
      .delete()
      .eq('customer_id', customer.id);

    if (deleteByIdError) {
      throw new Error(
        `Error al eliminar órdenes del cliente: ${deleteByIdError.message}`
      );
    }

    const normalizedEmail = customer.customer_email?.trim().toLowerCase();
    if (normalizedEmail) {
      const { error: deleteByEmailError } = await this.client
        .from('empanada_orders')
        .delete()
        .ilike('customer_email', normalizedEmail);

      if (deleteByEmailError) {
        throw new Error(
          `Error al eliminar órdenes relacionadas por correo: ${deleteByEmailError.message}`
        );
      }
    }

    const { error: deleteCustomerError } = await this.client
      .from('empanada_customers')
      .delete()
      .eq('id', customer.id);

    if (deleteCustomerError) {
      throw new Error(`Error al eliminar cliente: ${deleteCustomerError.message}`);
    }
  }

  async upsertEmpanadaCustomer(
    customerName: string,
    customerEmail: string,
    phoneNumber?: string | null
  ): Promise<EmpanadaCustomerRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const normalizedEmail = customerEmail.trim().toLowerCase();
    const normalizedName = customerName.trim();
    const normalizedPhone = phoneNumber?.trim() || null;

    const recordToSave: {
      customer_name: string;
      customer_email: string;
      phone_number?: string | null;
    } = {
      customer_name: normalizedName,
      customer_email: normalizedEmail,
    };

    if (normalizedPhone !== null) {
      recordToSave.phone_number = normalizedPhone;
    }

    const { data, error } = await this.client
      .from('empanada_customers')
      .upsert(recordToSave, {
        onConflict: 'customer_email',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Error al guardar cliente: ${error.message}`);
    }

    return data as EmpanadaCustomerRecord;
  }

  async insertEmpanadaOrder(order: EmpanadaOrderInsert): Promise<EmpanadaOrderRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const customer = await this.upsertEmpanadaCustomer(
      order.customer_name,
      order.customer_email,
      order.phone_number
    );

    const resolvedPhone =
      order.phone_number?.trim() || customer.phone_number?.trim() || null;

    const payload: EmpanadaOrderInsert = {
      customer_id: customer.id,
      order_number: order.order_number,
      customer_name: customer.customer_name,
      customer_email: customer.customer_email,
      flavor_value: order.flavor_value,
      flavor_label: order.flavor_label,
      count: order.count,
      unit_price: order.unit_price,
      total_price: order.total_price,
      delivery_type: order.delivery_type,
      delivery_address: order.delivery_address,
      order_date: order.order_date,
      order_time: order.order_time,
      status: order.status ?? 'abierto',
    };

    const { data, error } = await this.client
      .from('empanada_orders')
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
    }

    return {
      ...(data as EmpanadaOrderRecord),
      phone_number: resolvedPhone,
    };
  }

  async insertMultiFlavorEmpanadaOrder(
    order: MultiFlavorEmpanadaOrderInput
  ): Promise<EmpanadaOrderRecord[]> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    if (!order.items || order.items.length === 0) {
      throw new Error('Agrega al menos un sabor con cantidad mayor a 0.');
    }

    const customer = await this.upsertEmpanadaCustomer(
      order.customer_name,
      order.customer_email,
      order.phone_number
    );

    const resolvedPhone =
      order.phone_number?.trim() || customer.phone_number?.trim() || null;

    const payloads: EmpanadaOrderInsert[] = order.items.map((item) => ({
      customer_id: customer.id,
      order_number: order.order_number,
      customer_name: customer.customer_name,
      customer_email: customer.customer_email,
      flavor_value: item.flavor_value,
      flavor_label: item.flavor_label,
      count: item.count,
      unit_price: item.unit_price,
      total_price: item.total_price,
      delivery_type: order.delivery_type,
      delivery_address: order.delivery_address,
      order_date: order.order_date,
      order_time: order.order_time,
      status: order.status ?? 'abierto',
    }));

    const { data, error } = await this.client
      .from('empanada_orders')
      .insert(payloads)
      .select();

    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
    }

    return ((data ?? []) as EmpanadaOrderRecord[]).map((row) => ({
      ...row,
      phone_number: resolvedPhone,
    }));
  }

  async updateEmpanadaOrderStatus(
    orderId: number,
    status: EmpanadaOrderStatus
  ): Promise<EmpanadaOrderRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { data, error } = await this.client
      .from('empanada_orders')
      .update({ status })
      .eq('id', orderId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al actualizar estatus: ${error.message}`);
    }

    return data as EmpanadaOrderRecord;
  }

  async deleteEmpanadaOrder(orderId: number): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { error } = await this.client
      .from('empanada_orders')
      .delete()
      .eq('id', orderId);

    if (error) {
      throw new Error(`Error al eliminar el pedido: ${error.message}`);
    }
  }

  async deleteEmpanadaOrderBundle(
    orderIds: number[],
    orderNumber?: string | null
  ): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    if (orderIds.length > 0) {
      const { error } = await this.client
        .from('empanada_orders')
        .delete()
        .in('id', orderIds);

      if (error) {
        throw new Error(`Error al eliminar la orden: ${error.message}`);
      }
      return;
    }

    const cleanOrderNumber = orderNumber?.trim();
    if (cleanOrderNumber) {
      const { error } = await this.client
        .from('empanada_orders')
        .delete()
        .eq('order_number', cleanOrderNumber);

      if (error) {
        throw new Error(`Error al eliminar la orden ${cleanOrderNumber}: ${error.message}`);
      }
    }
  }

  async deleteOrdersByCustomer(
    orderIds: number[],
    customerId?: number | null,
    customerEmail?: string | null
  ): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    if (orderIds.length > 0) {
      const { error } = await this.client
        .from('empanada_orders')
        .delete()
        .in('id', orderIds);

      if (error) {
        throw new Error(`Error al eliminar los pedidos del cliente: ${error.message}`);
      }
      return;
    }

    if (customerId !== null && customerId !== undefined) {
      const { error } = await this.client
        .from('empanada_orders')
        .delete()
        .eq('customer_id', customerId);

      if (error) {
        throw new Error(`Error al eliminar los pedidos del cliente: ${error.message}`);
      }
      return;
    }

    const normalizedEmail = customerEmail?.trim().toLowerCase();
    if (normalizedEmail && normalizedEmail !== '—') {
      const { error } = await this.client
        .from('empanada_orders')
        .delete()
        .ilike('customer_email', normalizedEmail);

      if (error) {
        throw new Error(`Error al eliminar los pedidos del cliente: ${error.message}`);
      }
    }
  }

  async insertCakeOrder(order: CakeOrderInsert): Promise<CakeOrderRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { data, error } = await this.client
      .from('cake_orders')
      .insert(order)
      .select()
      .single();

    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
    }

    return data as CakeOrderRecord;
  }

  async getEmpanadaOrders(): Promise<EmpanadaOrderRecord[]> {
    if (!this.client) {
      return [];
    }

    const { data, error } = await this.client
      .from('empanada_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error al cargar pedidos de empanadas: ${error.message}`);
    }

    const orders = (data ?? []) as EmpanadaOrderRecord[];

    const { data: customersData, error: customersError } = await this.client
      .from('empanada_customers')
      .select('id, customer_email, phone_number');

    if (customersError || !customersData) {
      return orders;
    }

    const phoneById = new Map<number, string | null>();
    const phoneByEmail = new Map<string, string | null>();

    for (const cust of customersData as Array<{
      id: number;
      customer_email: string;
      phone_number?: string | null;
    }>) {
      const phone = cust.phone_number?.trim() || null;
      phoneById.set(cust.id, phone);
      if (cust.customer_email) {
        phoneByEmail.set(cust.customer_email.trim().toLowerCase(), phone);
      }
    }

    return orders.map((order) => ({
      ...order,
      phone_number:
        order.phone_number?.trim() ||
        phoneById.get(order.customer_id) ||
        phoneByEmail.get(order.customer_email?.trim().toLowerCase() ?? '') ||
        null,
    }));
  }

  async getOrdersByCustomerEmail(email: string): Promise<EmpanadaOrderRecord[]> {
    if (!this.client) {
      return [];
    }

    const { data, error } = await this.client
      .from('empanada_orders')
      .select('*')
      .eq('customer_email', email.trim().toLowerCase())
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error al cargar pedidos del cliente: ${error.message}`);
    }

    return (data ?? []) as EmpanadaOrderRecord[];
  }

  async getDailyBatchesByDate(batchDate: string): Promise<EmpanadaDailyBatchRecord[]> {
    if (!this.client) {
      return [];
    }

    const { data, error } = await this.client
      .from('empanada_daily_batches')
      .select('*')
      .eq('batch_date', batchDate)
      .order('flavor_label', { ascending: true });

    if (error) {
      throw new Error(`Error al cargar lotes del día: ${error.message}`);
    }

    return (data ?? []) as EmpanadaDailyBatchRecord[];
  }

  async upsertDailyBatch(input: EmpanadaDailyBatchInput): Promise<EmpanadaDailyBatchRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const madeCount = Math.max(0, Math.floor(Number(input.made_count) || 0));
    const soldCount = Math.max(0, Math.floor(Number(input.sold_count) || 0));

    const { data, error } = await this.client
      .from('empanada_daily_batches')
      .upsert(
        {
          batch_date: input.batch_date,
          flavor_value: input.flavor_value.trim(),
          flavor_label: input.flavor_label.trim(),
          made_count: madeCount,
          sold_count: soldCount,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'batch_date,flavor_value',
        }
      )
      .select()
      .single();

    if (error) {
      throw new Error(`Error al guardar lote del día: ${error.message}`);
    }

    return data as EmpanadaDailyBatchRecord;
  }

  async updateDailyBatchSoldCount(
    batchId: number,
    soldCount: number
  ): Promise<EmpanadaDailyBatchRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const normalizedSold = Math.max(0, Math.floor(Number(soldCount) || 0));

    const { data, error } = await this.client
      .from('empanada_daily_batches')
      .update({
        sold_count: normalizedSold,
        updated_at: new Date().toISOString(),
      })
      .eq('id', batchId)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al actualizar piezas vendidas: ${error.message}`);
    }

    return data as EmpanadaDailyBatchRecord;
  }

  async deleteDailyBatch(batchId: number): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { error } = await this.client
      .from('empanada_daily_batches')
      .delete()
      .eq('id', batchId);

    if (error) {
      throw new Error(`Error al eliminar lote del día: ${error.message}`);
    }
  }

  async deleteDailyBatchesByDate(batchDate: string): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { error } = await this.client
      .from('empanada_daily_batches')
      .delete()
      .eq('batch_date', batchDate);

    if (error) {
      throw new Error(`Error al eliminar el lote completo del día: ${error.message}`);
    }
  }
}