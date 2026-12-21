import { Component, inject } from '@angular/core';
import { AlertController, NavController, ToastController } from '@ionic/angular';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false,
})
export class RegisterPage {
  nama = '';
  email = '';
  phone = '';
  nik = '';
  password = '';
  confirmPassword = '';
  loading = false;

  private navCtrl = inject(NavController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private authService = inject(AuthService);

  async register() {
    const cleanNama = this.nama.trim();
    const cleanEmail = this.email.trim();
    const cleanPhone = this.phone.trim();
    const cleanNik = this.nik.replace(/\D/g, '');

    if (!cleanNama || !cleanEmail || !cleanPhone || !cleanNik || !this.password) {
      await this.showAlert(
        'Data Belum Lengkap',
        'Mohon lengkapi nama, email, nomor telepon, NIK, dan kata sandi.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      await this.showAlert('Email Tidak Valid', 'Masukkan alamat email yang benar.');
      return;
    }

    if (cleanPhone.replace(/\D/g, '').length < 9) {
      await this.showAlert('Nomor Telepon Tidak Valid', 'Masukkan nomor telepon aktif minimal 9 digit.');
      return;
    }

    if (cleanNik.length !== 16) {
      await this.showAlert('NIK Tidak Valid', 'NIK harus terdiri dari 16 digit angka sesuai KTP.');
      return;
    }

    if (this.password.length < 6) {
      await this.showAlert('Kata Sandi Terlalu Pendek', 'Kata sandi minimal 6 karakter.');
      return;
    }

    if (this.password !== this.confirmPassword) {
      await this.showAlert('Konfirmasi Tidak Sama', 'Kata sandi dan konfirmasi kata sandi harus sama.');
      return;
    }

    this.loading = true;
    try {
      await this.authService.register({
        nama: cleanNama,
        email: cleanEmail,
        phone: cleanPhone,
        nik: cleanNik,
        password: this.password,
      });

      const toast = await this.toastCtrl.create({
        message: `Akun berhasil dibuat! Selamat datang, ${cleanNama}.`,
        duration: 2400,
        color: 'success',
        position: 'top',
      });
      await toast.present();

      // Sesuai alur: setelah mendaftar diarahkan ke tab home
      this.navCtrl.navigateRoot('/tabs/home');
    } catch (error: any) {
      await this.showAlert('Registrasi Gagal', error?.message || 'Tidak dapat mendaftarkan akun saat ini.');
    } finally {
      this.loading = false;
    }
  }

  onNikInput(event: any) {
    const val: string = event?.detail?.value || '';
    this.nik = val.replace(/\D/g, '').slice(0, 16);
  }

  private async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK'],
    });
    await alert.present();
  }
}
