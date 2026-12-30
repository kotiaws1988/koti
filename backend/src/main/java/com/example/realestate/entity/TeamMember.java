package com.example.realestate.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "team_members")
public class TeamMember {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @Column(nullable = false, length = 100) public String name;
    @Column(nullable = false, length = 100) public String designation;
    @Column(name = "photo_url", length = 500) public String photoUrl;
    @Column(length = 500) public String bio;
    @Column(name = "display_order", nullable = false) public int displayOrder;

    public TeamMember() {}
}
