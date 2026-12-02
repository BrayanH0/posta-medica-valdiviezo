package com.centro_valdiviezo.backend.services;

import java.time.LocalTime;
import java.util.Optional;
import java.util.regex.Pattern;

// RFC-021: única regla para saber si un texto es una hora del día (HH:mm o HH:mm:ss, de 00:00 a 23:59:59).
// La columna Cita.hora_cita es TIME y en MySQL TIME es una duración: admite 25:00:00, negativos y NULL.
// Sin fracciones de segundo: MySQL redondea 23:59:59.9 a 24:00:00.
public final class HoraCita {

    private static final Pattern HORA_DEL_DIA = Pattern.compile("([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?");

    private HoraCita() {
    }

    // Vacío si es nula o no es una hora del día
    public static Optional<LocalTime> interpretar(String texto) {
        if (texto == null || !HORA_DEL_DIA.matcher(texto).matches()) {
            return Optional.empty();
        }
        return Optional.of(LocalTime.parse(texto));
    }
}
