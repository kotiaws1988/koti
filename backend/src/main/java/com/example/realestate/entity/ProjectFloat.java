package com.example.realestate.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "project_floats",
       uniqueConstraints = @UniqueConstraint(columnNames={"project_id","float_number"}))
public class ProjectFloat {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @ManyToOne(optional=false, fetch=FetchType.LAZY) @JoinColumn(name="project_id") public Project project;
    @Column(name="float_number", nullable=false) public Integer floatNumber;
    @Column(name="square_yards", nullable=false, precision=12, scale=2) public BigDecimal squareYards;
    @Column(nullable=false) public String status = "AVAILABLE";

    @Column(name="polygon_json", columnDefinition="TEXT")
    public String polygonJson;
    public ProjectFloat() {}
    public ProjectFloat(Project p, Integer no, BigDecimal yards) {
        project=p; floatNumber=no; squareYards=yards; status="AVAILABLE";
    }
}
