package com.example.realestate.dao;

import com.example.realestate.entity.Enquiry;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface EnquiryRepository extends JpaRepository<Enquiry, Long> {
    List<Enquiry> findTop500ByOrderByIdDesc();
    boolean existsByPhoneAndTypeAndProjectNameAndCreatedAtAfter(String phone, String type, String projectName, LocalDateTime after);
    long countByCreatedAtAfter(LocalDateTime after);
    long countByStatus(String status);
}
