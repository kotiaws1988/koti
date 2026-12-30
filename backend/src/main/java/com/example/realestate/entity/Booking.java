package com.example.realestate.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "bookings", uniqueConstraints=@UniqueConstraint(columnNames="pb_no"))
public class Booking {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @Column(name="pb_no", nullable=false, unique=true) public String pbNo;
    @ManyToOne(optional=false) @JoinColumn(name="project_id") public Project project;
    @ManyToOne(optional=false) @JoinColumn(name="float_id") public ProjectFloat projectFloat;
    @Column(nullable=false) public String customerName;
    @Column(nullable=false, precision=14, scale=2) public BigDecimal salePrice;
    @Column(nullable=false) public LocalDate bookingDate;
    @Column(nullable=false) public String status = "BOOKED";
    public Booking() {}
}
