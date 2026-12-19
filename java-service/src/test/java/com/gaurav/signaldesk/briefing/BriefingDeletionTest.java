package com.gaurav.signaldesk.briefing;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import com.gaurav.signaldesk.source.*;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:briefing_deletion;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureMockMvc
class BriefingDeletionTest {
  @Autowired MockMvc mvc; @Autowired BriefingRepository briefings; @Autowired SourceRepository sources; @Autowired SourceTextRepository texts; @Autowired JdbcTemplate sql;
  @BeforeEach void clean(){briefings.deleteAll();texts.deleteAll();sources.deleteAll();}
  @Test void deletesOnlySelectedDraftAndLeavesSourceMetadataAlone()throws Exception{
    var first=briefings.saveAndFlush(new Briefing("Discard","Research","08:00"));
    var keep=briefings.saveAndFlush(new Briefing("Keep","News","09:00"));
    var source=sources.saveAndFlush(new Source("Saved feed","RSS","https://example.org/feed"));
    mvc.perform(post("/api/sources/"+source.getId()+"/text").contentType("application/json")
      .content("{\"text\":\"Source text must survive draft deletion.\"}")).andExpect(status().isCreated());
    mvc.perform(delete("/api/briefings/"+first.getId())).andExpect(status().isNoContent())
      .andExpect(header().string("Cache-Control","no-store")).andExpect(content().string(""));
    assertFalse(briefings.existsById(first.getId()));assertTrue(briefings.existsById(keep.getId()));assertEquals(1,sources.count());
    assertEquals("Source text must survive draft deletion.",texts.findById(source.getId()).orElseThrow().getContent());
    mvc.perform(get("/api/briefings/today")).andExpect(header().string("Cache-Control","no-store"))
      .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].title").value("Keep"));
  }
  @Test void repeatedAndUnknownRemovalReturnNotFoundAndMalformedIdsCannotDelete()throws Exception{
    var draft=briefings.saveAndFlush(new Briefing("One","Topic","08:00"));
    mvc.perform(delete("/api/briefings/not-a-uuid")).andExpect(status().isBadRequest());assertEquals(1,briefings.count());
    mvc.perform(delete("/api/briefings/"+draft.getId())).andExpect(status().isNoContent());
    mvc.perform(delete("/api/briefings/"+draft.getId())).andExpect(status().isNotFound()).andExpect(header().string("Cache-Control","no-store"));
    mvc.perform(delete("/api/briefings/"+UUID.randomUUID())).andExpect(status().isNotFound());
  }
  @Test void conditionalDeleteCannotRemoveNonDraftRecords()throws Exception{
    var draft=briefings.saveAndFlush(new Briefing("Protected","Topic","08:00"));
    // A fixture for a future status, not a claim that generation exists today.
    sql.update("update briefings set status='GENERATED' where id=?",draft.getId());
    mvc.perform(delete("/api/briefings/"+draft.getId())).andExpect(status().isConflict());
    assertTrue(briefings.existsById(draft.getId()));
    assertEquals("GENERATED",briefings.findById(draft.getId()).orElseThrow().getStatus());
  }
}
