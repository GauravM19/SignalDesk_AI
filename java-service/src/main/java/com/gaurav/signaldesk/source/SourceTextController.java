package com.gaurav.signaldesk.source;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.net.URI;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import java.io.IOException;
@RestController
@RequestMapping("/api/sources/{id}/text")
public class SourceTextController {
  private final SourceRepository sources;
  private final SourceTextRepository texts;
  public SourceTextController(SourceRepository sources,SourceTextRepository texts){this.sources=sources;this.texts=texts;}
  public record TextRecord(UUID sourceId,String text,Long version,Instant updatedAt,String origin) {}
  public record CreateText(@NotBlank @Size(max=12000) String text) {}
  public record ReplaceText(@NotBlank @Size(max=12000) String text,
    @NotNull @Min(0) @JsonDeserialize(using=VersionReader.class) Long expectedVersion) {}
  public static class VersionReader extends JsonDeserializer<Long> {
    @Override public Long deserialize(JsonParser parser,DeserializationContext context)throws IOException{
      if(parser.currentToken()!=JsonToken.VALUE_NUMBER_INT)
        return context.reportInputMismatch(Long.class,"expectedVersion must be a JSON integer.");
      return parser.getLongValue();
    }
  }
  private Source source(UUID id){return sources.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));}
  private SourceText saved(UUID id){source(id);return texts.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));}
  private TextRecord view(SourceText text){return new TextRecord(text.getId(),text.getContent(),text.getVersion(),text.getUpdatedAt(),"USER_SUPPLIED");}
  private void checkVersion(SourceText text,long expected){
    if(expected<0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    if(text.getVersion()!=expected)throw new ResponseStatusException(HttpStatus.CONFLICT);
  }
  @GetMapping @Transactional(readOnly=true)
  public TextRecord get(@PathVariable UUID id){return view(saved(id));}
  @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
  public ResponseEntity<TextRecord> create(@PathVariable UUID id,@Valid @RequestBody CreateText request){
    var source=source(id);
    if(texts.existsById(id))throw new ResponseStatusException(HttpStatus.CONFLICT);
    var saved=texts.saveAndFlush(new SourceText(source,request.text().trim()));
    return ResponseEntity.created(URI.create("/api/sources/"+id+"/text")).body(view(saved));
  }
  @PutMapping @Transactional
  public TextRecord replace(@PathVariable UUID id,@Valid @RequestBody ReplaceText request){
    var text=saved(id);checkVersion(text,request.expectedVersion());
    text.replace(request.text().trim());return view(texts.saveAndFlush(text));
  }
  @DeleteMapping @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
  public void clear(@PathVariable UUID id,@RequestParam long expectedVersion){
    var text=saved(id);checkVersion(text,expectedVersion);texts.delete(text);texts.flush();
  }
  @ExceptionHandler({DataIntegrityViolationException.class,ObjectOptimisticLockingFailureException.class})
  public ResponseEntity<Map<String,String>> conflict(){
    return ResponseEntity.status(409).body(Map.of("error","Source text changed. Reload before saving or clearing."));
  }
  // Do not send validation exceptions to the default resolver, which can log the
  // rejected source text. Return controlled guidance without reflecting content.
  @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class})
  public ResponseEntity<Map<String,String>> invalid(){
    return ResponseEntity.badRequest().body(Map.of("error","Use nonblank text up to 12000 characters and a valid replacement version."));
  }
}

