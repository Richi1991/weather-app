import { Injectable, signal, computed } from '@angular/core';

export interface BboxCoords {
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
}

export interface UserLocation {
  lat: number;
  lon: number;
}


@Injectable({ providedIn: 'root', })
export class MapStateService {

  // Centro de España como fallback
  private readonly DEFAULT_CENTER: UserLocation = { lat: 40.0, lon: -3.0 };
  private readonly RADIO_INICIAL = 5.0;

  readonly userLocation = signal<UserLocation>(this.DEFAULT_CENTER);
  readonly bbox = signal<BboxCoords>(this.calcularBbox(this.DEFAULT_CENTER));
  readonly loading = signal<boolean>(false);

  // Computed — centro del bbox actual
  readonly center = computed(() => ({
    lat: (this.bbox().latMin + this.bbox().latMax) / 2,
    lon: (this.bbox().lonMin + this.bbox().lonMax) / 2
  }));

  // -------------------------------------------------------
  // Geolocalización
  // -------------------------------------------------------
  async resolverUbicacionUsuario(): Promise<void> {
    this.loading.set(true);

    if (!navigator.geolocation) {
      this.usarFallback();
      return;
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location: UserLocation = {
            lat: position.coords.latitude,
            lon: position.coords.longitude
          };
          this.userLocation.set(location);
          this.bbox.set(this.calcularBbox(location));
          this.loading.set(false);
          resolve();
        },
        () => {
          // Denegado o error → fallback España
          this.usarFallback();
          resolve();
        },
        { timeout: 5000, maximumAge: 60000 }
      );
    });
  }

  actualizarBbox(bbox: BboxCoords): void {
    this.bbox.set(bbox);
  }

  private calcularBbox(location: UserLocation): BboxCoords {
    return {
      latMin: location.lat - this.RADIO_INICIAL,
      latMax: location.lat + this.RADIO_INICIAL,
      lonMin: location.lon - this.RADIO_INICIAL,
      lonMax: location.lon + this.RADIO_INICIAL
    };
  }

  private usarFallback(): void {
    this.userLocation.set(this.DEFAULT_CENTER);
    this.bbox.set(this.calcularBbox(this.DEFAULT_CENTER));
    this.loading.set(false);
  }

}
