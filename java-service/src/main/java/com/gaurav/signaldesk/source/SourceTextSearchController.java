package com.gaurav.signaldesk.source;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import java.io.IOException;

/** Literal phrase lookup over manually saved text, not web or semantic retrieval. */
@RestController
@RequestMapping("/api/sources/text-search")
public class SourceTextSearchController {
  private final SourceTextRepository texts;
  public SourceTextSearchController(SourceTextRepository texts){this.texts=texts;}
  public record Search(@NotBlank @Size(min=2,max=100) @JsonDeserialize(using=QueryReader.class) String query) {}
  public static class QueryReader extends JsonDeserializer<String> {
    @Override public String deserialize(JsonParser parser,DeserializationContext context)throws IOException{
      if(parser.currentToken()!=JsonToken.VALUE_STRING)
        return context.reportInputMismatch(String.class,"query must be a JSON string.");
      return parser.getText();
    }
  }
  public record Match(UUID sourceId,String name,String excerpt,Long version,Instant updatedAt,String origin) {}
  public record Results(String query,List<Match> matches,boolean hasMore,String mode) {}

  @PostMapping @Transactional(readOnly=true)
  public Results search(@Valid @RequestBody Search request){
    String query=request.query().trim();
    if(query.length()<2)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    // Treat SQL LIKE wildcard and escape characters as literal user input.
    String escaped=query.replace("!","!!").replace("%","!%").replace("_","!_");
    var candidates=texts.findMatching("%"+escaped+"%",PageRequest.of(0,11));
    var matches=candidates.stream().limit(10).map(text->new Match(text.getId(),text.getSource().getName(),
      excerpt(text.getContent(),query),text.getVersion(),text.getUpdatedAt(),"USER_SUPPLIED")).toList();
    return new Results(query,matches,candidates.size()>10,"SAVED_TEXT_PHRASE");
  }

  static String excerpt(String content,String query){
    var matcher=Pattern.compile(Pattern.quote(query),Pattern.CASE_INSENSITIVE|Pattern.UNICODE_CASE).matcher(content);
    int match=matcher.find()?matcher.start():0;
    int start=Math.max(0,match-100),end=Math.min(content.length(),start+400);
    if(start>0&&Character.isLowSurrogate(content.charAt(start)))start++;
    if(end<content.length()&&end>0&&Character.isHighSurrogate(content.charAt(end-1)))end--;
    return content.substring(start,end);
  }

  @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class})
  public ResponseEntity<Map<String,String>> invalid(){
    return ResponseEntity.badRequest().body(Map.of("error","Use a literal search phrase between 2 and 100 characters."));
  }
}
