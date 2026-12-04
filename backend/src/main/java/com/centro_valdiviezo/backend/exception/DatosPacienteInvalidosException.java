package com.centro_valdiviezo.backend.exception;

// RFC-025: los datos enviados para editar un paciente no son válidos -> 400 con este mensaje (GlobalExceptionHandler)
public class DatosPacienteInvalidosException extends RuntimeException {

    public DatosPacienteInvalidosException(String mensaje) {
        super(mensaje);
    }
}
