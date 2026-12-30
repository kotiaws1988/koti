package com.example.realestate.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name="customers")
public class Customer {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
    @Column(nullable=false, length=150) public String name;
    @Column(name="cid", nullable=false, unique=true, length=24) public String cid;
    @Column(length=30) public String phone;

    @Column(length=500)
    public String address;

    @Column(length=150)
    public String email;

    @Column(name="login_username", length=100, unique=true)
    public String loginUsername;

    @Column(name="password_hash", length=100)
    public String passwordHash;

    @Column(name="pb_no", length=30)
    public String pbNo;
    public Customer() {}
    public Customer(String name,String phone,String cid){this.name=name;this.phone=phone;this.cid=cid;}
}
