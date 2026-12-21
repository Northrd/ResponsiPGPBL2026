import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  CartItem,
  DeliveryAddress,
  ShippingOption,
  Voucher,
} from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.page.html',
  styleUrls: ['./checkout.page.scss'],
  standalone: false,
})
export class CheckoutPage implements OnInit, OnDestroy {
  items: CartItem[] = [];
  address!: DeliveryAddress;
  selectedShipping!: ShippingOption;
  selectedVoucher: Voucher | null = null;
  subtotal = 0;
  shippingFee = 0;
  discount = 0;
  total = 0;

  private subs = new Subscription();
  private router = inject(Router);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.subs.add(
      this.warunkService.cart$.subscribe(() => {
        this.items = this.warunkService.selectedCartItems;
        this.recalc();
      })
    );
    this.subs.add(
      this.warunkService.address$.subscribe((a) => {
        this.address = a;
      })
    );
    this.subs.add(
      this.warunkService.shippingOption$.subscribe((s) => {
        this.selectedShipping = s;
        this.recalc();
      })
    );
    this.subs.add(
      this.warunkService.voucher$.subscribe((v) => {
        this.selectedVoucher = v;
        this.recalc();
      })
    );
  }

  ionViewWillEnter() {
    this.items = this.warunkService.selectedCartItems;
    this.recalc();
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  recalc() {
    const totals = this.warunkService.getCheckoutTotals();
    this.subtotal = totals.subtotal;
    this.shippingFee = totals.shippingFee;
    this.discount = totals.discount;
    this.total = totals.total;
  }

  chooseShipping(opt: ShippingOption) {
    this.warunkService.setShippingOption(opt);
  }

  openMapPicker() {
    this.router.navigate(['/maps'], { queryParams: { mode: 'pick', returnTo: '/checkout' } });
  }

  goToPayment() {
    this.router.navigate(['/payment']);
  }
}
