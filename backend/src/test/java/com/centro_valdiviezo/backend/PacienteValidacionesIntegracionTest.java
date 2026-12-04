package com.centro_valdiviezo.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

import com.centro_valdiviezo.backend.seguridad.TokenUtils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

// RFC-025 (U157 y U158): validaciones de paciente con el contexto completo de Spring y la BD real (necesita MySQL con
// database/BDPostaMedica.sql cargada, igual que U94). Crea su propio paciente ("RFC-025 ...", DNI propio) y lo borra
// antes y después; no toca los de la semilla.
@SpringBootTest
@AutoConfigureMockMvc
class PacienteValidacionesIntegracionTest {

    private static final String NOMBRES = "RFC-025 integracion";
    private static final String DNI_PROPIO = "R0000025"; // no es un DNI real: no coincide con ningún otro
    private static final String MENSAJE_DNI = "El DNI ya está registrado. Por favor use otro DNI o inicie sesión.";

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
        jdbc.update("DELETE FROM Paciente WHERE dni = ?", DNI_PROPIO);
    }

    private static Map<String, Object> cuerpo(String nombres) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("nombres", nombres);
        c.put("apellidos", "Prueba");
        c.put("dni", DNI_PROPIO);
        c.put("clave", "Clave#025a");
        c.put("fecha_nacimiento", "1990-01-01");
        c.put("sexo", "F");
        c.put("telefono", "900000025");
        c.put("id_estado_paciente", 1);
        c.put("id_ubigeo", 1);
        return c;
    }

    private MockHttpServletResponse crear(Map<String, Object> c) throws Exception {
        return mvc.perform(post("/api/paciente/crear").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(c))).andReturn().getResponse();
    }

    private MockHttpServletResponse editarComoAdmin(int id, Map<String, Object> c) throws Exception {
        return mvc.perform(put("/api/paciente/actualizar/" + id).contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + tokenUtils.generarToken(1, "administrador"))
                .content(json.writeValueAsString(c))).andReturn().getResponse();
    }

    private Map<String, Object> fila() {
        return jdbc.queryForMap("SELECT nombres, apellidos, dni, sexo FROM Paciente WHERE dni = ?", DNI_PROPIO);
    }

    // U157: editar con un campo obligatorio vacío responde 400 con el mensaje y la fila no cambia
    @Test
    void editarConUnCampoObligatorioVacioResponde400YNoCambiaLaFila() throws Exception {
        MockHttpServletResponse alta = crear(cuerpo(NOMBRES));
        assertEquals(200, alta.getStatus(), alta.getContentAsString());
        int id = json.readTree(alta.getContentAsString()).get("idPaciente").asInt();
        Map<String, Object> antes = fila();

        Map<String, Object> vacioNombres = cuerpo("");
        MockHttpServletResponse r = editarComoAdmin(id, vacioNombres);
        assertEquals(400, r.getStatus(), r.getContentAsString());
        JsonNode cuerpoRespuesta = json.readTree(r.getContentAsString());
        assertEquals("Faltan campos obligatorios: nombres.", cuerpoRespuesta.get("message").asText());
        assertEquals(antes, fila());

        Map<String, Object> sinApellidosNiSexo = cuerpo("Cambiado");
        sinApellidosNiSexo.put("apellidos", "   ");
        sinApellidosNiSexo.remove("sexo");
        assertEquals(400, editarComoAdmin(id, sinApellidosNiSexo).getStatus());
        assertEquals(antes, fila());

        // Con todo completo la edición sigue funcionando
        MockHttpServletResponse bien = editarComoAdmin(id, cuerpo("Cambiado"));
        assertEquals(200, bien.getStatus(), bien.getContentAsString());
        assertEquals("Cambiado", fila().get("nombres"));
    }

    // U158: registrar un DNI que ya existe responde 409 con el mensaje (sin texto SQL) y el original no cambia
    @Test
    void registrarUnDniRepetidoResponde409ConMensajeYNoCambiaElOriginal() throws Exception {
        assertEquals(200, crear(cuerpo(NOMBRES)).getStatus());
        Map<String, Object> antes = fila();

        MockHttpServletResponse r = crear(cuerpo("RFC-025 repetido"));

        assertEquals(409, r.getStatus(), r.getContentAsString());
        JsonNode c = json.readTree(r.getContentAsString());
        assertEquals(MENSAJE_DNI, c.get("message").asText());
        assertEquals("error", c.get("status").asText());
        String texto = r.getContentAsString().toLowerCase();
        assertFalse(texto.contains("duplicate") || texto.contains("sql") || texto.contains("insert"));
        assertEquals(antes, fila());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM Paciente WHERE dni = ?", Integer.class, DNI_PROPIO));
    }
}
