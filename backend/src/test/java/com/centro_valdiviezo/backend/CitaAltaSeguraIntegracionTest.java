package com.centro_valdiviezo.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.centro_valdiviezo.backend.seguridad.TokenUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

// RFC-021 (U128 a U137 y U142 a U146): alta de citas segura, con el contexto completo de Spring y la BD real
// (necesita MySQL con database/BDPostaMedica.sql cargada, igual que U94). Reproduce los 3 ataques:
// apropiarse de una cita con su idCita, elegir el estado y guardar una hora que no es del día; y la doble
// reserva con la fecha o el médico nulos (del /code-review del PR #86).
// Usa motivos, especialidad y médico propios ("RFC-021 ...") y los borra antes y después.
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class CitaAltaSeguraIntegracionTest {

    private static final String FECHA = "2099-12-24";
    private static final String MOTIVO = "RFC-021 integracion";
    private static final String ESPECIALIDAD = "RFC-021 integracion";
    private static final String CMP = "RFC021-PRUEBA";
    private static final String DNI_MEDICO_PROPIO = "RFC00021"; // no es un DNI real: no coincide con ningún otro
    private static final int VICTIMA = 1;
    private static final int ATACANTE = 2;
    private static final int MEDICO = 1;
    private static final int PENDIENTE = 1;
    private static final int CANCELADA = 3;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TokenUtils tokenUtils;

    private final ObjectMapper json = new ObjectMapper();

    @BeforeEach
    @AfterEach
    void limpiar() {
        jdbc.update("DELETE FROM Cita WHERE motivo LIKE ?", MOTIVO + "%");
        jdbc.update("DELETE FROM Medico WHERE cmp = ?", CMP);
        jdbc.update("DELETE FROM Especialidad WHERE nombre_especialidad = ?", ESPECIALIDAD);
    }

    // --- Ayudas ---

    private MockHttpServletResponse enviar(MockHttpServletRequestBuilder req, int id, String rol) throws Exception {
        return mvc.perform(req.header("Authorization", "Bearer " + tokenUtils.generarToken(id, rol))).andReturn().getResponse();
    }

    private static Map<String, Object> cuerpoDeCita(Integer idPaciente, String hora) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("id_paciente", idPaciente);
        c.put("id_medico", MEDICO);
        c.put("fecha_cita", FECHA);
        c.put("hora_cita", hora);
        c.put("motivo", MOTIVO);
        c.put("estado_cita", PENDIENTE);
        return c;
    }

    private MockHttpServletResponse reservar(int idPaciente, Map<String, Object> cuerpo) throws Exception {
        return enviar(post("/api/cita").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(cuerpo)),
                idPaciente, "paciente");
    }

    private JsonNode reservada(int idPaciente, Map<String, Object> cuerpo) throws Exception {
        MockHttpServletResponse r = reservar(idPaciente, cuerpo);
        assertEquals(200, r.getStatus(), r.getContentAsString());
        return json.readTree(r.getContentAsString());
    }

    private Map<String, Object> fila(int idCita) {
        return jdbc.queryForMap("SELECT id_paciente, id_medico, CAST(fecha_cita AS CHAR(10)) AS fecha, "
                + "CAST(hora_cita AS CHAR(10)) AS hora, motivo, estado_cita FROM Cita WHERE idCita = ?", idCita);
    }

    private int citasDeLaPrueba() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM Cita WHERE motivo LIKE ?", Integer.class, MOTIVO + "%");
    }

    // --- Ataque 1: apropiarse de una cita ajena con su idCita ---

    // U128
    @Test
    void conElIdDeUnaCitaAjenaSeCreaOtraYLaAjenaNoCambia() throws Exception {
        int idVictima = reservada(VICTIMA, cuerpoDeCita(VICTIMA, "09:00:00")).get("idCita").asInt();
        Map<String, Object> antes = fila(idVictima);

        Map<String, Object> ataque = cuerpoDeCita(ATACANTE, "09:20:00");
        ataque.put("idCita", idVictima);
        ataque.put("motivo", MOTIVO + " ataque");
        JsonNode creada = reservada(ATACANTE, ataque);

        assertEquals(antes, fila(idVictima));
        assertNotEquals(idVictima, creada.get("idCita").asInt());
        assertEquals(ATACANTE, fila(creada.get("idCita").asInt()).get("id_paciente"));
        assertEquals(2, citasDeLaPrueba());
        // La víctima la sigue viendo; el atacante no la ve ni la borra
        assertEquals(200, enviar(get("/api/cita/" + idVictima), VICTIMA, "paciente").getStatus());
        assertEquals(403, enviar(get("/api/cita/" + idVictima), ATACANTE, "paciente").getStatus());
        assertEquals(403, enviar(delete("/api/cita/" + idVictima), ATACANTE, "paciente").getStatus());
        assertEquals(antes, fila(idVictima));
    }

    // U129: la propia tampoco se modifica (por ejemplo, reactivar una que el médico canceló)
    @Test
    void conElIdDeUnaCitaPropiaCanceladaNoSeReactiva() throws Exception {
        int id = reservada(VICTIMA, cuerpoDeCita(VICTIMA, "10:00:00")).get("idCita").asInt();
        jdbc.update("UPDATE Cita SET estado_cita = ? WHERE idCita = ?", CANCELADA, id);
        Map<String, Object> antes = fila(id);

        Map<String, Object> ataque = cuerpoDeCita(VICTIMA, "10:20:00");
        ataque.put("idCita", id);
        JsonNode creada = reservada(VICTIMA, ataque);

        assertEquals(antes, fila(id));
        assertNotEquals(id, creada.get("idCita").asInt());
    }

    // U130: el dueño sale del token aunque el cuerpo no lo traiga
    @Test
    void elDuenoSaleDelTokenSiElCuerpoNoLoTrae() throws Exception {
        Map<String, Object> sinPaciente = cuerpoDeCita(null, "11:00:00");
        JsonNode creada = reservada(ATACANTE, sinPaciente);

        assertEquals(ATACANTE, fila(creada.get("idCita").asInt()).get("id_paciente"));
    }

    // U131: a nombre de otro, con o sin idCita, sigue el 403 de RFC-011 y no se guarda nada
    @Test
    void aNombreDeOtroPacienteEs403YNoSeGuarda() throws Exception {
        int idVictima = reservada(VICTIMA, cuerpoDeCita(VICTIMA, "11:20:00")).get("idCita").asInt();
        Map<String, Object> antes = fila(idVictima);
        Map<String, Object> ataque = cuerpoDeCita(VICTIMA, "11:40:00");

        assertEquals(403, reservar(ATACANTE, ataque).getStatus());
        ataque.put("idCita", idVictima);
        assertEquals(403, reservar(ATACANTE, ataque).getStatus());

        assertEquals(antes, fila(idVictima));
        assertEquals(1, citasDeLaPrueba());
    }

    // --- Ataque 2: elegir el estado ---

    // U132 (todos los del catálogo, uno inexistente y nulo)
    @ParameterizedTest
    @NullSource
    @ValueSource(ints = { 1, 2, 3, 4, 5, 99 })
    void laCitaNacePendienteVengaLoQueVengaEnElCuerpo(Integer estado) throws Exception {
        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, "12:00:00");
        cuerpo.put("estado_cita", estado);
        JsonNode creada = reservada(ATACANTE, cuerpo);

        assertEquals(PENDIENTE, creada.get("estado_cita").asInt());
        assertEquals("Pendiente", jdbc.queryForObject("SELECT e.nombre_estado FROM Cita c "
                + "JOIN Estado_Cita e ON e.id_estado_cita = c.estado_cita WHERE c.idCita = ?",
                String.class, creada.get("idCita").asInt()));
    }

    // U133: los ingresos no suben por lo que mande el paciente
    @Test
    void crearUnaCitaComoAtendidaNoCambiaLosIngresos() throws Exception {
        String antes = enviar(get("/api/reportes/ingresosMensuales"), 1, "administrador").getContentAsString();
        JsonNode panelAntes = json.readTree(enviar(get("/api/reportes/dashboard"), 1, "administrador").getContentAsString());

        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, "12:20:00");
        cuerpo.put("estado_cita", 4);
        reservada(ATACANTE, cuerpo);

        JsonNode panel = json.readTree(enviar(get("/api/reportes/dashboard"), 1, "administrador").getContentAsString());
        assertEquals(panelAntes.get("totalIngresos").asDouble(), panel.get("totalIngresos").asDouble());
        assertEquals(panelAntes.get("citasAtendidas").asInt(), panel.get("citasAtendidas").asInt());
        assertEquals(antes, enviar(get("/api/reportes/ingresosMensuales"), 1, "administrador").getContentAsString());
    }

    // --- Ataque 3: hora nula o que no es una hora del día ---

    // U134. 23:59:59.9 se incluye porque MySQL la redondea a 24:00:00
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = { "", "   ", "25:00", "25:00:00", "24:00:00", "-01:00:00", "10:60:00", "10:00:60", "838:59:59",
            "23:59:59.9", "1000", "9:00", "10", " 10:00:00", "10:00:00 ", "abc", "undefined:00" })
    void unaHoraQueNoEsDelDiaSeRechazaConMensajeClaroYNoSeGuarda(String hora) throws Exception {
        MockHttpServletResponse r = reservar(ATACANTE, cuerpoDeCita(ATACANTE, hora));
        String cuerpo = r.getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

        assertEquals(400, r.getStatus(), cuerpo);
        JsonNode error = json.readTree(cuerpo);
        assertEquals("error", error.get("status").asText());
        assertEquals("La hora de la cita es obligatoria y debe estar entre 00:00 y 23:59.", error.get("message").asText());
        assertEquals(0, citasDeLaPrueba());
    }

    // U135: sin el campo hora_cita, igual que nula
    @Test
    void sinElCampoHoraSeRechaza() throws Exception {
        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, null);
        cuerpo.remove("hora_cita");

        assertEquals(400, reservar(ATACANTE, cuerpo).getStatus());
        assertEquals(0, citasDeLaPrueba());
    }

    // U136: las horas del día se siguen aceptando (límites incluidos) y se devuelven como llegaron
    @ParameterizedTest
    @ValueSource(strings = { "00:00:00", "08:00:00", "08:00", "10:07:00", "23:59:59" })
    void lasHorasDelDiaSeSiguenAceptando(String hora) throws Exception {
        assertEquals(hora, reservada(ATACANTE, cuerpoDeCita(ATACANTE, hora)).get("hora_cita").asText());
    }

    // --- Informes con citas malas que ya están en la BD ---

    // Especialidad y médico propios: en el resumen esa especialidad solo tiene las 2 citas de la prueba.
    // La clave no es un hash, así que nadie puede entrar con este médico.
    private int crearMedicoPropio() {
        jdbc.update("INSERT INTO Especialidad (nombre_especialidad, precio) VALUES (?, 0)", ESPECIALIDAD);
        jdbc.update("INSERT INTO Medico (nombres, apellidos, cmp, dni, clave, id_especialidad) SELECT 'Prueba', 'RFC-021', ?, ?, 'sin acceso', "
                + "id_especialidad FROM Especialidad WHERE nombre_especialidad = ?", CMP, DNI_MEDICO_PROPIO, ESPECIALIDAD);
        return jdbc.queryForObject("SELECT id_medico FROM Medico WHERE cmp = ?", Integer.class, CMP);
    }

    private int insertarCita(int medico, String fecha, String hora, String sufijo) {
        jdbc.update("INSERT INTO Cita (id_paciente, id_medico, fecha_cita, hora_cita, motivo, estado_cita) VALUES (?, ?, ?, ?, ?, ?)",
                VICTIMA, medico, fecha, hora, MOTIVO + sufijo, PENDIENTE);
        return jdbc.queryForObject("SELECT idCita FROM Cita WHERE motivo = ?", Integer.class, MOTIVO + sufijo);
    }

    // U137: Informes responde aunque en la BD haya citas con datos malos, sin esconderlas ni tocar las demás.
    // Se insertan por SQL: el alta las rechaza (U134 y U142 a U144), pero pueden existir de antes o venir del PUT del
    // administrador, que no valida. U145: cada cita mala deja un aviso con su id en el log; la sana, no.
    @ParameterizedTest
    @CsvSource(nullValues = "NULL", value = { "2099-12-24, NULL", "2099-12-24, 25:00:00", "2099-12-24, -01:00:00",
            "2099-12-24, 838:59:59", "NULL, 09:00:00", "NULL, NULL" })
    void elResumenRespondeConCitasMalasEnLaBd(String fecha, String hora, CapturedOutput log) throws Exception {
        int medico = crearMedicoPropio();
        int sana = insertarCita(medico, "2099-12-25", "08:40:00", " sana");
        int mala = insertarCita(medico, fecha, hora, " mala");

        MockHttpServletResponse r = enviar(get("/api/reportes/resumen"), 1, "administrador");
        assertEquals(200, r.getStatus(), r.getContentAsString());

        // De la más reciente a la más antigua; MySQL deja al final la fecha nula
        List<String> propias = new ArrayList<>();
        for (JsonNode f : json.readTree(r.getContentAsString())) {
            if (ESPECIALIDAD.equals(f.path("especialidad").asText())) {
                propias.add(f.path("fecha").asText() + " " + f.path("hora").asText());
            }
        }
        String horaVisible = "09:00:00".equals(hora) ? hora : "null";
        assertEquals(List.of("2099-12-25 08:40:00", fecha + " " + horaVisible), propias);

        assertTrue(log.getAll().contains("la cita " + mala + " "), "falta el aviso de la cita mala");
        assertFalse(log.getAll().contains("la cita " + sana + " "), "aviso de una cita sana");
        for (String ruta : new String[] { "/api/reportes/dashboard", "/api/reportes/ingresosMensuales",
                "/api/cita/porEstado", "/api/cita/porEspecialidad" }) {
            assertEquals(200, enviar(get(ruta), 1, "administrador").getStatus(), ruta);
        }
    }

    // --- Doble reserva con NULL: la UNIQUE (médico, fecha, hora, activo) admite filas repetidas si una columna es NULL ---

    private void seRechaza(int idPaciente, Map<String, Object> cuerpo, String mensaje) throws Exception {
        MockHttpServletResponse r = reservar(idPaciente, cuerpo);
        String texto = r.getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

        assertEquals(400, r.getStatus(), texto);
        assertEquals("error", json.readTree(texto).get("status").asText());
        assertEquals(mensaje, json.readTree(texto).get("message").asText());
        assertEquals(0, citasDeLaPrueba());
    }

    // U142: dos pacientes piden el mismo hueco con la fecha o el médico nulos, o sin el campo. Primero los dos envíos,
    // para que con el código anterior se vea la doble reserva completa.
    @ParameterizedTest
    @CsvSource({ "fecha_cita, true", "fecha_cita, false", "id_medico, true", "id_medico, false" })
    void conFechaOMedicoNulosNoHayDobleReserva(String campo, boolean enviarNulo) throws Exception {
        for (int paciente : new int[] { VICTIMA, ATACANTE }) {
            Map<String, Object> cuerpo = cuerpoDeCita(paciente, "13:00:00");
            cuerpo.remove(campo);
            if (enviarNulo) {
                cuerpo.put(campo, null);
            }
            reservar(paciente, cuerpo);
        }

        assertEquals(0, citasDeLaPrueba(), "citas guardadas en el mismo hueco");
    }

    // U143
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = { "", "   ", "2099-02-29", "2099-04-31", "2099-13-01", "2099-00-10", "2099-12-00", "0000-00-00", "0000-01-01",
            "2099-1-1", "20991224", "2099/12/24", "24-12-2099", "2099-12-24T10:00", " 2099-12-24", "2099-12-24 ", "+12099-12-24", "abc" })
    void unaFechaNulaOInvalidaSeRechazaConMensajeClaroYNoSeGuarda(String fecha) throws Exception {
        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, "13:20:00");
        cuerpo.put("fecha_cita", fecha);

        seRechaza(ATACANTE, cuerpo, "La fecha de la cita es obligatoria y debe ser una fecha válida (AAAA-MM-DD).");
    }

    // U144
    @Test
    void sinMedicoSeRechazaConMensajeClaroYNoSeGuarda() throws Exception {
        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, "13:40:00");
        cuerpo.put("id_medico", null);

        seRechaza(ATACANTE, cuerpo, "El médico de la cita es obligatorio.");
    }

    // U146: las fechas del calendario se siguen aceptando, también pasadas, en domingo y un 29 de febrero (H-052 no entra aquí)
    @ParameterizedTest
    @ValueSource(strings = { "2020-01-01", "2099-12-27", "2096-02-29", "1000-01-01", "9999-12-31" })
    void lasFechasDelCalendarioSeSiguenAceptando(String fecha) throws Exception {
        Map<String, Object> cuerpo = cuerpoDeCita(ATACANTE, "14:00:00");
        cuerpo.put("fecha_cita", fecha);

        assertEquals(fecha, reservada(ATACANTE, cuerpo).get("fecha_cita").asText());
    }
}
