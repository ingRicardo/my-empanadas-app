import { isPlatformBrowser } from '@angular/common';
import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type EmpanadaOrderStatus = 'abierto' | 'cerrado';

export interface EmpanadaCustomerRecord {
  id: number;
  customer_name: string;
  customer_email: string;
  created_at: string;
}

export interface EmpanadaOrderRecord extends EmpanadaOrderInsert {
  id: number;
  customer_id: number;
  status: EmpanadaOrderStatus;
  created_at: string;
}

export interface EmpanadaOrderInsert {
  customer_id?: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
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

  async upsertEmpanadaCustomer(
    customerName: string,
    customerEmail: string
  ): Promise<EmpanadaCustomerRecord> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const normalizedEmail = customerEmail.trim().toLowerCase();
    const normalizedName = customerName.trim();

    const { data, error } = await this.client
      .from('empanada_customers')
      .upsert(
        {
          customer_name: normalizedName,
          customer_email: normalizedEmail,
        },
        {
          onConflict: 'customer_email',
        }
      )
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
      order.customer_email
    );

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

    return data as EmpanadaOrderRecord;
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

    return (data ?? []) as EmpanadaOrderRecord[];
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
}