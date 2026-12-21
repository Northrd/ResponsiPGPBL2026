import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { CartItem, Voucher } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-cart',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  standalone: false,
})
export class CartPage implements OnInit, OnDestroy {
  items: CartItem[] = [];
  selectedVoucher: Voucher | null = null;
  voucherModalOpen = false;
  manualVoucherCode = '';

  private subs = new Subscription();
  private router = inject(Router);
  private toastCtrl = inject(ToastController);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.subs.add(
      this.warunkService.cart$.subscribe((list) => {
        this.items = list;
      })
    );
    this.subs.add(
      this.warunkService.voucher$.subscribe((v) => {
        this.selectedVoucher = v;
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  get allSelected(): boolean {
    return this.items.length > 0 && this.items.every((i) => i.selected);
  }

  get selectedCount(): number {
    return this.items.filter((i) => i.selected).length;
  }

  get subtotal(): number {
    return this.warunkService.getSelectedSubtotal();
  }

  get discountAmount(): number {
    return this.warunkService.getDiscountAmount(
      this.subtotal,
      this.warunkService.shippingOption.fee
    );
  }

  get estimatedTotal(): number {
    return Math.max(0, this.subtotal - this.discountAmount);
  }

  toggleAll() {
    this.warunkService.setAllCartSelected(!this.allSelected);
  }

  toggleItem(item: CartItem) {
    this.warunkService.toggleCartItemSelected(item.productId);
  }

  changeQty(item: CartItem, delta: number) {
    this.warunkService.updateCartQuantity(item.productId, delta);
  }

  removeItem(item: CartItem) {
    this.warunkService.removeFromCart(item.productId);
  }

  async chooseVoucher(voucher: Voucher | null) {
    const res = this.warunkService.applyVoucher(voucher);
    const toast = await this.toastCtrl.create({
      message: res.message,
      duration: 1800,
      color: res.ok ? 'success' : 'warning',
      position: 'top',
    });
    await toast.present();
    if (res.ok) {
      this.voucherModalOpen = false;
    }
  }

  async applyManualVoucher() {
    const code = this.manualVoucherCode.trim().toUpperCase();
    const found = this.warunkService.vouchers.find((v) => v.code === code);
    if (!found) {
      const toast = await this.toastCtrl.create({
        message: 'Kode voucher tidak ditemukan. Coba WARUNK10 atau GRATISONGKIR.',
        duration: 2000,
        color: 'danger',
        position: 'top',
      });
      await toast.present();
      return;
    }
    await this.chooseVoucher(found);
    this.manualVoucherCode = '';
  }

  async goToCheckout() {
    if (this.selectedCount === 0) {
      const toast = await this.toastCtrl.create({
        message: 'Pilih minimal 1 produk untuk checkout.',
        duration: 1800,
        color: 'warning',
        position: 'top',
      });
      await toast.present();
      return;
    }
    this.router.navigate(['/checkout']);
  }

  goToCatalog() {
    this.router.navigate(['/tabs/catalog']);
  }
}
