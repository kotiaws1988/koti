package com.example.realestate.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "receipts")
public class Receipt {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false) @JoinColumn(name="booking_id") public Booking booking;
    @Column(nullable=false, precision=14, scale=2) public BigDecimal amount;
    @Column(nullable=false) public LocalDate receiptDate;
    @Column(length=20) public String paymentMode;
    @Column(length=100) public String otherPaymentMode;
    @Column(length=1000) public String comments;
    public Receipt() {}
}
