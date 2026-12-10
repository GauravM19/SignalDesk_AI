package com.gaurav.signaldesk;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import com.gaurav.signaldesk.source.SourceRepository;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
  "spring.datasource.url=jdbc:h2:mem:cors_api;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
  "spring.datasource.driver-class-name=org.h2.Driver", "spring.jpa.hibernate.ddl-auto=create-drop",
  "app.allowed-origins=https://workspace.example.test"
})
@AutoConfigureMockMvc
class CorsApiTest {
  @Autowired MockMvc mvc;
  @Autowired SourceRepository repository;

  @Test void allowsConfiguredPreflightAndActualRequest() throws Exception {
    mvc.perform(options("/api/sources").header("Origin","https://workspace.example.test")
      .header("Access-Control-Request-Method","POST").header("Access-Control-Request-Headers","content-type"))
      .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin","https://workspace.example.test"));
    mvc.perform(get("/api/sources").header("Origin","https://workspace.example.test"))
      .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin","https://workspace.example.test"));
  }

  @Test void rejectsUntrustedOriginsWithoutWritingRecords() throws Exception {
    mvc.perform(options("/api/sources").header("Origin","https://untrusted.example")
      .header("Access-Control-Request-Method","POST")).andExpect(status().isForbidden());
    mvc.perform(post("/api/sources").header("Origin","https://untrusted.example")
      .contentType("application/json").content("{\"name\":\"Feed\",\"type\":\"RSS\",\"url\":\"https://example.org/feed\"}"))
      .andExpect(status().isForbidden());
    assertEquals(0,repository.count());
  }

  @Test void originlessServerRequestsAreNotMisrepresentedAsAuthenticated() throws Exception {
    mvc.perform(get("/api/sources")).andExpect(status().isOk()).andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
  }
}
