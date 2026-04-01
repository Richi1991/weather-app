import {
  Component, OnInit, OnDestroy,
  inject, signal,
  ElementRef, ViewChild,
  AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonSpinner } from '@ionic/angular/standalone';
import { Map, MapStyle, config } from '@maptiler/sdk';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { MeteoApiService } from 'src/app/core/services/meteo-api-service';
import { MapStateService } from 'src/app/core/services/map-state-service';
import { CurrentGrid } from 'src/app/core/models/current.model';
import type { FeatureCollection } from 'geojson';

@Component({
  selector: 'app-mapa',
  standalone: true,
  imports: [CommonModule, IonContent, IonSpinner],
  templateUrl: './mapa.page.html',
  styleUrl: './mapa.page.scss'
})
export class MapaPage implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('mapContainer') mapContainer!: ElementRef;
  @ViewChild('weatherCanvas') weatherCanvas!: ElementRef<HTMLCanvasElement>;


  readonly loading = signal<boolean>(false);
  readonly puntos = signal<CurrentGrid[]>([]);
  readonly error = signal<string | null>(null);

  private map!: Map;
  private ctx!: CanvasRenderingContext2D;
  private moveEnd$ = new Subject<void>();
  private estaMoviendo = false;
  private puntosConPixelCache: Array<{ px: number, py: number, temp: number }> = [];
  private ultimoZoom = -1;


  constructor(
    private meteoApi: MeteoApiService,
    private mapState: MapStateService
  ) { }

  // -------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------
  async ngOnInit() {
    config.apiKey = 'dkxNgdwk3yfTCePfYa4s';
  }

  async ngAfterViewInit() {
    await this.inicializar();
  }

  ngOnDestroy() {
    this.map?.remove();
    this.moveEnd$.complete();
  }

  // -------------------------------------------------------
  // Inicialización
  // -------------------------------------------------------
  private async inicializar() {
    this.loading.set(true);

    // 1. Resolver ubicación usuario
    await this.mapState.resolverUbicacionUsuario();
    const center = this.mapState.center();

    // 2. Inicializar canvas context
    const canvas = this.weatherCanvas.nativeElement;
    this.ctx = canvas.getContext('2d')!;

    // 3. Ajustar resolución del canvas al tamaño real
    this.ajustarCanvas();

    // 4. Inicializar mapa
    this.inicializarMapa(center.lat, center.lon);

    // 5. Cuando el mapa esté listo cargar datos
    this.map.once('load', async () => {
      await this.cargarDatos(27.0, 44.0, -18.5, 4.5);
      this.loading.set(false);
    });
  }

  // -------------------------------------------------------
  // Ajustar canvas al tamaño del contenedor
  // -------------------------------------------------------
  private ajustarCanvas() {
    const canvas = this.weatherCanvas.nativeElement;
    const container = this.mapContainer.nativeElement;
    canvas.width = container.offsetWidth;
    canvas.height = container.offsetHeight;
  }

  // -------------------------------------------------------
  // Inicializar MapTiler
  // -------------------------------------------------------
  private inicializarMapa(lat: number, lon: number) {
    this.map = new Map({
      container: this.mapContainer.nativeElement,
      style: MapStyle.DATAVIZ.DARK,
      center: [lon, lat],
      zoom: 6
    });

    this.map.on('movestart', () => {
      this.estaMoviendo = true;
      // Limpiar canvas inmediatamente al empezar a mover
      const canvas = this.weatherCanvas.nativeElement;
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.weatherCanvas.nativeElement.style.opacity = '0';
    });

    this.map.on('moveend', () => {
      this.estaMoviendo = false;
      const bounds = this.map.getBounds();
      this.mapState.actualizarBbox({
        latMin: bounds.getSouth(),
        latMax: bounds.getNorth(),
        lonMin: bounds.getWest(),
        lonMax: bounds.getEast()
      });
      this.weatherCanvas.nativeElement.style.opacity = '1'; // ← añadir esto
      this.redibujarCanvas();
    });

    // Redibuja también al hacer zoom
    this.map.on('zoomend', () => this.redibujarCanvas());

    // Redibuja al cambiar tamaño ventana
    window.addEventListener('resize', () => {
      this.ajustarCanvas();
      this.redibujarCanvas();
    });
  }

  // -------------------------------------------------------
  // Carga de datos
  // -------------------------------------------------------
  private cargarDatos(
    latMin: number, latMax: number,
    lonMin: number, lonMax: number
  ): Promise<void> {
    return new Promise((resolve) => {
      this.meteoApi.getGridCurrentBbox(latMin, latMax, lonMin, lonMax)
        .subscribe({
          next: (data) => {
            this.puntos.set(data);
            this.redibujarCanvas(); // ← primer dibujado
            console.log(`Cargados ${data.length} puntos`);
            resolve();
          },
          error: (err) => {
            console.error('Error:', err);
            this.error.set('Error cargando datos');
            resolve();
          }
        });
    });
  }

  // -------------------------------------------------------
  // Paleta de colores tipo Windy para temperatura
  // -------------------------------------------------------
  private temperaturaAColor(temp: number): [number, number, number] {
    const escala = [
      { v: -20, r: 130, g: 22, b: 146 },  // morado oscuro
      { v: -10, r: 11, g: 36, b: 251 },  // azul
      { v: 0, r: 0, g: 190, b: 255 },  // cian
      { v: 5, r: 0, g: 255, b: 170 },  // turquesa
      { v: 10, r: 0, g: 220, b: 0 },  // verde
      { v: 15, r: 160, g: 220, b: 0 },  // verde amarillento
      { v: 20, r: 255, g: 230, b: 0 },  // amarillo
      { v: 25, r: 255, g: 150, b: 0 },  // naranja
      { v: 30, r: 255, g: 50, b: 0 },  // rojo naranja
      { v: 40, r: 128, g: 0, b: 0 },  // rojo oscuro
    ];

    // Clamp
    if (temp <= escala[0].v) return [escala[0].r, escala[0].g, escala[0].b];
    if (temp >= escala[escala.length - 1].v) {
      const last = escala[escala.length - 1];
      return [last.r, last.g, last.b];
    }

    // Interpolación lineal entre dos colores
    for (let i = 0; i < escala.length - 1; i++) {
      const a = escala[i];
      const b = escala[i + 1];
      if (temp >= a.v && temp <= b.v) {
        const t = (temp - a.v) / (b.v - a.v);
        return [
          Math.round(a.r + t * (b.r - a.r)),
          Math.round(a.g + t * (b.g - a.g)),
          Math.round(a.b + t * (b.b - a.b))
        ];
      }
    }
    return [255, 255, 255];
  }

  // -------------------------------------------------------
  // Interpolación bilineal — valor en un punto arbitrario
  // -------------------------------------------------------
  private interpolarBilineal(
    px: number, py: number,
    puntos: CurrentGrid[]
  ): number | null {

    // Encontrar los 4 puntos más cercanos en píxeles
    const conPixel = puntos.map(p => {
      const pixel = this.map.project([p.longitud, p.latitud]);
      return { ...p, px: pixel.x, py: pixel.y };
    });

    // Ordenar por distancia al pixel objetivo
    const cercanos = conPixel
      .map(p => ({
        ...p,
        dist: Math.sqrt((p.px - px) ** 2 + (p.py - py) ** 2)
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 4);

    if (cercanos.length === 0) return null;
    if (cercanos[0].dist < 1) return cercanos[0].temperature2m;

    // Interpolación por distancia inversa (IDW)
    const totalPeso = cercanos.reduce((sum, p) => sum + 1 / p.dist, 0);
    const valorInterpolado = cercanos.reduce((sum, p) => {
      return sum + (p.temperature2m / p.dist);
    }, 0) / totalPeso;

    return valorInterpolado;
  }

  // -------------------------------------------------------
  // Redibujar canvas con interpolación
  // -------------------------------------------------------
  private redibujarCanvas() {
    if (!this.ctx || this.puntos().length === 0) return;

    const canvas = this.weatherCanvas.nativeElement;
    const width = canvas.width;
    const height = canvas.height;
    const paso = 12;

    this.ctx.clearRect(0, 0, width, height);

    // Proyectar SIEMPRE en cada redibujado — nunca cachear píxeles
    const puntosConPixel = this.puntos().map(p => {
      const pixel = this.map.project([p.longitud, p.latitud]);
      return { px: pixel.x, py: pixel.y, temp: p.temperature2m };
    });

    const imageData = this.ctx.createImageData(width, height);
    const data = imageData.data;

    for (let row = 0; row < Math.ceil(height / paso); row++) {
      for (let col = 0; col < Math.ceil(width / paso); col++) {
        const px = col * paso + paso / 2;
        const py = row * paso + paso / 2;

        let minDist = Infinity;
        let temp = 15;

        for (const p of puntosConPixel) {
          const dx = p.px - px;
          const dy = p.py - py;
          const dist = dx * dx + dy * dy;
          if (dist < minDist) {
            minDist = dist;
            temp = p.temp;
          }
        }

        const [r, g, b] = this.temperaturaAColor(temp);
        for (let dy = 0; dy < paso && row * paso + dy < height; dy++) {
          for (let dx = 0; dx < paso && col * paso + dx < width; dx++) {
            const idx = ((row * paso + dy) * width + (col * paso + dx)) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 150;
          }
        }
      }
    }

    this.ctx.putImageData(imageData, 0, 0);
  }

}