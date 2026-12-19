package com.gaurav.signaldesk.briefing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/briefings")
public class BriefingController {
  private final BriefingRepository repository;

  public BriefingController(BriefingRepository repository) {
    this.repository = repository;
  }

  // Kept for existing clients. Lists saved configurations, not generated daily news.
  @GetMapping("/today")
  public List<Briefing> today() {
    return repository.findAllByOrderByCreatedAtDescIdAsc();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Briefing create(@Valid @RequestBody CreateBriefing request) {
    return repository.save(new Briefing(request.title().trim(), request.topic().trim(), request.time()));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  public void removeDraft(@PathVariable UUID id) {
    // The status condition and removal are one database statement, not a
    // read-then-delete race that could remove a future generated record.
    if (repository.deleteDraftById(id) == 0) {
      throw new ResponseStatusException(repository.existsById(id) ? HttpStatus.CONFLICT : HttpStatus.NOT_FOUND);
    }
  }

  public record CreateBriefing(
    @NotBlank(message = "title is required") @Size(max = 200) String title,
    @NotBlank(message = "topic is required") @Size(max = 200) String topic,
    @NotBlank(message = "time is required")
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "time must use HH:mm format") String time
  ) {}
}


