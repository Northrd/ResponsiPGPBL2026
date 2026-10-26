import { Service } from '@angular/core';
import { ref, push, onValue, remove, get, update } from 'firebase/database';
import { database } from './firebase.service';

@Service()
export class DataService {

  getPoints() {
    const pointsRef = ref(database, 'points');
    return new Promise((resolve, reject) => {
      onValue(pointsRef, (snapshot) => {
        const data = snapshot.val();
        resolve(data);
      }, (error) => {
        reject(error);
      });
    });
  }

  // Get one point by key
  getPoint(key: string) {
    const pointRef = ref(database, `points/${key}`);

    return new Promise((resolve, reject) => {
      get(pointRef).then((snapshot) => {
        const data = snapshot.val();
        resolve(data);
      }).catch((error) => {
        reject(error);
      });
    });
  }

  // Save a new point
  savePoint(point: { name: string, description: string, coordinates: string }) {
    const pointsRef = ref(database, 'points');
    return push(pointsRef, point);
  }

  deletePoint(key: string) {
    const pointRef = ref(database, `points/${key}`);
    return remove(pointRef);
  }

  // Update an existing point
  updatePoint(
    key: string,
    point: { name: string; coordinates: string; description?: string }
  ) {
    const pointRef = ref(database, `points/${key}`);
    return update(pointRef, point);
  }
}
