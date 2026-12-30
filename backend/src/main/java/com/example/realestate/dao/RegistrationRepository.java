package com.example.realestate.dao;

import com.example.realestate.entity.Registration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RegistrationRepository extends JpaRepository<Registration, Long> {
    List<Registration> findAllByOrderByRegistrationDateDescIdDesc();
    boolean existsByProjectFloat_Project_Id(Long projectId);
}
