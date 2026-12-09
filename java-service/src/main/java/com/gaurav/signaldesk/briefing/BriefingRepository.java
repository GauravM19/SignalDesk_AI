package com.gaurav.signaldesk.briefing;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface BriefingRepository extends JpaRepository<Briefing, UUID> {
  List<Briefing> findAllByOrderByCreatedAtDescIdAsc();
}
