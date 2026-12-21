export type ProductCategoryId =
  | 'sembako-inti'
  | 'mie-bahan-masak'
  | 'minuman'
  | 'kebersihan'
  | 'pendukung-warung';

export interface ProductCategory {
  id: ProductCategoryId;
  code: string;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
}

export interface Product {
  id: string;
  categoryId: ProductCategoryId;
  subcategory: string;
  name: string;
  unit: string;
  price: number;
  originalPrice?: number;
  rating: number;
  sold: number;
  stock: number;
  icon: string;
  accentColor: string;
  bgColor: string;
  badge?: string;
  featured?: boolean;
  description: string;
}

export interface UserProfile {
  uid: string;
  nama: string;
  email: string;
  phone: string;
  nik: string;
  role: string;
  points: number;
  walletBalance: number;
  address?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface CartItem {
  productId: string;
  product: Product;
  quantity: number;
  selected: boolean;
}

export interface DeliveryAddress {
  label: string;
  recipientName: string;
  phone: string;
  address: string;
  notes?: string;
  lat: number;
  lng: number;
  distanceKm?: number;
}

export interface Voucher {
  code: string;
  title: string;
  description: string;
  discountType: 'percent' | 'fixed' | 'shipping';
  value: number;
  minPurchase: number;
  maxDiscount?: number;
}

export type ShippingOptionId = 'kurir-toko' | 'instan' | 'ambil-warung';

export interface ShippingOption {
  id: ShippingOptionId;
  name: string;
  description: string;
  fee: number;
  etaText: string;
  icon: string;
}

export type PaymentMethod = 'qris' | 'cash';

export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'packing'
  | 'delivering'
  | 'completed';

export interface OrderItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  quantity: number;
  icon: string;
  accentColor: string;
  bgColor: string;
}

export interface DriverInfo {
  name: string;
  vehicle: string;
  plateNumber: string;
  phone: string;
  etaMinutes: number;
  lat: number;
  lng: number;
  progress: number; // 0 to 1
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  items: OrderItem[];
  address: DeliveryAddress;
  shippingOption: ShippingOption;
  paymentMethod: PaymentMethod;
  paymentVerified: boolean;
  paymentCode?: string;
  cashAmount?: number;
  voucherCode?: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  createdAt: number;
  verifiedAt?: number;
  storeLocation: {
    name: string;
    address: string;
    lat: number;
    lng: number;
  };
  driver: DriverInfo;
}
