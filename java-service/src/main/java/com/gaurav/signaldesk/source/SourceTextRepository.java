package com.gaurav.signaldesk.source;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface SourceTextRepository extends JpaRepository<SourceText,UUID> {}

