import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';
import { CartPageRoutingModule } from './cart-routing.module';
import { CartPage } from './cart.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, CartPageRoutingModule],
  declarations: [CartPage],
})
export class CartPageModule {}
