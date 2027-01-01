package com.gaurav.signaldesk.source;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.UUID;
import java.util.List;
import org.springframework.data.domain.Pageable;
public interface SourceRepository extends JpaRepository<Source, UUID> {
  List<Source> findAllByOrderByIdAsc(Pageable page);
  List<Source> findByIdGreaterThanOrderByIdAsc(UUID after,Pageable page);
  @Modifying(flushAutomatically=true,clearAutomatically=true)
  @Query("update Source s set s.name=:replacement where s.id=:id and s.name=:expected")
  int renameIfNameMatches(@Param("id") UUID id,@Param("expected") String expected,@Param("replacement") String replacement);
}


