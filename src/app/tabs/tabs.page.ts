import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  standalone: false,
})
export class TabsPage implements OnInit, OnDestroy {
  cartCount = 0;
  wishlistCount = 0;
  private subs = new Subscription();
  private warunkService = inject(WarunkService);

  ngOnInit() {
    this.subs.add(
      this.warunkService.cart$.subscribe((items) => {
        this.cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
      })
    );
    this.subs.add(
      this.warunkService.wishlist$.subscribe((ids) => {
        this.wishlistCount = ids.length;
      })
    );
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }
}
