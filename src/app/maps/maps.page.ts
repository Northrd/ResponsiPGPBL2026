import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, NavController, ToastController } from '@ionic/angular';
import * as L from 'leaflet';
import { WARUNK_STORE } from '../catalog-data';
import { Order, OrderStatus } from '../models/warunk.models';
import { WarunkService } from '../warunk.service';

@Component({
  selector: 'app-maps',
  templateUrl: './maps.page.html',
  styleUrls: ['./maps.page.scss'],
  standalone: false,
})
export class MapsPage implements OnInit, OnDestroy {
  mode: 'pick' | 'track' = 'pick';
  returnTo = '/checkout';
  orderId: string | null = null;
  order: Order | undefined;

  map?: L.Map;
  private storeMarker?: L.Marker;
  private destMarker?: L.Marker;
  private driverMarker?: L.Marker;
  private routeLine?: L.Polyline;
  private progressLine?: L.Polyline;
  private driverInterval: any;

  // Picker state
  pickedLat = -7.7828;
  pickedLng = 110.3671;
  pickedAddress = '';
  pickedNotes = '';
  pickedDistanceKm = 0;
  locatingGps = false;
  loadingAddress = false;
  private geocodeRequestId = 0;

  // Tracking state
  trackingStatus: OrderStatus = 'confirmed';
  trackingProgress = 0;
  etaMinutes = 12;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private navCtrl = inject(NavController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  private ngZone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  public warunkService = inject(WarunkService);

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      this.mode = params['mode'] === 'track' ? 'track' : 'pick';
      this.returnTo = params['returnTo'] || '/checkout';
      this.orderId = params['orderId'] || null;

      if (this.mode === 'track') {
        this.order =
          (this.orderId ? this.warunkService.getOrderById(this.orderId) : undefined) ||
          this.warunkService.activeOrder ||
          this.warunkService.orders[0];
        if (this.order) {
          this.trackingStatus = this.order.status;
          this.trackingProgress = this.order.driver.progress || 0;
          this.etaMinutes = this.order.driver.etaMinutes;
        }
      } else {
        const current = this.warunkService.deliveryAddress;
        this.pickedLat = current.lat;
        this.pickedLng = current.lng;
        this.pickedAddress = current.address;
        this.pickedNotes = current.notes || '';
        this.pickedDistanceKm = this.warunkService.calculateDistanceKm(
          WARUNK_STORE.lat,
          WARUNK_STORE.lng,
          this.pickedLat,
          this.pickedLng
        );
        // Sinkronkan alamat otomatis dari koordinat marker saat halaman dibuka
        this.reverseGeocode(this.pickedLat, this.pickedLng);
      }
    });
  }

  ionViewDidEnter() {
    setTimeout(() => {
      this.initMap();
    }, 80);
  }

  ngOnDestroy() {
    this.stopDriverSimulation();
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  private initMap() {
    const el = document.getElementById('warunk-map');
    if (!el) {
      return;
    }

    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }

    const centerLat =
      this.mode === 'track' && this.order ? this.order.address.lat : this.pickedLat;
    const centerLng =
      this.mode === 'track' && this.order ? this.order.address.lng : this.pickedLng;

    this.map = L.map(el, { zoomControl: false }).setView([centerLat, centerLng], 14);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(this.map);

    L.control.zoom({ position: 'topright' }).addTo(this.map);

    const storeIcon = L.divIcon({
      className: '',
      html: `<div class="warunk-marker-pin warunk-marker-store"><i class="fa-solid fa-store"></i></div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });

    const destIcon = L.divIcon({
      className: '',
      html: `<div class="warunk-marker-pin warunk-marker-dest"><i class="fa-solid fa-location-dot"></i></div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 40],
    });

    const storeLat = this.order?.storeLocation.lat ?? WARUNK_STORE.lat;
    const storeLng = this.order?.storeLocation.lng ?? WARUNK_STORE.lng;

    this.storeMarker = L.marker([storeLat, storeLng], { icon: storeIcon })
      .addTo(this.map)
      .bindPopup(`<b>${WARUNK_STORE.name}</b><br>${WARUNK_STORE.address}`);

    if (this.mode === 'pick') {
      this.destMarker = L.marker([this.pickedLat, this.pickedLng], {
        icon: destIcon,
        draggable: true,
      })
        .addTo(this.map)
        .bindPopup('<b>Lokasi Pengantaran</b><br>Geser pin untuk menyesuaikan');

      this.drawPickerRoute();

      this.destMarker.on('dragend', () => {
        const pos = this.destMarker!.getLatLng();
        this.ngZone.run(() => {
          this.updatePickedLocation(pos.lat, pos.lng);
        });
      });

      this.map.on('click', (e: L.LeafletMouseEvent) => {
        this.destMarker?.setLatLng(e.latlng);
        this.ngZone.run(() => {
          this.updatePickedLocation(e.latlng.lat, e.latlng.lng);
        });
      });

      this.fitBoundsTo([
        [storeLat, storeLng],
        [this.pickedLat, this.pickedLng],
      ]);
    } else if (this.order) {
      const destLat = this.order.address.lat;
      const destLng = this.order.address.lng;

      this.destMarker = L.marker([destLat, destLng], { icon: destIcon })
        .addTo(this.map)
        .bindPopup(`<b>Tujuan Pengantaran</b><br>${this.order.address.address}`);

      const driverIcon = L.divIcon({
        className: '',
        html: `<div class="warunk-marker-pin warunk-marker-driver"><i class="fa-solid fa-motorcycle"></i></div>`,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });

      const waypoints = this.buildRouteWaypoints(storeLat, storeLng, destLat, destLng);
      this.routeLine = L.polyline(waypoints, {
        color: '#e8642b',
        weight: 5,
        opacity: 0.75,
        dashArray: '8, 8',
      }).addTo(this.map);

      this.progressLine = L.polyline([waypoints[0]], {
        color: '#16a34a',
        weight: 5,
        opacity: 0.95,
      }).addTo(this.map);

      this.driverMarker = L.marker(waypoints[0], { icon: driverIcon })
        .addTo(this.map)
        .bindPopup(`<b>${this.order.driver.name}</b><br>${this.order.driver.vehicle}`);

      this.fitBoundsTo(waypoints);
      this.startDriverSimulation(waypoints);
    }

    setTimeout(() => this.map?.invalidateSize(), 200);
  }

  private drawPickerRoute() {
    if (!this.map) {
      return;
    }
    if (this.routeLine) {
      this.map.removeLayer(this.routeLine);
    }
    const waypoints = this.buildRouteWaypoints(
      WARUNK_STORE.lat,
      WARUNK_STORE.lng,
      this.pickedLat,
      this.pickedLng
    );
    this.routeLine = L.polyline(waypoints, {
      color: '#e8642b',
      weight: 4,
      opacity: 0.7,
      dashArray: '7, 7',
    }).addTo(this.map);
  }

  private fitBoundsTo(coords: L.LatLngExpression[]) {
    if (!this.map || coords.length === 0) {
      return;
    }
    const bounds = L.latLngBounds(coords);
    this.map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
  }

  private updatePickedLocation(lat: number, lng: number) {
    this.pickedLat = lat;
    this.pickedLng = lng;
    this.pickedDistanceKm = this.warunkService.calculateDistanceKm(
      WARUNK_STORE.lat,
      WARUNK_STORE.lng,
      lat,
      lng
    );
    this.drawPickerRoute();
    this.cdr.detectChanges();
    this.reverseGeocode(lat, lng);
  }

  private async reverseGeocode(lat: number, lng: number) {
    const reqId = ++this.geocodeRequestId;
    this.loadingAddress = true;
    this.pickedAddress = 'Mencari alamat dari titik pin...';
    this.cdr.detectChanges();

    let resolvedAddress = '';

    // 1. Coba Nominatim OpenStreetMap (detail jalan, dusun, kelurahan, kecamatan)
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address;
        if (addr) {
          const parts = [
            addr.road || addr.pedestrian || addr.residential || addr.footway || addr.hamlet || addr.neighbourhood,
            addr.house_number ? `No. ${addr.house_number}` : '',
            addr.village || addr.suburb || addr.quarter,
            addr.city_district || addr.district || addr.municipality,
            addr.city || addr.town || addr.county || addr.regency,
            addr.state,
          ].filter((p: string | undefined) => !!p && p.trim().length > 0);

          if (parts.length > 0) {
            resolvedAddress = parts.join(', ');
          }
        }
        if (!resolvedAddress && data?.display_name) {
          resolvedAddress = data.display_name;
        }
      }
    } catch {
      // lanjut ke fallback berikutnya
    }

    // 2. Fallback: BigDataCloud Reverse Geocode (tanpa API key, ramah CORS)
    if (!resolvedAddress) {
      try {
        const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=id`;
        const res = await fetch(bdcUrl);
        if (res.ok) {
          const data = await res.json();
          const parts = [
            data?.locality,
            data?.city,
            data?.principalSubdivision,
          ].filter((p: string | undefined) => !!p && p.trim().length > 0);
          if (parts.length > 0) {
            resolvedAddress = parts.join(', ');
          }
        }
      } catch {
        // lanjut ke fallback koordinat
      }
    }

    // Abaikan jika sudah ada permintaan geocode baru saat user menggeser pin
    if (reqId !== this.geocodeRequestId) {
      return;
    }

    this.ngZone.run(() => {
      this.loadingAddress = false;
      this.pickedAddress =
        resolvedAddress || `Titik Peta (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
      this.cdr.detectChanges();
    });
  }

  useCurrentGps() {
    if (!navigator.geolocation) {
      this.showToast('Perangkat tidak mendukung GPS.', 'warning');
      return;
    }
    this.locatingGps = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.ngZone.run(() => {
          this.locatingGps = false;
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          this.destMarker?.setLatLng([lat, lng]);
          this.map?.setView([lat, lng], 15);
          this.updatePickedLocation(lat, lng);
          this.showToast('Lokasi GPS berhasil ditemukan!', 'success');
        });
      },
      () => {
        this.ngZone.run(() => {
          this.locatingGps = false;
          this.showToast('Tidak dapat mengakses GPS. Geser pin secara manual.', 'warning');
          this.cdr.detectChanges();
        });
      },
      { timeout: 6000 }
    );
  }

  async confirmPickedAddress() {
    if (this.loadingAddress) {
      await this.showToast(
        'Tunggu sebentar, alamat sedang diambil...',
        'warning'
      );
      return;
    }

    if (!this.pickedAddress.trim()) {
      await this.showToast(
        'Alamat pengantaran belum tersedia.',
        'warning'
      );
      return;
    }

    const current = this.warunkService.deliveryAddress;

    this.warunkService.setDeliveryAddress({
      ...current,
      address: this.pickedAddress.trim(),
      notes: this.pickedNotes.trim(),
      lat: this.pickedLat,
      lng: this.pickedLng,
      distanceKm: this.pickedDistanceKm,
    });

    await this.showToast(
      'Alamat dan catatan kurir berhasil disimpan!',
      'success'
    );

    this.navCtrl.navigateBack(this.returnTo);
  }

  // ===== Simulasi pergerakan kurir real-time + update Firebase RTDB =====
  private buildRouteWaypoints(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
  ): [number, number][] {
    const mid1: [number, number] = [lat1 + (lat2 - lat1) * 0.32, lng1 + (lng2 - lng1) * 0.14];
    const mid2: [number, number] = [lat1 + (lat2 - lat1) * 0.68, lng1 + (lng2 - lng1) * 0.86];
    return [
      [lat1, lng1],
      mid1,
      mid2,
      [lat2, lng2],
    ];
  }

  private interpolatePoint(path: [number, number][], t: number): { pos: [number, number]; passed: [number, number][] } {
    if (t <= 0) {
      return { pos: path[0], passed: [path[0]] };
    }
    if (t >= 1) {
      return { pos: path[path.length - 1], passed: [...path] };
    }
    const segCount = path.length - 1;
    const scaled = t * segCount;
    const idx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - idx;
    const a = path[idx];
    const b = path[idx + 1];
    const pos: [number, number] = [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];
    return { pos, passed: [...path.slice(0, idx + 1), pos] };
  }

  private startDriverSimulation(path: [number, number][]) {
    this.stopDriverSimulation();
    if (!this.order) {
      return;
    }

    const baseEta = Math.max(8, this.order.driver.etaMinutes);
    this.trackingProgress = this.order.status === 'completed' ? 1 : 0.08;
    const tick = () => {
      if (!this.order) {
        return;
      }
      const { pos, passed } = this.interpolatePoint(path, this.trackingProgress);
      this.driverMarker?.setLatLng(pos);
      this.progressLine?.setLatLngs(passed);

      let nextStatus: OrderStatus = 'confirmed';
      if (this.trackingProgress >= 1) {
        nextStatus = 'completed';
      } else if (this.trackingProgress >= 0.25) {
        nextStatus = 'delivering';
      } else if (this.trackingProgress >= 0.12) {
        nextStatus = 'packing';
      }
      this.trackingStatus = nextStatus;
      this.etaMinutes = Math.max(0, Math.round(baseEta * (1 - this.trackingProgress)));

      this.warunkService.updateOrderTracking(
        this.order.id,
        nextStatus,
        pos[0],
        pos[1],
        this.trackingProgress,
        this.etaMinutes
      );

      if (this.trackingProgress >= 1) {
        this.stopDriverSimulation();
        return;
      }
      this.trackingProgress = Math.min(1, this.trackingProgress + 0.045);
    };

    tick();
    this.driverInterval = setInterval(tick, 1800);
  }

  private stopDriverSimulation() {
    if (this.driverInterval) {
      clearInterval(this.driverInterval);
      this.driverInterval = undefined;
    }
  }

  async contactDriver() {
    if (!this.order) {
      return;
    }
    const alert = await this.alertCtrl.create({
      header: `Hubungi ${this.order.driver.name}`,
      message: `Kurir: ${this.order.driver.vehicle} (${this.order.driver.plateNumber})\nTelepon / WA: ${this.order.driver.phone}`,
      buttons: ['Tutup'],
    });
    await alert.present();
  }

  goHome() {
    this.navCtrl.navigateRoot('/tabs/home');
  }

  get statusHeadline(): string {
    switch (this.trackingStatus) {
      case 'confirmed':
        return 'Pesanan diterima Warunk';
      case 'packing':
        return 'Pesanan sedang dikemas';
      case 'delivering':
        return 'Driver sedang menuju lokasi';
      case 'completed':
        return 'Pesanan telah tiba di tujuan!';
      default:
        return 'Memproses pesanan';
    }
  }

  get trackingStepIndex(): number {
    switch (this.trackingStatus) {
      case 'confirmed':
        return 0;
      case 'packing':
        return 1;
      case 'delivering':
        return 2;
      case 'completed':
        return 3;
      default:
        return 0;
    }
  }

  private async showToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 1800,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
