package com.centro_valdiviezo.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.centro_valdiviezo.backend.seguridad.TokenUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

// RFC-021 (U128 a U137): alta de citas segura, con el contexto completo de Spring y la BD real
// (necesita MySQL con database/BDPostaMedica.sql cargada, igual que U94). Reproduce los 3 ataques:
// apropiarse de una cita con su idCita, elegir el estado y guardar una hora que no es del día.
// Usa motivos propios ("RFC-021 ...") y borra sus citas antes y después.
@SpringBootTest
@AutoConfigureMockMvc
class CitaAltaSeguraIntegracionTest {

    private static final String FECHA = "2099-12-24";
    private static final String MOTIVO = "RFC-021 integracion";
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

    // U137: Informes responde aunque en la BD ya haya citas con datos malos, sin esconderlas ni tocar las demás.
    // Se insertan por SQL porque el alta ya no las deja entrar.
    @ParameterizedTest
    @ValueSource(strings = { "hora nula", "25:00:00", "-01:00:00", "838:59:59", "fecha nula", "fecha y hora nulas" })
    void elResumenRespondeConCitasMalasEnLaBd(String caso) throws Exception {
        String sana = MOTIVO + " sana";
        jdbc.update("INSERT INTO Cita (id_paciente, id_medico, fecha_cita, hora_cita, motivo, estado_cita) VALUES (?, ?, ?, ?, ?, ?)",
                VICTIMA, MEDICO, "2099-12-25", "08:40:00", sana, PENDIENTE);
        boolean fechaNula = caso.startsWith("fecha");
        boolean horaNula = caso.contains("hora");
        // Con fecha nula MySQL la ordena al final: va a la especialidad con menos citas para que entre en sus 5 últimas
        int medico = !fechaNula ? MEDICO : jdbc.queryForObject("SELECT MIN(m.id_medico) FROM Medico m "
                + "LEFT JOIN Cita c ON c.id_medico = m.id_medico GROUP BY m.id_especialidad "
                + "HAVING COUNT(c.idCita) < 5 ORDER BY COUNT(c.idCita) LIMIT 1", Integer.class);
        jdbc.update("INSERT INTO Cita (id_paciente, id_medico, fecha_cita, hora_cita, motivo, estado_cita) VALUES (?, ?, ?, ?, ?, ?)",
                ATACANTE, medico, fechaNula ? null : FECHA, horaNula ? null : fechaNula ? "09:00:00" : caso, MOTIVO + " mala", PENDIENTE);

        MockHttpServletResponse r = enviar(get("/api/reportes/resumen"), 1, "administrador");
        assertEquals(200, r.getStatus(), r.getContentAsString());
        JsonNode filas = json.readTree(r.getContentAsString());

        boolean haySana = false;
        boolean hayMala = false;
        for (JsonNode f : filas) {
            haySana |= "2099-12-25".equals(f.path("fecha").asText()) && "08:40:00".equals(f.path("hora").asText());
            boolean fechaEsperada = fechaNula ? f.path("fecha").isNull() : FECHA.equals(f.path("fecha").asText());
            boolean horaEsperada = fechaNula && !horaNula ? "09:00:00".equals(f.path("hora").asText()) : f.path("hora").isNull();
            hayMala |= fechaEsperada && horaEsperada;
        }
        assertTrue(haySana, filas.toString());
        assertTrue(hayMala, filas.toString());
        for (String ruta : new String[] { "/api/reportes/dashboard", "/api/reportes/ingresosMensuales",
                "/api/cita/porEstado", "/api/cita/porEspecialidad" }) {
            assertEquals(200, enviar(get(ruta), 1, "administrador").getStatus(), ruta);
        }
    }
}
