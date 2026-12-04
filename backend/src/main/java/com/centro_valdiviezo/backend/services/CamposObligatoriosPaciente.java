package com.centro_valdiviezo.backend.services;

import java.util.ArrayList;
import java.util.List;

import com.centro_valdiviezo.backend.exception.DatosPacienteInvalidosException;
import com.centro_valdiviezo.backend.model.Paciente;

// RFC-025: campos que el alta de paciente (pantalla de registro) exige y que la edición del administrador
// no puede dejar vacíos. El teléfono es opcional y la clave no se edita, por eso no figuran.
public final class CamposObligatoriosPaciente {

    private CamposObligatoriosPaciente() {
    }

    /** Lanza DatosPacienteInvalidosException con los nombres de los campos que faltan; si están todos, no hace nada. */
    public static void exigir(Paciente p) {
        List<String> faltan = new ArrayList<>();
        if (vacio(p.getNombres())) faltan.add("nombres");
        if (vacio(p.getApellidos())) faltan.add("apellidos");
        if (vacio(p.getDni())) faltan.add("DNI");
        if (vacio(p.getFecha_nacimiento())) faltan.add("fecha de nacimiento");
        if (vacio(p.getSexo())) faltan.add("sexo");
        if (!faltan.isEmpty()) {
            throw new DatosPacienteInvalidosException("Faltan campos obligatorios: " + String.join(", ", faltan) + ".");
        }
    }

    private static boolean vacio(String texto) {
        return texto == null || texto.isBlank();
    }
}
