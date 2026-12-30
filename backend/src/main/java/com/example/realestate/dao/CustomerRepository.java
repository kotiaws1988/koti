package com.example.realestate.dao;
import com.example.realestate.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface CustomerRepository extends JpaRepository<Customer,Long> { List<Customer> findAllByOrderByNameAsc(); Optional<Customer> findByCid(String cid); }
