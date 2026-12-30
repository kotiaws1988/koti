
package com.example.realestate.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "projects")
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "name", nullable = false, length = 150)
    public String name;

@Column(name = "location", nullable = false, length = 200)
public String location;

    @Column(name = "total_floats", nullable = false)
    public Integer totalFloats;

    @Column(name = "total_square_yards", precision = 14, scale = 2)
    public BigDecimal totalSquareYards;

    @Column(name = "project_shape", length = 20)
    public String projectShape = "RECTANGLE";

    @Column(name = "latitude", precision = 10, scale = 7)
    public java.math.BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 7)
    public java.math.BigDecimal longitude;

    @Column(name = "layout_json", columnDefinition = "TEXT")
    public String layoutJson;

    @Column(name = "public_description", length = 2000)
    public String publicDescription;

    @Column(name = "starting_price", precision = 16, scale = 2)
    public BigDecimal startingPrice;

    @Column(name = "public_visible", nullable = false, columnDefinition = "boolean not null default false")
    public boolean publicVisible = false;

    @Column(name = "gallery_urls", columnDefinition = "TEXT")
    public String galleryUrls;

    @Column(name = "public_status", length = 20)
    public String publicStatus;

    @Column(name = "public_type", length = 30)
    public String publicType;

    @Column(name = "public_approvals", length = 500)
    public String publicApprovals;

    @Column(name = "public_highlights", length = 2000)
    public String publicHighlights;

    @Column(name = "public_layout_plan", length = 4000)
    public String publicLayoutPlan;

    @Column(name = "public_nearby", length = 4000)
    public String publicNearby;

    @Column(name = "public_progress", length = 2000)
    public String publicProgress;

    @Column(name = "brochure_url", length = 500)
    public String brochureUrl;

    @Column(name = "hmda_lp_no", length = 100)
    public String hmdaLpNo;

    @Column(name = "rera_no", length = 100)
    public String reraNo;

    @Column(name = "owner_username", length = 100)
    public String ownerUsername;

    @Column(name = "created_at")
    public LocalDateTime createdAt;

    @Column(name = "updated_at")
    public LocalDateTime updatedAt;

    public Project() {
    }

    public Project(String name, Integer totalFloats) {
        this.name = name;
        this.totalFloats = totalFloats;
    }

    public Project(String name, Integer totalFloats, String location) {
        this.name = name;
        this.totalFloats = totalFloats;
        this.location = location;
    }
}
