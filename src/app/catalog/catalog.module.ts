import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';
import { CatalogPageRoutingModule } from './catalog-routing.module';
import { CatalogPage } from './catalog.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, CatalogPageRoutingModule],
  declarations: [CatalogPage],
})
export class CatalogPageModule {}
