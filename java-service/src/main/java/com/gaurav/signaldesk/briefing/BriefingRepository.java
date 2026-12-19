package com.gaurav.signaldesk.briefing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.UUID;

public interface BriefingRepository extends JpaRepository<Briefing, UUID> {
  List<Briefing> findAllByOrderByCreatedAtDescIdAsc();
  @Modifying(flushAutomatically=true,clearAutomatically=true)
  @Query("delete from Briefing b where b.id=:id and b.status='DRAFT'")
  int deleteDraftById(@Param("id") UUID id);
}

