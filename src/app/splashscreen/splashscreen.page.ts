import { Component, OnInit, inject } from '@angular/core';
import { NavController } from '@ionic/angular';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-splashscreen',
  templateUrl: './splashscreen.page.html',
  styleUrls: ['./splashscreen.page.scss'],
  standalone: false,
})
export class SplashscreenPage implements OnInit {
  private authService = inject(AuthService);
  private navCtrl = inject(NavController);

  ngOnInit() {
    setTimeout(() => {
      if (this.authService.isLoggedIn) {
        this.navCtrl.navigateRoot('/tabs/home');
      } else {
        this.navCtrl.navigateRoot('/login');
      }
    }, 1500);
  }
}
