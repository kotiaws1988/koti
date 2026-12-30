
package com.example.realestate.service;

import com.example.realestate.entity.*;
import com.example.realestate.dao.*;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.core.env.Environment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import java.time.Year;
import java.util.*;

@Service
public class RealEstateService {

    private final ProjectRepository projects;
    private final FloatRepository floats;
    private final BookingRepository bookings;
    private final ReceiptRepository receipts;
    private final RegistrationRepository registrations;
    private final CompanySettingRepository companySettings;
    private final CustomerRepository customers;
    private final AuditLogRepository auditLogs;
    private final ObjectMapper objectMapper;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;
    private final Environment environment;

    private static final Set<String> PROJECT_SHAPES =
        Set.of("RECTANGLE", "SQUARE", "IRREGULAR", "CUSTOM");

    public RealEstateService(
            ProjectRepository p,
            FloatRepository f,
            BookingRepository b,
            ReceiptRepository r,
            RegistrationRepository registrations,
            CompanySettingRepository companySettings,
            CustomerRepository c,
            AuditLogRepository audit,
            ObjectMapper mapper,
            PasswordEncoder passwordEncoder,
            JavaMailSender mailSender,
            Environment environment) {

        projects = p;
        floats = f;
        bookings = b;
        receipts = r;
        this.registrations = registrations;
        this.companySettings = companySettings;
        customers = c;
        auditLogs = audit;
        objectMapper = mapper;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSender;
        this.environment = environment;
    }

