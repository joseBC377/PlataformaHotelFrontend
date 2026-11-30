import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { PagoModel, PagoRequestModel } from '../../auth/models/pago';
import { Observable } from 'rxjs';
import { PagoReservaInfo } from '../../auth/models/pago-reserva-info';
import { environment } from '../../../../environments/environment';

export type MetodoPago = 'YAPE' | 'PLIN' | 'TARJETA';

export interface PagarReservaExistenteRequest {
  idReserva: number;
  total: number;
  metodoPago: MetodoPago;
  ultimoscuatrodigitos?: string;
  fechaVencimiento?: string;
}

@Injectable({ providedIn: 'root' })
export class PagoService {
  private API_URL = `${environment.API_BASE_URL}/pago`;

  constructor(private http: HttpClient) { }

  getAll(): Observable<PagoModel[]> {
    return this.http.get<PagoModel[]>(`${this.API_URL}/lista`);
  }

  getById(id: number): Observable<PagoModel> {
    return this.http.get<PagoModel>(`${this.API_URL}/lista/${id}`);
  }

  delete(id: number): Observable<string> {
    return this.http.delete(`${this.API_URL}/eliminar/${id}`, { responseType: 'text' });
  }

  post(data: PagoRequestModel): Observable<PagoModel> {
    return this.http.post<PagoModel>(`${this.API_URL}/insertar`, data);
  }

  put(id: number, data: PagoRequestModel): Observable<PagoModel> {
    return this.http.put<PagoModel>(`${this.API_URL}/actualizar/${id}`, data);
  }

  pagarReservaExistente(payload: PagarReservaExistenteRequest): Observable<PagoReservaInfo | PagoModel | any> {
    return this.http.post<PagoReservaInfo | PagoModel | any>(`${this.API_URL}/reserva`, payload);
  }
}