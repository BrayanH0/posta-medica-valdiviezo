import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl + '/login';

  constructor(private http: HttpClient) { }

  login(dni: string, clave: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { dni, clave });
  }

  logout() {
    localStorage.clear();
  }
}