import { Component, OnInit, inject } from '@angular/core';
import * as L from 'leaflet';
import { DataService } from '../data.service';

@Component({
  selector: 'app-maps',
  templateUrl: './maps.page.html',
  styleUrls: ['./maps.page.scss'],
  standalone: false,
})
export class MapsPage implements OnInit {

  map!: L.Map;
  private dataService = inject(DataService);

  constructor() { }

  ngOnInit() {
    if (!this.map) {
      setTimeout(async () => {
        this.map = L.map('map').setView(
          [-7.7956, 110.3695],
          13
        );

        // OpenStreetMap
        const osm = L.tileLayer(
          'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution: '&copy; OpenStreetMap contributors'
          }
        );

        osm.addTo(this.map);

        // Mengatur icon marker
        const iconRetinaUrl =
          'assets/icon/marker-icon-2x.png';
        const iconUrl =
          'assets/icon/marker-icon.png';
        const shadowUrl =
          'assets/icon/marker-shadow.png';

        const iconDefault = L.icon({
          iconRetinaUrl,
          iconUrl,
          shadowUrl,
          iconSize: [25, 41],
          iconAnchor: [12, 41],
          popupAnchor: [1, -34],
          tooltipAnchor: [16, -28],
          shadowSize: [41, 41]
        });

        L.Marker.prototype.options.icon = iconDefault;

        // Marker lokasi Yogyakarta
        L.marker([-7.7956, 110.3695])
          .addTo(this.map)
          .bindPopup('Yogyakarta')
          .openPopup();

        // Memuat marker dari DataService
        await this.loadPoints();

      }, 0);
    }
  }

  // Fungsi untuk memuat titik dari DataService
  async loadPoints() {
    const points: any = await this.dataService.getPoints();

    if (!points) {
      return;
    }

    for (const key in points) {
      if (Object.prototype.hasOwnProperty.call(points, key)) {
        const point = points[key];

        if (!point.coordinates) {
          continue;
        }

        const coordinates = point.coordinates
          .split(',')
          .map((coord: string) => parseFloat(coord.trim()));

        // Memeriksa validitas koordinat
        if (
          coordinates.length !== 2 ||
          !coordinates.every((coord: number) => Number.isFinite(coord))
        ) {
          continue;
        }

        // Menambahkan marker dari data tersimpan
        const marker = L.marker(
          coordinates as L.LatLngExpression
        ).addTo(this.map);

        marker.bindPopup(
          `${point.name}<br>
  <a href="/editpoint/${key}">Edit</a> |
  <a href="#" class="delete-link" data-key="${key}">Delete</a>`
        );

        // Menjalankan fungsi delete ketika popup marker dibuka
        marker.on('popupopen', () => {
          const popup = marker.getPopup();

          if (!popup) {
            return;
          }

          const deleteLink = popup
            .getElement()
            ?.querySelector('.delete-link') as HTMLElement | null;

          if (deleteLink) {
            deleteLink.addEventListener('click', (event) => {
              event.preventDefault();

              const key = (event.currentTarget as HTMLElement).dataset['key'];

              if (key) {
                this.deletePoint(key, popup.getLatLng());
              }
            });
          }
        });
      }
    }
  }

  async deletePoint(key: string, latLng: L.LatLng | undefined) {
    await this.dataService.deletePoint(key);

    if (latLng) {
      this.map.eachLayer((layer) => {
        if (layer instanceof L.Marker) {
          if (layer.getLatLng().equals(latLng)) {
            this.map.removeLayer(layer);
          }
        }
      });
    }
  }
}
