package com.example.realestate.dao;
import com.example.realestate.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface FloatRepository extends JpaRepository<ProjectFloat,Long> { List<ProjectFloat> findByProjectIdOrderByFloatNumber(Long projectId); List<ProjectFloat> findByProjectIdAndStatusOrderByFloatNumber(Long projectId, String status); Optional<ProjectFloat> findByIdAndProjectId(Long id, Long projectId); }
