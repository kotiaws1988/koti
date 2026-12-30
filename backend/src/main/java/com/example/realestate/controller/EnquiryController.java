package com.example.realestate.controller;

import com.example.realestate.entity.Enquiry;
import com.example.realestate.service.EnquiryService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class EnquiryController {

    private final EnquiryService enquiries;

    public EnquiryController(EnquiryService enquiries) {
        this.enquiries = enquiries;
    }

    @PostMapping("/public/enquiries")
    public Map<String, Boolean> submit(@Valid @RequestBody EnquiryService.EnquiryRequest request) {
        enquiries.create(request);
        return Map.of("received", true);
    }

    @GetMapping("/enquiries")
    public List<Enquiry> list() {
        return enquiries.list();
    }

    @GetMapping("/enquiries/new-count")
    public Map<String, Long> newCount() {
        return Map.of("count", enquiries.newCount());
    }

    @PutMapping("/enquiries/{id}/status")
    public Enquiry updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return enquiries.updateStatus(id, body.get("status"));
    }
}
