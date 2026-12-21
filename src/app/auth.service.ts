import { Service } from '@angular/core';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { get, ref, set, update } from 'firebase/database';
import { BehaviorSubject } from 'rxjs';
import { auth, database } from './firebase.service';
import { UserProfile } from './models/warunk.models';

const SESSION_KEY = 'warunk_session_profile';
const LOCAL_USERS_KEY = 'warunk_local_users';

interface LocalUserRecord extends UserProfile {
  password: string;
}

@Service()
export class AuthService {
  private currentUserSubject = new BehaviorSubject<UserProfile | null>(this.loadSession());
  readonly currentUser$ = this.currentUserSubject.asObservable();

  constructor() {
    onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const profile = await this.fetchUserProfile(firebaseUser.uid, firebaseUser.email || '');
        if (profile) {
          this.saveSession(profile);
        }
      }
    });
  }

  get currentUser(): UserProfile | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return !!this.currentUserSubject.value;
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const profile =
        (await this.fetchUserProfile(credential.user.uid, cleanEmail)) ||
        this.buildFallbackProfile(
          credential.user.uid,
          credential.user.displayName || cleanEmail.split('@')[0],
          cleanEmail,
          '',
          ''
        );
      this.saveSession(profile);
      return profile;
    } catch (firebaseError: any) {
      // Fallback ke akun lokal jika proyek Firebase belum mengaktifkan Email/Password atau offline
      const localUsers = this.getLocalUsers();
      const matched = localUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.password === password
      );
      if (matched) {
        const { password: _, ...profile } = matched;
        this.saveSession(profile);
        return profile;
      }
      throw this.formatAuthError(firebaseError);
    }
  }

  async register(payload: {
    nama: string;
    email: string;
    phone: string;
    nik: string;
    password: string;
  }): Promise<UserProfile> {
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanNama = payload.nama.trim();
    const cleanPhone = payload.phone.trim();
    const cleanNik = payload.nik.trim();

    let uid = `local_${Date.now()}`;
    let usedFirebase = false;

    try {
      const credential = await createUserWithEmailAndPassword(auth, cleanEmail, payload.password);
      uid = credential.user.uid;
      usedFirebase = true;
      await updateProfile(credential.user, { displayName: cleanNama }).catch(() => { });
    } catch (firebaseError: any) {
      const code = firebaseError?.code || '';
      // Jika email sudah terdaftar di Firebase, lempar error asli
      if (code === 'auth/email-already-in-use' || code === 'auth/weak-password' || code === 'auth/invalid-email') {
        throw this.formatAuthError(firebaseError);
      }
      // Jika jaringan/konfigurasi bermasalah, simpan secara lokal agar demo tetap berjalan mulus
      const localUsers = this.getLocalUsers();
      if (localUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error('Email sudah terdaftar. Silakan langsung login.');
      }
    }

    const profile: UserProfile = {
      uid,
      nama: cleanNama,
      email: cleanEmail,
      phone: cleanPhone,
      nik: cleanNik,
      role: 'Mitra Setia',
      points: 2500,
      walletBalance: 120000,
      address: 'Jl. Kaliurang Km 5, Yogyakarta',
      createdAt: Date.now(),
    };

    // Simpan ke Firebase Realtime Database (best-effort)
    try {
      await set(ref(database, `users/${uid}`), profile);
    } catch {
      // Tetap lanjut menggunakan penyimpanan lokal bila RTDB belum terbuka rules-nya
    }

    // Simpan salinan lokal untuk keandalan offline / demo
    const localUsers = this.getLocalUsers().filter((u) => u.email.toLowerCase() !== cleanEmail);
    localUsers.push({ ...profile, password: payload.password });
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(localUsers));

    if (!usedFirebase) {
      this.saveSession(profile);
    } else {
      this.saveSession(profile);
    }
    return profile;
  }


  async updateUserProfile(
    partial: Partial<
      Pick<UserProfile, 'nama' | 'phone' | 'nik' | 'address'>
    >
  ): Promise<UserProfile | null> {

    const current = this.currentUserSubject.value;

    if (!current) {
      throw new Error('Pengguna belum login.');
    }

    const updated: UserProfile = {
      ...current,
      ...partial,
      updatedAt: Date.now(),
    };

    // Periksa apakah pengguna menggunakan Firebase Authentication
    const firebaseUid = auth.currentUser?.uid;

    if (firebaseUid === current.uid) {

      // Simpan perubahan ke Firebase Realtime Database
      // Jika gagal, error akan diteruskan ke halaman Profile
      await update(ref(database, `users/${current.uid}`), {
        ...partial,
        updatedAt: updated.updatedAt,
      });

    } else if (current.uid.startsWith('local_')) {

      // Akun lokal: simpan perubahan melalui Local Storage

    } else {
      throw new Error(
        'Sesi Firebase tidak valid. Silakan login kembali.'
      );
    }

    // Perbarui session setelah penyimpanan berhasil
    this.saveSession(updated);

    // Perbarui salinan akun lokal jika tersedia
    const localUsers = this.getLocalUsers();

    const idx = localUsers.findIndex(
      (u) =>
        u.uid === current.uid ||
        u.email === current.email
    );

    if (idx >= 0) {
      localUsers[idx] = {
        ...localUsers[idx],
        ...updated,
      };

      localStorage.setItem(
        LOCAL_USERS_KEY,
        JSON.stringify(localUsers)
      );
    }

    return updated;
  }

  async addPoints(delta: number): Promise<void> {
    const current = this.currentUserSubject.value;
    if (!current) {
      return;
    }
    const updated = { ...current, points: Math.max(0, current.points + delta), updatedAt: Date.now() };
    this.saveSession(updated);
    try {
      await update(ref(database, `users/${current.uid}`), {
        points: updated.points,
        updatedAt: updated.updatedAt,
      });
    } catch {
      // abaikan bila offline
    }
  }

  async logout(): Promise<void> {
    try {
      await signOut(auth);
    } catch {
      // abaikan
    }
    localStorage.removeItem(SESSION_KEY);
    this.currentUserSubject.next(null);
  }

  private async fetchUserProfile(uid: string, fallbackEmail: string): Promise<UserProfile | null> {
    try {
      const snap = await get(ref(database, `users/${uid}`));
      if (snap.exists()) {
        return snap.val() as UserProfile;
      }
    } catch {
      // gunakan fallback lokal
    }

    const local = this.getLocalUsers().find(
      (u) => u.uid === uid || u.email.toLowerCase() === fallbackEmail.toLowerCase()
    );
    if (local) {
      const { password: _, ...profile } = local;
      return profile;
    }
    return null;
  }

  private buildFallbackProfile(
    uid: string,
    nama: string,
    email: string,
    phone: string,
    nik: string
  ): UserProfile {
    return {
      uid,
      nama,
      email,
      phone,
      nik,
      role: 'Mitra Setia',
      points: 2500,
      walletBalance: 120000,
      address: 'Jl. Kaliurang Km 5, Yogyakarta',
      createdAt: Date.now(),
    };
  }

  private loadSession(): UserProfile | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  }

  private saveSession(profile: UserProfile): void {
    localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
    this.currentUserSubject.next(profile);
  }

  private getLocalUsers(): LocalUserRecord[] {
    try {
      const raw = localStorage.getItem(LOCAL_USERS_KEY);
      return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
    } catch {
      return [];
    }
  }

  private formatAuthError(error: any): Error {
    const code = error?.code || '';
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return new Error('Email atau kata sandi tidak sesuai.');
      case 'auth/email-already-in-use':
        return new Error('Email ini sudah terdaftar. Silakan login.');
      case 'auth/weak-password':
        return new Error('Kata sandi minimal 6 karakter.');
      case 'auth/invalid-email':
        return new Error('Format email tidak valid.');
      case 'auth/too-many-requests':
        return new Error('Terlalu banyak percobaan. Coba lagi beberapa saat.');
      default:
        return new Error(error?.message || 'Terjadi kesalahan autentikasi.');
    }
  }
}
