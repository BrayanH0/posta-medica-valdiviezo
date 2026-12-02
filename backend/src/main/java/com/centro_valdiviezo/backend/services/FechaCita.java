package com.centro_valdiviezo.backend.services;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Optional;
import java.util.regex.Pattern;

// RFC-021: única regla para saber si un texto es una fecha del calendario (AAAA-MM-DD, años 1000 a 9999: el rango de
// DATE en MySQL). No mira si ya pasó ni qué día de la semana es (H-052).
public final class FechaCita {

    private static final Pattern AAAA_MM_DD = Pattern.compile("[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}");

    private FechaCita() {
    }

    // Vacío si es nula o no es una fecha del calendario
    public static Optional<LocalDate> interpretar(String texto) {
        if (texto == null || !AAAA_MM_DD.matcher(texto).matches()) {
            return Optional.empty();
        }
        try {
            return Optional.of(LocalDate.parse(texto));
        } catch (DateTimeParseException e) {
            // Con la forma correcta pero inexistente (2099-02-29, mes 13): es la respuesta de esta regla, no un fallo
            return Optional.empty();
        }
    }
}
