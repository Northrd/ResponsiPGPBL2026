# WARUNK

## 1. Nama Produk

Warunk: Pengembangan Aplikasi Mobile Pemesanan Kebutuhan Toko Kelontong Berbasis Ionic Framework dengan Integrasi Firebase dan Sistem Informasi Geografis untuk Pemetaan Lokasi serta Rute Pengantaran.

## 2. Deskripsi Produk

Warunk merupakan aplikasi mobile berbasis _online grocery shopping_ yang dikembangkan untuk mempermudah pelanggan dalam melakukan pemesanan kebutuhan sehari-hari melalui toko kelontong secara daring. Aplikasi ini dirancang untuk menyediakan layanan belanja yang praktis, mudah diakses, dan terintegrasi dengan informasi lokasi pengantaran.

Warunk menyediakan berbagai fitur utama, meliputi halaman beranda, katalog produk berdasarkan kategori, pencarian produk, daftar produk favorit (_wishlist_), keranjang belanja, pengelolaan profil pengguna, serta proses _checkout_ dan pembayaran. Pengguna dapat memilih lokasi pengantaran secara langsung melalui peta interaktif dengan memanfaatkan teknologi Sistem Informasi Geografis (SIG).

Integrasi SIG pada aplikasi Warunk digunakan untuk menampilkan lokasi toko dan lokasi pelanggan, menentukan titik pengantaran, memperoleh informasi alamat berdasarkan koordinat (_reverse geocoding_), serta merencanakan rute perjalanan pengantaran berdasarkan jaringan jalan yang tersedia pada peta. Fitur ini dikembangkan menggunakan Leaflet dan data peta OpenStreetMap, dengan dukungan layanan _routing_ untuk memperoleh jalur pengantaran.

Selain itu, Firebase digunakan sebagai layanan _backend_ untuk mendukung autentikasi pengguna dan penyimpanan data aplikasi secara _realtime_. Dengan integrasi tersebut, Warunk diharapkan dapat memberikan pengalaman pemesanan kebutuhan toko kelontong yang lebih efisien sekaligus mendukung proses pengelolaan pesanan dan pengantaran berbasis lokasi.

## 3. Komponen Pembangun Produk

Pengembangan aplikasi Warunk memanfaatkan beberapa teknologi dan komponen berikut:

| No. | Komponen                   | Teknologi                                                   | Fungsi                                                                                       |
| --- | -------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1   | Framework Mobile           | Ionic Framework (Angular)                                   | Membangun antarmuka dan halaman aplikasi mobile.                                             |
| 2   | Bahasa Pemrograman         | TypeScript                                                  | Mengembangkan logika aplikasi, pengelolaan data, dan interaksi antarkomponen.                |
| 3   | Native Runtime             | Capacitor                                                   | Menghubungkan aplikasi Ionic dengan fitur perangkat Android, seperti GPS dan geolokasi.      |
| 4   | Backend Service            | Firebase                                                    | Menyediakan layanan backend dan integrasi data aplikasi.                                     |
| 5   | Autentikasi                | Firebase Authentication                                     | Mengelola proses registrasi, login, dan autentikasi pengguna.                                |
| 6   | Database                   | Firebase Realtime Database                                  | Menyimpan dan menyinkronkan data pengguna, produk, keranjang, wishlist, alamat, dan pesanan. |
| 7   | Library Pemetaan           | Leaflet                                                     | Menampilkan peta interaktif, marker lokasi, dan visualisasi rute pengantaran.                |
| 8   | Sumber Data Peta           | OpenStreetMap                                               | Menyediakan data geografis berupa jaringan jalan, bangunan, dan informasi geografis lainnya. |
| 9   | Reverse Geocoding          | Nominatim OpenStreetMap                                     | Mengonversi koordinat geografis menjadi informasi alamat.                                    |
| 10  | Layanan Routing            | OSRM (Open Source Routing Machine)                          | Menghitung rute perjalanan berdasarkan jaringan jalan pada data OpenStreetMap.               |
| 11  | Pengembangan dan Pengujian | Google Antigravity, Visual Studio Code, dan Chrome DevTools | Mendukung penulisan kode, pengembangan aplikasi, serta pengujian dan debugging.              |
| 12  | Version Control            | Git dan GitHub                                              | Mengelola versi kode sumber dan menyimpan dokumentasi serta source code proyek.              |

## 4. Sumber Data

Sumber data yang digunakan dalam pengembangan aplikasi Warunk terdiri atas data internal aplikasi dan data eksternal geospasial.

### A. Data Internal Aplikasi

Data internal merupakan data yang digunakan untuk mendukung proses pemesanan dan pengelolaan aplikasi Warunk, meliputi:

1. **Data Produk:** informasi nama produk, kategori, harga, satuan, stok, deskripsi, dan identitas produk. Data awal produk dikelola melalui file katalog aplikasi (`catalog-data.ts`) dan dapat diintegrasikan dengan Firebase Realtime Database.
2. **Data Kategori Produk:** informasi pengelompokan produk, seperti sembako, mi dan bahan masak, minuman, kebersihan, serta kebutuhan pendukung warung.
3. **Data Pengguna:** informasi nama lengkap, email, nomor telepon, dan identitas pengguna yang diperoleh melalui proses registrasi dan autentikasi Firebase.
4. **Data Keranjang dan Wishlist:** informasi produk yang ditambahkan ke keranjang belanja maupun daftar produk favorit pengguna.
5. **Data Alamat Pengantaran:** informasi nama penerima, nomor telepon, alamat lengkap, catatan kurir, serta koordinat lintang dan bujur lokasi pengantaran.
6. **Data Pesanan:** informasi produk yang dibeli, jumlah barang, subtotal, diskon, ongkos kirim, total pembayaran, metode pembayaran, dan status pesanan.

Data internal tersebut dikelola melalui aplikasi dan Firebase Realtime Database sesuai dengan kebutuhan serta hak akses pengguna.

### B. Data Eksternal Geospasial

Data eksternal digunakan untuk mendukung pemetaan lokasi dan analisis rute pengantaran, meliputi:

1. **OpenStreetMap:** digunakan sebagai sumber data peta dasar (*basemap*) yang memuat informasi geografis, jaringan jalan, dan unsur spasial lainnya.
2. **Nominatim OpenStreetMap:** digunakan untuk memperoleh informasi alamat berdasarkan koordinat lokasi yang dipilih pengguna melalui proses *reverse geocoding*.
3. **OSRM (Open Source Routing Machine):** digunakan untuk memperoleh informasi rute perjalanan berdasarkan jaringan jalan yang tersedia pada data OpenStreetMap, termasuk geometri rute, jarak, dan estimasi waktu perjalanan.
4. **Geolocation Perangkat:** digunakan untuk memperoleh koordinat lokasi pengguna melalui GPS perangkat yang mendukung layanan geolokasi.

### C. Sumber Dokumentasi dan Referensi Teknologi

Pengembangan aplikasi juga mengacu pada dokumentasi resmi teknologi yang digunakan, yaitu:

- Ionic Framework: [https://ionicframework.com/docs](https://ionicframework.com/docs)
- Angular: [https://angular.dev/](https://angular.dev/)
- Firebase: [https://firebase.google.com/docs](https://firebase.google.com/docs)
- Leaflet: [https://leafletjs.com/reference.html](https://leafletjs.com/reference.html)
- OpenStreetMap: [https://www.openstreetmap.org/](https://www.openstreetmap.org/)
- Nominatim: [https://nominatim.org/release-docs/latest/](https://nominatim.org/release-docs/latest/)
- OSRM: [https://project-osrm.org/docs/](https://project-osrm.org/docs/)
