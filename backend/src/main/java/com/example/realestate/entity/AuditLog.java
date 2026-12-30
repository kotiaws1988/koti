package com.example.realestate.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
public class AuditLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 100)
    public String username;

    @Column(nullable = false, length = 50)
    public String action;

    @Column(length = 50)
    public String entityType;

    public Long entityId;

    @Column(columnDefinition = "TEXT")
    public String details;

    @Column(nullable = false)
    public LocalDateTime createdAt;

    public AuditLog() {}

    public AuditLog(String username, String action, String entityType, Long entityId, String details) {
        this.username = username;
        this.action = action;
        this.entityType = entityType;
        this.entityId = entityId;
        this.details = details;
        this.createdAt = LocalDateTime.now();
    }
}
