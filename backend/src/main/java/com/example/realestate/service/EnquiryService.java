package com.example.realestate.service;

import com.example.realestate.dao.CompanySettingRepository;
import com.example.realestate.dao.EnquiryRepository;
import com.example.realestate.entity.Enquiry;
import jakarta.validation.constraints.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

@Service
public class EnquiryService {

    private static final Logger log = LoggerFactory.getLogger(EnquiryService.class);
    private static final Set<String> STATUSES = Set.of("NEW", "CONTACTED", "VISITED", "CLOSED");
    /** Caps how many public submissions are stored per hour, to limit spam. */
    private static final int HOURLY_LIMIT = 100;

    public record EnquiryRequest(
        @NotBlank @Pattern(regexp = "ENQUIRY|SITE_VISIT") String type,
        @NotBlank @Size(min = 2, max = 100) String name,
        @NotBlank @Pattern(regexp = "[6-9]\\d{9}", message = "enter a valid 10-digit mobile number") String phone,
        @Email @Size(max = 150) String email,
        @Size(max = 200) String projectName,
        @FutureOrPresent LocalDate preferredDate) {}

    private final EnquiryRepository enquiries;
    private final CompanySettingRepository companySettings;
    private final JavaMailSender mailSender;
    private final Environment environment;

    public EnquiryService(EnquiryRepository enquiries, CompanySettingRepository companySettings,
                          JavaMailSender mailSender, Environment environment) {
        this.enquiries = enquiries;
        this.companySettings = companySettings;
        this.mailSender = mailSender;
        this.environment = environment;
    }

    public void create(EnquiryRequest request) {
        LocalDateTime now = LocalDateTime.now();
        String project = clean(request.projectName());
        // A double click or resubmission is not stored twice
        if (enquiries.existsByPhoneAndTypeAndProjectNameAndCreatedAtAfter(request.phone(), request.type(), project, now.minusMinutes(2))) return;
        if (enquiries.countByCreatedAtAfter(now.minusHours(1)) >= HOURLY_LIMIT) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "We are receiving many requests. Please call us instead.");
        }
        Enquiry enquiry = new Enquiry();
        enquiry.type = request.type();
        enquiry.name = clean(request.name());
        enquiry.phone = request.phone();
        enquiry.email = clean(request.email());
        enquiry.projectName = project;
        enquiry.preferredDate = request.preferredDate();
        Enquiry saved = enquiries.save(enquiry);
        // Sent in the background so the visitor does not wait for the mail server
        CompletableFuture.runAsync(() -> notifyOwner(saved));
    }

    public List<Enquiry> list() {
        return enquiries.findTop500ByOrderByIdDesc();
    }

    public long newCount() {
        return enquiries.countByStatus("NEW");
    }

    public Enquiry updateStatus(Long id, String status) {
        if (status == null || !STATUSES.contains(status)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown status.");
        Enquiry enquiry = enquiries.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Enquiry not found."));
        enquiry.status = status;
        return enquiries.save(enquiry);
    }

    private void notifyOwner(Enquiry enquiry) {
        try {
            String host = environment.getProperty("spring.mail.host", "");
            String to = environment.getProperty("app.enquiry.notify-email", "");
            if (to.isBlank()) to = companySettings.findById("company-email").map(setting -> setting.value).orElse("");
            if (host.isBlank() || to.isBlank()) {
                log.info("Enquiry {} saved. Email alert skipped: set SMTP_HOST and ENQUIRY_NOTIFY_EMAIL.", enquiry.id);
                return;
            }
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(to.split("\\s*,\\s*"));
            String from = environment.getProperty("spring.mail.from", "");
            if (!from.isBlank()) message.setFrom(from);
            String kind = "SITE_VISIT".equals(enquiry.type) ? "Site visit request" : "New enquiry";
            message.setSubject(kind + (enquiry.projectName.isEmpty() ? "" : " - " + enquiry.projectName));
            message.setText(kind
                + "\n\nName: " + enquiry.name
                + "\nMobile: +91 " + enquiry.phone
                + (enquiry.email.isEmpty() ? "" : "\nEmail: " + enquiry.email)
                + (enquiry.projectName.isEmpty() ? "" : "\nProject: " + enquiry.projectName)
                + (enquiry.preferredDate == null ? "" : "\nPreferred date: " + enquiry.preferredDate));
            mailSender.send(message);
        } catch (Exception exception) {
            log.warn("Enquiry {} saved but the email alert failed: {}", enquiry.id, exception.getMessage());
        }
    }

    /** Trims and strips line breaks, so values cannot add lines to the email. */
    private static String clean(String value) {
        return value == null ? "" : value.replaceAll("\\p{Cntrl}+", " ").trim();
    }
}
