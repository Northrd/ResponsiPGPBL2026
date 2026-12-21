import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';
import { PaymentPageRoutingModule } from './payment-routing.module';
import { PaymentPage } from './payment.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, PaymentPageRoutingModule],
  declarations: [PaymentPage],
})
export class PaymentPageModule {}
