package com.example.realestate.dao;
import com.example.realestate.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface ReceiptRepository extends JpaRepository<Receipt,Long> { List<Receipt> findTop10ByOrderByIdDesc(); List<Receipt> findByBookingId(Long bookingId); }
