import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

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

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly supabaseUrl = 'https://dgyboplrbvdtkwecupcp.supabase.co';
  private readonly supabaseAnonKey = 'sb_publishable_Ve9dd617sJ88bqDuqPISfA_TLPIA8Er';

  private client: SupabaseClient | null = null;

  constructor() {
    // Only instantiate SupabaseClient in the browser to avoid Node 20 SSR WebSocket errors
    if (isPlatformBrowser(this.platformId)) {
      this.client = createClient(this.supabaseUrl, this.supabaseAnonKey);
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
      throw new Error(error.message);
    }

    return data as CakeOrderRecord;
  }
  async getCakeOrders(): Promise<CakeOrderRecord[]> {
    if (!this.client) {
      return [];
    }

    const { data, error } = await this.client
      .from('cake_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error al cargar pedidos de pasteles: ${error.message}`);
    }

    return (data ?? []) as CakeOrderRecord[];
  }

}