package com.gaurav.signaldesk.source;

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
  "spring.datasource.url=jdbc:h2:mem:source_api;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
  "spring.datasource.driver-class-name=org.h2.Driver", "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
@Transactional
class SourceApiTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired SourceRepository repository;

  private String body(String name, String type, String url) throws Exception {
    return json.writeValueAsString(Map.of("name", name, "type", type, "url", url));
  }

  @Test void createListLookupAndDeleteUseTheSameStoredRecord() throws Exception {
    mvc.perform(get("/api/sources")).andExpect(content().json("[]"));
    var response = mvc.perform(post("/api/sources").contentType("application/json")
      .content(body("  Research feed  ", "RSS", "  https://example.org/feed.xml  ")))
      .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("Research feed"))
      .andExpect(jsonPath("$.url").value("https://example.org/feed.xml"))
      .andReturn().getResponse().getContentAsString();
    var id = UUID.fromString(json.readTree(response).get("id").asText());
    assertTrue(repository.existsById(id));
    mvc.perform(get("/api/sources")).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(id.toString()));
    mvc.perform(get("/api/sources/" + id)).andExpect(status().isOk()).andExpect(content().json(response));
    mvc.perform(delete("/api/sources/" + id)).andExpect(status().isNoContent()).andExpect(content().string(""));
    assertFalse(repository.existsById(id));
    mvc.perform(get("/api/sources/" + id)).andExpect(status().isNotFound());
    mvc.perform(delete("/api/sources/" + id)).andExpect(status().isNotFound());
  }

  @Test void rejectsUnsupportedOrCredentialBearingUrlsWithoutSaving() throws Exception {
    for (var url : java.util.List.of("not a url", "ftp://example.org/feed", "javascript:alert(1)",
      "https:///missing-host", "https://user:password@example.org/feed", "https://example.org/feed#fragment",
      "https://example.org:99999/feed", "https://example.org:0/feed")) {
      mvc.perform(post("/api/sources").contentType("application/json").content(body("Feed", "RSS", url)))
        .andExpect(status().isBadRequest());
    }
    assertEquals(0, repository.count());
  }

  @Test void rejectsInvalidNameTypeAndLengthWithoutSaving() throws Exception {
    for (var request : java.util.List.of(body(" ", "RSS", "https://example.org"),
      body("x".repeat(256), "RSS", "https://example.org"), body("Feed", "PDF", "https://example.org"),
      body("Feed", "x".repeat(256), "https://example.org"), body("Feed", "RSS", " "),
      body("Feed", "RSS", "https://example.org/" + "x".repeat(1000)))) {
      mvc.perform(post("/api/sources").contentType("application/json").content(request)).andExpect(status().isBadRequest());
    }
    assertEquals(0, repository.count());
  }

  @Test void malformedJsonAndUuidReturnClientErrors() throws Exception {
    mvc.perform(post("/api/sources").contentType("application/json").content("{bad")).andExpect(status().isBadRequest());
    mvc.perform(get("/api/sources/not-a-uuid")).andExpect(status().isBadRequest());
    mvc.perform(delete("/api/sources/not-a-uuid")).andExpect(status().isBadRequest());
    assertEquals(0, repository.count());
  }

  @Test void acceptsSupportedUrlFormsAndMaximumNameLength() throws Exception {
    for (var url : java.util.List.of("http://example.org:8080/feed?format=rss", "https://example.org/feed.xml")) {
      mvc.perform(post("/api/sources").contentType("application/json").content(body("x".repeat(255), "RSS", url)))
        .andExpect(status().isCreated());
    }
    assertEquals(2, repository.count());
  }
}
