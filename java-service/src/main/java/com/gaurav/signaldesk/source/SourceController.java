package com.gaurav.signaldesk.source;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/sources")
public class SourceController {
  private final SourceRepository repo;
  private final SourceTextRepository texts;

  public SourceController(SourceRepository repo, SourceTextRepository texts) {
    this.repo = repo;
    this.texts = texts;
  }

  @GetMapping
  public List<Source> list() {
    return repo.findAll();
  }

  @GetMapping("/{id}")
  public Source get(@PathVariable UUID id) {
    return repo.findById(id)
      .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Source not found"));
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Source create(@Valid @RequestBody CreateSource request) {
    var url = request.url().trim();
    try {
      var uri = URI.create(url);
      if (!("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
          || uri.getHost() == null || uri.getUserInfo() != null || uri.getFragment() != null
          || uri.getPort() < -1 || uri.getPort() > 65535 || uri.getPort() == 0) {
        throw new IllegalArgumentException();
      }
    } catch (IllegalArgumentException invalid) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use an HTTP(S) feed URL without credentials or fragments");
    }
    return repo.save(new Source(request.name().trim(), request.type(), url));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  public void delete(@PathVariable UUID id) {
    if (!repo.existsById(id)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Source not found");
    }
    texts.findById(id).ifPresent(texts::delete);
    texts.flush();
    repo.deleteById(id);
  }

  /** Rename only: never replace a URL or remove source text as a workaround. */
  @PutMapping("/{id}/name")
  @Transactional
  public Source rename(@PathVariable UUID id,@Valid @RequestBody RenameSource request) {
    String name=request.name().trim();
    if(name.equals(request.expectedName()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    if(repo.renameIfNameMatches(id,request.expectedName(),name)==0)
      throw new ResponseStatusException(repo.existsById(id)?HttpStatus.CONFLICT:HttpStatus.NOT_FOUND);
    return repo.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
  }

  public record RenameSource(@NotBlank @Size(max=255) String name,
    @NotBlank @Size(max=255) String expectedName) {}

  // Avoid logging rejected source names/URLs through the default exception resolver.
  @ExceptionHandler({org.springframework.web.bind.MethodArgumentNotValidException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class})
  public org.springframework.http.ResponseEntity<java.util.Map<String,String>> invalidInput(){
    return org.springframework.http.ResponseEntity.badRequest().body(java.util.Map.of("error","Use valid bounded source fields. Reload the current name before renaming."));
  }

  public record CreateSource(
    @NotBlank(message = "name is required") @Size(max = 255) String name,
    @NotBlank(message = "type is required") @Pattern(regexp = "RSS", message = "Only RSS source metadata is supported") String type,
    @NotBlank(message = "url is required")
    @Size(max = 1000, message = "url must be at most 1000 characters")
    String url
  ) {}
}



