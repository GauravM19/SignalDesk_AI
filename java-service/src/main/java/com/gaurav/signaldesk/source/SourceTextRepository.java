package com.gaurav.signaldesk.source;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.QueryHint;
import java.util.List;
import java.util.UUID;
import java.time.Instant;
public interface SourceTextRepository extends JpaRepository<SourceText,UUID> {
  @Query("select t from SourceText t join fetch t.source where lower(t.content) like lower(:pattern) escape '!' order by t.updatedAt desc, t.id asc")
  @QueryHints(@QueryHint(name="jakarta.persistence.query.timeout",value="3000"))
  List<SourceText> findMatching(@Param("pattern") String pattern, Pageable limit);
  @Query("select t from SourceText t join fetch t.source where lower(t.content) like lower(:pattern) escape '!' and (t.updatedAt<:time or (t.updatedAt=:time and t.id>:id)) order by t.updatedAt desc, t.id asc")
  @QueryHints(@QueryHint(name="jakarta.persistence.query.timeout",value="3000"))
  List<SourceText> findMatchingAfter(@Param("pattern") String pattern,@Param("time") Instant time,@Param("id") UUID id,Pageable limit);
}



