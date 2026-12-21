import { Service, inject } from '@angular/core';
import { get, ref, set, update, onValue } from 'firebase/database';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from './auth.service';
import {
  CATALOG_PRODUCTS,
  PRODUCT_CATEGORIES,
  SHIPPING_OPTIONS,
  VOUCHERS,
  WARUNK_STORE,
} from './catalog-data';
import { database } from './firebase.service';
import {
  CartItem,
  DeliveryAddress,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  ShippingOption,
  Voucher,
} from './models/warunk.models';

const CART_KEY = 'warunk_cart';
const WISHLIST_KEY = 'warunk_wishlist';
const ADDRESS_KEY = 'warunk_delivery_address';
const ORDERS_KEY = 'warunk_orders';
const SHIPPING_KEY = 'warunk_shipping_option';
const VOUCHER_KEY = 'warunk_selected_voucher';

@Service()
export class WarunkService {
  private authService = inject(AuthService);

  readonly store = WARUNK_STORE;
  readonly categories: ProductCategory[] = PRODUCT_CATEGORIES;
  readonly products: Product[] = CATALOG_PRODUCTS;
  readonly shippingOptions: ShippingOption[] = SHIPPING_OPTIONS;
  readonly vouchers: Voucher[] = VOUCHERS;

  private cartSubject = new BehaviorSubject<CartItem[]>(this.loadCart());
  readonly cart$ = this.cartSubject.asObservable();

  private wishlistSubject = new BehaviorSubject<string[]>(this.loadWishlist());
  readonly wishlist$ = this.wishlistSubject.asObservable();

  private addressSubject = new BehaviorSubject<DeliveryAddress>(this.loadAddress());
  readonly address$ = this.addressSubject.asObservable();

  private ordersSubject = new BehaviorSubject<Order[]>(this.loadOrders());
  readonly orders$ = this.ordersSubject.asObservable();

  private shippingOptionSubject = new BehaviorSubject<ShippingOption>(this.loadShippingOption());
  readonly shippingOption$ = this.shippingOptionSubject.asObservable();

  private voucherSubject = new BehaviorSubject<Voucher | null>(this.loadVoucher());
  readonly voucher$ = this.voucherSubject.asObservable();

  private activeOrderIdSubject = new BehaviorSubject<string | null>(null);
  readonly activeOrderId$ = this.activeOrderIdSubject.asObservable();

  private pendingSearchQuery = '';

  // Listener realtime Firebase
  private stopCartListener?: () => void;
  private stopWishlistListener?: () => void;

  private activeUid: string | null = null;

  constructor() {
    this.authService.currentUser$.subscribe((user) => {
      if (user) {
        this.syncFromFirebase(user.uid);
        const currentAddr = this.addressSubject.value;
        if (!currentAddr.recipientName || currentAddr.recipientName === 'Pelanggan Warunk') {
          this.setDeliveryAddress({
            ...currentAddr,
            recipientName: user.nama,
            phone: user.phone || currentAddr.phone,
          });
        }
      }
    });

    // Seed katalog awal ke Firebase secara ringan (tidak memblokir UI)
    this.seedCatalogIfNeeded();
  }

  // ===== Search Handoff (Home -> Catalog) =====
  setPendingSearch(query: string) {
    this.pendingSearchQuery = query;
  }

  consumePendingSearch(): string {
    const q = this.pendingSearchQuery;
    this.pendingSearchQuery = '';
    return q;
  }

  // ===== Helpers Produk =====
  getProductById(id: string): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  getCategoryById(id: string): ProductCategory | undefined {
    return this.categories.find((c) => c.id === id);
  }

  getFeaturedProducts(): Product[] {
    return this.products.filter((p) => p.featured);
  }

  formatRupiah(amount: number): string {
    return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
  }

  // ===== Keranjang =====
  get cartItems(): CartItem[] {
    return this.cartSubject.value;
  }

  get selectedCartItems(): CartItem[] {
    return this.cartSubject.value.filter((item) => item.selected);
  }

  get cartCount(): number {
    return this.cartSubject.value.reduce((acc, item) => acc + item.quantity, 0);
  }

  getItemQuantityInCart(productId: string): number {
    return this.cartSubject.value.find((i) => i.productId === productId)?.quantity || 0;
  }

