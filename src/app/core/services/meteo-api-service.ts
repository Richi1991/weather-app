import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CurrentGrid } from '../models/current.model';


@Injectable({
  providedIn: 'root',
})
export class MeteoApiService {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = 'https://weather-yunk.onrender.com/api/meteo';
  
  getGridCurrentBbox(
    latMin: number,
    latMax: number,
    lonMin: number,
    lonMax: number
  ): Observable<CurrentGrid[]> {

    const params = new HttpParams()
      .set('latMin', latMin)
      .set('latMax', latMax)
      .set('lonMin', lonMin)
      .set('lonMax', lonMax);
      
    return this.http.get<CurrentGrid[]>(`${this.baseUrl}/grid/current/bbox`, {params});
  }
}
