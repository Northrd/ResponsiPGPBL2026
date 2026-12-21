import { Component, inject } from '@angular/core';
import { AlertController, NavController, ToastController } from '@ionic/angular';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  email = '';
  password = '';
  loading = false;

  private authService = inject(AuthService);
  private navCtrl = inject(NavController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  async login() {
    if (!this.email.trim() || !this.password) {
      await this.showAlert('Data Belum Lengkap', 'Silakan masukkan email dan kata sandi Anda.');
      return;
    }

    this.loading = true;
    try {
      const user = await this.authService.login(this.email, this.password);
      const toast = await this.toastCtrl.create({
        message: `Selamat datang kembali, ${user.nama}!`,
        duration: 2000,
        color: 'success',
        position: 'top',
      });
      await toast.present();
      this.navCtrl.navigateRoot('/tabs/home');
    } catch (error: any) {
      await this.showAlert('Login Gagal', error?.message || 'Periksa kembali email dan kata sandi Anda.');
    } finally {
      this.loading = false;
    }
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
