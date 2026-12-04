package com.centro_valdiviezo.backend.exception;

import org.hibernate.exception.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;

import java.util.HashMap;
import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // RFC-012: restricción de database/BDPostaMedica.sql (y de database/migraciones/RFC-012-slot-activo.sql)
    static final String RESTRICCION_HORARIO_CITA = "uq_cita_medico_fecha_hora";
    static final String MENSAJE_HORARIO_OCUPADO = "Ese horario ya fue reservado. Elija otra hora.";

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, String>> handleRuntimeException(RuntimeException ex) {
        // Deja rastro en el log del servidor; la respuesta al cliente no cambia
        log.error("Error no controlado en la API", ex);
        Map<String, String> error = new HashMap<>();
        error.put("message", ex.getMessage());
        error.put("status", "error");
        return new ResponseEntity<>(error, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // RFC-011: un recurso de otro usuario (UsuarioAutenticado.exigirPropietario) -> 403, no 500.
    // Sin este manejador, handleRuntimeException lo atraparía antes que Spring Security.
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, String>> handleAccessDenied(AccessDeniedException ex) {
        return new ResponseEntity<>(Map.of("error", MENSAJE_SIN_PERMISO), HttpStatus.FORBIDDEN);
    }

    // Mismo texto que el 403 de WebSecurityConfig
    static final String MENSAJE_SIN_PERMISO = "No tiene permiso para este recurso";

    // RFC-021: datos de la cita no válidos -> 400 con el mensaje de la regla que no se cumplió
    @ExceptionHandler(DatosCitaInvalidosException.class)
    public ResponseEntity<Map<String, String>> handleDatosCitaInvalidos(DatosCitaInvalidosException ex) {
        log.warn("Alta de cita rechazada: {}", ex.getMessage());
        return new ResponseEntity<>(Map.of("message", ex.getMessage(), "status", "error"), HttpStatus.BAD_REQUEST);
    }

    // RFC-025: restricción UNIQUE del DNI de Paciente (database/BDPostaMedica.sql: dni CHAR(8) UNIQUE). MySQL la nombra
    // "paciente.dni" (o "Paciente.dni" según el sistema de archivos).
    static final String RESTRICCION_DNI_PACIENTE = "paciente.dni";
    static final String MENSAJE_DNI_REPETIDO = "El DNI ya está registrado. Por favor use otro DNI o inicie sesión.";

    // RFC-025: datos del paciente no válidos al editarlo -> 400 con el mensaje de la regla que no se cumplió
    @ExceptionHandler(DatosPacienteInvalidosException.class)
    public ResponseEntity<Map<String, String>> handleDatosPacienteInvalidos(DatosPacienteInvalidosException ex) {
        log.warn("Edición de paciente rechazada: {}", ex.getMessage());
        return new ResponseEntity<>(Map.of("message", ex.getMessage(), "status", "error"), HttpStatus.BAD_REQUEST);
    }

    // RFC-012: la BD rechazó una segunda cita activa en el mismo horario -> 409 con un mensaje propio, sin texto SQL.
    // RFC-025: lo mismo con un DNI de paciente repetido (409 con su mensaje, en lugar de 500 con el texto SQL).
    // Cualquier otra violación de integridad sigue igual que antes (500, por handleRuntimeException).
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleDataIntegrityViolation(DataIntegrityViolationException ex) {
        if (esHorarioOcupado(ex)) {
            log.warn("Reserva rechazada: el horario ya tiene una cita activa ({})", RESTRICCION_HORARIO_CITA);
            return conflicto(MENSAJE_HORARIO_OCUPADO);
        }
        if (esDniDePacienteRepetido(ex)) {
            log.warn("Registro rechazado: el DNI de paciente ya existe ({})", RESTRICCION_DNI_PACIENTE);
            return conflicto(MENSAJE_DNI_REPETIDO);
        }
        return handleRuntimeException(ex);
    }

    private static ResponseEntity<Map<String, String>> conflicto(String mensaje) {
        Map<String, String> error = new HashMap<>();
        error.put("message", mensaje);
        error.put("status", "error");
        return new ResponseEntity<>(error, HttpStatus.CONFLICT);
    }

    // Busca el nombre de la restricción en la cadena de causas (Hibernate lo expone como constraintName;
    // MySQL lo escribe en el mensaje: "Duplicate entry '…' for key 'cita.uq_cita_medico_fecha_hora'")
    static boolean esHorarioOcupado(Throwable ex) {
        return violaRestriccion(ex, RESTRICCION_HORARIO_CITA);
    }

    static boolean esDniDePacienteRepetido(Throwable ex) {
        return violaRestriccion(ex, RESTRICCION_DNI_PACIENTE);
    }

    private static boolean violaRestriccion(Throwable ex, String restriccion) {
        for (Throwable t = ex; t != null; t = (t.getCause() == t ? null : t.getCause())) {
            if (t instanceof ConstraintViolationException cve && contiene(cve.getConstraintName(), restriccion)) {
                return true;
            }
            if (contiene(t.getMessage(), restriccion)) {
                return true;
            }
        }
        return false;
    }

    private static boolean contiene(String texto, String restriccion) {
        return texto != null && texto.toLowerCase().contains(restriccion);
    }
}
