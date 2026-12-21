import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth.service';
import { DeliveryAddress, Order, Product, ProductCategory, UserProfile } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit, OnDestroy {
  user: UserProfile | null = null;
  address: DeliveryAddress | null = null;
  categories: ProductCategory[] = [];
  recommendedProducts: Product[] = [];
  bestSellerProducts: Product[] = [];
  activeOrder: Order | undefined;
  searchQuery = '';
  activeSlide = 0;

  readonly promoSlides = [
    {
      tag: 'PROMO MINGGUAN',
      title: 'Belanja Hemat Sembako',
      subtitle: 'Diskon s.d. 30%',
      code: 'WARUNK10',
      icon: 'fa-solid fa-basket-shopping',
      gradient: 'linear-gradient(125deg, #f27532 0%, #dd5318 65%, #c4410d 100%)',
    },
    {
      tag: 'GRATIS ONGKIR',
      title: 'Antar Cepat Kurir Toko',
      subtitle: 'Min. belanja Rp 30rb',
      code: 'GRATISONGKIR',
      icon: 'fa-solid fa-motorcycle',
      gradient: 'linear-gradient(125deg, #0d9488 0%, #0f766e 70%, #115e59 100%)',
    },
    {
      tag: 'STOK WARUNG',
      title: 'Grosir Lebih Murah',
      subtitle: 'Beras & Mie Dus Hemat',
      code: 'HEMAT15',
      icon: 'fa-solid fa-boxes-stacked',
      gradient: 'linear-gradient(125deg, #d97706 0%, #b45309 70%, #92400e 100%)',
    },
  ];

  private subs = new Subscription();
  private authService = inject(AuthService);
  public warunkService = inject(WarunkService);
  private router = inject(Router);
  private toastCtrl = inject(ToastController);

  ngOnInit() {
    this.categories = this.warunkService.categories;
    this.recommendedProducts = this.warunkService.getFeaturedProducts();
    this.bestSellerProducts = [...this.warunkService.products]
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 6);

    this.subs.add(
      this.authService.currentUser$.subscribe((u) => {
        this.user = u;
      })
    );
    this.subs.add(
      this.warunkService.address$.subscribe((a) => {
        this.address = a;
      })
    );
    this.subs.add(
      this.warunkService.orders$.subscribe(() => {
        this.activeOrder = this.warunkService.activeOrder;
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  get firstName(): string {
    if (!this.user?.nama) {
      return 'Sahabat';
    }
    return this.user.nama.trim().split(' ')[0];
  }

  get shortAddress(): string {
    const raw = this.address?.address || 'Pilih lokasi pengiriman';
    return raw.length > 34 ? raw.slice(0, 34) + '...' : raw;
  }

  goToSearch() {
    this.warunkService.setPendingSearch(this.searchQuery.trim());
    this.searchQuery = '';
    this.router.navigate(['/tabs/catalog']);
  }

  openCategory(catId: string) {
    this.router.navigate(['/tabs/catalog'], { queryParams: { category: catId } });
  }

  openCatalog() {
    this.router.navigate(['/tabs/catalog']);
  }

  openMapPicker() {
    this.router.navigate(['/maps'], { queryParams: { mode: 'pick', returnTo: '/tabs/home' } });
  }

  trackActiveOrder() {
    if (!this.activeOrder) {
      return;
    }
    this.router.navigate(['/maps'], {
      queryParams: { mode: 'track', orderId: this.activeOrder.id },
    });
  }

  async addToCart(product: Product) {
    this.warunkService.addToCart(product, 1);
    const toast = await this.toastCtrl.create({
      message: `${product.name} ditambahkan ke keranjang`,
      duration: 1400,
      color: 'dark',
      position: 'bottom',
    });
    await toast.present();
  }

  async copyVoucher(code: string) {
    const voucher = this.warunkService.vouchers.find((v) => v.code === code) || null;
    if (voucher) {
      const res = this.warunkService.applyVoucher(voucher);
      const toast = await this.toastCtrl.create({
        message: res.ok
          ? `Voucher ${code} siap digunakan di Keranjang!`
          : `Kode ${code}: ${res.message}`,
        duration: 2000,
        color: res.ok ? 'success' : 'warning',
        position: 'top',
      });
      await toast.present();
    }
  }

  toggleWishlist(product: Product, event: Event) {
    event.stopPropagation();
    this.warunkService.toggleWishlist(product.id);
  }

  setSlide(idx: number) {
    this.activeSlide = idx;
  }

  nextSlide() {
    this.activeSlide = (this.activeSlide + 1) % this.promoSlides.length;
  }
}
