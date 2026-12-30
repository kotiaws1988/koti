package com.example.realestate.config;

import com.example.realestate.dao.CustomerRepository;
import com.example.realestate.entity.Customer;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;

@Service
public class CustomerDetailsService implements UserDetailsService {
    private final CustomerRepository customers;

    public CustomerDetailsService(CustomerRepository customers) {
        this.customers = customers;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        Customer customer = customers.findAll().stream()
            .filter(row -> row.loginUsername != null
                && row.loginUsername.equalsIgnoreCase(username.trim()))
            .findFirst()
            .orElseThrow(() -> new UsernameNotFoundException("Customer account not found"));

        if (customer.passwordHash == null) {
            throw new UsernameNotFoundException("Customer account is not activated");
        }

        return org.springframework.security.core.userdetails.User
            .withUsername(customer.loginUsername)
            .password(customer.passwordHash)
            .roles("CUSTOMER")
            .build();
    }
}
