package com.example.realestate.dao;
import com.example.realestate.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface BookingRepository extends JpaRepository<Booking,Long> { Optional<Booking> findByPbNo(String pbNo); List<Booking> findTop10ByOrderByIdDesc(); long countByProjectId(Long projectId); }
