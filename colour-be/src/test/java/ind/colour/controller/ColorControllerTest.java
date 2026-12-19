package ind.colour.controller;

import ind.colour.entity.Color;
import ind.colour.repository.ColorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.ObjectMapper;

import java.util.Arrays;
import java.util.Optional;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class ColorControllerTest {

    private MockMvc mockMvc;

    @Mock
    private ColorRepository colorRepository;

    @InjectMocks
    private ColorController colorController;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(colorController).build();
    }

    @Test
    void getAllColors_ShouldReturnListOfColors() throws Exception {
        Color color1 = new Color(1L, "Crimson", "#DC143C");
        Color color2 = new Color(2L, "Navy", "#000080");
        when(colorRepository.findAll()).thenReturn(Arrays.asList(color1, color2));

        mockMvc.perform(get("/api/colors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id", is(1)))
                .andExpect(jsonPath("$[0].name", is("Crimson")))
                .andExpect(jsonPath("$[0].hexCode", is("#DC143C")))
                .andExpect(jsonPath("$[1].id", is(2)))
                .andExpect(jsonPath("$[1].name", is("Navy")))
                .andExpect(jsonPath("$[1].hexCode", is("#000080")));
    }

    @Test
    void getColorById_WhenFound_ShouldReturnColor() throws Exception {
        Color color = new Color(1L, "Crimson", "#DC143C");
        when(colorRepository.findById(1L)).thenReturn(Optional.of(color));

        mockMvc.perform(get("/api/colors/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Crimson")))
                .andExpect(jsonPath("$.hexCode", is("#DC143C")));
    }

    @Test
    void getColorById_WhenNotFound_ShouldReturn404() throws Exception {
        when(colorRepository.findById(99L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/colors/99"))
                .andExpect(status().isNotFound());
    }

    @Test
    void createColor_ShouldReturnCreatedColorWithStatus201() throws Exception {
        Color newColor = new Color("Crimson", "#DC143C");
        Color savedColor = new Color(1L, "Crimson", "#DC143C");
        when(colorRepository.save(any(Color.class))).thenReturn(savedColor);

        mockMvc.perform(post("/api/colors")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newColor)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Crimson")))
                .andExpect(jsonPath("$.hexCode", is("#DC143C")));
    }

    @Test
    void updateColor_WhenExists_ShouldReturnUpdatedColor() throws Exception {
        Color existingColor = new Color(1L, "Old Red", "#FF0000");
        Color updatedColorInfo = new Color("Crimson", "#DC143C");
        Color savedColor = new Color(1L, "Crimson", "#DC143C");

        when(colorRepository.findById(1L)).thenReturn(Optional.of(existingColor));
        when(colorRepository.save(any(Color.class))).thenReturn(savedColor);

        mockMvc.perform(put("/api/colors/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatedColorInfo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Crimson")))
                .andExpect(jsonPath("$.hexCode", is("#DC143C")));
    }

    @Test
    void updateColor_WhenNotFound_ShouldReturn404() throws Exception {
        Color updatedColorInfo = new Color("Crimson", "#DC143C");
        when(colorRepository.findById(99L)).thenReturn(Optional.empty());

        mockMvc.perform(put("/api/colors/99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatedColorInfo)))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteColor_WhenExists_ShouldReturn204() throws Exception {
        when(colorRepository.existsById(1L)).thenReturn(true);
        doNothing().when(colorRepository).deleteById(1L);

        mockMvc.perform(delete("/api/colors/1"))
                .andExpect(status().isNoContent());

        verify(colorRepository).deleteById(1L);
    }

    @Test
    void deleteColor_WhenNotFound_ShouldReturn404() throws Exception {
        when(colorRepository.existsById(99L)).thenReturn(false);

        mockMvc.perform(delete("/api/colors/99"))
                .andExpect(status().isNotFound());
    }

    @Test
    void corsHeader_ShouldBePresentForLocalReactServer() throws Exception {
        mockMvc.perform(options("/api/colors")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
    }
}
