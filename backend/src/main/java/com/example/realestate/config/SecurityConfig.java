package com.example.realestate.config;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.AuthenticationManager;
import java.util.ArrayList;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService userDetailsService(PasswordEncoder encoder,
            @Value("${app.admin.password:}") String adminPassword,
            @Value("${app.staff.password:}") String staffPassword) {
        if (adminPassword.length() < 8 || staffPassword.length() < 8) {
            throw new IllegalStateException("Set app.admin.password and app.staff.password (8 characters or more) in config/application.properties");
        }
        var admin = User.withUsername("admin").password(encoder.encode(adminPassword)).roles("ADMIN").build();
        var staff = User.withUsername("staff").password(encoder.encode(staffPassword)).roles("STAFF").build();
        return new InMemoryUserDetailsManager(List.of(admin, staff));
    }

    @Bean
    AuthenticationManager authenticationManager(
            PasswordEncoder encoder,
            UserDetailsService userDetailsService,
            CustomerDetailsService customerDetailsService) {
        DaoAuthenticationProvider internal = new DaoAuthenticationProvider(encoder);
        internal.setUserDetailsService(userDetailsService);
        DaoAuthenticationProvider customer = new DaoAuthenticationProvider(encoder);
        customer.setUserDetailsService(customerDetailsService);
        return new ProviderManager(internal, customer);
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/me", "/api/auth/login", "/api/layout-images/**", "/api/project-images/**", "/api/project-brochures/**", "/api/public/**").permitAll()
                .requestMatchers("/api/portal/**").hasRole("CUSTOMER")
                .requestMatchers("/api/enquiries/**").hasAnyRole("ADMIN", "STAFF")
                .requestMatchers("/api/team/**").hasRole("ADMIN")
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll())
            .httpBasic(Customizer.withDefaults());
        return http.build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
        var config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("Content-Disposition"));
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
