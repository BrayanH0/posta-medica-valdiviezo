package com.centro_valdiviezo.backend.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.function.Consumer;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.centro_valdiviezo.backend.exception.DatosPacienteInvalidosException;
import com.centro_valdiviezo.backend.exception.GlobalExceptionHandler;
import com.centro_valdiviezo.backend.model.Paciente;
import com.centro_valdiviezo.backend.services.IPacienteService;

// RFC-025 (a): la edición de un paciente no puede dejar vacíos los campos obligatorios del alta.
// Se prueba en el controlador con el servicio simulado, igual que el resto de pruebas de ese nivel.
class PacienteValidacionTest {

    private final IPacienteService servicio = mock(IPacienteService.class);
    private final PacienteController controlador = new PacienteController(servicio);

    private static Paciente completo() {
        Paciente p = new Paciente();
        p.setNombres("Ana");
        p.setApellidos("Lopez");
        p.setDni("12345678");
        p.setFecha_nacimiento("1990-05-10");
        p.setSexo("F");
        p.setId_estado_paciente(1);
        p.setId_ubigeo(1);
        return p;
    }

    // U151: cada campo obligatorio vacío, en blanco o nulo se rechaza y no se llama al servicio
    @Test
    void cadaCampoObligatorioVacioEnBlancoONuloSeRechazaYNoSeGuarda() {
        Map<String, Consumer<Paciente>> campos = Map.of(
                "nombres", p -> p.setNombres(null),
                "apellidos", p -> p.setApellidos(null),
                "dni", p -> p.setDni(null),
                "fecha_nacimiento", p -> p.setFecha_nacimiento(null),
                "sexo", p -> p.setSexo(null));
        for (String valorInvalido : new String[] { null, "", "   " }) {
            for (Map.Entry<String, Consumer<Paciente>> campo : campos.entrySet()) {
                Paciente p = completo();
                campo.getValue().accept(p);
                if (valorInvalido != null) {
                    ponerValor(p, campo.getKey(), valorInvalido);
                }
                assertThrows(DatosPacienteInvalidosException.class, () -> controlador.actualizarPaciente(p, 1),
                        campo.getKey() + " = " + valorInvalido);
            }
        }
        verify(servicio, never()).actualizarPaciente(any(), any());
    }

    private static void ponerValor(Paciente p, String campo, String valor) {
        switch (campo) {
            case "nombres" -> p.setNombres(valor);
            case "apellidos" -> p.setApellidos(valor);
            case "dni" -> p.setDni(valor);
            case "fecha_nacimiento" -> p.setFecha_nacimiento(valor);
            default -> p.setSexo(valor);
        }
    }

    // U152: el mensaje dice qué falta; el teléfono (opcional) no se exige
    @Test
    void elMensajeNombraLosCamposQueFaltanYElTelefonoNoSeExige() {
        Paciente p = completo();
        p.setNombres("");
        p.setSexo(" ");
        p.setTelefono(null);

        DatosPacienteInvalidosException ex = assertThrows(DatosPacienteInvalidosException.class,
                () -> controlador.actualizarPaciente(p, 1));

        assertEquals("Faltan campos obligatorios: nombres, sexo.", ex.getMessage());
    }

    // U153: con todo completo (y sin teléfono) delega en el servicio y devuelve lo que este devuelve
    @Test
    void conTodoCompletoDelegaEnElServicio() {
        Paciente p = completo();
        Paciente guardado = completo();
        when(servicio.actualizarPaciente(p, 7)).thenReturn(guardado);

        assertSame(guardado, controlador.actualizarPaciente(p, 7));
        verify(servicio).actualizarPaciente(p, 7);
    }

    // U154: el manejador global responde 400 con el mensaje de la regla, sin texto interno
    @Test
    void elManejadorResponde400ConElMensaje() {
        ResponseEntity<Map<String, String>> r = new GlobalExceptionHandler()
                .handleDatosPacienteInvalidos(new DatosPacienteInvalidosException("Faltan campos obligatorios: nombres."));

        assertEquals(HttpStatus.BAD_REQUEST, r.getStatusCode());
        assertEquals(Map.of("message", "Faltan campos obligatorios: nombres.", "status", "error"), r.getBody());
        assertTrue(r.getBody().get("message").startsWith("Faltan campos obligatorios"));
    }
}
