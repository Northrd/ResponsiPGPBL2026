import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ActionSheetController, ModalController, ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { Product, ProductCategory, ProductCategoryId } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

type SortOption = 'popular' | 'price-asc' | 'price-desc' | 'name';

@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.page.html',
  styleUrls: ['./catalog.page.scss'],
  standalone: false,
})
export class CatalogPage implements OnInit, OnDestroy {
  categories: ProductCategory[] = [];
  selectedCategory: 'all' | ProductCategoryId = 'all';
  selectedSubcategory = 'all';
  searchQuery = '';
  sortBy: SortOption = 'popular';
  filteredProducts: Product[] = [];
  selectedProduct: Product | null = null;
  detailModalOpen = false;

  private subs = new Subscription();
  private route = inject(ActivatedRoute);
  private actionSheetCtrl = inject(ActionSheetController);
  private toastCtrl = inject(ToastController);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.categories = this.warunkService.categories;

    this.subs.add(
      this.route.queryParams.subscribe((params) => {
        const cat = params['category'] as ProductCategoryId | undefined;
        if (cat && this.categories.some((c) => c.id === cat)) {
          this.selectedCategory = cat;
          this.selectedSubcategory = 'all';
        }
        this.applyFilter();
      })
    );
  }

  ionViewWillEnter() {
    const pending = this.warunkService.consumePendingSearch();
    if (pending) {
      this.searchQuery = pending;
      this.selectedCategory = 'all';
      this.selectedSubcategory = 'all';
    }
    this.applyFilter();
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  get availableSubcategories(): string[] {
    if (this.selectedCategory === 'all') {
      return [];
    }
    const set = new Set(
      this.warunkService.products
        .filter((p) => p.categoryId === this.selectedCategory)
        .map((p) => p.subcategory)
    );
    return Array.from(set);
  }

  get activeCategoryInfo(): ProductCategory | undefined {
    if (this.selectedCategory === 'all') {
      return undefined;
    }
    return this.categories.find((c) => c.id === this.selectedCategory);
  }

  selectCategory(catId: 'all' | ProductCategoryId) {
    this.selectedCategory = catId;
    this.selectedSubcategory = 'all';
    this.applyFilter();
  }

  selectSubcategory(sub: string) {
    this.selectedSubcategory = sub;
    this.applyFilter();
  }

  applyFilter() {
    const q = this.searchQuery.trim().toLowerCase();
    let list = this.warunkService.products.filter((p) => {
      const matchCat = this.selectedCategory === 'all' || p.categoryId === this.selectedCategory;
      const matchSub =
        this.selectedSubcategory === 'all' || p.subcategory === this.selectedSubcategory;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSub && matchQ;
    });

    switch (this.sortBy) {
      case 'price-asc':
        list = [...list].sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        list = [...list].sort((a, b) => b.price - a.price);
        break;
      case 'name':
        list = [...list].sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        list = [...list].sort((a, b) => b.sold - a.sold);
    }

    this.filteredProducts = list;
  }

  async openSortSheet() {
    const sheet = await this.actionSheetCtrl.create({
      header: 'Urutkan Produk',
      buttons: [
        {
          text: 'Paling Laris',
          handler: () => {
            this.sortBy = 'popular';
            this.applyFilter();
          },
        },
        {
          text: 'Harga Terendah',
          handler: () => {
            this.sortBy = 'price-asc';
            this.applyFilter();
          },
        },
        {
          text: 'Harga Tertinggi',
          handler: () => {
            this.sortBy = 'price-desc';
            this.applyFilter();
          },
        },
        {
          text: 'Nama (A–Z)',
          handler: () => {
            this.sortBy = 'name';
            this.applyFilter();
          },
        },
        { text: 'Batal', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async addToCart(product: Product, event?: Event) {
    event?.stopPropagation();
    this.warunkService.addToCart(product, 1);
    const toast = await this.toastCtrl.create({
      message: `${product.name} masuk keranjang`,
      duration: 1300,
      color: 'dark',
      position: 'bottom',
    });
    await toast.present();
  }

  async toggleWishlist(product: Product, event?: Event) {
    event?.stopPropagation();
    const added = this.warunkService.toggleWishlist(product.id);
    const toast = await this.toastCtrl.create({
      message: added
        ? `${product.name} disimpan ke Wishlist`
        : `${product.name} dihapus dari Wishlist`,
      duration: 1200,
      color: added ? 'danger' : 'medium',
      position: 'bottom',
    });
    await toast.present();
  }

  openDetail(product: Product) {
    this.selectedProduct = product;
    this.detailModalOpen = true;
  }

  closeDetail() {
    this.detailModalOpen = false;
  }
}
