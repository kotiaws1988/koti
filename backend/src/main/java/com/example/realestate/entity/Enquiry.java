package com.example.realestate.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "enquiries")
public class Enquiry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @Column(nullable = false, length = 20) public String type;
    @Column(nullable = false, length = 100) public String name;
    @Column(nullable = false, length = 15) public String phone;
    @Column(length = 150) public String email;
    @Column(name = "project_name", length = 200) public String projectName;
    @Column(name = "preferred_date") public LocalDate preferredDate;
    @Column(nullable = false, length = 20) public String status = "NEW";
    @Column(name = "created_at", nullable = false) public LocalDateTime createdAt = LocalDateTime.now();

    public Enquiry() {}
}
