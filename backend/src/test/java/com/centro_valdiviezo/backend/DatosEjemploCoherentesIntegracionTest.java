package com.centro_valdiviezo.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

// U149 y U150 (RFC-023, H-064): los datos de ejemplo de database/BDPostaMedica.sql cuentan una historia coherente con la
// fecha del día en que se cargan. Necesita MySQL con el script recién cargado (igual que U89, U91, U94 y U108).
//  - U149: ninguna cita pasada sigue abierta (Pendiente o Confirmada) y ninguna cita futura está Atendida o Cancelada.
//    Los estados se buscan por nombre en Estado_Cita, no por número.
//  - U150: hay citas abiertas para mostrar (al menos una Pendiente y una Confirmada en el futuro) y cada una cae en un día
//    en que su médico atiende según Disponibilidad_Medico.
// Antes de RFC-023 fallaban: las citas 2 (Confirmada), 6 y 8 (Pendiente) eran de julio de 2023.
@SpringBootTest
class DatosEjemploCoherentesIntegracionTest {

    // WEEKDAY() de MySQL: 0 = lunes ... 6 = domingo; Disponibilidad_Medico guarda el día en español
    private static final String DIA = "ELT(WEEKDAY(c.fecha_cita) + 1, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo')";

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void ningunaCitaPasadaAbiertaNiFuturaCerrada() {
        List<String> incoherentes = jdbc.queryForList(
                "SELECT CONCAT(c.idCita, ' ', c.fecha_cita, ' ', e.nombre_estado) FROM Cita c "
                        + "JOIN Estado_Cita e ON e.id_estado_cita = c.estado_cita "
                        + "WHERE (c.fecha_cita < CURDATE() AND e.nombre_estado IN ('Pendiente', 'Confirmada')) "
                        + "OR (c.fecha_cita > CURDATE() AND e.nombre_estado IN ('Atendida', 'Cancelada')) ORDER BY c.idCita",
                String.class);
        assertEquals(List.of(), incoherentes, "citas cuyo estado no corresponde a su fecha");
    }

    @Test
    void lasCitasAbiertasSonFuturasYEnDiasDeAtencion() {
        Integer pendientes = jdbc.queryForObject("SELECT COUNT(*) FROM Cita c JOIN Estado_Cita e ON e.id_estado_cita = c.estado_cita "
                + "WHERE e.nombre_estado = 'Pendiente' AND c.fecha_cita >= CURDATE()", Integer.class);
        Integer confirmadas = jdbc.queryForObject("SELECT COUNT(*) FROM Cita c JOIN Estado_Cita e ON e.id_estado_cita = c.estado_cita "
                + "WHERE e.nombre_estado = 'Confirmada' AND c.fecha_cita >= CURDATE()", Integer.class);
        assertTrue(pendientes > 0, "hay al menos una cita Pendiente por venir");
        assertTrue(confirmadas > 0, "hay al menos una cita Confirmada por venir");

        List<String> fueraDeHorario = jdbc.queryForList(
                "SELECT CONCAT(c.idCita, ' ', c.fecha_cita, ' ', c.hora_cita) FROM Cita c "
                        + "JOIN Estado_Cita e ON e.id_estado_cita = c.estado_cita "
                        + "WHERE e.nombre_estado IN ('Pendiente', 'Confirmada') AND NOT EXISTS (SELECT 1 FROM Disponibilidad_Medico d "
                        + "WHERE d.id_medico = c.id_medico AND d.dia_semana = " + DIA
                        + " AND c.hora_cita >= d.hora_inicio AND c.hora_cita < d.hora_fin) ORDER BY c.idCita",
                String.class);
        assertEquals(List.of(), fueraDeHorario, "citas abiertas en un día u hora en que su médico no atiende");
    }
}
