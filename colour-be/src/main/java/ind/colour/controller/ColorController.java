package ind.colour.controller;

import ind.colour.entity.Color;
import ind.colour.repository.ColorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/colors")
@CrossOrigin(origins = {"*"})
public class ColorController {

    private final ColorRepository colorRepository;

    @Autowired
    public ColorController(ColorRepository colorRepository) {
        this.colorRepository = colorRepository;
    }

    /**
     * GET /api/colors - Retrieve all colors
     */
    @GetMapping
    public ResponseEntity<List<Color>> getAllColors() {
        List<Color> colors = colorRepository.findAll();
        return ResponseEntity.ok(colors);
    }

    /**
     * GET /api/colors/{id} - Retrieve a specific color by its ID
     */
    @GetMapping("/{id}")
    public ResponseEntity<Color> getColorById(@PathVariable Long id) {
        return colorRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * POST /api/colors - Create a new color
     */
    @PostMapping
    public ResponseEntity<Color> createColor(@RequestBody Color color) {
        Color savedColor = colorRepository.save(color);
        return new ResponseEntity<>(savedColor, HttpStatus.CREATED);
    }

    /**
     * PUT /api/colors/{id} - Update an existing color
     */
    @PutMapping("/{id}")
    public ResponseEntity<Color> updateColor(@PathVariable Long id, @RequestBody Color colorDetails) {
        return colorRepository.findById(id)
                .map(existingColor -> {
                    existingColor.setName(colorDetails.getName());
                    existingColor.setHexCode(colorDetails.getHexCode());
                    Color updatedColor = colorRepository.save(existingColor);
                    return ResponseEntity.ok(updatedColor);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * DELETE /api/colors/{id} - Delete a color by ID
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteColor(@PathVariable Long id) {
        if (colorRepository.existsById(id)) {
            colorRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }
}
