package com.gaurav.signaldesk.source;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Bounded metadata browsing, separate from the legacy complete-list contract. */
@RestController
@RequestMapping("/api/sources/page")
public class SourcePageController {
  private static final int PAGE_SIZE=20;
  private final SourceRepository repository;
  public SourcePageController(SourceRepository repository){this.repository=repository;}

  @GetMapping
  public SourcePage page(@RequestParam(required=false) String after){
    UUID cursor=null;
    if(after!=null){
      if(after.length()!=36||!after.matches("[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}"))
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Use a valid source cursor");
      cursor=UUID.fromString(after);
    }
    // List + one look-ahead row: neither an unbounded result nor a COUNT query.
    var limit=PageRequest.of(0,PAGE_SIZE+1);
    var candidates=cursor==null?repository.findAllByOrderByIdAsc(limit):repository.findByIdGreaterThanOrderByIdAsc(cursor,limit);
    var rows=candidates.stream().limit(PAGE_SIZE).map(source->new SourceMetadata(
      source.getId(),source.getName(),source.getType(),source.getUrl(),source.getStatus())).toList();
    boolean hasMore=candidates.size()>PAGE_SIZE;
    return new SourcePage(rows,hasMore,hasMore?rows.getLast().id():null);
  }
  public record SourceMetadata(UUID id,String name,String type,String url,String status){}
  public record SourcePage(List<SourceMetadata> sources,boolean hasMore,UUID next){}
}
