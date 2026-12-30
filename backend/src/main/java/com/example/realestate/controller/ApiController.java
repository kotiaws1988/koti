package com.example.realestate.controller;

import com.example.realestate.service.RealEstateService;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.*;
import org.springframework.http.MediaType;
import java.nio.file.*;
import java.io.IOException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@RestController
@RequestMapping("/api")
public class ApiController {
	private final RealEstateService s;

	public ApiController(RealEstateService s) {
		this.s = s;
	}

	@PostMapping("/auth/login")
	public Map<String, Object> login(@RequestBody Map<String, String> credentials,
			AuthenticationManager authenticationManager) {
		String username = credentials.getOrDefault("username", "").trim();
		String password = credentials.getOrDefault("password", "");
		var authentication = authenticationManager.authenticate(
			new UsernamePasswordAuthenticationToken(username, password));
		SecurityContextHolder.getContext().setAuthentication(authentication);
		return Map.of("authenticated", true, "username", authentication.getName(),
			"roles", authentication.getAuthorities().stream().map(Object::toString).toList());
	}

	@GetMapping("/auth/me")
	public Map<String, Object> authMe(Authentication authentication) {
		if (authentication == null) return Map.of("authenticated", false);
		return Map.of("authenticated", true, "username", authentication.getName(),
			"roles", authentication.getAuthorities().stream().map(Object::toString).toList());
	}

	@GetMapping("/portal/me")
	public Map<String, Object> customerPortal(Authentication authentication) {
		return s.getCustomerPortal(authentication.getName());
	}

	@GetMapping("/public/site")
	public Map<String, Object> publicSite() {
		return s.getPublicSite();
	}

