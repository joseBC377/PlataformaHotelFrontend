import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { Router } from '@angular/router';


let isRefreshing = false;
const refreshTokenSubject: BehaviorSubject<any> = new BehaviorSubject<any>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authServ = inject(AuthService);
  const router = inject(Router);

  const rawToken = authServ.getTokenAcces();
  const cleanToken = rawToken ? rawToken.replace(/^Bearer\s+/i, '').trim() : '';

  const authReq = cleanToken
    ? req.clone({
        headers: req.headers.set('Authorization', `Bearer ${cleanToken}`)
      })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthRoute =
        req.url.includes('/api/v1/auth/login') ||
        req.url.includes('/api/v1/auth/autenticarse') ||
        req.url.includes('/api/v1/auth/register') ||
        req.url.includes('/api/v1/auth/registro') ||
        req.url.includes('/api/v1/auth/refresh-token');

      if (error.status === 401 && !isAuthRoute && authServ.getRefreshToken()) {
        return handleTokenExpiration(authReq, next, authServ, router);
      }

      if (error.status === 401 && !authServ.getRefreshToken()) {
        authServ.clearTokens();
      }

      return throwError(() => error);
    })
  );
};


//manejar token
function handleTokenExpiration(request: HttpRequest<any>, next: HttpHandlerFn, authServ: AuthService, router: Router) {
  if (!isRefreshing) {
    isRefreshing = true;
    refreshTokenSubject.next(null);
    const refresh_token = authServ.getRefreshToken();
    if (refresh_token) {
      
      // return authServ.refreshToken(refresh_token).pipe(
      //   switchMap((response: any) => {
      //     isRefreshing = false;
      //     authServ.almacenarTokens(response);
      //     refreshTokenSubject.next(response.access_token);
      //     return next(addTokenHeader(request, response.access_token));
      //   }),
        return authServ.refreshToken(refresh_token).pipe(
        switchMap((response: any) => {
          isRefreshing = false;
          authServ.almacenarTokens(response);
          const nextToken = (response?.access_token ?? '').replace(/^Bearer\s+/i, '').trim();
          refreshTokenSubject.next(nextToken);
          return next(addTokenHeader(request, nextToken));
        }),
        catchError((refreshError) => {
          isRefreshing = false;
          console.error('Refresh token falló. Redirigiendo al login:', refreshError);
          authServ.clearTokens();
          router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    } else {
      console.error('No hay refresh token disponible, redirigiendo al login');
      authServ.clearTokens();
      router.navigate(['/login']);
      return throwError(() => new Error('No hay token de actualización disponible'));
    }
  } else {
    return refreshTokenSubject.pipe(
      filter(token => token !== null),
      take(1),
      switchMap(token => next(addTokenHeader(request, token)))
    );
  }
}
//clonar solicitud
function addTokenHeader(request: HttpRequest<any>, token: string) {
  return request.clone({ headers: request.headers.set('Authorization', `Bearer ${token}`) });
}