package com.example.realestate.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "registrations")
public class Registration {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional = false) @JoinColumn(name = "float_id", nullable = false) public ProjectFloat projectFloat;
    @Column(name = "registration_date", nullable = false) public LocalDate registrationDate;
    @Column(name = "document_number", nullable = false, length = 100) public String documentNumber;
    @Column(length = 2000) public String remarks;

    public Registration() {}
}
