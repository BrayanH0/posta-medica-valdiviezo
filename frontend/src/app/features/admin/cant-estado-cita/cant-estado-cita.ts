import { AfterViewInit, Component, OnInit } from '@angular/core';
import { EstadoCitaCant } from '../../../shared/models/model-cant-estado-cita';
import { ServiceCita } from '../../../core/services/service-cita';
import * as echarts from 'echarts';
import { CitasPorEspecialidad } from '../../../shared/models/model-cita';
import { CommonModule } from '@angular/common';
import { IngresoMensual } from '../../../shared/models/model-ingresos-mensuales';
import { AdminReportesComponent } from '../reportes/admin-reportes.component';

// RFC-019 (Parte 4), solo presentación: paleta "azul clínico" de styles.css para los tres gráficos (antes: colores por
// defecto de ECharts). No cambia los datos, las series ni las llamadas a la API.
const PALETA_AZUL = ['#1e3a5f', '#3b82c4', '#7fb0dc', '#b6d3ee', '#4a5d75'];
const TEXTO = '#16283f';
const TEXTO_2 = '#4a5d75';
const EJE = { axisLabel: { color: TEXTO_2 }, axisLine: { lineStyle: { color: '#7d91ab' } }, splitLine: { lineStyle: { color: '#e1e9f3' } } };
const TITULO = { left: 'center', textStyle: { color: TEXTO, fontSize: 16, fontWeight: 700 }, subtextStyle: { color: TEXTO_2 } } as const;

@Component({
  selector: 'app-cant-estado-cita',
  imports: [CommonModule],
  templateUrl: './cant-estado-cita.html',
})
export class CantEstadoCita implements OnInit, AfterViewInit {

  datosEstado: EstadoCitaCant[] = [];
  datosEspecialidad: CitasPorEspecialidad[] = [];
  ingresosMensuales: IngresoMensual[] = [];

  public pieChart!: echarts.ECharts;
  public barChart!: echarts.ECharts;
  public lineChart!: echarts.ECharts;

  constructor(private serviceCita: ServiceCita) { }
  ngOnInit(): void {
    this.serviceCita.obtenerCitasPorEstado()
      .subscribe({
        next: (res) => {
          this.datosEstado = res;
          this.renderPieChart();
        },
        error: (err) => console.error('Error al cargar datos de estado', err)
      });

    this.serviceCita.obtenerCantCitasPorEspecialidad()
      .subscribe({
        next: (res) => {
          this.datosEspecialidad = res;
          this.renderBarChart();
        },
        error: (err) => console.error('Error al cargar datos de especialidad', err)
      });

    this.serviceCita.obtenerIngresosMensuales().subscribe({
      next: (res) => {
        this.ingresosMensuales = res;
        this.renderLineChart();
      },
      error: (err) => console.error('Error al cargar ingresos mensuales', err),
    });
  }

  ngAfterViewInit(): void {
    window.addEventListener('resize', () => {
      this.pieChart?.resize();
      this.barChart?.resize();
      this.lineChart?.resize();
    });
  }

  private renderPieChart(): void {
    const dom = document.getElementById('pieEstadoCita') as HTMLElement;
    if (!dom) return;
    this.pieChart = echarts.init(dom);

    const option: echarts.EChartsOption = {
      color: PALETA_AZUL,
      textStyle: { fontFamily: 'Inter, "Segoe UI", Arial, sans-serif' },
      title: {
        ...TITULO,
        text: 'Citas por Estado',
        subtext: 'Datos del sistema'
      },
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      // Leyenda abajo: a la izquierda se montaba sobre las etiquetas del pie en celular y tableta. En un lienzo angosto las
      // etiquetas del pie se ocultan (la leyenda y el tooltip ya dan el nombre y el valor).
      legend: {
        orient: 'horizontal',
        bottom: 0,
        left: 'center',
        textStyle: { color: TEXTO_2 }
      },
      series: [
        {
          name: 'Citas',
          type: 'pie',
          radius: dom.clientWidth < 600 ? '55%' : '50%',
          center: ['50%', '47%'],
          label: { show: dom.clientWidth >= 600, color: TEXTO_2 },
          labelLine: { show: dom.clientWidth >= 600 },
          data: this.datosEstado.map(d => ({
            value: d.cantCita,
            name: d.estadoCita
          })),
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ]
    };
    this.pieChart.setOption(option);
  }


  private renderBarChart(): void {
    const dom = document.getElementById('barEspecialidad') as HTMLElement;
    if (!dom) return;
    this.barChart = echarts.init(dom);

    const option: echarts.EChartsOption = {
      textStyle: { fontFamily: 'Inter, "Segoe UI", Arial, sans-serif' },
      title: {
        ...TITULO,
        text: 'Citas por Especialidad',
        subtext: 'Datos del sistema'
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      xAxis: {
        type: 'category',
        data: this.datosEspecialidad.map(d => d.especialidad),
        ...EJE,
        // Todas las especialidades a la vista: con interval 0 no se omite ninguna y, en un lienzo angosto, se rotan
        axisLabel: { color: TEXTO_2, interval: 0, rotate: dom.clientWidth < 700 ? 35 : 0 }
      },
      // En un lienzo angosto las etiquetas rotadas se salen por la izquierda ("Medicina General" quedaba cortada): más margen
      grid: { top: 80, left: dom.clientWidth < 700 ? 56 : 16, right: 16, bottom: 16, containLabel: true },
      yAxis: {
        type: 'value',
        ...EJE
      },
      series: [
        {
          name: 'Citas',
          type: 'bar',
          data: this.datosEspecialidad.map(d => d.totalCitas),
          itemStyle: {
            color: '#3b82c4',
            borderRadius: [4, 4, 0, 0]
          }
        }
      ]
    };
    this.barChart.setOption(option);
  }

  private renderLineChart(): void {
    const dom = document.getElementById('lineIngresos') as HTMLElement;
    if (!dom) return;
    this.lineChart = echarts.init(dom);

    const data = this.ingresosMensuales;

    const option: echarts.EChartsOption = {
      textStyle: { fontFamily: 'Inter, "Segoe UI", Arial, sans-serif' },
      title: { ...TITULO, text: 'Ingresos Mensuales' },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: data.map(d => d.mesAno),
        ...EJE
      },
      yAxis: { type: 'value', ...EJE },
      series: [
        {
          data: data.map(d => d.total),
          type: 'line',
          smooth: true,
          itemStyle: { color: '#1e3a5f' },
          lineStyle: { color: '#3b82c4', width: 3 },
        },
      ],
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
    };
    this.lineChart.setOption(option);
  }
}
