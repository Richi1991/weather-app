import { Routes } from '@angular/router';

export const mapaRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./mapa.page').then(m => m.MapaPage)
  }
];