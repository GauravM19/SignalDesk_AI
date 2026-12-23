package com.gaurav.signaldesk.source;

import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:source_search;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureMockMvc
class SourceTextSearchTest {
  @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired SourceRepository sources; @Autowired SourceTextRepository texts;
  @Autowired org.springframework.jdbc.core.JdbcTemplate sql;
  @BeforeEach void clean(){texts.deleteAll();sources.deleteAll();}
  private void save(String name,String content)throws Exception{
    var source=sources.saveAndFlush(new Source(name,"RSS","https://example.org/not-fetched"));
    mvc.perform(post("/api/sources/"+source.getId()+"/text").contentType("application/json")
      .content(json.writeValueAsString(Map.of("text",content)))).andExpect(status().isCreated());
  }
  private JsonNode search(String query)throws Exception{
    var raw=mvc.perform(post("/api/sources/text-search").contentType("application/json")
      .content(json.writeValueAsString(Map.of("query",query)))).andExpect(status().isOk())
      .andExpect(header().string("Cache-Control","no-store")).andReturn().getResponse().getContentAsString();
    return json.readTree(raw);
  }
  @Test void searchesOnlySavedContentAndReturnsBoundedManualProvenance()throws Exception{
    save("Support policy","prefix ".repeat(90)+"Support responds within two working days. "+"suffix ".repeat(90));
    sources.saveAndFlush(new Source("Support responds title only","RSS","https://example.org/feed"));
    var result=search(" support responds ");var matches=result.get("matches");
    assertEquals("support responds",result.get("query").asText());assertEquals("SAVED_TEXT_PHRASE",result.get("mode").asText());
    assertEquals(1,matches.size());var row=matches.get(0);
    assertEquals("Support policy",row.get("name").asText());assertTrue(row.get("excerpt").asText().contains("Support responds"));
    assertTrue(row.get("excerpt").asText().length()<=400);assertEquals(0,row.get("version").asInt());
    assertEquals("USER_SUPPLIED",row.get("origin").asText());assertNotNull(row.get("sourceId"));assertNotNull(row.get("updatedAt"));
    assertFalse(row.has("url"));assertFalse(row.has("text"));assertFalse(result.get("hasMore").asBoolean());
    assertEquals(0,search("No matching phrase").get("matches").size());
  }
  @Test void likeWildcardsAndEscapeCharactersAreLiteralAndQueriesAreNotSql()throws Exception{
    save("Literal symbols","The discount is 20%_! today, not tomorrow.");
    save("Ordinary text","The discount is twenty percent today.");
    assertEquals(1,search("%_!").get("matches").size());
    assertEquals(0,search("' OR 1=1 --").get("matches").size());
  }
  @Test void boundsResultsAndOrdersNewestSavedTextFirstWithoutInventingTotals()throws Exception{
    for(int i=0;i<12;i++)save("Policy "+i,"Find this common phrase in saved text.");
    var result=search("common phrase");assertEquals(10,result.get("matches").size());assertTrue(result.get("hasMore").asBoolean());
    assertEquals("Policy 11",result.get("matches").get(0).get("name").asText());assertFalse(result.has("total"));
  }
  @Test void rejectsInvalidRequestsWithoutEchoingTheirContents()throws Exception{
    for(Object body:new Object[]{Map.of(),Map.of("query",""),Map.of("query"," a "),Map.of("query","x".repeat(101)),Map.of("query",123),Map.of("query",true),Map.of("query",Map.of("private","details"))}){
      var response=mvc.perform(post("/api/sources/text-search").contentType("application/json").content(json.writeValueAsString(body)))
        .andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString();
      assertFalse(response.contains("private"));assertFalse(response.contains("details"));
    }
    mvc.perform(post("/api/sources/text-search").contentType("application/json").content("{bad")).andExpect(status().isBadRequest());
  }
  @Test void deletionRemovesTextFromSearchAndUnicodeExcerptsKeepWholeCharacters()throws Exception{
    save("Temporary policy","This removable phrase should disappear.");
    var id=search("removable phrase").get("matches").get(0).get("sourceId").asText();
    mvc.perform(delete("/api/sources/"+id)).andExpect(status().isNoContent());
    assertEquals(0,search("removable phrase").get("matches").size());
    var excerpt=SourceTextSearchController.excerpt("😀".repeat(200)+"target phrase"+"😀".repeat(200),"target phrase");
    assertTrue(excerpt.contains("target phrase"));assertTrue(excerpt.length()<=400);
    assertFalse(Character.isLowSurrogate(excerpt.charAt(0)));assertFalse(Character.isHighSurrogate(excerpt.charAt(excerpt.length()-1)));
  }

  @Test void cursorPagesReachEveryMatchingRecordIncludingTimestampTies()throws Exception{
    for(int i=0;i<23;i++)save("Paged policy "+i,"Find this paged phrase in saved text.");
    // Exercise the UUID tie-breaker rather than relying on different wall-clock times.
    sql.update("update source_texts set updated_at=?",java.sql.Timestamp.from(java.time.Instant.parse("2026-12-22T18:00:00.123456Z")));
    var older=texts.findAll().getFirst().getId();
    sql.update("update source_texts set updated_at=? where source_id=?",java.sql.Timestamp.from(java.time.Instant.parse("2026-12-21T18:00:00Z")),older);
    var ids=new java.util.HashSet<String>();JsonNode after=null;int pages=0;String lastId=null;
    do{
      var request=new java.util.HashMap<String,Object>();request.put("query","paged phrase");if(after!=null)request.put("after",after);
      var raw=mvc.perform(post("/api/sources/text-search").contentType("application/json").content(json.writeValueAsString(request)))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
      var result=json.readTree(raw);pages++;assertTrue(result.get("matches").size()<=10);
      for(var row:result.get("matches")){lastId=row.get("sourceId").asText();assertTrue(ids.add(lastId),"Repeated ID in unchanged pages");}
      after=result.get("next");assertEquals(result.get("hasMore").asBoolean(),!after.isNull());
      if(!after.isNull()){
        var last=result.get("matches").get(result.get("matches").size()-1);
        assertEquals(last.get("sourceId"),after.get("sourceId"));assertEquals(last.get("updatedAt"),after.get("updatedAt"));
      }
      assertTrue(pages<5);
    }while(!after.isNull());
    assertEquals(23,ids.size());assertEquals(3,pages);assertEquals(older.toString(),lastId);
  }

  @Test void malformedOrOutOfRangeCursorsFailWithoutChangingRecords()throws Exception{
    for(var cursor:java.util.List.of(Map.of("sourceId","not-a-uuid","updatedAt","2026-12-22T18:00:00Z"),
      Map.of("updatedAt","2026-12-22T18:00:00Z"),Map.of("sourceId",java.util.UUID.randomUUID().toString()),
      Map.of("sourceId",java.util.UUID.randomUUID().toString(),"updatedAt","1969-01-01T00:00:00Z"),
      Map.of("sourceId",java.util.UUID.randomUUID().toString(),"updatedAt","+10000-01-01T00:00:00Z"))){
      mvc.perform(post("/api/sources/text-search").contentType("application/json").content(json.writeValueAsString(Map.of("query","phrase","after",cursor))))
        .andExpect(status().isBadRequest());
    }
    assertEquals(0,texts.count());
  }
}

