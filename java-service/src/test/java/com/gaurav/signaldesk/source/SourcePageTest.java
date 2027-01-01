package com.gaurav.signaldesk.source;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:source_page;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
  "spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureMockMvc
@Transactional
class SourcePageTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired SourceRepository repository;
  private JsonNode page(String cursor)throws Exception{
    var request=get("/api/sources/page");if(cursor!=null)request.param("after",cursor);
    return json.readTree(mvc.perform(request).andExpect(status().isOk())
      .andExpect(header().string("Cache-Control","no-store")).andReturn().getResponse().getContentAsString());
  }
  private List<String> seed(int count){
    var ids=new ArrayList<String>();
    for(int i=0;i<count;i++)ids.add(repository.save(new Source("Feed "+i,"RSS","https://example.org/feed/"+i)).getId().toString());
    repository.flush();ids.sort(Comparator.naturalOrder());return ids;
  }
  @Test void emptyPageIsNotAnInventedTotalAndContainsNoCursor()throws Exception{
    var result=page(null);assertEquals(0,result.path("sources").size());assertFalse(result.path("hasMore").asBoolean());assertTrue(result.path("next").isNull());assertFalse(result.has("total"));
  }
  @Test void pagesHaveBoundedStrictUuidOrderAndNoRepeatedOrHiddenRecords()throws Exception{
    var expected=seed(45);var actual=new ArrayList<String>();String cursor=null;int pages=0;
    do{
      var result=page(cursor);pages++;var rows=result.path("sources");assertTrue(rows.size()<=20);
      for(var row:rows){actual.add(row.path("id").asText());assertEquals(5,row.size());assertFalse(row.has("text"));assertFalse(row.has("createdAt"));}
      if(result.path("hasMore").asBoolean()){
        assertEquals(20,rows.size());cursor=result.path("next").asText();assertEquals(rows.get(19).path("id").asText(),cursor);
      }else{assertTrue(result.path("next").isNull());cursor=null;}
    }while(cursor!=null&&pages<5);
    assertEquals(3,pages);assertEquals(expected,actual);assertEquals(45,actual.stream().distinct().count());
  }
  @Test void deletingTheCursorRowDoesNotInvalidateTheRemainingRange()throws Exception{
    var expected=seed(25);var first=page(null);String cursor=first.path("next").asText();
    repository.deleteById(UUID.fromString(cursor));repository.flush();
    var remaining=page(cursor);var actual=new ArrayList<String>();remaining.path("sources").forEach(row->actual.add(row.path("id").asText()));
    assertEquals(expected.subList(20,25),actual);assertFalse(remaining.path("hasMore").asBoolean());
    assertEquals(0,page("ffffffff-ffff-ffff-ffff-ffffffffffff").path("sources").size());
  }
  @Test void malformedCursorsAreRejectedWithoutChangingData()throws Exception{
    seed(1);
    for(var cursor:List.of("","bad","1-1-1-1-1","00000000-0000-0000-0000-000000000000\n","../sources","' OR 1=1 --"))
      mvc.perform(get("/api/sources/page").param("after",cursor)).andExpect(status().isBadRequest());
    assertEquals(1,repository.count());
  }
}
