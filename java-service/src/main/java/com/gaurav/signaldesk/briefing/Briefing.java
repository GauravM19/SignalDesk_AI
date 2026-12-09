package com.gaurav.signaldesk.briefing;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A saved configuration, deliberately not a claim of generation or delivery. */
@Entity
@Table(name = "briefings")
public class Briefing {
  @Id @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;
  @Column(nullable = false, length = 200)
  private String title;
  @Column(nullable = false, length = 200)
  private String topic;
  @Column(nullable = false, length = 5)
  private String deliveryTime;
  @Column(nullable = false, updatable = false)
  private Instant createdAt;
  @Column(nullable = false, length = 20)
  private String status = "DRAFT";

  protected Briefing() {}

  public Briefing(String title, String topic, String deliveryTime) {
    this.title = title;
    this.topic = topic;
    this.deliveryTime = deliveryTime;
  }

  @PrePersist
  void stampCreation() {
    if (createdAt == null) createdAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
  }

  public UUID getId() { return id; }
  public String getTitle() { return title; }
  public String getTopic() { return topic; }
  public String getDeliveryTime() { return deliveryTime; }
  public Instant getCreatedAt() { return createdAt; }
  public String getStatus() { return status; }
  public String getSummary() { return "Saved configuration. Generation and delivery are not implemented."; }
  public Instant getGeneratedAt() { return null; }
}
