package com.centro_valdiviezo.backend.exception;

// RFC-021: los datos enviados para crear una cita no son válidos -> 400 con este mensaje (GlobalExceptionHandler)
public class DatosCitaInvalidosException extends RuntimeException {

    public DatosCitaInvalidosException(String mensaje) {
        super(mensaje);
    }
}
