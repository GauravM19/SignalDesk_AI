package com.gaurav.signaldesk.briefing;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
  "spring.datasource.url=jdbc:h2:mem:briefing_api;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
  "spring.datasource.driver-class-name=org.h2.Driver",
  "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
@Transactional
class BriefingApiTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired BriefingRepository repository;

  @Test void noInventedReadyBriefingIsSeeded() throws Exception {
    mvc.perform(get("/api/briefings/today")).andExpect(status().isOk()).andExpect(content().json("[]"));
  }

  @Test void createsPersistedDraftWithStableIdentity() throws Exception {
    var response = mvc.perform(post("/api/briefings").contentType("application/json")
      .content(json.writeValueAsString(Map.of("title", "  Daily AI  ", "topic", "  Research  ", "time", "08:30"))))
      .andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Daily AI"))
      .andExpect(jsonPath("$.topic").value("Research"))
      .andExpect(jsonPath("$.status").value("DRAFT"))
      .andExpect(jsonPath("$.summary").value("Saved configuration. Generation and delivery are not implemented."))
      .andReturn().getResponse().getContentAsString();
    var saved = json.readTree(response);
    var id = UUID.fromString(saved.get("id").asText());
    assertTrue(repository.existsById(id));
    assertTrue(saved.get("generatedAt").isNull());
    assertFalse(saved.get("createdAt").asText().isBlank());
    for (int i = 0; i < 2; i++) {
      mvc.perform(get("/api/briefings/today")).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].id").value(id.toString()))
        .andExpect(jsonPath("$[0].createdAt").value(saved.get("createdAt").asText()));
    }
  }

  @Test void invalidInputsDoNotCreateRecords() throws Exception {
    for (var request : java.util.List.of(
      Map.of("title", " ", "topic", "AI", "time", "08:00"),
      Map.of("title", "Daily", "topic", " ", "time", "08:00"),
      Map.of("title", "Daily", "topic", "AI", "time", "24:00"),
      Map.of("title", "Daily", "topic", "AI", "time", "8am"),
      Map.of("title", "x".repeat(201), "topic", "AI", "time", "08:00"),
      Map.of("title", "Daily", "topic", "x".repeat(201), "time", "08:00")
    )) {
      mvc.perform(post("/api/briefings").contentType("application/json").content(json.writeValueAsString(request)))
        .andExpect(status().isBadRequest());
    }
    assertEquals(0, repository.count());
  }

  @Test void malformedJsonDoesNotCreateRecords() throws Exception {
    mvc.perform(post("/api/briefings").contentType("application/json").content("{broken"))
      .andExpect(status().isBadRequest());
    assertEquals(0, repository.count());
  }
}
