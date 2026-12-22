package com.gaurav.signaldesk.source;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:source_rename;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureMockMvc
class SourceRenameTest {
 @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired SourceRepository sources; @Autowired SourceTextRepository texts;
 @BeforeEach void clean(){texts.deleteAll();sources.deleteAll();}
 private Source source(){return sources.saveAndFlush(new Source("Policy","RSS","https://example.org/feed"));}
 private org.springframework.test.web.servlet.ResultActions rename(UUID id,String expected,String name)throws Exception{
   return mvc.perform(put("/api/sources/"+id+"/name").contentType("application/json").content(json.writeValueAsString(Map.of("expectedName",expected,"name",name))));
 }
 @Test void renamesWithoutChangingIdentityUrlCreationOrSavedText()throws Exception{
   var source=source();var created=sources.findById(source.getId()).orElseThrow().getCreatedAt();
   mvc.perform(post("/api/sources/"+source.getId()+"/text").contentType("application/json").content("{\"text\":\"A manually supplied policy.\"}")).andExpect(status().isCreated());
   var before=texts.findById(source.getId()).orElseThrow();var stamp=before.getUpdatedAt();var version=before.getVersion();
   rename(source.getId(),"Policy","  Support policy  ").andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
     .andExpect(jsonPath("$.id").value(source.getId().toString())).andExpect(jsonPath("$.name").value("Support policy"))
     .andExpect(jsonPath("$.url").value(source.getUrl())).andExpect(jsonPath("$.type").value("RSS"));
   var restored=sources.findById(source.getId()).orElseThrow();assertEquals(created,restored.getCreatedAt());
   var text=texts.findById(source.getId()).orElseThrow();assertEquals("A manually supplied policy.",text.getContent());assertEquals(stamp,text.getUpdatedAt());assertEquals(version,text.getVersion());
 }
 @Test void staleNameCannotOverwriteALaterRename()throws Exception{
   var source=source();rename(source.getId(),"Policy","First rename").andExpect(status().isOk());
   rename(source.getId(),"Policy","Stale rename").andExpect(status().isConflict());
   assertEquals("First rename",sources.findById(source.getId()).orElseThrow().getName());
 }
 @Test void validatesFieldsAndMissingIdentityWithoutChangingData()throws Exception{
   var source=source();
   for(var name:List.of(" ","x".repeat(256),"Policy"))rename(source.getId(),"Policy",name).andExpect(status().isBadRequest());
   rename(source.getId()," ","New name").andExpect(status().isBadRequest());
   rename(UUID.randomUUID(),"Policy","New name").andExpect(status().isNotFound());
   mvc.perform(put("/api/sources/not-a-uuid/name").contentType("application/json").content("{}")).andExpect(status().isBadRequest());
   mvc.perform(put("/api/sources/"+source.getId()+"/name").contentType("application/json").content("{bad")).andExpect(status().isBadRequest());
   assertEquals("Policy",sources.findById(source.getId()).orElseThrow().getName());
 }
}
