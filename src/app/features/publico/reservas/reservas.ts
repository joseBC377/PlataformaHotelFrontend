import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReservaService } from '../../admin/services/reserva.services';
import { AuthService } from '../../../core/services/auth.service';
import { MetodoPago, PagoService } from '../../admin/services/pago.services';

@Component({
  selector: 'app-reservas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reservas.html',
  styleUrl: './reservas.scss'
})
export class Reservas implements OnInit {
  reservas: any[] = [];
  cargando = true;

  // Estado del modal de pago
  modalPagoAbierto = false;
  reservaSeleccionada: any = null;
  montoAPagar = 0;
  metodoPago: MetodoPago = 'YAPE';
  ultimoscuatrodigitos = '';
  fechaVencimiento = '';
  enviandoPago = false;

  // Mensajes de estado
  mensajeExito = '';
  mensajeError = '';

  private reservaService = inject(ReservaService);
  private authService = inject(AuthService);
  private pagoService = inject(PagoService);

  ngOnInit(): void {
    this.cargarHistorial();
  }

  cargarHistorial(): void {
    const idUsuario = this.authService.getId();
    if (!idUsuario) {
      this.cargando = false;
      return;
    }

    this.cargando = true;
    this.reservaService.getHistorialPorUsuario(idUsuario).subscribe({
      next: (data) => {
        this.reservas = data || [];
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
      }
    });
  }

  calcularMontoReserva(r: any): number {
    if (r?.pago?.total != null && Number(r.pago.total) > 0) {
      return Number(r.pago.total);
    }

    let totalHabitaciones = 0;
    for (const h of r?.habitaciones || []) {
      const precio = Number(h?.precioUnitario ?? h?.precio ?? 0);
      const noches = this.calcularNoches(h?.fechaInicio, h?.fechaFin);
      totalHabitaciones += precio * noches;
    }

    let totalServicios = 0;
    for (const s of r?.servicios || []) {
      totalServicios += Number(s?.precio ?? 0);
    }

    const totalCalculado = totalHabitaciones + totalServicios;
    if (totalCalculado > 0) {
      return Number(totalCalculado.toFixed(2));
    }

    return Number(r?.total ?? 0);
  }

  private calcularNoches(fechaInicio: any, fechaFin: any): number {
    if (!fechaInicio || !fechaFin) return 1;
    const ini = new Date(`${String(fechaInicio).slice(0, 10)}T12:00:00`);
    const fin = new Date(`${String(fechaFin).slice(0, 10)}T12:00:00`);
    if (Number.isNaN(ini.getTime()) || Number.isNaN(fin.getTime())) return 1;
    const diffDias = Math.round((fin.getTime() - ini.getTime()) / (1000 * 60 * 60 * 24));
    return diffDias > 0 ? diffDias : 1;
  }

  abrirModalPago(r: any): void {
    this.mensajeExito = '';
    this.mensajeError = '';
    this.reservaSeleccionada = r;
    this.montoAPagar = this.calcularMontoReserva(r);
    this.metodoPago = 'YAPE';
    this.ultimoscuatrodigitos = '';
    this.fechaVencimiento = '';
    this.modalPagoAbierto = true;
  }

  cerrarModalPago(): void {
    if (this.enviandoPago) return;
    this.modalPagoAbierto = false;
    this.reservaSeleccionada = null;
    this.mensajeError = '';
  }

  confirmarPago(): void {
    if (!this.reservaSeleccionada || this.enviandoPago) return;

    const idReserva = Number(this.reservaSeleccionada.idReserva ?? this.reservaSeleccionada.id_reserva);
    if (!idReserva) {
      this.mensajeError = 'No se pudo identificar el ID de la reserva.';
      return;
    }

    if (this.metodoPago === 'TARJETA') {
      const digitos = this.ultimoscuatrodigitos.trim();
      const venc = this.fechaVencimiento.trim();
      if (!/^\d{4}$/.test(digitos) || !venc) {
        this.mensajeError = 'Ingresa los últimos 4 dígitos y la fecha de vencimiento.';
        return;
      }
    }

    this.enviandoPago = true;
    this.mensajeError = '';

    const payload = {
      idReserva,
      total: this.montoAPagar,
      metodoPago: this.metodoPago,
      ...(this.metodoPago === 'TARJETA'
        ? {
            ultimoscuatrodigitos: this.ultimoscuatrodigitos.trim(),
            fechaVencimiento: this.fechaVencimiento.trim()
          }
        : {})
    };

    this.pagoService.pagarReservaExistente(payload).subscribe({
      next: () => {
        this.enviandoPago = false;
        this.modalPagoAbierto = false;
        this.reservaSeleccionada = null;
        this.mensajeExito = `Pago aprobado para la reserva #${idReserva}. Su estado ahora es CONFIRMADO.`;
        this.cargarHistorial();
      },
      error: (err) => {
        this.enviandoPago = false;
        this.mensajeError =
          err?.error?.message || err?.error?.error || 'No se pudo procesar el pago. Intenta nuevamente.';
      }
    });
  }

  badgeClass(estado: string): string {
    switch (estado) {
      case 'CONFIRMADO':
      case 'APROBADO':
        return 'bg-success';
      case 'PENDIENTE':
        return 'bg-warning';
      case 'CANCELADO':
      case 'RECHAZADO':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  }
}