    private String currentUsername() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication == null ? "system" : authentication.getName();
    }

    private boolean isAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
            .anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
    }

    private void audit(String action, String entityType, Long entityId, String details) {
        auditLogs.save(new AuditLog(currentUsername(), action, entityType, entityId, details));
    }

    private boolean sendCustomerCredentials(Customer customer, String temporaryPassword, String pbNo) {
        String host = environment.getProperty("spring.mail.host");
        if (host == null || host.isBlank() || customer.email == null || customer.email.isBlank()) {
            return false;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(customer.email);
            String from = environment.getProperty("spring.mail.from");
            if (from != null && !from.isBlank()) message.setFrom(from);
            message.setSubject("EstateFlow - Your customer portal login");
            message.setText(
                "Hello " + customer.name + ",\n\n" +
                "Your EstateFlow customer portal account has been created.\n" +
                "Username: " + customer.loginUsername + "\n" +
                "Temporary password: " + temporaryPassword + "\n" +
                (pbNo == null || pbNo.isBlank() ? "" : "PB Number: " + pbNo + "\n") +
                "\nPlease change this password after your first login.\n"
            );
            mailSender.send(message);
            return true;
        } catch (Exception exception) {
            audit("EMAIL_FAILED", "CUSTOMER", customer.id, "Unable to send customer portal credentials: " + exception.getMessage());
            return false;
        }
    }

    public List<Map<String, Object>> getAuditHistory() {
        return auditLogs.findTop200ByOrderByCreatedAtDesc().stream().map(log -> {
            Map<String, Object> row = new HashMap<>();
            row.put("id", log.id);
            row.put("username", log.username);
            row.put("action", log.action);
            row.put("entityType", log.entityType);
            row.put("entityId", log.entityId);
            row.put("details", log.details);
            row.put("createdAt", log.createdAt);
            return row;
        }).toList();
    }

    // =========================
    // REQUEST DTOs
    // =========================

    public record Point(BigDecimal x, BigDecimal y) {}

    public record RoadGeometry(String name, List<Point> points) {}

    public record FloatGeometry(Integer number, BigDecimal area, String block, List<Point> points) {}

    public record AmenityGeometry(String id, String type, String name, List<Point> points) {}

    public record LayoutImageGeometry(
        String url,
        String name,
        BigDecimal opacity,
        BigDecimal scale,
        BigDecimal offsetX,
        BigDecimal offsetY,
        BigDecimal rotation
    ) {}

    public record LayoutGeometry(
        List<Point> boundary,
        List<RoadGeometry> roads,
        List<FloatGeometry> floats,
        List<AmenityGeometry> amenities,
        LayoutImageGeometry image
    ) {}

    public record ProjectRequest(
        @NotBlank String name,
        @NotBlank String location,
        @NotNull @Min(1) @Max(1000) Integer totalFloats,
        @NotNull @DecimalMin("0.01") BigDecimal totalSquareYards,
        String projectShape,
        String locationAddress,
        java.math.BigDecimal locationLatitude,
        java.math.BigDecimal locationLongitude,
        @NotEmpty List<
            @NotNull @DecimalMin("0.01") BigDecimal
        > squareYards,
        LayoutGeometry layout,
        @Size(max = 2000) String publicDescription,
        @DecimalMin("0.00") BigDecimal startingPrice,
        Boolean publicVisible,
        @Size(max = 12) List<@NotBlank @Size(max = 2048) String> galleryUrls,
        @jakarta.validation.constraints.Pattern(regexp = "(?i)ONGOING|COMPLETED") String publicStatus,
        @jakarta.validation.constraints.Pattern(regexp = "(?i)VILLA_PLOT|OPEN_PLOT|OTHER") String publicType,
        @Size(max = 500) String publicApprovals,
        @Size(max = 2000) String publicHighlights,
        @Size(max = 4000) String publicLayoutPlan,
        @Size(max = 4000) String publicNearby,
        @Size(max = 2000) String publicProgress,
        @Size(max = 100) String hmdaLpNo,
        @Size(max = 100) String reraNo,
        @Size(max = 500) String brochureUrl
    ) {}

    public record ProjectUpdateRequest(
        @NotBlank String name,
        @Size(max = 2000) String publicDescription,
        @DecimalMin("0.00") BigDecimal startingPrice,
        Boolean publicVisible,
        @Size(max = 12) List<@NotBlank @Size(max = 2048) String> galleryUrls,
        @jakarta.validation.constraints.Pattern(regexp = "(?i)ONGOING|COMPLETED") String publicStatus,
        @jakarta.validation.constraints.Pattern(regexp = "(?i)VILLA_PLOT|OPEN_PLOT|OTHER") String publicType,
        @Size(max = 500) String publicApprovals,
        @Size(max = 2000) String publicHighlights,
        @Size(max = 4000) String publicLayoutPlan,
        @Size(max = 4000) String publicNearby,
        @Size(max = 2000) String publicProgress,
        @Size(max = 100) String hmdaLpNo,
        @Size(max = 100) String reraNo,
        @Size(max = 500) String brochureUrl
    ) {}

    public record BookingRequest(
        @NotNull Long projectId,
        @NotNull Long floatId,
        @NotBlank String customerName,
        @NotNull @DecimalMin("0.01") BigDecimal salePrice
    ) {}

    public record BookingUpdateRequest(
        @NotBlank String customerName,
        @NotNull @DecimalMin("0.01") BigDecimal salePrice
    ) {}

    public record ReceiptRequest(
        @NotBlank String pbNo,
        @NotNull @DecimalMin("0.01") BigDecimal amount,
        @NotNull LocalDate receiptDate,
        @NotBlank String paymentMode,
        @Size(max = 100) String otherPaymentMode,
        @Size(max = 1000) String comments
    ) {}

    public record RegistrationRequest(
        @NotNull Long projectId,
        @NotNull Long floatId,
        @NotNull LocalDate registrationDate,
        @NotBlank @Size(max = 100) String documentNumber,
        @Size(max = 2000) String remarks
    ) {}

    public record CompanyNameRequest(
        @NotBlank @Size(max = 100) String name,
        @Pattern(regexp = "(?i)modern|elegant|classic|minimal") String style,
        @Size(max = 500) String description,
        @Size(max = 300) String address,
        @Size(max = 50) String phone,
        @jakarta.validation.constraints.Email @Size(max = 150) String email,
        @Size(max = 300) String website,
        @Size(max = 300) String whatsapp,
        @Size(max = 20) String yearsExperience,
        @Size(max = 900) String amenities,
        @Size(max = 100) String founderName,
        @Size(max = 500) String founderQuote,
        @Size(max = 900) String testimonials
    ) {}

    public record CustomerRequest(
        @NotBlank String name,
        String phone,
        @Size(max = 500) String address,
        @jakarta.validation.constraints.Email String email
    ) {}

    // =========================
    // COMPANY SETTINGS
    // =========================

    public Map<String, String> getCompanyName() {
        String name = companySettings.findById("company-name")
            .map(setting -> setting.value)
            .orElse("Vijara");
        String style = companySettings.findById("company-style")
            .map(setting -> setting.value)
            .orElse("modern");
        Map<String, String> profile = new HashMap<>();
        profile.put("name", name);
        profile.put("style", style);
        profile.put("description", getCompanySetting("company-description"));
        profile.put("address", getCompanySetting("company-address"));
        profile.put("phone", getCompanySetting("company-phone"));
        profile.put("email", getCompanySetting("company-email"));
        profile.put("website", getCompanySetting("company-website"));
        profile.put("whatsapp", getCompanySetting("company-whatsapp"));
        profile.put("yearsExperience", getCompanySetting("company-years-experience"));
        profile.put("amenities", getCompanySetting("company-amenities"));
        profile.put("founderName", getCompanySetting("company-founder-name"));
        profile.put("founderQuote", getCompanySetting("company-founder-quote"));
        profile.put("testimonials", getCompanySetting("company-testimonials"));
        return profile;
    }

    @Transactional
    public Map<String, String> updateCompanyName(@Valid CompanyNameRequest req) {
        if (!isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required.");
        }

        String name = req.name().trim();
        String style = req.style() == null || req.style().isBlank()
            ? companySettings.findById("company-style")
                .map(setting -> setting.value)
                .orElse("modern")
            : req.style().trim().toLowerCase(Locale.ROOT);
        if (!Set.of("modern", "elegant", "classic", "minimal").contains(style)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid company name style.");
        }

        CompanySetting setting = companySettings.findById("company-name")
            .orElseGet(() -> new CompanySetting("company-name", name));
        setting.value = name;
        companySettings.save(setting);
        CompanySetting styleSetting = companySettings.findById("company-style")
            .orElseGet(() -> new CompanySetting("company-style", style));
        styleSetting.value = style;
        companySettings.save(styleSetting);

        saveCompanySetting("company-description", req.description());
        saveCompanySetting("company-address", req.address());
        saveCompanySetting("company-phone", req.phone());
        saveCompanySetting("company-email", req.email());
        saveCompanySetting("company-website", validatePublicUrl(req.website(), "Website"));
        saveCompanySetting("company-whatsapp", validateWhatsappUrl(req.whatsapp()));
        saveCompanySetting("company-years-experience", req.yearsExperience());
        saveCompanySetting("company-amenities", req.amenities());
        saveCompanySetting("company-founder-name", req.founderName());
        saveCompanySetting("company-founder-quote", req.founderQuote());
        saveCompanySetting("company-testimonials", req.testimonials());

        audit("UPDATE", "COMPANY_SETTING", null, "Company name and title style updated.");
        return getCompanyName();
    }

    private String getCompanySetting(String key) {
        return companySettings.findById(key).map(setting -> setting.value).orElse("");
    }

    private void saveCompanySetting(String key, String value) {
        if (value == null) return;
        CompanySetting setting = companySettings.findById(key)
            .orElseGet(() -> new CompanySetting(key, value.trim()));
        setting.value = value.trim();
        companySettings.save(setting);
    }

    private String validatePublicUrl(String value, String fieldName) {
        if (value == null || value.isBlank()) return value == null ? null : "";
        try {
            URI uri = URI.create(value.trim());
            if (uri.getScheme() == null || uri.getHost() == null || uri.getUserInfo() != null
                    || !Set.of("http", "https").contains(uri.getScheme().toLowerCase(Locale.ROOT))) {
                throw new IllegalArgumentException();
            }
            return uri.toString();
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " must be a valid HTTP or HTTPS URL.");
        }
    }

    private String validateWhatsappUrl(String value) {
        String validated = validatePublicUrl(value, "WhatsApp link");
        if (validated == null || validated.isBlank()) return validated;
        String host = URI.create(validated).getHost().toLowerCase(Locale.ROOT);
        if (!Set.of("wa.me", "www.wa.me", "api.whatsapp.com", "www.whatsapp.com").contains(host)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "WhatsApp link must use wa.me or whatsapp.com.");
        }
        return validated;
    }

    public Map<String, Object> getPublicSite() {
        List<Map<String, Object>> publishedProjects = projects.findAll().stream()
            .filter(project -> project.publicVisible)
            .map(this::publicProjectMap)
            .toList();
        return Map.of("company", getCompanyName(), "projects", publishedProjects);
    }

    // =========================
    // CUSTOMER
    // =========================

    public List<Map<String, Object>> getCustomers() {
        return customers.findAllByOrderByNameAsc()
            .stream()
            .map(this::customerMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> addCustomer(@Valid CustomerRequest req) {

        String name = req.name().trim();

        String phone = req.phone() == null
            ? null
            : req.phone().trim();

        String address = req.address() == null || req.address().isBlank()
            ? null
            : req.address().trim();

        if (phone != null && !phone.isBlank()
                && !phone.matches("[6-9][0-9]{9}")) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Enter a valid 10-digit Indian mobile number."
            );
        }

        // Preserve existing CID generation format.
        long next = customers.count() + 1;

        String cid = String.format(
            "CID-%d-%06d",
            Year.now().getValue(),
            next
        );

        while (customers.findByCid(cid).isPresent()) {
            next++;
            cid = String.format(
                "CID-%d-%06d",
                Year.now().getValue(),
                next
            );
        }

        String email = req.email() == null || req.email().isBlank()
            ? null
            : req.email().trim().toLowerCase();

        Customer c = new Customer(name, phone, cid);
        c.address = address;
        c.email = email;
        if (email != null) {
            c.loginUsername = "cust-" + cid.substring(cid.length() - 6);
            String temporaryPassword = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
            c.passwordHash = passwordEncoder.encode(temporaryPassword);
            c = customers.save(c);

            Map<String, Object> result = customerMap(c);
            result.put("temporaryPassword", temporaryPassword);
            result.put("loginUsername", c.loginUsername);
            result.put("email", email);
            boolean emailSent = sendCustomerCredentials(c, temporaryPassword, null);
            result.put("emailSent", emailSent);
            String smtpHost = environment.getProperty("spring.mail.host");
            result.put("emailStatus", emailSent ? "sent" : (smtpHost == null || smtpHost.isBlank() ? "not_configured" : "send_failed"));
            audit("CREATE", "CUSTOMER", c.id, "Customer portal account created: " + c.loginUsername + (emailSent ? "; credentials emailed" : "; SMTP not configured or email failed"));
            return result;
        }

        c = customers.save(c);

        Map<String, Object> result = customerMap(c);
        audit("CREATE", "CUSTOMER", c.id, "Customer record created without a portal login");
        return result;
    }

    public Map<String, Object> getCustomerPortal(String username) {
        Customer customer = customers.findAll().stream()
            .filter(row -> row.loginUsername != null
                && row.loginUsername.equalsIgnoreCase(username.trim()))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer account not found."));

        if (customer.pbNo == null) {
            return Map.of("customer", customerMap(customer), "booking", Map.of(), "receipts", List.of(), "collected", BigDecimal.ZERO, "pendingBalance", BigDecimal.ZERO);
        }

        Booking booking = bookings.findByPbNo(customer.pbNo).orElse(null);
        if (booking == null) {
            return Map.of("customer", customerMap(customer), "booking", Map.of(), "receipts", List.of(), "collected", BigDecimal.ZERO, "pendingBalance", BigDecimal.ZERO);
        }

        List<Map<String, Object>> customerReceipts = receipts.findAll().stream()
            .filter(receipt -> receipt.booking != null
                && Objects.equals(receipt.booking.id, booking.id))
            .map(this::receiptMap)
            .toList();

        BigDecimal collected = customerReceipts.stream()
            .map(row -> (BigDecimal) row.get("amount"))
            .filter(Objects::nonNull)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> result = new HashMap<>();
        result.put("customer", customerMap(customer));
        result.put("booking", bookingMap(booking));
        result.put("receipts", customerReceipts);
        result.put("collected", collected);
        result.put("pendingBalance", booking.salePrice.subtract(collected));
        return result;
    }

    private Map<String, Object> customerMap(Customer c) {

        Map<String, Object> m = new HashMap<>();

        m.put("id", c.id);
        m.put("cid", c.cid);
        m.put("name", c.name);
        m.put("phone", c.phone);
        m.put("address", c.address);
        m.put("email", c.email);
        m.put("loginUsername", c.loginUsername);
        m.put("pbNo", c.pbNo);

        return m;
    }

    @Transactional
    public ResponseEntity<?> deleteCustomer(Long id) {

        Customer c = customers.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Customer not found"
            ));

        boolean hasBooking = bookings.findAll()
            .stream()
            .anyMatch(b ->
                Objects.equals(b.customerName, c.name)
            );

        if (hasBooking) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Customer has booking history and cannot be deleted."
            );
        }

        customers.delete(c);

        return ResponseEntity.noContent().build();
    }

    // =========================
    // PROJECT VALIDATION
    // =========================

    private String validateProjectName(String name) {

        if (name == null || name.trim().isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project name is required."
            );
        }

        String cleaned = name.trim();

        if (cleaned.length() > 150) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project name cannot exceed 150 characters."
            );
        }

        return cleaned;
    }

    private String validateProjectLocation(String location) {

        if (location == null || location.trim().isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project location is required."
            );
        }

        String cleaned = location.trim();

        if (cleaned.length() > 200) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project location cannot exceed 200 characters."
            );
        }

        return cleaned;
    }

    private String validateProjectShape(String shape) {

        String cleaned = shape == null || shape.isBlank()
            ? "RECTANGLE"
            : shape.trim().toUpperCase();

        if (!PROJECT_SHAPES.contains(cleaned)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project shape must be RECTANGLE, SQUARE, IRREGULAR or CUSTOM."
            );
        }

        return cleaned;
    }

    private void checkDuplicateProjectName(String name) {

        if (projects.existsByNormalizedName(name)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Project name already exists. Please use a different name."
            );
        }
    }

    private void checkDuplicateProjectNameForUpdate(
            String name, Long id) {

        if (projects.existsByNormalizedNameAndIdNot(name, id)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Another project already uses this name."
            );
        }
    }

    private void checkProjectAccess(Project project) {
        if (!isAdmin() && !Objects.equals(project.ownerUsername, currentUsername())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot modify this project.");
        }
    }

    private boolean boundsOverlap(List<Point> first, List<Point> second) {
        if (first == null || second == null || first.size() < 3 || second.size() < 3) return false;
        double firstMinX = first.stream().map(Point::x).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).min().orElse(0);
        double firstMaxX = first.stream().map(Point::x).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).max().orElse(0);
        double firstMinY = first.stream().map(Point::y).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).min().orElse(0);
        double firstMaxY = first.stream().map(Point::y).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).max().orElse(0);
        double secondMinX = second.stream().map(Point::x).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).min().orElse(0);
        double secondMaxX = second.stream().map(Point::x).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).max().orElse(0);
        double secondMinY = second.stream().map(Point::y).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).min().orElse(0);
        double secondMaxY = second.stream().map(Point::y).filter(Objects::nonNull).mapToDouble(BigDecimal::doubleValue).max().orElse(0);
        return firstMinX < secondMaxX && firstMaxX > secondMinX
            && firstMinY < secondMaxY && firstMaxY > secondMinY;
    }

    private void validateLayoutGeometry(LayoutGeometry layout, int totalFloats, List<BigDecimal> squareYards) {
        if (layout == null) return;

        if (layout.floats() != null) {
            if (layout.floats().size() > totalFloats) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Traced float count cannot exceed project float count.");
            }

            Set<Integer> numbers = new HashSet<>();
            for (int index = 0; index < layout.floats().size(); index++) {
                FloatGeometry floatGeometry = layout.floats().get(index);
                if (floatGeometry.number() == null || !numbers.add(floatGeometry.number())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Float numbers must be unique.");
                }
                if (floatGeometry.points() == null || floatGeometry.points().size() < 3) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Every traced float needs at least 3 polygon points.");
                }

                for (int other = index + 1; other < layout.floats().size(); other++) {
                    if (boundsOverlap(floatGeometry.points(), layout.floats().get(other).points())) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Two traced floats overlap.");
                    }
                }
            }
        }

        if (layout.boundary() != null && layout.boundary().size() >= 3 && layout.floats() != null) {
            for (FloatGeometry floatGeometry : layout.floats()) {
                boolean outside = floatGeometry.points().stream().anyMatch(point ->
                    point.x().doubleValue() < 0 || point.x().doubleValue() > 1000
                    || point.y().doubleValue() < 0 || point.y().doubleValue() > 1000);
                if (outside) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A float is outside the normalized layout canvas.");
                }
            }
        }

        if (squareYards != null) {
            BigDecimal allocated = squareYards.stream().filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
            if (allocated.compareTo(BigDecimal.ZERO) <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Float areas must be greater than zero.");
            }
        }
    }

    // =========================
    // PROJECT
    // =========================

    public List<Map<String, Object>> getProjects() {
        String username = currentUsername();
        return projects.findAll()
            .stream()
            .filter(project -> isAdmin() || Objects.equals(project.ownerUsername, username))
            .map(this::projectMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> createProject(
            @Valid ProjectRequest req) {

        String name = validateProjectName(req.name());
        String location = validateProjectLocation(req.location());
        String shape = validateProjectShape(req.projectShape());

        checkDuplicateProjectName(name);

        if (req.totalFloats() == null
                || req.totalFloats() < 1
                || req.totalFloats() > 1000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Total floats must be between 1 and 1000."
            );
        }

        if (req.totalSquareYards() == null
                || req.totalSquareYards().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Total project area must be greater than zero."
            );
        }

        if (req.squareYards() == null
                || req.squareYards().size() != req.totalFloats()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Enter square yards for every float. Number of values must equal total floats."
            );
        }

        BigDecimal allocated = BigDecimal.ZERO;

        for (BigDecimal yards : req.squareYards()) {

            if (yards == null || yards.compareTo(BigDecimal.ZERO) <= 0) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Every float area must be greater than zero."
                );
            }

            allocated = allocated.add(yards);
        }

        if (allocated.compareTo(req.totalSquareYards()) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Total float area cannot exceed total project area."
            );
        }

        validateLayoutGeometry(req.layout(), req.totalFloats(), req.squareYards());

        Project p = new Project(name, req.totalFloats());

        p.location = req.locationAddress() != null && !req.locationAddress().isBlank()
            ? req.locationAddress()
            : location;
        p.latitude = req.locationLatitude();
        p.longitude = req.locationLongitude();
        p.totalSquareYards = req.totalSquareYards();
        p.projectShape = shape;
        p.layoutJson = layoutGeometryJson(req.layout());
        applyPublicProjectContent(p, req.publicDescription(), req.startingPrice(), req.publicVisible(), req.galleryUrls(),
            req.publicStatus(), req.publicType(), req.publicApprovals());
        applyExtraPublicContent(p, req.publicHighlights(), req.publicLayoutPlan(), req.publicNearby(),
            req.publicProgress(), req.hmdaLpNo(), req.reraNo(), req.brochureUrl());
        p.ownerUsername = currentUsername();
        p.createdAt = java.time.LocalDateTime.now();
        p.updatedAt = p.createdAt;

        p = projects.save(p);

        for (int i = 0; i < req.totalFloats(); i++) {
            ProjectFloat projectFloat = new ProjectFloat(
                p,
                i + 1,
                req.squareYards().get(i)
            );
            projectFloat.polygonJson = floatPolygonJson(req.layout(), i + 1);
            floats.save(projectFloat);
        }

        audit("CREATE", "PROJECT", p.id, "Project created: " + p.name);
        audit("CREATE", "PROJECT", p.id, "Project created: " + p.name);
        return projectMap(p);
    }

    @Transactional
    public Map<String, Object> updateProject(
            Long id,
            @Valid ProjectUpdateRequest req) {

        Project p = projects.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));

        String name = validateProjectName(req.name());

        checkProjectAccess(p);
        checkDuplicateProjectNameForUpdate(name, id);

        p.name = name;
        applyPublicProjectContent(p, req.publicDescription(), req.startingPrice(), req.publicVisible(), req.galleryUrls(),
            req.publicStatus(), req.publicType(), req.publicApprovals());
        applyExtraPublicContent(p, req.publicHighlights(), req.publicLayoutPlan(), req.publicNearby(),
            req.publicProgress(), req.hmdaLpNo(), req.reraNo(), req.brochureUrl());
        p.updatedAt = java.time.LocalDateTime.now();
        p = projects.save(p);
        audit("UPDATE", "PROJECT", p.id, "Project name updated: " + p.name);
        return projectMap(p);
    }

    private void applyPublicProjectContent(
            Project project,
            String description,
            BigDecimal startingPrice,
            Boolean publicVisible,
            List<String> galleryUrls,
            String publicStatus,
            String publicType,
            String publicApprovals) {
        project.publicDescription = description == null ? null : description.trim();
        project.startingPrice = startingPrice;
        project.publicVisible = Boolean.TRUE.equals(publicVisible);
        project.publicStatus = publicStatus == null || publicStatus.isBlank()
            ? null : publicStatus.trim().toUpperCase(Locale.ROOT);
        project.publicType = publicType == null || publicType.isBlank()
            ? null : publicType.trim().toUpperCase(Locale.ROOT);
        project.publicApprovals = publicApprovals == null
            ? ""
            : Arrays.stream(publicApprovals.split("\\R"))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .distinct()
                .reduce((first, second) -> first + "\n" + second)
                .orElse("");
        project.galleryUrls = galleryUrls == null
            ? ""
            : galleryUrls.stream()
                .map(String::trim)
                .filter(url -> !url.isBlank())
                .map(url -> validateGalleryUrl(url))
                .reduce((first, second) -> first + "\n" + second)
                .orElse("");
    }

    private void applyExtraPublicContent(Project project, String highlights, String layoutPlan, String nearby,
            String progress, String hmdaLpNo, String reraNo, String brochureUrl) {
        project.publicHighlights = cleanLines(highlights);
        project.publicLayoutPlan = cleanLines(layoutPlan);
        project.publicNearby = cleanLines(nearby);
        project.publicProgress = cleanLines(progress);
        project.hmdaLpNo = hmdaLpNo == null || hmdaLpNo.isBlank() ? null : hmdaLpNo.trim();
        project.reraNo = reraNo == null || reraNo.isBlank() ? null : reraNo.trim();
        String brochure = brochureUrl == null ? "" : brochureUrl.trim();
        if (!brochure.isEmpty() && !brochure.matches("^/api/project-brochures/[A-Za-z0-9._-]+\\.pdf$")
                && !brochure.matches("^https://\\S+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Brochure must be an uploaded PDF or an HTTPS link.");
        }
        project.brochureUrl = brochure.isEmpty() ? null : brochure;
    }

    private String cleanLines(String value) {
        if (value == null) return "";
        return Arrays.stream(value.split("\\R"))
            .map(String::trim)
            .filter(line -> !line.isBlank())
            .reduce((first, second) -> first + "\n" + second)
            .orElse("");
    }

    private String validateGalleryUrl(String value) {
        if (value.matches("^/api/project-images/[A-Za-z0-9._-]+\\.(jpg|png|webp)$")) return value;
        try {
            URI uri = URI.create(value);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (host == null || uri.getUserInfo() != null || !"https".equalsIgnoreCase(scheme)) {
                throw new IllegalArgumentException();
            }

            String normalizedHost = host.toLowerCase(Locale.ROOT);
            String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(Locale.ROOT);
            boolean image = List.of(".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif")
                .stream().anyMatch(path::endsWith);
            boolean videoFile = List.of(".mp4", ".webm")
                .stream().anyMatch(path::endsWith);
            boolean videoHost = Set.of("youtube.com", "www.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com")
                .contains(normalizedHost);
            if (!image && !videoFile && !videoHost) throw new IllegalArgumentException();
            return uri.toString();
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Gallery entries must be HTTPS image links, MP4/WebM files, or YouTube/Vimeo links."
            );
        }
    }

    @Transactional
    public ResponseEntity<?> deleteProject(Long id) {

        Project p = projects.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));

        boolean hasBooking = bookings.findAll()
            .stream()
            .anyMatch(b -> Objects.equals(b.project.id, id));

        if (hasBooking || registrations.existsByProjectFloat_Project_Id(id)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Project has booking or registration history. It cannot be deleted; keep it for audit history."
            );
        }

        floats.deleteAll(
            floats.findByProjectIdOrderByFloatNumber(id)
        );

        audit("DELETE", "PROJECT", p.id, "Project deleted: " + p.name);
        projects.delete(p);

        return ResponseEntity.noContent().build();
    }

    // =========================
    // FLOATS
    // =========================

    public List<Map<String, Object>> getFloats(
            Long projectId, String status) {

        if (!projects.existsById(projectId)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            );
        }

        List<ProjectFloat> list;

        if (status == null || status.isBlank()) {
            list = floats.findByProjectIdOrderByFloatNumber(projectId);
        } else {
            String normalizedStatus = status.trim().toUpperCase();

            if (!Set.of("AVAILABLE", "BOOKED", "INACTIVE")
                    .contains(normalizedStatus)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid float status."
                );
            }

            list = floats.findByProjectIdAndStatusOrderByFloatNumber(
                projectId,
                normalizedStatus
            );
        }

        return list.stream()
            .map(this::floatMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> updateFloat(
            Long id, Map<String, BigDecimal> req) {

        ProjectFloat f = floats.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Float not found"
            ));

        if (!"AVAILABLE".equals(f.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Only available floats can be edited."
            );
        }

        BigDecimal yards = req == null
            ? null
            : req.get("squareYards");

        if (yards == null || yards.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Square yards must be greater than zero."
            );
        }

        f.squareYards = yards;

        return floatMap(floats.save(f));
    }

    // =========================
    // BOOKING
    // =========================

    @Transactional
    public Map<String, Object> createBooking(
            @Valid BookingRequest req) {

        Project p = projects.findById(req.projectId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));

        ProjectFloat f = floats.findByIdAndProjectId(
                req.floatId(),
                p.id
            ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Float does not belong to this project"
            ));

        if (!"AVAILABLE".equals(f.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "This float is already booked or inactive."
            );
        }

        // Preserve your existing PB number generation logic.
        long next = bookings.count() + 1;

        String pbNo = String.format(
            "PB-%d-%06d",
            Year.now().getValue(),
            next
        );

        while (bookings.findByPbNo(pbNo).isPresent()) {
            next++;

            pbNo = String.format(
                "PB-%d-%06d",
                Year.now().getValue(),
                next
            );
        }

        Booking b = new Booking();

        b.pbNo = pbNo;
        b.project = p;
        b.projectFloat = f;
        b.customerName = req.customerName().trim();
        b.salePrice = req.salePrice();
        b.bookingDate = LocalDate.now();
        b.status = "BOOKED";

        bookings.save(b);

        f.status = "BOOKED";
        floats.save(f);

        String bookedPbNo = pbNo;
        customers.findAll().stream()
            .filter(customer -> customer.name != null
                && customer.name.trim().equalsIgnoreCase(req.customerName().trim()))
            .findFirst()
            .ifPresent(customer -> {
                customer.pbNo = bookedPbNo;
                customers.save(customer);
                sendCustomerCredentials(customer, "Use your existing password", bookedPbNo);
            });

        audit("CREATE", "BOOKING", b.id, "Booking created: " + pbNo);
        return bookingMap(b);
    }

    public List<Map<String, Object>> getBookings() {

        return bookings.findAll()
            .stream()
            .sorted(
                Comparator.comparing((Booking b) -> b.id).reversed()
            )
            .map(this::bookingMap)
            .toList();
    }

    public Map<String, Object> bookingByPb(String pbNo) {

        if (pbNo == null || pbNo.trim().isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "PB number is required."
            );
        }

        Booking b = bookings.findByPbNo(pbNo.trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "PB number not found"
            ));

        return bookingMap(b);
    }

    @Transactional
    public Map<String, Object> updateBooking(
            Long id,
            @Valid BookingUpdateRequest req) {

        Booking b = bookings.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Booking not found"
            ));

        if (!"BOOKED".equals(b.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cancelled booking cannot be edited."
            );
        }

        BigDecimal collected = receipts.findByBookingId(b.id)
            .stream()
            .map(r -> r.amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (req.salePrice().compareTo(collected) < 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Sale price cannot be lower than receipts already collected."
            );
        }

        b.customerName = req.customerName().trim();
        b.salePrice = req.salePrice();

        return bookingMap(bookings.save(b));
    }

    @Transactional
    public Map<String, Object> cancelBooking(Long id) {

        Booking b = bookings.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Booking not found"
            ));

        if ("CANCELLED".equals(b.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Booking is already cancelled."
            );
        }

        // Preserve PB and receipt history; release the plot.
        b.status = "CANCELLED";
        b.projectFloat.status = "AVAILABLE";

        floats.save(b.projectFloat);
        bookings.save(b);

        return bookingMap(b);
    }

    // =========================
    // REGISTRATIONS
    // =========================

    public List<Map<String, Object>> getRegistrations() {
        return registrations.findAllByOrderByRegistrationDateDescIdDesc()
            .stream()
            .filter(registration -> isAdmin()
                || Objects.equals(registration.projectFloat.project.ownerUsername, currentUsername()))
            .map(this::registrationMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> createRegistration(@Valid RegistrationRequest req) {
        ProjectFloat projectFloat = floats.findByIdAndProjectId(req.floatId(), req.projectId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Float not found in the selected project."
            ));
        checkProjectAccess(projectFloat.project);

        Registration registration = new Registration();
        registration.projectFloat = projectFloat;
        registration.registrationDate = req.registrationDate();
        registration.documentNumber = req.documentNumber().trim();
        registration.remarks = req.remarks() == null || req.remarks().isBlank()
            ? null
            : req.remarks().trim();

        Registration saved = registrations.save(registration);
        audit("CREATE", "REGISTRATION", saved.id,
            "Registration recorded for project " + projectFloat.project.name
                + ", float " + projectFloat.floatNumber);
        return registrationMap(saved);
    }

    // =========================
    // RECEIPTS
    // =========================

    public List<Map<String, Object>> getReceipts() {

        return receipts.findAll()
            .stream()
            .sorted(
                Comparator.comparing((Receipt r) -> r.id).reversed()
            )
            .map(this::receiptMap)
            .toList();
    }

    @Transactional
    public Map<String, Object> createReceipt(
            @Valid ReceiptRequest req) {

        Booking b = bookings.findByPbNo(req.pbNo().trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "PB number not found"
            ));

        if (!"BOOKED".equals(b.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cannot add a receipt to a cancelled booking."
            );
        }

        BigDecimal already = receipts.findByBookingId(b.id)
            .stream()
            .map(x -> x.amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (already.add(req.amount()).compareTo(b.salePrice) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Receipt exceeds the pending booking balance."
            );
        }

        Receipt r = new Receipt();

        r.booking = b;
        r.amount = req.amount();
        r.receiptDate = req.receiptDate();
        applyReceiptDetails(r, req);

        receipts.save(r);

        return receiptMap(r);
    }

    @Transactional
    public Map<String, Object> updateReceipt(
            Long id,
            @Valid ReceiptRequest req) {

        Receipt r = receipts.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Receipt not found"
            ));

        Booking target = bookings.findByPbNo(req.pbNo().trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "PB number not found"
            ));

        if (!"BOOKED".equals(target.status)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cannot assign a receipt to a cancelled booking."
            );
        }

        BigDecimal other = receipts.findByBookingId(target.id)
            .stream()
            .filter(x -> !x.id.equals(r.id))
            .map(x -> x.amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (other.add(req.amount()).compareTo(target.salePrice) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Receipt exceeds the pending booking balance."
            );
        }

        r.booking = target;
        r.amount = req.amount();
        r.receiptDate = req.receiptDate();
        applyReceiptDetails(r, req);

        return receiptMap(receipts.save(r));
    }

    private void applyReceiptDetails(Receipt receipt, ReceiptRequest req) {
        String paymentMode = req.paymentMode().trim().toUpperCase(Locale.ROOT);
        if (!List.of("ONLINE", "CASH", "CARD", "OTHER").contains(paymentMode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid payment mode.");
        }
        if ("OTHER".equals(paymentMode)
                && (req.otherPaymentMode() == null || req.otherPaymentMode().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the other payment mode.");
        }

        receipt.paymentMode = paymentMode;
        receipt.otherPaymentMode = "OTHER".equals(paymentMode)
            ? req.otherPaymentMode().trim()
            : null;
        receipt.comments = req.comments() == null || req.comments().isBlank()
            ? null
            : req.comments().trim();
    }

    @Transactional
    public ResponseEntity<?> deleteReceipt(Long id) {

        Receipt r = receipts.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Receipt not found"
            ));

        receipts.delete(r);

        return ResponseEntity.noContent().build();
    }

    // =========================
    // DASHBOARD
    // =========================

    public Map<String, Object> dashboard() {

        List<Project> ps = projects.findAll();
        List<ProjectFloat> fs = floats.findAll();
        List<Booking> bs = bookings.findAll();
        List<Receipt> rs = receipts.findAll();

        List<Booking> active = bs.stream()
            .filter(b -> "BOOKED".equals(b.status))
            .toList();

        BigDecimal sales = active.stream()
            .map(b -> b.salePrice)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal collected = rs.stream()
            .filter(r -> "BOOKED".equals(r.booking.status))
            .map(r -> r.amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> result = new HashMap<>();

        result.put("totalProjects", ps.size());
        result.put("totalFloats", fs.size());

        result.put(
            "availableFloats",
            fs.stream().filter(f -> "AVAILABLE".equals(f.status)).count()
        );

        result.put(
            "bookedFloats",
            fs.stream().filter(f -> "BOOKED".equals(f.status)).count()
        );

        result.put("totalBookings", active.size());
        result.put("cancelledBookings", bs.size() - active.size());

        result.put("totalSaleValue", sales);
        result.put("totalReceipts", collected);
        result.put("pendingBalance", sales.subtract(collected));

        result.put(
            "recentBookings",
            bs.stream()
                .sorted(Comparator.comparing((Booking b) -> b.id).reversed())
                .limit(10)
                .map(this::bookingMap)
                .toList()
        );

        result.put(
            "recentReceipts",
            rs.stream()
                .sorted(Comparator.comparing((Receipt r) -> r.id).reversed())
                .limit(10)
                .map(this::receiptMap)
                .toList()
        );
		
// ================================
// PROJECT-WISE SALES AND COLLECTIONS
// ================================

List<Map<String, Object>> projectSales = new ArrayList<>();

for (Project project : ps) {

    List<Booking> activeBookings = bs.stream()
        .filter(b -> b.project != null
            && Objects.equals(b.project.id, project.id))
        .filter(b -> "BOOKED".equals(b.status))
        .toList();

    Set<Long> bookingIds = activeBookings.stream()
        .map(b -> b.id)
        .collect(java.util.stream.Collectors.toSet());

    BigDecimal totalSales = activeBookings.stream()
        .map(b -> b.salePrice)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);

    BigDecimal totalCollected = rs.stream()
        .filter(r -> r.booking != null
            && bookingIds.contains(r.booking.id))
        .map(r -> r.amount)
        .filter(Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);

    BigDecimal pendingBalance =
        totalSales.subtract(totalCollected);

    Map<String, Object> item = new HashMap<>();

    item.put("projectId", project.id);
    item.put("projectName", project.name);
    item.put("totalSales", totalSales);
    item.put("totalCollected", totalCollected);
    item.put("pendingBalance", pendingBalance);
    item.put("totalBookings", activeBookings.size());

    projectSales.add(item);
}

result.put("projectSales", projectSales);


        return result;
    }

    // =========================
    // =========================
    // LAYOUT GEOMETRY
    // =========================

    private String layoutGeometryJson(LayoutGeometry layout) {
        if (layout == null) return null;
        try {
            return objectMapper.writeValueAsString(layout);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid plot layout geometry.");
        }
    }

    private String floatPolygonJson(LayoutGeometry layout, int floatNumber) {
        if (layout == null || layout.floats() == null) return null;
        for (FloatGeometry floatGeometry : layout.floats()) {
            if (floatGeometry.number() != null && floatGeometry.number() == floatNumber) {
                try {
                    return objectMapper.writeValueAsString(floatGeometry.points());
                } catch (Exception e) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid float polygon geometry.");
                }
            }
        }
        return null;
    }

    private Object parseLayoutJson(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, Object.class);
        } catch (Exception e) {
            return null;
        }
    }

    private Object parsePolygonJson(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, Object.class);
        } catch (Exception e) {
            return null;
        }
    }

    // =========================
    // RESPONSE MAPS
    // =========================

    private Map<String, Object> projectMap(Project p) {

        Map<String, Object> m = new HashMap<>();

        m.put("id", p.id);
        m.put("name", p.name);
        m.put("location", p.location);
        m.put("totalFloats", p.totalFloats);
        m.put("totalSquareYards", p.totalSquareYards);
        m.put("projectShape", p.projectShape);
        m.put("latitude", p.latitude);
        m.put("longitude", p.longitude);
        m.put("ownerUsername", p.ownerUsername);
        m.put("createdAt", p.createdAt);
        m.put("updatedAt", p.updatedAt);
        m.put("layout", parseLayoutJson(p.layoutJson));
        m.put("publicDescription", p.publicDescription);
        m.put("startingPrice", p.startingPrice);
        m.put("publicVisible", p.publicVisible);
        m.put("galleryUrls", parseGalleryUrls(p.galleryUrls));
        m.put("publicStatus", p.publicStatus);
        m.put("publicType", p.publicType);
        m.put("publicApprovals", parseLineValues(p.publicApprovals));
        m.put("publicHighlights", parseLineValues(p.publicHighlights));
        m.put("publicLayoutPlan", parseLineValues(p.publicLayoutPlan));
        m.put("publicNearby", parseLineValues(p.publicNearby));
        m.put("publicProgress", parseLineValues(p.publicProgress));
        m.put("hmdaLpNo", p.hmdaLpNo);
        m.put("reraNo", p.reraNo);
        m.put("brochureUrl", p.brochureUrl);

        return m;
    }

    private Map<String, Object> publicProjectMap(Project project) {
        Map<String, Object> result = new HashMap<>();
        result.put("id", project.id);
        result.put("name", project.name);
        result.put("location", project.location);
        result.put("totalFloats", project.totalFloats);
        result.put("totalSquareYards", project.totalSquareYards);
        result.put("projectShape", project.projectShape);
        result.put("description", project.publicDescription);
        result.put("startingPrice", project.startingPrice);
        result.put("galleryUrls", parseGalleryUrls(project.galleryUrls));
        result.put("status", project.publicStatus);
        result.put("type", project.publicType);
        result.put("approvals", parseLineValues(project.publicApprovals));
        result.put("highlights", parseLineValues(project.publicHighlights));
        result.put("layoutPlan", parseLineValues(project.publicLayoutPlan));
        result.put("nearby", parseLineValues(project.publicNearby));
        result.put("progress", parseLineValues(project.publicProgress));
        result.put("hmdaLpNo", project.hmdaLpNo);
        result.put("reraNo", project.reraNo);
        result.put("brochureUrl", project.brochureUrl);
        result.put("layout", parseLayoutJson(project.layoutJson));
        result.put("floats", floats.findByProjectIdOrderByFloatNumber(project.id).stream()
            .map(this::publicFloatMap)
            .toList());
        return result;
    }

    private Map<String, Object> publicFloatMap(ProjectFloat projectFloat) {
        Map<String, Object> result = new HashMap<>();
        result.put("floatNumber", projectFloat.floatNumber);
        result.put("squareYards", projectFloat.squareYards);
        result.put("status", projectFloat.status);
        result.put("polygon", parsePolygonJson(projectFloat.polygonJson));
        return result;
    }

    private List<String> parseGalleryUrls(String value) {
        if (value == null || value.isBlank()) return List.of();
        return Arrays.stream(value.split("\\R"))
            .map(String::trim)
            .filter(url -> !url.isBlank())
            .toList();
    }

    private List<String> parseLineValues(String value) {
        if (value == null || value.isBlank()) return List.of();
        return Arrays.stream(value.split("\\R"))
            .map(String::trim)
            .filter(item -> !item.isBlank())
            .toList();
    }

    private Map<String, Object> floatMap(ProjectFloat f) {

        Map<String, Object> m = new HashMap<>();

        m.put("id", f.id);
        m.put("floatNumber", f.floatNumber);
        m.put("squareYards", f.squareYards);
        m.put("status", f.status);
        m.put("polygon", parsePolygonJson(f.polygonJson));

        return m;
    }

    private Map<String, Object> bookingMap(Booking b) {

        BigDecimal collected = receipts.findByBookingId(b.id)
            .stream()
            .map(r -> r.amount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> map = new HashMap<>();

        map.put("id", b.id);
        map.put("pbNo", b.pbNo);
        map.put("projectId", b.project.id);
        map.put("projectName", b.project.name);
        map.put("floatId", b.projectFloat.id);
        map.put("floatNo", b.projectFloat.floatNumber);
        map.put("squareYards", b.projectFloat.squareYards);
        map.put("customerName", b.customerName);
        map.put("salePrice", b.salePrice);
        map.put("bookingDate", b.bookingDate);
        map.put("status", b.status);
        map.put("collectedAmount", collected);

        return map;
    }

    private Map<String, Object> receiptMap(Receipt r) {

        Booking b = r.booking;

        Map<String, Object> map = new HashMap<>();

        map.put("id", r.id);
        map.put("pbNo", b.pbNo);
        map.put("customerName", b.customerName);
        map.put("projectName", b.project.name);
        map.put("floatNo", b.projectFloat.floatNumber);
        map.put("amount", r.amount);
        map.put("receiptDate", r.receiptDate);
        map.put("paymentMode", r.paymentMode);
        map.put("otherPaymentMode", r.otherPaymentMode);
        map.put("comments", r.comments);
        map.put("bookingStatus", b.status);

        return map;
    }

    private Map<String, Object> registrationMap(Registration registration) {
        ProjectFloat projectFloat = registration.projectFloat;
        Map<String, Object> map = new HashMap<>();
        map.put("id", registration.id);
        map.put("projectId", projectFloat.project.id);
        map.put("projectName", projectFloat.project.name);
        map.put("floatId", projectFloat.id);
        map.put("floatNumber", projectFloat.floatNumber);
        map.put("registrationDate", registration.registrationDate);
        map.put("documentNumber", registration.documentNumber);
        map.put("remarks", registration.remarks);
        return map;
    }
}
