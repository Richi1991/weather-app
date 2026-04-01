import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'mapa',
    pathMatch: 'full',
  },
 {
    path: 'mapa',
    loadChildren: () =>
      import('./pages/mapa/mapa.routes').then(m => m.mapaRoutes)
  },
  {
    path: 'historico',
    loadComponent: () => import('./pages/historico/historico.page').then( m => m.HistoricoPage)
  },
  {
    path: 'estado-jobs',
    loadComponent: () => import('./pages/estado-jobs/estado-jobs.page').then( m => m.EstadoJobsPage)
  },
];