	@GetMapping("/audit")
	public List<Map<String, Object>> auditHistory(Authentication authentication) {
		boolean admin = authentication.getAuthorities().stream()
			.anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
		if (!admin) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN, "Admin access required.");
		return s.getAuditHistory();
	}

	@GetMapping("/customers")
	public List<Map<String, Object>> getCustomers() {
		return s.getCustomers();
	}

	@PostMapping("/customers")
	public Map<String, Object> addCustomer(@Valid @RequestBody RealEstateService.CustomerRequest r) {
		return s.addCustomer(r);
	}

	@DeleteMapping("/customers/{id}")
	public ResponseEntity<?> deleteCustomer(@PathVariable Long id) {
		return s.deleteCustomer(id);
	}

	@GetMapping("/settings/company-name")
	public Map<String, String> getCompanyName() {
		return s.getCompanyName();
	}

	@PutMapping("/settings/company-name")
	public Map<String, String> updateCompanyName(
			@Valid @RequestBody RealEstateService.CompanyNameRequest r) {
		return s.updateCompanyName(r);
	}

	@GetMapping("/projects")
	public List<Map<String, Object>> getProjects() {
		return s.getProjects();
	}

	@PostMapping("/projects/layout-image")
	public ResponseEntity<Map<String, Object>> uploadLayoutImage(@RequestParam("file") MultipartFile file) {
		if (file.isEmpty()) {
			return ResponseEntity.badRequest().body(Map.of("message", "Select a project plan image."));
		}

		String contentType = file.getContentType();
		if (contentType == null || !(contentType.equals("image/jpeg") || contentType.equals("image/png") || contentType.equals("image/webp"))) {
			return ResponseEntity.badRequest().body(Map.of("message", "Only JPG, PNG, and WEBP images are supported."));
		}

		if (file.getSize() > 10 * 1024 * 1024) {
			return ResponseEntity.badRequest().body(Map.of("message", "Project plan image must be 10 MB or smaller."));
		}

		try {
			Path uploadDirectory = Paths.get("uploads", "project-layouts").toAbsolutePath();
			Files.createDirectories(uploadDirectory);
			String originalName = file.getOriginalFilename();
			String extension = originalName != null && originalName.toLowerCase().endsWith(".png") ? ".png"
				: originalName != null && originalName.toLowerCase().endsWith(".webp") ? ".webp" : ".jpg";
			String filename = "layout-" + UUID.randomUUID() + extension;
			Files.copy(file.getInputStream(), uploadDirectory.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
			Map<String, Object> result = new HashMap<>();
			result.put("url", "/api/layout-images/" + filename);
			result.put("name", originalName == null ? filename : originalName);
			return ResponseEntity.ok(result);
		} catch (IOException e) {
			return ResponseEntity.internalServerError().body(Map.of("message", "Unable to store project plan image."));
		}
	}

	@GetMapping("/layout-images/{filename}")
	public ResponseEntity<Resource> getLayoutImage(@PathVariable String filename) {
		try {
			Path image = Paths.get("uploads", "project-layouts").toAbsolutePath().resolve(filename).normalize();
			if (!image.startsWith(Paths.get("uploads", "project-layouts").toAbsolutePath().normalize()) || !Files.isRegularFile(image)) {
				return ResponseEntity.notFound().build();
			}
			Resource resource = new UrlResource(image.toUri());
			String lower = filename.toLowerCase();
			MediaType mediaType = lower.endsWith(".png") ? MediaType.IMAGE_PNG
				: lower.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
			return ResponseEntity.ok().contentType(mediaType).body(resource);
		} catch (IOException e) {
			return ResponseEntity.notFound().build();
		}
	}

	@PostMapping("/projects/brochure")
	public ResponseEntity<Map<String, Object>> uploadBrochure(@RequestParam("file") MultipartFile file) {
		if (file.isEmpty()) {
			return ResponseEntity.badRequest().body(Map.of("message", "Select a PDF brochure."));
		}
		String originalName = file.getOriginalFilename();
		boolean pdfName = originalName != null && originalName.toLowerCase().endsWith(".pdf");
		if (!"application/pdf".equals(file.getContentType()) || !pdfName) {
			return ResponseEntity.badRequest().body(Map.of("message", "Only PDF files are supported."));
		}
		if (file.getSize() > 20 * 1024 * 1024) {
			return ResponseEntity.badRequest().body(Map.of("message", "Brochure must be 20 MB or smaller."));
		}
		try {
			Path uploadDirectory = Paths.get("uploads", "project-brochures").toAbsolutePath();
			Files.createDirectories(uploadDirectory);
			String filename = "brochure-" + UUID.randomUUID() + ".pdf";
			Files.copy(file.getInputStream(), uploadDirectory.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
			Map<String, Object> result = new HashMap<>();
			result.put("url", "/api/project-brochures/" + filename);
			result.put("name", originalName);
			return ResponseEntity.ok(result);
		} catch (IOException e) {
			return ResponseEntity.internalServerError().body(Map.of("message", "Unable to store brochure."));
		}
	}

	@GetMapping("/project-brochures/{filename}")
	public ResponseEntity<Resource> getProjectBrochure(@PathVariable String filename) {
		try {
			Path root = Paths.get("uploads", "project-brochures").toAbsolutePath().normalize();
			Path file = root.resolve(filename).normalize();
			if (!file.startsWith(root) || !Files.isRegularFile(file)) {
				return ResponseEntity.notFound().build();
			}
			return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
				.header("Content-Disposition", "inline; filename=\"brochure.pdf\"")
				.body(new UrlResource(file.toUri()));
		} catch (IOException e) {
			return ResponseEntity.notFound().build();
		}
	}

	@PostMapping("/projects/gallery-image")
	public ResponseEntity<Map<String, Object>> uploadGalleryImage(@RequestParam("file") MultipartFile file) {
		if (file.isEmpty()) {
			return ResponseEntity.badRequest().body(Map.of("message", "Select an image."));
		}
		String contentType = file.getContentType();
		if (contentType == null || !(contentType.equals("image/jpeg") || contentType.equals("image/png") || contentType.equals("image/webp"))) {
			return ResponseEntity.badRequest().body(Map.of("message", "Only JPG, PNG, and WEBP images are supported."));
		}
		if (file.getSize() > 10 * 1024 * 1024) {
			return ResponseEntity.badRequest().body(Map.of("message", "Image must be 10 MB or smaller."));
		}
		try {
			Path uploadDirectory = Paths.get("uploads", "project-gallery").toAbsolutePath();
			Files.createDirectories(uploadDirectory);
			String originalName = file.getOriginalFilename();
			String lowerName = originalName == null ? "" : originalName.toLowerCase();
			String extension = lowerName.endsWith(".png") ? ".png" : lowerName.endsWith(".webp") ? ".webp" : ".jpg";
			String filename = "photo-" + UUID.randomUUID() + extension;
			Files.copy(file.getInputStream(), uploadDirectory.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
			Map<String, Object> result = new HashMap<>();
			result.put("url", "/api/project-images/" + filename);
			result.put("name", originalName == null ? filename : originalName);
			return ResponseEntity.ok(result);
		} catch (IOException e) {
			return ResponseEntity.internalServerError().body(Map.of("message", "Unable to store image."));
		}
	}

	@GetMapping("/project-images/{filename}")
	public ResponseEntity<Resource> getProjectImage(@PathVariable String filename) {
		try {
			Path root = Paths.get("uploads", "project-gallery").toAbsolutePath().normalize();
			Path image = root.resolve(filename).normalize();
			if (!image.startsWith(root) || !Files.isRegularFile(image)) {
				return ResponseEntity.notFound().build();
			}
			Resource resource = new UrlResource(image.toUri());
			String lower = filename.toLowerCase();
			MediaType mediaType = lower.endsWith(".png") ? MediaType.IMAGE_PNG
				: lower.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
			return ResponseEntity.ok().contentType(mediaType).body(resource);
		} catch (IOException e) {
			return ResponseEntity.notFound().build();
		}
	}

	@PostMapping("/projects")
	public Map<String, Object> createProject(
	        @Valid @RequestBody RealEstateService.ProjectRequest req) {
	    return s.createProject(req);
	}

	@PutMapping("/projects/{id}")
	public Map<String, Object> updateProject(
	        @PathVariable Long id,
	        @Valid @RequestBody RealEstateService.ProjectUpdateRequest req) {
	    return s.updateProject(id, req);
	}

	@DeleteMapping("/projects/{id}")
	public ResponseEntity<?> deleteProject(@PathVariable Long id) {
		return s.deleteProject(id);
	}

	@GetMapping("/projects/{projectId}/floats")
	public List<Map<String, Object>> getFloats(@PathVariable Long projectId,
			@RequestParam(required = false) String status) {
		return s.getFloats(projectId, status);
	}

	@PutMapping("/floats/{id}")
	public Map<String, Object> updateFloat(@PathVariable Long id, @RequestBody Map<String, java.math.BigDecimal> r) {
		return s.updateFloat(id, r);
	}

	@PostMapping("/bookings")
	public Map<String, Object> createBooking(@Valid @RequestBody RealEstateService.BookingRequest r) {
		return s.createBooking(r);
	}

	@GetMapping("/bookings")
	public List<Map<String, Object>> getBookings() {
		return s.getBookings();
	}

	@GetMapping("/bookings/by-pb/{pbNo}")
	public Map<String, Object> bookingByPb(@PathVariable String pbNo) {
		return s.bookingByPb(pbNo);
	}

	@PutMapping("/bookings/{id}")
	public Map<String, Object> updateBooking(@PathVariable Long id,
			@Valid @RequestBody RealEstateService.BookingUpdateRequest r) {
		return s.updateBooking(id, r);
	}

	@PostMapping("/bookings/{id}/cancel")
	public Map<String, Object> cancelBooking(@PathVariable Long id) {
		return s.cancelBooking(id);
	}

	@GetMapping("/receipts")
	public List<Map<String, Object>> getReceipts() {
		return s.getReceipts();
	}

	@PostMapping("/receipts")
	public Map<String, Object> createReceipt(@Valid @RequestBody RealEstateService.ReceiptRequest r) {
		return s.createReceipt(r);
	}

	@PutMapping("/receipts/{id}")
	public Map<String, Object> updateReceipt(@PathVariable Long id,
			@Valid @RequestBody RealEstateService.ReceiptRequest r) {
		return s.updateReceipt(id, r);
	}

	@DeleteMapping("/receipts/{id}")
	public ResponseEntity<?> deleteReceipt(@PathVariable Long id) {
		return s.deleteReceipt(id);
	}

	@GetMapping("/registrations")
	public List<Map<String, Object>> getRegistrations() {
		return s.getRegistrations();
	}

	@PostMapping("/registrations")
	public Map<String, Object> createRegistration(
			@Valid @RequestBody RealEstateService.RegistrationRequest r) {
		return s.createRegistration(r);
	}

	@GetMapping("/dashboard")
	public Map<String, Object> dashboard() {
		return s.dashboard();
	}
}
