package com.gaurav.signaldesk.source;
import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:source_text_api;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureMockMvc
class SourceTextApiTest {
 @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired SourceRepository sources; @Autowired SourceTextRepository texts;
 @BeforeEach void clean(){texts.deleteAll();sources.deleteAll();}
 private String path(){return "/api/sources/"+sources.saveAndFlush(new Source("Notes","RSS","https://example.org/feed")).getId()+"/text";}
 private String body(Object value)throws Exception{return json.writeValueAsString(value);}
 private JsonNode create(String path,String text)throws Exception{
   var raw=mvc.perform(post(path).contentType("application/json").content(body(Map.of("text",text))))
     .andExpect(status().isCreated()).andExpect(header().string("Cache-Control","no-store")).andReturn().getResponse().getContentAsString();
   return json.readTree(raw);
 }
 @Test void storesReadsAndReplacesTextWithoutPuttingItInSourceLists()throws Exception{
   var path=path();var first=create(path,"  Support responds within two working days.  ");
   assertEquals("Support responds within two working days.",first.get("text").asText());
   assertEquals("USER_SUPPLIED",first.get("origin").asText());assertNotNull(first.get("updatedAt"));
   mvc.perform(get(path)).andExpect(status().isOk()).andExpect(jsonPath("$.version").value(0));
   mvc.perform(get("/api/sources")).andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Support responds"))));
   mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Updated support policy.","expectedVersion",0))))
     .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1)).andExpect(jsonPath("$.text").value("Updated support policy."));
 }
 @Test void rejectsDuplicateCreateAndStaleReplaceWithoutOverwriting()throws Exception{
   var path=path();create(path,"Original stored source text.");
   mvc.perform(post(path).contentType("application/json").content(body(Map.of("text","Accidental overwrite")))).andExpect(status().isConflict());
   mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Newer text","expectedVersion",0)))).andExpect(status().isOk());
   mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Stale text","expectedVersion",0)))).andExpect(status().isConflict());
   mvc.perform(get(path)).andExpect(jsonPath("$.text").value("Newer text"));
 }
 @Test void rejectsBlankOversizedOrMissingVersionsAndAcceptsBoundary()throws Exception{
   var path=path();
   for(var value:List.of("", " ", "x".repeat(12001)))mvc.perform(post(path).contentType("application/json").content(body(Map.of("text",value)))).andExpect(status().isBadRequest());
   create(path,"x".repeat(12000));
   mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Replacement text")))).andExpect(status().isBadRequest());
   mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Replacement text","expectedVersion",-1)))).andExpect(status().isBadRequest());
   for(Object version:List.of("0",0.5,new java.math.BigInteger("9223372036854775808")))
     mvc.perform(put(path).contentType("application/json").content(body(Map.of("text","Replacement text","expectedVersion",version)))).andExpect(status().isBadRequest());
 }
 @Test void clearRequiresCurrentVersionAndPreservesSource()throws Exception{
   var path=path();create(path,"A locally supplied policy.");
   mvc.perform(delete(path).param("expectedVersion","5")).andExpect(status().isConflict());
   mvc.perform(delete(path).param("expectedVersion","0")).andExpect(status().isNoContent());
   mvc.perform(get(path)).andExpect(status().isNotFound());assertEquals(1,sources.count());
 }
 @Test void sourceRemovalAlsoRemovesSavedText()throws Exception{
   var path=path();create(path,"This text should not remain orphaned.");
   mvc.perform(delete(path.substring(0,path.length()-5))).andExpect(status().isNoContent());
   assertEquals(0,texts.count());assertEquals(0,sources.count());
 }
 @Test void missingSourcesInvalidIdsAndMalformedJsonFailSafely()throws Exception{
   var missing="/api/sources/"+UUID.randomUUID()+"/text";
   mvc.perform(get(missing)).andExpect(status().isNotFound()).andExpect(header().string("Cache-Control","no-store"));
   mvc.perform(post(missing).contentType("application/json").content(body(Map.of("text","Some supplied text")))).andExpect(status().isNotFound());
   mvc.perform(get("/api/sources/not-a-uuid/text")).andExpect(status().isBadRequest());
   mvc.perform(post(path()).contentType("application/json").content("{bad")).andExpect(status().isBadRequest());
 }
}

