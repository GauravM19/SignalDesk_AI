package com.gaurav.signaldesk.briefing;

import com.gaurav.signaldesk.SignalDeskApplication;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import java.nio.file.Path;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class BriefingRestartTest {
  @TempDir Path directory;

  private ConfigurableApplicationContext start() {
    return new SpringApplicationBuilder(SignalDeskApplication.class).run(
      "--spring.main.web-application-type=none", "--spring.main.banner-mode=off",
      "--logging.level.root=ERROR",
      "--spring.datasource.url=jdbc:h2:file:" + directory.resolve("briefings") + ";MODE=PostgreSQL;DB_CLOSE_ON_EXIT=FALSE",
      "--spring.datasource.driver-class-name=org.h2.Driver",
      "--spring.jpa.hibernate.ddl-auto=update");
  }

  @Test void recordSurvivesApplicationRestartWithoutChangingIdentityOrTimestamp() {
    UUID id;
    Instant created;
    try (var app = start()) {
      var saved = app.getBean(BriefingRepository.class).saveAndFlush(new Briefing("Daily", "Research", "08:30"));
      id = saved.getId();
      created = saved.getCreatedAt();
      assertNotNull(id);
      assertNotNull(created);
    }
    try (var app = start()) {
      var records = app.getBean(BriefingRepository.class).findAllByOrderByCreatedAtDescIdAsc();
      assertEquals(1, records.size());
      var restored = records.getFirst();
      assertEquals(id, restored.getId());
      assertEquals(created, restored.getCreatedAt());
      assertEquals("Daily", restored.getTitle());
      assertEquals("08:30", restored.getDeliveryTime());
      assertEquals("DRAFT", restored.getStatus());
      assertNull(restored.getGeneratedAt());
    }
  }

  @Test void deletedDraftDoesNotReappearAfterApplicationRestart() {
    UUID removed,kept;
    try(var app=start()) {
      var repository=app.getBean(BriefingRepository.class);
      removed=repository.saveAndFlush(new Briefing("Remove","Topic","08:00")).getId();
      kept=repository.saveAndFlush(new Briefing("Keep","Topic","09:00")).getId();
      app.getBean(BriefingController.class).removeDraft(removed);
      assertFalse(repository.existsById(removed));
    }
    try(var app=start()) {
      var repository=app.getBean(BriefingRepository.class);
      assertFalse(repository.existsById(removed));assertTrue(repository.existsById(kept));
      assertEquals(1,repository.count());
    }
  }
}

