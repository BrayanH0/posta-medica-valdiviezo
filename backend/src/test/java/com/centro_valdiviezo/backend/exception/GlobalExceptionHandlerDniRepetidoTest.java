package com.centro_valdiviezo.backend.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.sql.SQLIntegrityConstraintViolationException;
import java.util.Map;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

// RFC-025 (b): registrar un DNI de paciente repetido se responde con 409 y un mensaje propio, no con 500 y el
// texto SQL. Las demás violaciones de integridad siguen como antes (RFC-014); la doble reserva sigue en 409 (RFC-012).
class GlobalExceptionHandlerDniRepetidoTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    private static final String MENSAJE = "El DNI ya está registrado. Por favor use otro DNI o inicie sesión.";

    // Misma forma que la excepción que lanza Spring Data con MySQL 8 (mensaje real del driver)
    private static DataIntegrityViolationException violacion(String mensajeMysql, String restriccion) {
        SQLIntegrityConstraintViolationException sql = new SQLIntegrityConstraintViolationException(mensajeMysql, "23000", 1062);
        ConstraintViolationException hibernate = new ConstraintViolationException(
                "could not execute statement [" + mensajeMysql + "]", sql, "insert into Paciente (...) values (...)", restriccion);
        return new DataIntegrityViolationException("could not execute statement; SQL [n/a]; constraint [" + restriccion + "]", hibernate);
    }

    // U155: 409 con el mensaje propio y sin texto SQL (con el nombre de la restricción de Hibernate, sin él y con otra capitalización)
    @Test
    void dniRepetidoResponde409ConMensajeSinTextoSql() {
        DataIntegrityViolationException[] casos = {
                violacion("Duplicate entry '12345678' for key 'paciente.dni'", "paciente.dni"),
                violacion("Duplicate entry '12345678' for key 'paciente.dni'", null),
                violacion("Duplicate entry '12345678' for key 'Paciente.dni'", "Paciente.dni") };
        for (DataIntegrityViolationException ex : casos) {
            ResponseEntity<Map<String, String>> r = handler.handleDataIntegrityViolation(ex);

            assertEquals(HttpStatus.CONFLICT, r.getStatusCode());
            assertEquals(Map.of("message", MENSAJE, "status", "error"), r.getBody());
            String cuerpo = r.getBody().toString().toLowerCase();
            assertFalse(cuerpo.contains("duplicate") || cuerpo.contains("sql") || cuerpo.contains("insert") || cuerpo.contains("12345678"));
        }
    }

    // U156: el DNI de otra tabla (médico) y otras violaciones siguen como antes (500); la doble reserva sigue en 409 con su mensaje
    @Test
    void lasDemasViolacionesDeIntegridadSiguenComoAntes() {
        DataIntegrityViolationException medico = violacion("Duplicate entry '10000001' for key 'medico.dni'", "medico.dni");
        DataIntegrityViolationException clave = violacion(
                "Cannot add or update a child row: a foreign key constraint fails (`cita_ibfk_3`)", "cita_ibfk_3");

        assertEquals(handler.handleRuntimeException(medico).getStatusCode(), handler.handleDataIntegrityViolation(medico).getStatusCode());
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, handler.handleDataIntegrityViolation(clave).getStatusCode());

        ResponseEntity<Map<String, String>> horario = handler.handleDataIntegrityViolation(violacion(
                "Duplicate entry '1-2026-11-30-11:00:00-1' for key 'cita.uq_cita_medico_fecha_hora'", "cita.uq_cita_medico_fecha_hora"));
        assertEquals(HttpStatus.CONFLICT, horario.getStatusCode());
        assertEquals("Ese horario ya fue reservado. Elija otra hora.", horario.getBody().get("message"));
    }
}
