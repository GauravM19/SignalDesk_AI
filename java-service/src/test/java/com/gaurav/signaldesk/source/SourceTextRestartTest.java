package com.gaurav.signaldesk.source;
import com.gaurav.signaldesk.SignalDeskApplication;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import java.nio.file.Path;
import java.util.UUID;
import java.time.Instant;
import static org.junit.jupiter.api.Assertions.*;
class SourceTextRestartTest {
 @TempDir Path directory;
 private ConfigurableApplicationContext start(){return new SpringApplicationBuilder(SignalDeskApplication.class).run(
   "--spring.main.web-application-type=none","--spring.main.banner-mode=off","--logging.level.root=ERROR",
   "--spring.datasource.url=jdbc:h2:file:"+directory.resolve("source-text")+";MODE=PostgreSQL;DB_CLOSE_ON_EXIT=FALSE",
   "--spring.datasource.driver-class-name=org.h2.Driver","--spring.jpa.hibernate.ddl-auto=update");}
 @Test void textSurvivesRestartWithStableIdentityVersionAndTimestamp(){
   UUID id;Instant updated;
   try(var app=start()){
     var source=app.getBean(SourceRepository.class).saveAndFlush(new Source("Policy","RSS","https://example.org/feed"));
     var text=app.getBean(SourceTextController.class).create(source.getId(),
       new SourceTextController.CreateText("Support responds within two working days.")).getBody();
     assertNotNull(text);id=text.sourceId();updated=text.updatedAt();assertEquals(0L,text.version());
   }
   try(var app=start()){
     var text=app.getBean(SourceTextRepository.class).findById(id).orElseThrow();
     assertEquals("Support responds within two working days.",text.getContent());assertEquals(0L,text.getVersion());assertEquals(updated,text.getUpdatedAt());
   }
 }
}

