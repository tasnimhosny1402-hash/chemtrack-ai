import { request } from '../workspace/workspace-api';

interface LocalizedName {
  name_ar: string;
  name_en: string;
}

export interface StockBalance extends LocalizedName {
  material_id: string;
  balance_kg: number;
  reserved_kg: number;
  available_kg: number;
}

export interface WarehouseInventory {
  warehouse: LocalizedName | null;
  materials: StockBalance[];
}

export interface MaterialInventory extends StockBalance {
  warehouse: LocalizedName;
  movements: {
    shipment_id: string;
    registration_number: string;
    quantity_kg: number;
    kind: 'receipt' | 'release' | 'delivery';
    reserved_delta_kg: number;
    moved_at: string;
    received_by: string;
  }[];
}

const path = 'warehouse/inventory';
export const inventoryApi = {
  list: () => request<WarehouseInventory>(path),
  material: (id: string) => request<MaterialInventory>(path + '/' + encodeURIComponent(id)),
};
