package com.gaurav.signaldesk.source;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
@Entity @Table(name="source_texts")
public class SourceText {
  @Id private UUID id;
  @OneToOne(fetch=FetchType.LAZY,optional=false) @MapsId @JoinColumn(name="source_id")
  private Source source;
  @Column(nullable=false,length=12000) private String content;
  @Version private Long version;
  @Column(nullable=false) private Instant updatedAt;
  protected SourceText() {}
  public SourceText(Source source,String text){this.source=source;replace(text);}
  public void replace(String text){this.content=text;this.updatedAt=Instant.now().truncatedTo(ChronoUnit.MICROS);}
  public UUID getId(){return id;} public String getContent(){return content;}
  public Source getSource(){return source;}
  public Long getVersion(){return version;} public Instant getUpdatedAt(){return updatedAt;}
}


