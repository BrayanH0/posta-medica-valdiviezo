package com.centro_valdiviezo.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.centro_valdiviezo.backend.exception.DatosCitaInvalidosException;
import com.centro_valdiviezo.backend.model.Cita;
import com.centro_valdiviezo.backend.repository.CitaRepository;
import com.centro_valdiviezo.backend.repository.Estado_CitaRepository;

// RFC-021 (U138 a U141): CitaService.crearCita protege por sí solo, sin depender del controlador.
@ExtendWith(MockitoExtension.class)
class CitaServiceAltaTest {

    @Mock
    private CitaRepository citaRepository;

    @Mock
    private Estado_CitaRepository estadoCitaRepository;

    private CitaService service;

    @BeforeEach
    void crear() {
        service = new CitaService(citaRepository, estadoCitaRepository);
    }

    private static Cita cita(String hora) {
        Cita c = new Cita();
        c.setIdCita(55);
        c.setId_paciente(1);
        c.setId_medico(2);
        c.setFecha_cita("2026-01-01");
        c.setHora_cita(hora);
        c.setMotivo("m");
        c.setEstado_cita(4);
        return c;
    }

    // U138
    @Test
    void guardaSinIdYEnPendienteYConservaLoDemas() {
        Cita c = cita("08:00:00");

        service.crearCita(c);

        verify(citaRepository).save(c);
        assertNull(c.getIdCita());
        assertEquals(1, c.getEstado_cita());
        assertEquals(1, c.getId_paciente());
        assertEquals(2, c.getId_medico());
        assertEquals("2026-01-01", c.getFecha_cita());
        assertEquals("08:00:00", c.getHora_cita());
        assertEquals("m", c.getMotivo());
    }

    private void seRechaza(Cita c, String mensaje) {
        DatosCitaInvalidosException e = assertThrows(DatosCitaInvalidosException.class, () -> service.crearCita(c));

        assertEquals(mensaje, e.getMessage());
        verify(citaRepository, never()).save(any());
    }

    // U139
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = { "", "25:00", "24:00:00", "-01:00:00", "23:59:59.9", "abc" })
    void conHoraInvalidaNoGuarda(String hora) {
        seRechaza(cita(hora), "La hora de la cita es obligatoria y debe estar entre 00:00 y 23:59.");
    }

    // U140
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = { "", "2099-02-29", "2099-13-01", "0000-00-00", "2099-1-1", "abc" })
    void conFechaInvalidaNoGuarda(String fecha) {
        Cita c = cita("08:00:00");
        c.setFecha_cita(fecha);

        seRechaza(c, "La fecha de la cita es obligatoria y debe ser una fecha válida (AAAA-MM-DD).");
    }

    // U141
    @Test
    void sinMedicoNoGuarda() {
        Cita c = cita("08:00:00");
        c.setId_medico(null);

        seRechaza(c, "El médico de la cita es obligatorio.");
    }
}
