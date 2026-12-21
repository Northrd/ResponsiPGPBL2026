import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, LoadingController, NavController, ToastController } from '@ionic/angular';
import { DeliveryAddress, PaymentMethod } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-payment',
  templateUrl: './payment.page.html',
  styleUrls: ['./payment.page.scss'],
  standalone: false,
})
export class PaymentPage implements OnInit, OnDestroy {
  selectedMethod: PaymentMethod = 'qris';
  subtotal = 0;
  shippingFee = 0;
  discount = 0;
  total = 0;
  address!: DeliveryAddress;
  cashChoice: 'pas' | 'custom' = 'pas';
  customCashAmount = 0;
  qrisRefCode = '';
  countdownSeconds = 900; // 15 menit
  private timerId: any;
  qrisMatrix: boolean[][] = [];

  private router = inject(Router);
  private navCtrl = inject(NavController);
  private loadingCtrl = inject(LoadingController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.recalc();
    this.address = this.warunkService.deliveryAddress;
    this.qrisRefCode = `WRK-QRIS-${Date.now().toString().slice(-6)}`;
    this.qrisMatrix = this.generateQrMatrix(this.qrisRefCode + '-' + this.total);
    this.customCashAmount = Math.ceil(this.total / 50000) * 50000;

    this.timerId = setInterval(() => {
      if (this.countdownSeconds > 0) {
        this.countdownSeconds--;
      }
    }, 1000);
  }

  ionViewWillEnter() {
    this.recalc();
    this.address = this.warunkService.deliveryAddress;
  }

  ngOnDestroy() {
    if (this.timerId) {
      clearInterval(this.timerId);
    }
  }

  recalc() {
    const totals = this.warunkService.getCheckoutTotals();
    this.subtotal = totals.subtotal;
    this.shippingFee = totals.shippingFee;
    this.discount = totals.discount;
    this.total = totals.total;
  }

  get formattedTimer(): string {
    const m = Math.floor(this.countdownSeconds / 60);
    const s = this.countdownSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  get cashChange(): number {
    if (this.cashChoice === 'pas') {
      return 0;
    }
    return Math.max(0, this.customCashAmount - this.total);
  }

  selectMethod(method: PaymentMethod) {
    this.selectedMethod = method;
  }

  async payAndVerify() {
    if (this.warunkService.selectedCartItems.length === 0) {
      await this.toast('Tidak ada produk untuk dibayar.', 'warning');
      this.navCtrl.navigateRoot('/tabs/catalog');
      return;
    }

    if (this.selectedMethod === 'cash' && this.cashChoice === 'custom' && this.customCashAmount < this.total) {
      const alert = await this.alertCtrl.create({
        header: 'Nominal Kurang',
        message: `Nominal uang tunai minimal ${this.warunkService.formatRupiah(this.total)}.`,
        buttons: ['OK'],
      });
      await alert.present();
      return;
    }

    const loading = await this.loadingCtrl.create({
      message:
        this.selectedMethod === 'qris'
          ? 'Memverifikasi pembayaran QRIS...'
          : 'Mengonfirmasi pesanan Cash (COD)...',
      spinner: 'crescent',
      duration: 1300,
    });
    await loading.present();
    await loading.onDidDismiss();

    const order = await this.warunkService.createVerifiedOrder({
      paymentMethod: this.selectedMethod,
      paymentCode: this.selectedMethod === 'qris' ? this.qrisRefCode : undefined,
      cashAmount:
        this.selectedMethod === 'cash'
          ? this.cashChoice === 'pas'
            ? this.total
            : this.customCashAmount
          : undefined,
    });

    await this.toast(
      this.selectedMethod === 'qris'
        ? 'Pembayaran QRIS terverifikasi! Driver segera menuju lokasi.'
        : 'Pesanan COD dikonfirmasi! Driver sedang menuju lokasi.',
      'success'
    );

    // Setelah terverifikasi pembayaran -> tampilkan pengiriman barang pada halaman Map
    this.router.navigate(['/maps'], {
      queryParams: { mode: 'track', orderId: order.id },
      replaceUrl: true,
    });
  }

  private async toast(message: string, color: string) {
    const t = await this.toastCtrl.create({
      message,
      duration: 2400,
      color,
      position: 'top',
    });
    await t.present();
  }

  // Menghasilkan pola matriks QRIS 15x15 deterministik yang terlihat rapi & tajam
  private generateQrMatrix(seedStr: string): boolean[][] {
    const size = 15;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const border = r === 0 || r === 4 || c === 0 || c === 4;
          const center = r === 2 && c === 2;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 5);
    drawFinder(size - 5, 0);

    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 6 && c < 6;
        const inTopRight = r < 6 && c >= size - 6;
        const inBottomLeft = r >= size - 6 && c < 6;
        if (inTopLeft || inTopRight || inBottomLeft) {
          continue;
        }
        hash ^= (r + 1) * 31 + (c + 1) * 17;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = Math.abs(hash) % 10 < 5;
      }
    }

    return grid;
  }
}