  addToCart(product: Product, qty = 1): void {
    const items = [...this.cartSubject.value];
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + qty);
      existing.selected = true;
    } else {
      items.push({ productId: product.id, product, quantity: qty, selected: true });
    }
    this.saveCart(items);
  }

  updateCartQuantity(productId: string, delta: number): void {
    const items = this.cartSubject.value
      .map((item) => {
        if (item.productId !== productId) {
          return item;
        }
        const nextQty = item.quantity + delta;
        return { ...item, quantity: Math.min(item.product.stock, nextQty) };
      })
      .filter((item) => item.quantity > 0);
    this.saveCart(items);
  }

  toggleCartItemSelected(productId: string): void {
    const items = this.cartSubject.value.map((item) =>
      item.productId === productId ? { ...item, selected: !item.selected } : item
    );
    this.saveCart(items);
  }

  setAllCartSelected(selected: boolean): void {
    const items = this.cartSubject.value.map((item) => ({ ...item, selected }));
    this.saveCart(items);
  }

  removeFromCart(productId: string): void {
    const items = this.cartSubject.value.filter((item) => item.productId !== productId);
    this.saveCart(items);
  }

  clearSelectedCartItems(): void {
    const items = this.cartSubject.value.filter((item) => !item.selected);
    this.saveCart(items);
  }

  // ===== Wishlist =====
  get wishlistIds(): string[] {
    return this.wishlistSubject.value;
  }

  get wishlistProducts(): Product[] {
    return this.wishlistSubject.value
      .map((id) => this.getProductById(id))
      .filter((p): p is Product => !!p);
  }

  isWishlisted(productId: string): boolean {
    return this.wishlistSubject.value.includes(productId);
  }

  toggleWishlist(productId: string): boolean {
    const current = [...this.wishlistSubject.value];
    const idx = current.indexOf(productId);
    let added = false;
    if (idx >= 0) {
      current.splice(idx, 1);
      added = false;
    } else {
      current.unshift(productId);
      added = true;
    }
    this.saveWishlist(current);
    return added;
  }

  // ===== Voucher & Ongkir & Harga =====
  get selectedVoucher(): Voucher | null {
    return this.voucherSubject.value;
  }

  applyVoucher(voucher: Voucher | null): { ok: boolean; message: string } {
    if (!voucher) {
      this.voucherSubject.next(null);
      localStorage.removeItem(VOUCHER_KEY);
      return { ok: true, message: 'Voucher dilepas.' };
    }
    const subtotal = this.getSelectedSubtotal();
    if (subtotal < voucher.minPurchase) {
      return {
        ok: false,
        message: `Minimal belanja ${this.formatRupiah(voucher.minPurchase)} untuk memakai voucher ini.`,
      };
    }
    this.voucherSubject.next(voucher);
    localStorage.setItem(VOUCHER_KEY, JSON.stringify(voucher));
    return { ok: true, message: `Voucher ${voucher.code} berhasil diterapkan!` };
  }

  get shippingOption(): ShippingOption {
    return this.shippingOptionSubject.value;
  }

  setShippingOption(option: ShippingOption): void {
    this.shippingOptionSubject.next(option);
    localStorage.setItem(SHIPPING_KEY, JSON.stringify(option));
  }

  getSelectedSubtotal(): number {
    return this.selectedCartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  }

  getDiscountAmount(subtotal: number, shippingFee: number): number {
    const v = this.voucherSubject.value;
    if (!v || subtotal < v.minPurchase) {
      return 0;
    }
    if (v.discountType === 'percent') {
      const raw = (subtotal * v.value) / 100;
      return v.maxDiscount ? Math.min(raw, v.maxDiscount) : raw;
    }
    if (v.discountType === 'shipping') {
      return Math.min(shippingFee, v.value);
    }
    return Math.min(subtotal, v.value);
  }

  getCheckoutTotals() {
    const subtotal = this.getSelectedSubtotal();
    const shippingFee = this.shippingOptionSubject.value.fee;
    const discount = this.getDiscountAmount(subtotal, shippingFee);
    const total = Math.max(0, subtotal + shippingFee - discount);
    return { subtotal, shippingFee, discount, total };
  }

  // ===== Alamat Pengiriman =====
  get deliveryAddress(): DeliveryAddress {
    return this.addressSubject.value;
  }

  setDeliveryAddress(address: DeliveryAddress): void {
    const distanceKm = this.calculateDistanceKm(
      WARUNK_STORE.lat,
      WARUNK_STORE.lng,
      address.lat,
      address.lng
    );

    // Normalisasi alamat dan catatan kurir
    const withDist: DeliveryAddress = {
      ...address,
      address: address.address.trim(),
      notes: (address.notes ?? '').trim(),
      distanceKm
    };

    // Perbarui data aplikasi secara langsung
    this.addressSubject.next(withDist);

    // Simpan ke Local Storage
    localStorage.setItem(
      ADDRESS_KEY,
      JSON.stringify(withDist)
    );

    // Simpan ke Firebase Realtime Database
    const uid = this.authService.currentUser?.uid;

    if (uid) {
      set(ref(database, `addresses/${uid}`), withDist)
        .catch((error) => {
          console.error(
            'Gagal menyimpan alamat pengiriman:',
            error
          );
        });
    }
  }

  calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  }

  // ===== Orders & Tracking =====
  get orders(): Order[] {
    return this.ordersSubject.value;
  }

  get activeOrder(): Order | undefined {
    const activeId = this.activeOrderIdSubject.value;
    if (activeId) {
      const found = this.ordersSubject.value.find((o) => o.id === activeId);
      if (found) {
        return found;
      }
    }
    return this.ordersSubject.value.find((o) => o.status !== 'completed');
  }

  getOrderById(id: string): Order | undefined {
    return this.ordersSubject.value.find((o) => o.id === id);
  }

  async createVerifiedOrder(params: {
    paymentMethod: PaymentMethod;
    paymentCode?: string;
    cashAmount?: number;
  }): Promise<Order> {
    const user = this.authService.currentUser;
    const selected = this.selectedCartItems;
    const totals = this.getCheckoutTotals();
    const orderId = `ord_${Date.now()}`;
    const orderNumber = `WRK-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`;

    const address = this.deliveryAddress;
    const distanceKm = address.distanceKm ?? this.calculateDistanceKm(WARUNK_STORE.lat, WARUNK_STORE.lng, address.lat, address.lng);
    const etaMinutes = Math.max(8, Math.round(distanceKm * 4 + 6));

    const order: Order = {
      id: orderId,
      orderNumber,
      userId: user?.uid || 'guest',
      items: selected.map((c) => ({
        productId: c.productId,
        name: c.product.name,
        unit: c.product.unit,
        price: c.product.price,
        quantity: c.quantity,
        icon: c.product.icon,
        accentColor: c.product.accentColor,
        bgColor: c.product.bgColor,
      })),
      address: { ...address, distanceKm },
      shippingOption: this.shippingOptionSubject.value,
      paymentMethod: params.paymentMethod,
      paymentVerified: true,
      paymentCode: params.paymentCode,
      cashAmount: params.cashAmount,
      voucherCode: this.voucherSubject.value?.code,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: totals.shippingFee,
      total: totals.total,
      status: 'confirmed',
      createdAt: Date.now(),
      verifiedAt: Date.now(),
      storeLocation: {
        name: WARUNK_STORE.name,
        address: WARUNK_STORE.address,
        lat: WARUNK_STORE.lat,
        lng: WARUNK_STORE.lng,
      },
      driver: {
        name: 'Roni Pratama',
        vehicle: 'Honda Vario 125',
        plateNumber: 'AB 4521 WR',
        phone: '0813-9988-7766',
        etaMinutes,
        lat: WARUNK_STORE.lat,
        lng: WARUNK_STORE.lng,
        progress: 0,
      },
    };

    const nextOrders = [order, ...this.ordersSubject.value];
    this.saveOrders(nextOrders);
    this.activeOrderIdSubject.next(order.id);

    // Tambah poin loyalitas pelanggan
    const earnedPoints = Math.max(50, Math.floor(order.total / 1000) * 5);
    this.authService.addPoints(earnedPoints);

    // Hapus item yang sudah dibayar dari keranjang & lepas voucher
    this.clearSelectedCartItems();
    this.applyVoucher(null);

    // Simpan ke Firebase Realtime Database
    try {
      await set(ref(database, `orders/${order.userId}/${order.id}`), order);
      await set(ref(database, `tracking/${order.id}`), {
        orderId: order.id,
        status: order.status,
        driver: order.driver,
        updatedAt: Date.now(),
      });
    } catch {
      // tetap jalan menggunakan state lokal
    }

    return order;
  }

  updateOrderTracking(orderId: string, status: OrderStatus, driverLat: number, driverLng: number, progress: number, etaMinutes: number): void {
    const updatedOrders = this.ordersSubject.value.map((o) => {
      if (o.id !== orderId) {
        return o;
      }
      return {
        ...o,
        status,
        driver: {
          ...o.driver,
          lat: driverLat,
          lng: driverLng,
          progress,
          etaMinutes,
        },
      };
    });
    this.saveOrders(updatedOrders);

    const target = updatedOrders.find((o) => o.id === orderId);
    if (target) {
      update(ref(database, `tracking/${orderId}`), {
        status,
        driver: target.driver,
        updatedAt: Date.now(),
      }).catch(() => { });
    }
  }

  // ===== Persistence Helpers =====
  private saveCart(items: CartItem[]): void {
    this.cartSubject.next(items);
    const minimal = items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      selected: i.selected,
    }));
    localStorage.setItem(CART_KEY, JSON.stringify(minimal));
    const uid = this.authService.currentUser?.uid;
    if (uid) {
      set(ref(database, `carts/${uid}`), minimal).catch(() => { });
    }
  }

  private loadCart(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { productId: string; quantity: number; selected: boolean }[];
        return parsed
          .map((item) => {
            const product = this.getProductById(item.productId);
            return product ? { productId: item.productId, product, quantity: item.quantity, selected: item.selected } : null;
          })
          .filter((i): i is CartItem => !!i);
      }
    } catch {
      // default below
    }
    // Contoh isi keranjang awal agar langsung terlihat seperti tampilan desain
    const defaults = ['beras-premium-5kg', 'minyak-goreng-2l', 'gula-pasir-1kg'];
    return defaults
      .map((id) => this.getProductById(id))
      .filter((p): p is Product => !!p)
      .map((product) => ({ productId: product.id, product, quantity: 1, selected: true }));
  }

  private saveWishlist(ids: string[]): void {
    this.wishlistSubject.next(ids);
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
    const uid = this.authService.currentUser?.uid;
    if (uid) {
      set(ref(database, `wishlists/${uid}`), ids).catch(() => { });
    }
  }

  private loadWishlist(): string[] {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      if (raw) {
        return JSON.parse(raw) as string[];
      }
    } catch {
      // default below
    }
    return ['minyak-goreng-2l', 'beras-premium-5kg', 'gula-pasir-1kg', 'susu-uht-1l'];
  }

  private loadAddress(): DeliveryAddress {
    try {
      const raw = localStorage.getItem(ADDRESS_KEY);

      if (raw) {
        const parsed = JSON.parse(raw) as DeliveryAddress;

        return {
          ...parsed,
          notes: parsed.notes ?? ''
        };
      }
    } catch (error) {
      console.error(
        'Gagal memuat alamat dari Local Storage:',
        error
      );
    }

    // Alamat default
    return {
      label: 'Rumah Utama',
      recipientName:
        this.authService.currentUser?.nama || 'Pelanggan Warunk',
      phone:
        this.authService.currentUser?.phone || '0812-3456-7890',
      address: 'Jl. Melati No. 45, Sleman, Yogyakarta',
      notes: '',
      lat: -7.7828,
      lng: 110.3671,
      distanceKm: 1.9
    };
  }

  private saveOrders(orders: Order[]): void {
    this.ordersSubject.next(orders);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }

  private loadOrders(): Order[] {
    try {
      const raw = localStorage.getItem(ORDERS_KEY);
      return raw ? (JSON.parse(raw) as Order[]) : [];
    } catch {
      return [];
    }
  }

  private loadShippingOption(): ShippingOption {
    try {
      const raw = localStorage.getItem(SHIPPING_KEY);
      if (raw) {
        return JSON.parse(raw) as ShippingOption;
      }
    } catch {
      // default
    }
    return SHIPPING_OPTIONS[0];
  }

  private loadVoucher(): Voucher | null {
    try {
      const raw = localStorage.getItem(VOUCHER_KEY);
      return raw ? (JSON.parse(raw) as Voucher) : null;
    } catch {
      return null;
    }
  }

  private async syncFromFirebase(uid: string): Promise<void> {
    try {
      const [addrSnap, ordersSnap] = await Promise.all([
        get(ref(database, `addresses/${uid}`)),
        get(ref(database, `orders/${uid}`)),
      ]);
      if (addrSnap.exists()) {
        const remoteData =
          addrSnap.val() as Partial<DeliveryAddress>;

        const remoteAddr: DeliveryAddress = {
          ...this.addressSubject.value,
          ...remoteData,
          notes:
            typeof remoteData.notes === 'string'
              ? remoteData.notes
              : ''
        };

        // Perbarui data aplikasi
        this.addressSubject.next(remoteAddr);

        // Perbarui Local Storage
        localStorage.setItem(
          ADDRESS_KEY,
          JSON.stringify(remoteAddr)
        );
      }
      if (ordersSnap.exists()) {
        const rawOrders = ordersSnap.val() as Record<string, Order>;
        const list = Object.values(rawOrders).sort((a, b) => b.createdAt - a.createdAt);
        if (list.length > 0) {
          this.saveOrders(list);
        }
      }
    } catch {
      // Tetap bekerja mulus memakai data lokal jika RTDB offline / rules belum aktif
    }
  }

  private async seedCatalogIfNeeded(): Promise<void> {
    try {
      const flag = localStorage.getItem('warunk_catalog_seeded');
      if (flag) {
        return;
      }
      await set(ref(database, 'catalog/categories'), PRODUCT_CATEGORIES);
      localStorage.setItem('warunk_catalog_seeded', '1');
    } catch {
      // ignore if Firebase rules disallow public write
    }
  }
}
