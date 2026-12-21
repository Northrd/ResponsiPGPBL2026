import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, NavController, ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth.service';
import { Order, UserProfile } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false,
})
export class ProfilePage implements OnInit, OnDestroy {
  user: UserProfile | null = null;
  orders: Order[] = [];
  ordersModalOpen = false;
  editModalOpen = false;
  editForm = { nama: '', phone: '', nik: '' };

  private subs = new Subscription();
  private authService = inject(AuthService);
  public warunkService = inject(WarunkService);
  private navCtrl = inject(NavController);
  private router = inject(Router);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  ngOnInit() {
    this.subs.add(
      this.authService.currentUser$.subscribe((u) => {
        this.user = u;
        if (u) {
          this.editForm = {
            nama: u.nama || '',
            phone: u.phone || '',
            nik: u.nik || '',
          };
        }
      })
    );
    this.subs.add(
      this.warunkService.orders$.subscribe((list) => {
        this.orders = list;
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }

  get initials(): string {
    const name = this.user?.nama || 'W';
    const parts = name.trim().split(' ');
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
  }

  get maskedNik(): string {
    const nik = this.user?.nik || '';
    if (nik.length < 8) {
      return nik || '-';
    }
    return nik;
  }

  openEditProfile() {
    if (!this.user) {
      return;
    }
    this.editForm = {
      nama: this.user.nama || '',
      phone: this.user.phone || '',
      nik: this.user.nik || '',
    };
    this.editModalOpen = true;
  }


  async saveProfile() {
    const nama = this.editForm.nama.trim();
    const phone = this.editForm.phone.trim();
    const cleanNik = this.editForm.nik.replace(/\D/g, '');

    if (!nama) {
      await this.showToastMessage(
        'Nama lengkap tidak boleh kosong.',
        'warning'
      );
      return;
    }

    if (!phone) {
      await this.showToastMessage(
        'Nomor telepon tidak boleh kosong.',
        'warning'
      );
      return;
    }

    if (cleanNik && cleanNik.length !== 16) {
      await this.showToastMessage(
        'NIK harus terdiri dari 16 digit angka.',
        'warning'
      );
      return;
    }

    try {
      const updated = await this.authService.updateUserProfile({
        nama,
        phone,
        nik: cleanNik,
      });

      if (!updated) {
        throw new Error('Data profil tidak ditemukan.');
      }

      this.user = updated;
      this.editModalOpen = false;

      await this.showToastMessage(
        'Profil berhasil diperbarui.',
        'success'
      );

    } catch (error) {
      console.error('Gagal menyimpan profil:', error);

      await this.showToastMessage(
        'Gagal menyimpan profil. Periksa koneksi Firebase dan Security Rules.',
        'danger'
      );
    }
  }

  private async showToastMessage(
    message: string,
    color: string
  ) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      color,
      position: 'top',
    });

    await toast.present();
  }

openAddressMap() {
  this.router.navigate(['/maps'], { queryParams: { mode: 'pick', returnTo: '/tabs/profile' } });
}

trackOrder(order: Order) {
  this.ordersModalOpen = false;
  this.router.navigate(['/maps'], { queryParams: { mode: 'track', orderId: order.id } });
}

  async showVoucherInfo() {
  const alert = await this.alertCtrl.create({
    header: 'Voucher Saya',
    message:
      '• WARUNK10 — Diskon 10% (min. Rp 50.000)\n• GRATISONGKIR — Potongan Ongkir Rp 8.000\n• HEMAT15 — Potongan Rp 15.000 (min. Rp 120.000)',
    buttons: ['Tutup'],
  });
  await alert.present();
}

  async showPaymentInfo() {
  const alert = await this.alertCtrl.create({
    header: 'Metode Pembayaran',
    message:
      'Warunk mendukung pembayaran QRIS (scan instan) dan Cash / COD (bayar tunai saat kurir tiba).',
    buttons: ['Mengerti'],
  });
  await alert.present();
}

  async showHelp() {
  const alert = await this.alertCtrl.create({
    header: 'Bantuan Warunk',
    message: `Hubungi layanan pelanggan Warunk:\nTelepon / WA: ${this.warunkService.store.phone}\nAlamat Toko: ${this.warunkService.store.address}`,
    buttons: ['OK'],
  });
  await alert.present();
}

  async confirmLogout() {
  const alert = await this.alertCtrl.create({
    header: 'Keluar Akun',
    message: 'Apakah Anda yakin ingin keluar dari aplikasi Warunk?',
    buttons: [
      { text: 'Batal', role: 'cancel' },
      {
        text: 'Keluar',
        role: 'destructive',
        handler: async () => {
          await this.authService.logout();
          this.navCtrl.navigateRoot('/login');
        },
      },
    ],
  });
  await alert.present();
}

getStatusLabel(status: string): string {
  switch (status) {
    case 'confirmed':
      return 'Dikonfirmasi';
    case 'packing':
      return 'Dikemas';
    case 'delivering':
      return 'Diantar Kurir';
    case 'completed':
      return 'Selesai';
    default:
      return 'Menunggu';
  }
}
}
