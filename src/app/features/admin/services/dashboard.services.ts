import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class DashboardServices {
    private API_URL = `${environment.API_BASE_URL}/dashboard`;
    private http = inject(HttpClient);

    getStats(): Observable<any> {
        return this.http.get<any>(`${this.API_URL}/stats`).pipe(
            catchError(() => of(null))
        );
    }
}