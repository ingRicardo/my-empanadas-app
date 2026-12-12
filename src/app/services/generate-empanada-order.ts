import { isPlatformBrowser } from '@angular/common';
import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface EmpanadaOrderRecord extends EmpanadaOrderInsert {
  id: string;
  created_at: string;
}

export interface EmpanadaOrderInsert {
  order_number: string;
  customer_name: string;
  flavor_value: string;
  flavor_label: string;
  count: number;
  unit_price: number;
  total_price: number;
  delivery_type: string;
  delivery_address: string | null;
  order_date: string;
  order_time: string;
  customer_email: string;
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

  // SSR-safe client initialization (prevents Node 20 WebSocket errors during SSR)
  readonly client: SupabaseClient | null = this.isBrowser
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        realtime: {
          params: {
            eventsPerSecond: 0,
          },
        },
      })
    : null;

  async insertEmpanadaOrder(order: EmpanadaOrderInsert): Promise<void> {
    if (!this.client) {
      throw new Error('Supabase client is only available in the browser.');
    }

    const { error } = await this.client.from('empanada_orders').insert(order);

    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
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

  //empanada orders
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
}