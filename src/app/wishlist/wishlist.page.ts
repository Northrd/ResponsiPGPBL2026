import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { Product } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-wishlist',
  templateUrl: './wishlist.page.html',
  styleUrls: ['./wishlist.page.scss'],
  standalone: false,
})
export class WishlistPage implements OnInit, OnDestroy {
  products: Product[] = [];
  private sub?: Subscription;
  private router = inject(Router);
  private toastCtrl = inject(ToastController);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.sub = this.warunkService.wishlist$.subscribe(() => {
      this.products = this.warunkService.wishlistProducts;
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  async addToCart(product: Product) {
    this.warunkService.addToCart(product, 1);
    const toast = await this.toastCtrl.create({
      message: `${product.name} ditambahkan ke Keranjang`,
      duration: 1400,
      color: 'success',
      position: 'bottom',
    });
    await toast.present();
  }

  async removeWishlist(product: Product) {
    this.warunkService.toggleWishlist(product.id);
    const toast = await this.toastCtrl.create({
      message: `${product.name} dihapus dari Wishlist`,
      duration: 1200,
      color: 'medium',
      position: 'bottom',
    });
    await toast.present();
  }

  goToCatalog() {
    this.router.navigate(['/tabs/catalog']);
  }
}
